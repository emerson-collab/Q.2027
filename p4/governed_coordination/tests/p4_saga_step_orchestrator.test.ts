import test from "node:test";import assert from "node:assert/strict";import { sha256Jcs, type JsonObject } from "../code/stage_extension_contract.ts";import { createReferenceP4Runtime } from "../code/saga_runtime_binding.ts";import { acquireLease } from "../code/saga_lease_store.ts";
// Reference provider fixture: immutable actual receipt body and independent
// readback; no fabricated receipt digest accepted by the verifier.
const records=new Map<string,{receipt:any;domain:string}>();
const sourceIdentity={provider_contract_ref:"Q.SS.STD.P3.CONTRACT.EVOLUTION@V0146",provider_contract_hash:"sha256:2f8a3be644a0fbebaf57f30b5ca0a6341f12c4146c0f6bf0f45414bc6c83b38d"};
function commit(c:any,data:any){
 const body={trace_id:c.trace_id,request_id:c.request_id,canonical_request_hash:sha256Jcs(c.input),evolution_case_ref:"e",evidence_refs:[],predicted_impact_graph_ref:"g",verified_impact_graph_ref:"g",domain_state_ref:"ds",domain_state_hash:sha256Jcs({domain_ref:c.input.target_domain_ref,domain_state_ref:"ds"}),component_owner_receipt_refs:[],trial_pointer_ref:null,evaluation_ref:null,previous_receipt_ref:null,stable_error_code:null};
 const hash=sha256Jcs(body),ref="p3:receipt:"+hash.slice(7,31),receipt=Object.freeze({...body,receipt_ref:ref,receipt_hash:hash});
 records.set(ref,{receipt,domain:c.input.target_domain_ref});
 return {outcome_type:"Response",runtime_result:{...data,receipt_ref:ref},execution_receipt:receipt,evidence_ref:null,trace_id:c.trace_id,request_id:c.request_id};
}
const mockP3:any={request_candidate:async(c:any)=>commit(c,{candidate_ref:"cand",candidate_hash:"sha256:"+"2".repeat(64)}),request_activation:async(c:any)=>commit(c,{active_pointer_ref:"ap",active_version:"v2"}),request_rollback:async(c:any)=>commit(c,{active_pointer_ref:"ap0",active_version:"v0"}),read_receipt:async(c:any)=>{const row=records.get(c.input.receipt_ref);if(!row||row.domain!==c.input.domain_ref)throw Error("receipt owner mismatch");return {outcome_type:"Response",runtime_result:{receipt:row.receipt,receipt_hash:row.receipt.receipt_hash},execution_receipt:null,evidence_ref:null,trace_id:c.trace_id,request_id:c.request_id};}};
const readAuthority=async(q:{receipt_ref:string;receipt_hash:string;subject_ref:string})=>{const row=records.get(q.receipt_ref);return row&&row.domain===q.subject_ref&&row.receipt.receipt_hash===q.receipt_hash?{...sourceIdentity,subject_ref:row.domain,receipt_ref:row.receipt.receipt_ref,receipt_hash:row.receipt.receipt_hash}:null;};

test("saga step dispatches candidate through exact P3 port",async()=>{const rt=createReferenceP4Runtime(mockP3,readAuthority);const l=await acquireLease(rt.deps.leases,"c","o");await rt.deps.authorizationKeys.rotate();await rt.deps.state.put({change_set_ref:"c",saga_state:"IMPACT_READY",execution_phase:null,plan_ref:"p",journal_ref:null,recovery_cursor:null,lease_epoch:l.lease_epoch,fencing_token:l.fencing_token,updated_at:new Date().toISOString()});const out=await rt.orchestrator.executeStep("c","p",{step_ref:"s",step_type:"REQUEST_CANDIDATE",target_domain_ref:"a",depends_on:[],expected_active_version:"v",change_ref:"x",predicted_impact_graph_ref:"g"} as JsonObject,0,l.lease_epoch,l.fencing_token,"t","r");assert.ok(out.provider_result);});

