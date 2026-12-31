import {P0_CONTRACT_REF} from "#q/p0/runtime_contract";
import {canonical,sha256Json,object,exactFields,exactRef,text,interfaceBindings,verifyPublication} from "../../shared/code/publication_wire.ts";
import {verifyDependencyBinding,providerBindingForMount} from "../realize_dependency/code/handler.ts";
// Compatibility-only entrypoint. V0140 M04 pre_execution_handoff_contract
// forbids P2 invoking P0 directly, even from a valid ACTIVE mount.
export type JsonObject=Readonly<Record<string,unknown>>;
export interface P2OperationRequest{readonly input:JsonObject;readonly runtime_context:JsonObject;readonly trace_id:string;readonly request_id:string;}
export interface P2OperationResponse{readonly outcome_type:"response";readonly runtime_result:JsonObject;readonly trace_id:string;readonly request_id:string;}
export class P2StableError extends Error{readonly code:string;constructor(code:string,message:string){super(message);this.name="P2StableError";this.code=code;}}
export const STAGE_CONTRACT_REF="Q.SS.STD.P2.CONTRACT.CROSS_DOMAIN_REALIZATION@V0140" as const;
export const ROLE="consumer" as const;
export const CAPABILITY_ID="external_capability_mounting" as const;
// Historical compatibility symbol, not a V0140 Operation registration.
export const OPERATION_ID="execute_mounted_capability" as const;
export interface MountedCapabilityExecutionDependencies{invoke_local_p0(input:Readonly<{exact_interface_binding:JsonObject;implementation_binding:JsonObject;operation_input:unknown;runtime_context:JsonObject;trace_id:string;request_id:string}>):Promise<unknown>;}

export async function handler(_request:P2OperationRequest,_dependencies:MountedCapabilityExecutionDependencies):Promise<P2OperationResponse>{
 throw new P2StableError("P2_RECEIVING_P1_HANDOFF_REQUIRED","direct mounted execution forbidden: receiving P1 requires verified dependency and Operation-use handoff");
}

