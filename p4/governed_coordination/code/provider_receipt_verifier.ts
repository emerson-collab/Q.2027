import { P3_CONTRACT_HASH,P3_CONTRACT_REF,P4Fault,canonicalJcs,sha256Jcs,type JsonObject } from "./stage_extension_contract.ts";
import type { P3Result,EvolutionReceipt } from "../../../p3/governed_evolution/code/stage_extension_contract.ts";
import type { P3CoordinationCall } from "../../../p3/governed_evolution/code/coordination_port_contract.ts";
import type { P3CoordinationPortClient } from "./coordination_port_client.ts";

/** Internal binding-reader dependency: only the independently authenticated
 * P3 provider connection may supply its verified registered source identity
 * and the owning subject of the persisted receipt. No new wire fields. */
export type ProviderReceiptAuthority = (receipt:Readonly<{receipt_ref:string;receipt_hash:string;subject_ref:string}>)=>Promise<Readonly<{provider_contract_ref:string;provider_contract_hash:string;subject_ref:string;receipt_ref:string;receipt_hash:string}>|null>;
export interface VerifiedProviderReceipt{readonly provider_contract_ref:string;readonly provider_contract_hash:string;readonly provider_receipt_ref:string;readonly provider_receipt_hash:string;readonly canonical_request_hash:string;readonly trace_id:string;readonly request_id:string;readonly subject_ref:string;}
const invalid=(message:string):never=>{throw new P4Fault("P4_PROVIDER_RECEIPT_INVALID",message);};
function checkedReceipt(value:unknown):EvolutionReceipt {
 if(!value||typeof value!=="object"||Array.isArray(value))return invalid("missing actual persisted provider receipt");
 const r=structuredClone(value) as EvolutionReceipt;
 const keys=["receipt_ref","receipt_hash","trace_id","request_id","canonical_request_hash","evolution_case_ref","evidence_refs","predicted_impact_graph_ref","verified_impact_graph_ref","domain_state_ref","domain_state_hash","component_owner_receipt_refs","trial_pointer_ref","evaluation_ref","previous_receipt_ref","stable_error_code"];
 if(Object.keys(r).length!==keys.length||!keys.every(k=>Object.hasOwn(r,k)))return invalid("provider receipt shape mismatch");
 const {receipt_ref,receipt_hash,...body}=r;
 if(!/^sha256:[0-9a-f]{64}$/.test(receipt_hash)||sha256Jcs(body as JsonObject)!==receipt_hash||receipt_ref!=="p3:receipt:"+receipt_hash.slice(7,31))return invalid("provider receipt bytes/hash/ref mismatch");
 if(r.stable_error_code!==null||!/^sha256:[0-9a-f]{64}$/.test(r.canonical_request_hash)||!/^sha256:[0-9a-f]{64}$/.test(r.domain_state_hash)||!r.domain_state_ref||!r.evolution_case_ref)return invalid("provider receipt does not prove successful domain mutation");
 return r;
}
export async function verifyProviderResult(result:P3Result,call:P3CoordinationCall,subjectRef:string,client:P3CoordinationPortClient,readAuthority?:ProviderReceiptAuthority):Promise<VerifiedProviderReceipt>{
 if(result.trace_id!==call.trace_id||result.request_id!==call.request_id) return invalid("provider trace/request mismatch");
 if(result.outcome_type==="StableError")throw new P4Fault("P4_RECOVERY_REQUIRED",result.stable_error.message,result.stable_error.retriable);
 if(!readAuthority)return invalid("independent authenticated provider source and subject reader required");
 const read=call.method==="read_receipt";
 const r=checkedReceipt(read?result.runtime_result.receipt:result.execution_receipt);
 const expectedRef=read?call.input.receipt_ref:result.runtime_result.receipt_ref;
 if(expectedRef!==r.receipt_ref|| (read&&result.runtime_result.receipt_hash!==r.receipt_hash))return invalid("receipt reference mismatch");
 if(!read&&(r.trace_id!==call.trace_id||r.request_id!==call.request_id||r.canonical_request_hash!==sha256Jcs(call.input)))return invalid("actual receipt does not bind exact port request");
 const actualProof=await readAuthority({receipt_ref:r.receipt_ref,receipt_hash:r.receipt_hash,subject_ref:subjectRef});
 const proof=actualProof&&Object.freeze({...actualProof});
 if(!proof||proof.provider_contract_ref!==P3_CONTRACT_REF||proof.provider_contract_hash!==P3_CONTRACT_HASH||proof.subject_ref!==subjectRef||proof.receipt_ref!==r.receipt_ref||proof.receipt_hash!==r.receipt_hash)return invalid("provider source or subject binding not verified");
 if(!read){
  const saved=await client.read_receipt({method:"read_receipt",input:{domain_ref:subjectRef,receipt_ref:r.receipt_ref,trace_id:call.trace_id,request_id:call.request_id},context:{},trace_id:call.trace_id,request_id:call.request_id});
  if(saved.outcome_type!=="Response"||saved.trace_id!==call.trace_id||saved.request_id!==call.request_id||saved.runtime_result.receipt_hash!==r.receipt_hash||canonicalJcs(checkedReceipt(saved.runtime_result.receipt) as unknown as JsonObject)!==canonicalJcs(r as unknown as JsonObject))return invalid("independent persisted provider readback mismatch");
 }
 return Object.freeze({provider_contract_ref:proof.provider_contract_ref,provider_contract_hash:proof.provider_contract_hash,provider_receipt_ref:r.receipt_ref,provider_receipt_hash:r.receipt_hash,canonical_request_hash:r.canonical_request_hash,trace_id:r.trace_id,request_id:r.request_id,subject_ref:proof.subject_ref});
}
