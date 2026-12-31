import type {ReceivingDependency} from "../../../../p1/runtime/code/stage_extension_contract.ts";
import {needCapabilityBinding,type ResolvedBindings} from "../../../mount_slot_binding/code/resolution.ts";
import {withMountGovernance,readGovernedRetainedMount,governedMountRequest,type MountGovernance} from "../../code/capability_mounts.ts";
import {recover_active_mount_set_with_owner} from "../../activate_mount_set/code/handler.ts";
import {verifyExecutionHandoff,type VerifiedReceivingP1ExecutionHandoff} from "../../code/execution_receipt.ts";
import { canonical, sha256Json, object, exactFields, exactRef, digest, verifyPublication, interfaceBindings, type JsonObject } from "../../../shared/code/publication_wire.ts";
export type { JsonObject } from "../../../shared/code/publication_wire.ts";
export interface P2OperationRequest{readonly input:JsonObject;readonly runtime_context:JsonObject;readonly trace_id:string;readonly request_id:string;}
export interface P2OperationResponse{readonly outcome_type:"response";readonly runtime_result:JsonObject;readonly trace_id:string;readonly request_id:string;}
export class P2StableError extends Error{readonly code:string;constructor(code:string,message:string,options?:ErrorOptions){super(message,options);this.name="P2StableError";this.code=code;}}
export const STAGE_CONTRACT_REF="Q.SS.STD.P2.CONTRACT.CROSS_DOMAIN_REALIZATION@V0140" as const;
export const ROLE="consumer" as const;
export const CAPABILITY_ID="p1_dependency_realization" as const;
export const OPERATION_ID="realize_dependency" as const;
export const P1_DEPENDENCY_INTERFACE_REF="Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/interfaces/dependency_invoke" as const;

// Resolve the predeclared dependency and target Interface/Operation from the
// independently authenticated receiving P1 Owner, not from a Provider record.
export type VerifyReceivingDependency = (receivingDomain:string, declaration:JsonObject) => Promise<JsonObject>;
const keyFields=["receiving_domain_ref","exact_owner_capability_ref","exact_receiving_operation_ref","exact_local_dependency_ref","active_mount_set_hash"] as const;
const durableFields=["verified_provider_binding","exact_owner_capability_ref","exact_receiving_operation_ref","exact_local_dependency_ref","p1_dependency_interface_ref","binding_hash"] as const;
const providerFields=["publication_hash","mount_hash","exact_interface_ref","interface_binding_hash","implementation_binding_hash"] as const;

export function verifyDependencyBinding(value: unknown): JsonObject {
  const binding=object(value,"dependency_realization_binding");
  exactFields(binding,[...keyFields,"verified_provider_binding","p1_dependency_interface_ref","binding_hash"],"dependency realization");
  const verified=object(binding.verified_provider_binding,"verified_provider_binding");
  exactFields(verified,providerFields,"verified_provider_binding");
  for(const key of providerFields) { if(key==="exact_interface_ref") exactRef(verified[key],key); else digest(verified[key],key); }
  for(const key of keyFields) { if(key==="active_mount_set_hash") digest(binding[key],key); else exactRef(binding[key],key); }
  if(binding.p1_dependency_interface_ref!==P1_DEPENDENCY_INTERFACE_REF) throw new TypeError("exact current P1 dependency Interface required");
  const {binding_hash,...preimage}=binding;
  if(digest(binding_hash,"binding_hash")!==sha256Json(preimage)) throw new TypeError("V0140 dependency binding_hash mismatch");
  return binding;
}

export function joinDurableDependency(record:JsonObject, receiving_domain_ref:string, active_mount_set_hash:string):JsonObject {
  exactFields(record,durableFields,"durable dependency record");
  return verifyDependencyBinding({...record,receiving_domain_ref,active_mount_set_hash});
}

export async function resolveReceivingDeclaration(domain:string,declaration:JsonObject,verifyReceiving?:VerifyReceivingDependency):Promise<JsonObject>{
  if(!verifyReceiving) throw new P2StableError("P2_PROVIDER_BINDING_NOT_VERIFIED","independent receiving P1 Owner dependency resolver required");
  const resolved=object(await verifyReceiving(domain,declaration),"verified receiving declaration");
  for(const key of ["exact_owner_capability_ref","exact_receiving_operation_ref","exact_local_dependency_ref"] as const){
    if(exactRef(declaration[key],key)!==exactRef(resolved[key],key)) throw new TypeError("receiving declaration mismatch: "+key);
  }
  exactRef(resolved.exact_interface_ref,"exact_interface_ref");
  exactRef(resolved.exact_provider_operation_ref,"exact_provider_operation_ref");
  if(resolved.p1_dependency_interface_ref!==P1_DEPENDENCY_INTERFACE_REF) throw new TypeError("receiving P1 Interface mismatch");
  return resolved;
}