// M04 internal handoff projection: only the existing owner-local recovery path
// may establish the current pointer and durable readback. Structural/hash
// verification here alone is NOT an authority or permission to execute.
export type VerifiedReceivingP1ExecutionHandoff=Readonly<{
 exact_receiving_p1_operation:string;
 verified_dependency_realization_binding:JsonObject;
 verified_operation_use_binding:JsonObject;
 active_mount_set:JsonObject;
 selected_active_mount:JsonObject;
 exact_interface_binding:JsonObject;
 exact_implementation_binding:JsonObject;
}>;
const handoffFields=["exact_receiving_p1_operation","verified_dependency_realization_binding","verified_operation_use_binding","active_mount_set","selected_active_mount","exact_interface_binding","exact_implementation_binding"] as const;
export function verifyExecutionHandoff(value:unknown):VerifiedReceivingP1ExecutionHandoff{
 const h=object(value,"execution_handoff");
 exactFields(h,handoffFields,"execution_handoff");
 const dep=verifyDependencyBinding(h.verified_dependency_realization_binding);
 const use=object(h.verified_operation_use_binding,"verified_operation_use_binding");
 const operation=exactRef(h.exact_receiving_p1_operation,"exact_receiving_p1_operation");
 if(operation!==dep.exact_receiving_operation_ref)throw new TypeError("receiving Operation mismatch");
 const usePreimage={dependency_realization_binding_hash:dep.binding_hash,exact_owner_capability_ref:dep.exact_owner_capability_ref,exact_receiving_operation_ref:dep.exact_receiving_operation_ref,exact_local_dependency_ref:dep.exact_local_dependency_ref,active_mount_set_hash:dep.active_mount_set_hash};
 if(canonical(use)!==canonical({...usePreimage,operation_use_binding_hash:sha256Json(usePreimage)}))throw new TypeError("Operation-use hash or exact key mismatch");
 const set=object(h.active_mount_set,"active_mount_set"),mount=object(h.selected_active_mount,"selected_active_mount");
 if(set.mount_set_hash!==dep.active_mount_set_hash||set.receiving_domain_ref!==dep.receiving_domain_ref)throw new TypeError("active set/dependency mismatch");
 const matches=Array.isArray(set.member_mounts)?set.member_mounts.filter(m=>object(m,"member mount").mount_hash===mount.mount_hash):[];
 if(matches.length!==1||canonical(matches[0])!==canonical(mount))throw new TypeError("selected mount does not match exact retained member");
 const verified=object(mount.verified_publication,"verified_publication");
 const publication=verifyPublication(verified.publication);
 const iface=object(h.exact_interface_binding,"exact_interface_binding");
 const refs=interfaceBindings(publication.q_interface_bindings,String(publication.capability_contract_ref)).filter(i=>i.interface_ref===iface.interface_ref);
 if(refs.length!==1||canonical(refs[0])!==canonical(iface))throw new TypeError("exact Interface differs from authorized publication");
 const expected=providerBindingForMount(set,mount,String(dep.receiving_domain_ref),{exact_interface_ref:iface.interface_ref,exact_provider_operation_ref:iface.operation_ref});
 if(canonical(expected)!==canonical(dep.verified_provider_binding)||canonical(h.exact_implementation_binding)!==canonical(mount.resolver_state))throw new TypeError("handoff Provider or implementation binding mismatch");
 return h as unknown as VerifiedReceivingP1ExecutionHandoff;
}
// Internal read dependency must independently obtain verified receiving P1
// and local P0 execution facts for this exact invocation. This is not a new
// Q Interface and cannot be populated from caller/provider receipt fields.
export type ReadVerifiedExecutionFacts=(handoff:VerifiedReceivingP1ExecutionHandoff,scope:Readonly<{trace_id:string;request_id:string}>)=>Promise<Readonly<{
 handoff:VerifiedReceivingP1ExecutionHandoff;
 exact_receiving_operation_ref:string;
 operation_id:string;
 runtime_contract_ref:string;
 trace_id:string;
 request_id:string;
 outcome_type:string;
 runtime_result:unknown;
 second_runtime_used:boolean;
}>>;
export async function issue_mounted_execution_receipt(handoff:VerifiedReceivingP1ExecutionHandoff,scope:Readonly<{trace_id:string;request_id:string}>,readFacts?:ReadVerifiedExecutionFacts):Promise<JsonObject>{
 if(!readFacts)throw new P2StableError("P2_EXECUTION_FACTS_NOT_VERIFIED","independent receiving P1 and local P0 response facts required");
 // Capture the exact execution-time projection. Never resolve a later pointer
 // to substitute the member that actually executed.
 const freeze=(v:unknown):unknown=>{if(v!==null&&typeof v==="object"){for(const child of Object.values(v))freeze(child);Object.freeze(v);}return v;};
 const h=verifyExecutionHandoff(freeze(JSON.parse(canonical(handoff))));
 const trace_id=text(scope.trace_id,"trace_id"),request_id=text(scope.request_id,"request_id");
 const facts=await readFacts(h,{trace_id,request_id});
 if(canonical(facts.handoff)!==canonical(h)||facts.exact_receiving_operation_ref!==h.exact_receiving_p1_operation||facts.runtime_contract_ref!==P0_CONTRACT_REF||facts.trace_id!==trace_id||facts.request_id!==request_id||facts.outcome_type!=="response"||facts.second_runtime_used!==false)throw new P2StableError("P2_EXECUTION_FACTS_NOT_VERIFIED","execution facts do not match the exact handoff and response scope");
 const dep=h.verified_dependency_realization_binding,use=h.verified_operation_use_binding;
 const receipt_payload=Object.freeze({
 stage_contract_ref:STAGE_CONTRACT_REF,role:ROLE,capability_id:CAPABILITY_ID,operation_id:text(facts.operation_id,"verified receiving Operation ID"),
 active_mount_set_hash:h.active_mount_set.mount_set_hash,active_mount_hash:h.selected_active_mount.mount_hash,
 exact_interface_ref:h.exact_interface_binding.interface_ref,interface_binding_hash:sha256Json(h.exact_interface_binding),
 implementation_binding_hash:sha256Json(h.exact_implementation_binding),runtime_contract_ref:P0_CONTRACT_REF,
 trace_id,request_id,outcome_type:"response",runtime_result_hash:sha256Json(facts.runtime_result),second_runtime_used:false,
 dependency_realization_binding_hash:dep.binding_hash,operation_use_binding_hash:use.operation_use_binding_hash});
 const receipt_hash=sha256Json(receipt_payload);
 return Object.freeze({receipt_ref:"urn:q:p2:execution-receipt:"+receipt_hash.slice(7),receipt_hash,receipt_payload});
}