test("G04 forged receipt never advances Saga state or verified cursor",async()=>{
 const bad={...mockP3,request_candidate:async(c:any)=>{const valid=await mockP3.request_candidate(c);return {...valid,execution_receipt:{...valid.execution_receipt,receipt_hash:"sha256:"+"3".repeat(64)}};}};
 const rt=createReferenceP4Runtime(bad,readAuthority),l=await acquireLease(rt.deps.leases,"bad","op");
 const previous={execution_phase:"CANDIDATE" as const,step_index:0,target_step_ref:"old",last_verified_journal_hash:"sha256:"+"0".repeat(64),last_provider_receipt_ref:"old-receipt"};
 await rt.deps.state.put({change_set_ref:"bad",saga_state:"IMPACT_READY",execution_phase:null,plan_ref:"p",journal_ref:null,recovery_cursor:previous,lease_epoch:l.lease_epoch,fencing_token:l.fencing_token,updated_at:new Date().toISOString()});
 await assert.rejects(()=>rt.orchestrator.executeStep("bad","p",{step_ref:"s",step_type:"REQUEST_CANDIDATE",target_domain_ref:"a",depends_on:[],expected_active_version:"v",change_ref:"x",predicted_impact_graph_ref:"g"} as JsonObject,1,l.lease_epoch,l.fencing_token,"t","r"));
 const row=await rt.deps.state.get("bad");assert.equal(row?.saga_state,"RECOVERY_REQUIRED");assert.deepEqual(row?.recovery_cursor,previous);
});

for(const mode of ["source-version","source-hash","wrong-subject","missing-authority","persisted-readback"] as const){
 test("G04 "+mode+" rejection preserves verified cursor and creates no coordination receipt",async()=>{
  const provider=mode==="persisted-readback"?{...mockP3,read_receipt:async(c:any)=>{const valid=await mockP3.read_receipt(c);return {...valid,runtime_result:{...valid.runtime_result,receipt_hash:"sha256:"+"9".repeat(64)}};}}:mockP3;
  const auth=async(q:{receipt_ref:string;receipt_hash:string;subject_ref:string})=>{
   const actual=await readAuthority(q);if(!actual||mode==="missing-authority")return null;
   if(mode==="source-version")return {...actual,provider_contract_ref:"Q.SS.STD.P3.CONTRACT.EVOLUTION@V0145"};
   if(mode==="source-hash")return {...actual,provider_contract_hash:"sha256:"+"8".repeat(64)};
   if(mode==="wrong-subject")return {...actual,subject_ref:"other-owner"};
   return actual;
  };
  const key="bad-"+mode,rt=createReferenceP4Runtime(provider,auth),l=await acquireLease(rt.deps.leases,key,"op");
  const previous={execution_phase:"CANDIDATE" as const,step_index:0,target_step_ref:"old",last_verified_journal_hash:"sha256:"+"0".repeat(64),last_provider_receipt_ref:"old-receipt"};
  await rt.deps.state.put({change_set_ref:key,saga_state:"IMPACT_READY",execution_phase:null,plan_ref:"p",journal_ref:null,recovery_cursor:previous,lease_epoch:l.lease_epoch,fencing_token:l.fencing_token,updated_at:new Date().toISOString()});
  await assert.rejects(()=>rt.orchestrator.executeStep(key,"p",{step_ref:"s",step_type:"REQUEST_CANDIDATE",target_domain_ref:"a",depends_on:[],expected_active_version:"v",change_ref:"x",predicted_impact_graph_ref:"g"} as JsonObject,1,l.lease_epoch,l.fencing_token,"t-"+mode,"r-"+mode));
  const row=await rt.deps.state.get(key);assert.equal(row?.saga_state,"RECOVERY_REQUIRED");assert.deepEqual(row?.recovery_cursor,previous);
  assert.equal(await rt.deps.receipts.latest(key),null);assert.notEqual((await rt.deps.idempotency.get(key+":p:s"))?.status,"COMMITTED");
  const journal=await rt.deps.journal.list(key);assert.ok(journal.every(e=>e.provider_receipt_ref===null&&e.coordination_receipt_ref===null));
 });
}