export function providerBindingForMount(activeSet:JsonObject,mount:JsonObject,domain:string,declared:JsonObject):JsonObject{
  if(activeSet.status!=="ACTIVE"||activeSet.receiving_domain_ref!==domain||mount.receiving_domain_ref!==domain||mount.status!=="INACTIVE") throw new TypeError("exact current ACTIVE set and retained mount required");
  const activeHash=digest(activeSet.mount_set_hash,"active_mount_set_hash");
  if(!Array.isArray(activeSet.members)||sha256Json({receiving_domain_ref:domain,members:activeSet.members})!==activeHash) throw new TypeError("active set hash mismatch");
  const verified=object(mount.verified_publication,"verified_publication");
  const publication=verifyPublication(verified.publication);
  if(verified.verified!==true||verified.publication_hash!==publication.publication_hash||verified.capability_contract_ref!==publication.capability_contract_ref||canonical(verified.q_interface_bindings)!==canonical(publication.q_interface_bindings)||mount.publication_hash!==publication.publication_hash) throw new TypeError("verified publication mismatch");
  const mountHash=digest(mount.mount_hash,"mount_hash");
  const members=activeSet.members.map(x=>object(x,"member")).filter(m=>m.mount_hash===mountHash&&m.provider_capability_contract_ref===publication.capability_contract_ref);
  if(members.length!==1) throw new TypeError("selected mount is not one exact active member");
  const resolver=object(mount.resolver_state,"resolver_state");
  exactFields(resolver,["publication_hash","implementation_artifact_ref","implementation_artifact_hash","entry_symbol_ref","local_material_binding_ref","binding_hash","verified"],"resolver_state");
  const {binding_hash,verified:checked,...resolverPreimage}=resolver;
  const implementationHash=digest(mount.implementation_binding_hash,"implementation_binding_hash");
  const artifact=object(publication.publication_artifact_binding,"publication_artifact_binding");
  if(checked!==true||resolver.publication_hash!==publication.publication_hash||resolver.implementation_artifact_ref!==artifact.artifact_ref||resolver.implementation_artifact_hash!==artifact.content_hash||resolver.entry_symbol_ref!==artifact.entry_symbol_ref||sha256Json(resolverPreimage)!==binding_hash||sha256Json(resolver)!==implementationHash||sha256Json({receiving_domain_ref:domain,publication_hash:publication.publication_hash,resolver_state_binding_hash:binding_hash,implementation_binding_hash:implementationHash,mount_policy:object(mount.mount_policy,"mount_policy")})!==mountHash) throw new TypeError("selected exact mount/resolver hash mismatch");
  const bindings=interfaceBindings(publication.q_interface_bindings,String(publication.capability_contract_ref)).filter(b=>b.interface_ref===declared.exact_interface_ref&&b.operation_ref===declared.exact_provider_operation_ref);
  if(bindings.length!==1) throw new TypeError("one exact authorized Interface/Operation required");
  return Object.freeze({publication_hash:publication.publication_hash,mount_hash:mountHash,exact_interface_ref:bindings[0]!.interface_ref,interface_binding_hash:sha256Json(bindings[0]),implementation_binding_hash:implementationHash});
}

export async function realize_dependency_internal(request:P2OperationRequest,verifyReceiving?:VerifyReceivingDependency):Promise<P2OperationResponse>{
  try {
    if(request.input.create_p1_dependency===true) throw new TypeError("P2 cannot create P1 dependency");
    const domain=exactRef(request.input.receiving_domain_ref,"receiving_domain_ref");
    const activeSet=object(request.input.active_mount_set,"active_mount_set");
    const mount=object(request.input.selected_mount,"selected_mount");
    const declared=await resolveReceivingDeclaration(domain,object(request.input.receiving_p1_binding,"receiving_p1_binding"),verifyReceiving);
    const verified_provider_binding=providerBindingForMount(activeSet,mount,domain,declared);
    const preimage=Object.freeze({receiving_domain_ref:domain,exact_owner_capability_ref:declared.exact_owner_capability_ref,exact_receiving_operation_ref:declared.exact_receiving_operation_ref,exact_local_dependency_ref:declared.exact_local_dependency_ref,active_mount_set_hash:activeSet.mount_set_hash,verified_provider_binding,p1_dependency_interface_ref:declared.p1_dependency_interface_ref});
    const binding=verifyDependencyBinding(Object.freeze({...preimage,binding_hash:sha256Json(preimage)}));
    return Object.freeze({outcome_type:"response",runtime_result:Object.freeze({result_kind:"P1_DEPENDENCY_REALIZATION_BINDING",dependency_realization_binding:binding}),trace_id:request.trace_id,request_id:request.request_id});
  } catch(cause) {
    throw new P2StableError("P2_PROVIDER_BINDING_NOT_VERIFIED","exact receiving P1 and active Provider binding rejected",{cause});
  }
}

