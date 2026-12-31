import test from 'node:test';
import assert from 'node:assert/strict';
import {handler as execute,issue_mounted_execution_receipt,verifyExecutionHandoff} from '../code/execution_receipt.ts';
import {handler as consume} from '../consume_publication/code/handler.ts';
import {create_mount_internal as create} from '../code/capability_mounts.ts';
import {P2StableError,STAGE_CONTRACT_REF} from '../code/execution_receipt.ts';
import {fixture,mountFixture,handoffFixture,req,sha,domain} from '../../mount/tests/p2_v0140_fixture.ts';
import {verify_publication_internal,P2StableError as PublicationError} from '../consume_publication/code/handler.ts';
import {P2StableError as MountError,persist_created_mount_with_owner} from '../code/capability_mounts.ts';
import {create_mount_set_internal,persist_created_mount_set_with_owner,P2StableError as SetError} from '../create_mount_set/code/handler.ts';
import {activate_mount_set_internal,commit_active_mount_set_with_owner,recover_active_mount_set_with_owner,P2StableError as ActivationError} from '../activate_mount_set/code/handler.ts';
import {rollback_mount_internal,P2StableError as RollbackError} from '../rollback_mount/code/handler.ts';
import type {JsonObject} from '../../shared/code/publication_wire.ts';

test('V0140 direct P2 execution and fabricated handoff cannot establish a mounted result',async()=>{
  let attempts=0;
  await assert.rejects(()=>execute({input:{},runtime_context:{},trace_id:'t',request_id:'r'},{async invoke_local_p0(){attempts++;return {};}}),/handoff/i);
  assert.equal(attempts,0);
  assert.throws(()=>verifyExecutionHandoff({verified:true}));
  await assert.rejects(()=>issue_mounted_execution_receipt({} as never,{trace_id:'t',request_id:'r'}),/facts required/);
});
test('V0140 mounting does not proceed without independent source and publication verification',async()=>{
  await assert.rejects(()=>consume({verified:true},{} as never),/Only the exact verified M03 received Publication/);
  await assert.rejects(()=>create({input:{verified_publication:{verified:false}},runtime_context:{},trace_id:'t',request_id:'r'}),/verified publication required/);
});