export interface OwnerLocalDependencyBindingPersistencePort {
  persist_dependency_binding_record(input:Readonly<{receiving_domain_ref:string;exact_owner_capability_ref:string;exact_receiving_operation_ref:string;exact_local_dependency_ref:string;active_mount_set_hash:string;binding_hash:string;binding:JsonObject}>):Promise<void>;
  read_dependency_binding_record(input:Readonly<{receiving_domain_ref:string;exact_owner_capability_ref:string;exact_receiving_operation_ref:string;exact_local_dependency_ref:string;active_mount_set_hash:string}>):Promise<JsonObject|undefined>;
}

export async function persist_dependency_realization_with_owner(receiving_domain_ref:string,binding:JsonObject,persistence:OwnerLocalDependencyBindingPersistencePort):Promise<void>{
  const verified=verifyDependencyBinding(binding);
  if(verified.receiving_domain_ref!==receiving_domain_ref) throw new P2StableError("P2_INTEGRITY_BINDING_INVALID","dependency owner scope mismatch");
  const key=Object.freeze({receiving_domain_ref,exact_owner_capability_ref:String(verified.exact_owner_capability_ref),exact_receiving_operation_ref:String(verified.exact_receiving_operation_ref),exact_local_dependency_ref:String(verified.exact_local_dependency_ref),active_mount_set_hash:String(verified.active_mount_set_hash)});
  const record=Object.freeze(Object.fromEntries(durableFields.map(k=>[k,verified[k]])));
  await persistence.persist_dependency_binding_record(Object.freeze({...key,binding_hash:String(verified.binding_hash),binding:record}));
  const readback=await persistence.read_dependency_binding_record(key);
  if(readback===undefined||canonical(joinDurableDependency(readback,receiving_domain_ref,key.active_mount_set_hash))!==canonical(verified)) throw new P2StableError("P2_INTEGRITY_BINDING_INVALID","exact durable dependency readback failed");
}

// M04 registered Operation; owner-local Store and governance are composition
// dependencies. Resolve only the receiving P1 Owner's actual declared dependency.
async function dependencySnapshot(declared_dependency:ReceivingDependency,active_pointer:JsonObject,consume_edges:ResolvedBindings|undefined,governance:MountGovernance){
 const owner=governance.owner,domain=owner.receiving_domain_ref;
  if(!owner.dependencies.includes(declared_dependency))throw new TypeError("exact verified receiving Owner dependency required");
  if(consume_edges!==undefined){
   const edge=needCapabilityBinding(consume_edges,"consume_bindings",owner,declared_dependency.exact_local_dependency_ref);
   if(edge.target_slot_ref!==declared_dependency.receiving_slot_ref)throw new TypeError("M01 receiving Slot differs from declared dependency");
  }
  const current=await governance.store.read_active_mount_set_pointer({receiving_domain_ref:domain});
  if(!current||current.status!=="ACTIVE"||canonical(current)!==canonical(active_pointer))throw new TypeError("exact current active pointer required");
  const set=await recover_active_mount_set_with_owner(domain,governance.store);
  const members=Array.isArray(set.member_mounts)?set.member_mounts.map(m=>object(m,"retained mount")):[];
  const matches=members.filter(m=>object(m.verified_publication,"verified publication").capability_contract_ref===declared_dependency.provider_capability_contract_ref);
  if(matches.length!==1)throw new TypeError("exactly one active Provider member required");
  const mount=await readGovernedRetainedMount(governance,String(matches[0]!.mount_hash));
  const publication=verifyPublication(object(mount.verified_publication,"verified publication").publication);
  const interfaces=interfaceBindings(publication.q_interface_bindings,String(publication.capability_contract_ref)).filter(i=>i.interface_ref===declared_dependency.exact_provider_interface_ref);
  if(interfaces.length!==1)throw new TypeError("exact authorized Provider Interface required");
  const iface=interfaces[0]!;
  const receiving=Object.freeze({exact_owner_capability_ref:owner.exact_owner_capability_ref,exact_receiving_operation_ref:declared_dependency.exact_receiving_operation_ref,exact_local_dependency_ref:declared_dependency.exact_local_dependency_ref});
  const declared=Object.freeze({...receiving,exact_interface_ref:iface.interface_ref,exact_provider_operation_ref:iface.operation_ref,p1_dependency_interface_ref:declared_dependency.p1_dependency_interface_ref});
  return {set,mount,iface,receiving,declared};
}

export async function handler(declared_dependency:ReceivingDependency,active_pointer:JsonObject,consume_edges:ResolvedBindings,owner_governance:MountGovernance):Promise<Readonly<{result:JsonObject;execution_handoff:VerifiedReceivingP1ExecutionHandoff}>>{
 if(consume_edges===undefined)throw new TypeError("exact M01 consume bindings required");
 const owner=owner_governance.owner;
 const domain=owner.receiving_domain_ref;

 // Durable phase commits before the use/handoff phase; a later failure cannot
 // undo the immutable record. Re-read the current pointer and exact facts again.
 const committed=await withMountGovernance(owner_governance,async governance=>{
  const x=await dependencySnapshot(declared_dependency,active_pointer,consume_edges,governance);
  const response=await realize_dependency_internal(governedMountRequest({receiving_domain_ref:domain,active_mount_set:x.set,selected_mount:x.mount,receiving_p1_binding:x.receiving}),async()=>x.declared);
  const binding=verifyDependencyBinding(response.runtime_result.dependency_realization_binding);
  await persist_dependency_realization_with_owner(domain,binding,governance.store);
  return binding;
 });
 return withMountGovernance(owner_governance,async governance=>{
  const x=await dependencySnapshot(declared_dependency,active_pointer,consume_edges,governance);
  const {key,provider,execution_handoff}=await readDependencyUse(x,governance,committed);
  return Object.freeze({result:Object.freeze({provider_capability_contract_ref:declared_dependency.provider_capability_contract_ref,mount_hash:x.mount.mount_hash,active_mount_set_hash:key.active_mount_set_hash,verified_provider_binding:provider}),execution_handoff});
 });
}

// M04 restart/subsequent use: reuse exact durable readback and Operation-use projection.
async function readDependencyUse(x:Awaited<ReturnType<typeof dependencySnapshot>>,governance:MountGovernance,committed?:JsonObject){
 const domain=governance.owner.receiving_domain_ref;
  const key={receiving_domain_ref:domain,...x.receiving,active_mount_set_hash:digest(x.set.mount_set_hash,"active_mount_set_hash")};
  const readback=await governance.store.read_dependency_binding_record(key);
  if(readback===undefined)throw new TypeError("durable dependency readback required before operation use");
  const binding=joinDurableDependency(readback,domain,key.active_mount_set_hash);
  const provider=providerBindingForMount(x.set,x.mount,domain,x.declared);
  if((committed!==undefined&&canonical(binding)!==canonical(committed))||canonical(binding.verified_provider_binding)!==canonical(provider))throw new TypeError("current dependency/member evidence differs from durable commit");
  const use=Object.freeze({dependency_realization_binding_hash:binding.binding_hash,...x.receiving,active_mount_set_hash:key.active_mount_set_hash});
  const execution_handoff=verifyExecutionHandoff({exact_receiving_p1_operation:x.receiving.exact_receiving_operation_ref,verified_dependency_realization_binding:binding,verified_operation_use_binding:Object.freeze({...use,operation_use_binding_hash:sha256Json(use)}),active_mount_set:x.set,selected_active_mount:x.mount,exact_interface_binding:x.iface,exact_implementation_binding:x.mount.resolver_state});
 // Preserve the historical handoff guarantee: a recursively frozen, detached JSON snapshot.
 const freeze=(v:unknown):unknown=>{if(v!==null&&typeof v==="object"){for(const child of Object.values(v))freeze(child);Object.freeze(v);}return v;};
 return {key,provider,execution_handoff:freeze(JSON.parse(canonical(execution_handoff))) as VerifiedReceivingP1ExecutionHandoff};
}

// Internal read-only restart path (M04 restart_recovery / dependency_sequence_contract).
// The current pointer and immutable dependency are read, never persisted again.
export async function recover_dependency_with_owner(declared_dependency:ReceivingDependency,owner_governance:MountGovernance):Promise<VerifiedReceivingP1ExecutionHandoff>{
 return withMountGovernance(owner_governance,async governance=>{
  if(!governance.owner.dependencies.includes(declared_dependency))throw new TypeError("exact verified receiving Owner dependency required");
  const current=await governance.store.read_active_mount_set_pointer({receiving_domain_ref:governance.owner.receiving_domain_ref});
  if(!current||current.status!=="ACTIVE")throw new TypeError("exact current active pointer required");
  const x=await dependencySnapshot(declared_dependency,current,undefined,governance);
  return (await readDependencyUse(x,governance)).execution_handoff;
 });
}