test("V0140 internal Publication verification preserves exact Provider surface and complete Resolver State preimage",async()=>{
 const f=fixture();
 const input={publication:f.publication,receiving_domain_ref:domain,mount_policy:{},owner_governance:f.owner_governance};
 const r=await verify_publication_internal(req(input),f.publication_verification);
 const v=r.runtime_result.verified_publication as JsonObject;
 assert.deepEqual(v.q_interface_bindings,[f.interfaceBinding]);assert.deepEqual(v.publication,f.publication);
 const preimage={publication_hash:f.publication.publication_hash,implementation_artifact_ref:f.artifact.artifact_ref,implementation_artifact_hash:f.artifact.content_hash,entry_symbol_ref:f.artifact.entry_symbol_ref,local_material_binding_ref:"local:mounted-provider:example"};
 assert.deepEqual(v.resolver_state,{...preimage,binding_hash:sha(preimage),verified:true});
});
test("V0140 internal Publication verification rejects missing material, independent surface or committed bytes",async()=>{
 const f=fixture(),input={publication:f.publication,receiving_domain_ref:domain,mount_policy:{},owner_governance:f.owner_governance};
 for(const deps of [
  {...f.publication_verification,async verifyAndResolveArtifact(){throw Error("material not verified");}},
  {...f.publication_verification,verifySource:async()=>({...f.source,q_interface_bindings:[]})},
  {...f.publication_verification,async readVerifiedCommittedBytes(){return Buffer.from("{}");}}
 ])await assert.rejects(()=>verify_publication_internal(req(input),deps),PublicationError);
});
test("V0140 internal Mount construction binds exact Provider and persists exact INACTIVE record",async()=>{
 const f=mountFixture(),v=f.mount.verified_publication;
 const r=await create(req({verified_publication:v,receiving_domain_ref:domain,mount_policy:f.mount.mount_policy}));
 const mount=r.runtime_result.mount as JsonObject;
 assert.deepEqual(mount,f.mount);
 assert.equal((mount.verified_publication as JsonObject).capability_contract_ref,f.publication.capability_contract_ref);
 assert.equal(mount.implementation_binding_hash,sha(f.mount.resolver_state));
 const records=new Map<string,JsonObject>();
 await persist_created_mount_with_owner(mount,{async persist_mount_record({mount_hash,mount}){records.set(mount_hash,mount);},async read_mount_record({mount_hash}){return records.get(mount_hash);}});
 assert.equal(records.size,1);assert.deepEqual(records.get(String(mount.mount_hash)),mount);
});
test("V0140 internal Mount rejects non-exact Provider Contract identity",async()=>{
 const f=mountFixture();
 await assert.rejects(()=>create(req({verified_publication:{...f.mount.verified_publication,capability_contract_ref:"Q.X"},receiving_domain_ref:domain})),(e:unknown)=>e instanceof MountError&&e.code==="P2_CAPABILITY_CONTRACT_INVALID");
});
const memberA=()=>mountFixture(domain,"Q.A.CONTRACT.CAPABILITY.A@V0100").mount;
const memberB=()=>mountFixture(domain,"Q.B.CONTRACT.CAPABILITY.B@V0100").mount;
async function internalSet(mounts:readonly JsonObject[]){
 return (await create_mount_set_internal(req({receiving_domain_ref:domain,mounts}))).runtime_result.mount_set as JsonObject;
}
test("V0140 internal Mount Set canonicalizes multiple retained members, Hash and exact readback",async()=>{
 const a=memberA(),b=memberB(),set=await internalSet([b,a]);
 const members=[{provider_capability_contract_ref:a.verified_publication.capability_contract_ref,mount_hash:a.mount_hash},{provider_capability_contract_ref:b.verified_publication.capability_contract_ref,mount_hash:b.mount_hash}];
 assert.deepEqual(set.members,members);assert.equal(set.mount_set_hash,sha({receiving_domain_ref:domain,members}));assert.equal(set.status,"INACTIVE");
 const mounts=new Map<string,JsonObject>([[a.mount_hash,a],[b.mount_hash,b]]),sets=new Map<string,JsonObject>();
 await persist_created_mount_set_with_owner(set,[a,b],{async read_mount_record({mount_hash}){return mounts.get(mount_hash);},async persist_mount_set_record({mount_set_hash,mount_set}){sets.set(mount_set_hash,mount_set);},async read_mount_set_record({mount_set_hash}){return sets.get(mount_set_hash);}});
 assert.equal(sets.size,1);assert.deepEqual(sets.get(String(set.mount_set_hash)),set);
});
test("V0140 internal Mount Set rejects duplicate Provider Capability Contract",async()=>{
 const a=memberA(),b=mountFixture(domain,a.verified_publication.capability_contract_ref,{rollback_allowed:false}).mount;
 assert.notEqual(a.mount_hash,b.mount_hash);
 await assert.rejects(()=>internalSet([a,b]),(e:unknown)=>e instanceof SetError&&e.code==="P2_MOUNT_SET_DUPLICATE_PROVIDER_CAPABILITY");
});
test("V0140 internal Mount Set rejects tampered retained Mount Hash",async()=>{
 const a=memberA();
 await assert.rejects(()=>internalSet([{...a,mount_hash:"sha256:"+"f".repeat(64)}]),(e:unknown)=>e instanceof SetError&&e.code==="P2_INTEGRITY_BINDING_INVALID");
});
test("V0140 activation reverifies every exact member before one pointer switch, then recovers both",async()=>{
 const a=memberA(),b=memberB(),set=await internalSet([b,a]),mounts=new Map<string,JsonObject>([[a.mount_hash,a],[b.mount_hash,b]]);
 const active=(await activate_mount_set_internal(req({mount_set:set}))).runtime_result.active_mount_set as JsonObject;
 const events:string[]=[];let pointer:JsonObject|undefined;
 const persistence={
  async read_mount_set_record(){return set;},
  async read_mount_record({mount_hash}:{mount_hash:string}){return mounts.get(mount_hash);},
  async reverify_implementation_material(input:Readonly<{receiving_domain_ref:string;mount_hash:string;implementation_binding_hash:string;resolver_state:JsonObject}>){
   const mount=mounts.get(input.mount_hash);assert.ok(mount);assert.equal(input.receiving_domain_ref,domain);assert.equal(input.implementation_binding_hash,mount.implementation_binding_hash);assert.deepEqual(input.resolver_state,mount.resolver_state);events.push("verify:"+input.mount_hash);
  },
  async read_active_mount_set_pointer(){events.push("read-pointer");return pointer;},
  async switch_active_mount_set_pointer({receiving_domain_ref,mount_set_hash}:{receiving_domain_ref:string;mount_set_hash:string}){
   events.push("switch");pointer={receiving_domain_ref,mount_set_hash,status:"ACTIVE"};
  }
 };
 await commit_active_mount_set_with_owner(active,persistence);
 assert.deepEqual(events,["verify:"+a.mount_hash,"verify:"+b.mount_hash,"read-pointer","switch","read-pointer"]);
 assert.equal((pointer as JsonObject|undefined)?.mount_set_hash,set.mount_set_hash);
 const recovered=await recover_active_mount_set_with_owner(domain,persistence);
 assert.equal(recovered.status,"ACTIVE");assert.deepEqual(recovered.member_mounts,[a,b]);
});
test("V0140 activation rejects tampered retained member before pointer mutation",async()=>{
 const a=memberA(),set=await internalSet([a]),active=(await activate_mount_set_internal(req({mount_set:set}))).runtime_result.active_mount_set as JsonObject;
 let switched=false;
 await assert.rejects(()=>commit_active_mount_set_with_owner(active,{async read_mount_set_record(){return set;},async read_mount_record(){return {...a,mount_policy:{tampered:true}};},async reverify_implementation_material(){},async read_active_mount_set_pointer(){return undefined;},async switch_active_mount_set_pointer(){switched=true;}}),(e:unknown)=>e instanceof ActivationError&&e.code==="P2_INTEGRITY_BINDING_INVALID");
 assert.equal(switched,false);
});
test("V0140 internal singleton rollback preserves target and historical Mount identity",async()=>{
 const active={...memberA(),status:"ACTIVE"},target=memberB();
 const rolled=(await rollback_mount_internal(req({active_mount:active,rollback_target_mount:target}))).runtime_result.active_mount as JsonObject;
 assert.equal(rolled.status,"ACTIVE");assert.equal(rolled.mount_hash,target.mount_hash);assert.equal(rolled.rolled_back_from_mount_hash,active.mount_hash);
});
test("V0140 internal singleton rollback rejects Resolver State mismatch",async()=>{
 const active={...memberA(),status:"ACTIVE"},target=memberB();
 await assert.rejects(()=>rollback_mount_internal(req({active_mount:active,rollback_target_mount:{...target,resolver_state:{...target.resolver_state,binding_hash:"sha256:"+"d".repeat(64)}}})),(e:unknown)=>e instanceof RollbackError&&e.code==="P2_IMPLEMENTATION_BINDING_HASH_MISMATCH");
});

const f=mountFixture();
for(const [name,exact_interface_binding] of [
 ["V0140 refuses direct execution even for exact published Interface",f.interfaceBinding],
 ["execute_mounted_capability rejects Interface outside selected Provider Capability",{...f.interfaceBinding,interface_ref:"Q.OTHER@V0100#/interfaces/run"}],
 ["execute_mounted_capability rejects same-Capability Interface outside the extracted closure",{...f.interfaceBinding,interface_ref:f.publication.capability_contract_ref+"#/interfaces/internal_admin"}],
] as const){
 test(name,async()=>{assert.match(STAGE_CONTRACT_REF,/@V0140$/);let calls=0;await assert.rejects(()=>execute(req({active_mount_set:f.set,requested_provider_capability_contract_ref:f.publication.capability_contract_ref,exact_interface_binding,operation_input:{value:1}}),{async invoke_local_p0(){calls++;return {};}}),(e:unknown)=>e instanceof P2StableError&&e.code==="P2_RECEIVING_P1_HANDOFF_REQUIRED");assert.equal(calls,0);});
}

const h=handoffFixture().handoff,scope={trace_id:"trace-receipt",request_id:"request-receipt"};
// Explicitly synthetic independently supplied response facts. This verifies
// receipt issuance only; not an actual P1/P0 business invocation.
const facts={handoff:h,exact_receiving_operation_ref:h.exact_receiving_p1_operation,operation_id:"use_provider",runtime_contract_ref:"Q.SS.STD.P0.CONTRACT.RUNTIME_CORE@V0135",...scope,outcome_type:"response",runtime_result:{ok:true},second_runtime_used:false};
test("V0140 receipt binds exact receiving Operation, both dependencies and verified response facts",async()=>{
 const result=await issue_mounted_execution_receipt(h,scope,async()=>facts);
 const payload=result.receipt_payload;
 assert.deepEqual(payload,{stage_contract_ref:STAGE_CONTRACT_REF,role:"consumer",capability_id:"external_capability_mounting",operation_id:"use_provider",active_mount_set_hash:h.active_mount_set.mount_set_hash,active_mount_hash:h.selected_active_mount.mount_hash,exact_interface_ref:h.exact_interface_binding.interface_ref,interface_binding_hash:sha(h.exact_interface_binding),implementation_binding_hash:sha(h.exact_implementation_binding),runtime_contract_ref:facts.runtime_contract_ref,...scope,outcome_type:"response",runtime_result_hash:sha(facts.runtime_result),second_runtime_used:false,dependency_realization_binding_hash:h.verified_dependency_realization_binding.binding_hash,operation_use_binding_hash:h.verified_operation_use_binding.operation_use_binding_hash});
 assert.equal(result.receipt_hash,sha(payload));assert.equal(result.receipt_ref,"urn:q:p2:execution-receipt:"+sha(payload).slice(7));
});
test("V0140 receipt refuses absent facts, different execution scope or non-response",async()=>{
 await assert.rejects(()=>issue_mounted_execution_receipt(h,scope),P2StableError);
 for(const changed of [{request_id:"different"},{trace_id:"different"},{outcome_type:"stable_error"},{second_runtime_used:true},{exact_receiving_operation_ref:"Q.OTHER@V0100#/operations/run"},{runtime_contract_ref:"Q.SS.STD.P0.CONTRACT.RUNTIME_CORE@V0134"}]){
  await assert.rejects(()=>issue_mounted_execution_receipt(h,scope,async()=>({...facts,...changed})),P2StableError);
 }
});
test("V0140 handoff and receipt reject mismatched member, Interface or dual bindings",async()=>{
 for(const bad of [{...h,exact_interface_binding:{...h.exact_interface_binding,response_contract_ref:"Q.OTHER@V0100#/contracts/response"}},{...h,verified_operation_use_binding:{...h.verified_operation_use_binding,operation_use_binding_hash:"sha256:"+"0".repeat(64)}},{...h,verified_dependency_realization_binding:{...h.verified_dependency_realization_binding,binding_hash:"sha256:"+"0".repeat(64)}},{...h,selected_active_mount:{...h.selected_active_mount,mount_hash:"sha256:"+"0".repeat(64)}}]){
  assert.throws(()=>verifyExecutionHandoff(bad));
  await assert.rejects(()=>issue_mounted_execution_receipt(bad,scope,async()=>facts));
 }
 await assert.rejects(()=>issue_mounted_execution_receipt(h,scope,async()=>({...facts,handoff:{...h,exact_receiving_p1_operation:"Q.OTHER@V0100#/operations/run"}})),P2StableError);
});
