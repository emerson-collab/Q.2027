import { canonical, sha256Json, object, sourceProjection, buildPublication, verifyPublication, assertPublicationSource, artifactBinding, type VerifyProviderSource } from "../../../shared/code/publication_wire.ts";
export type JsonObject=Readonly<Record<string,unknown>>;
export interface P2OperationRequest{readonly input:JsonObject;readonly runtime_context:JsonObject;readonly trace_id:string;readonly request_id:string;}
export interface P2OperationResponse{readonly outcome_type:"response";readonly runtime_result:JsonObject;readonly trace_id:string;readonly request_id:string;}
export class P2StableError extends Error{readonly code:string;constructor(code:string,message:string,options?:ErrorOptions){super(message,options);this.name="P2StableError";this.code=code;}}
export const STAGE_CONTRACT_REF="Q.SS.STD.P2.CONTRACT.CROSS_DOMAIN_REALIZATION@V0140" as const;
export const ROLE="provider" as const;
export const CAPABILITY_ID="capability_publishing" as const;
export const OPERATION_ID="publish_capability" as const;

export interface OwnerLocalPublicationPersistencePort{
  persist_publication_record(input:Readonly<{capability_contract_ref:string;publication_hash:string;publication:JsonObject}>):Promise<void>;
  read_publication_record(input:Readonly<{capability_contract_ref:string;publication_hash:string}>):Promise<JsonObject|undefined>;
}

// Internal implementation dependency for the already-declared M02 verification.
// The implementation must verify the original executable and its durable readback
// via the governed locator; a caller-supplied "immutable" flag is not evidence.
export type VerifyPublishedArtifact = (binding: JsonObject, publication: JsonObject) => Promise<void>;

export async function persist_published_capability_with_owner(publication:JsonObject,persistence:OwnerLocalPublicationPersistencePort):Promise<void>{
  try {
    const record=verifyPublication(publication);
    const key=Object.freeze({capability_contract_ref:String(record.capability_contract_ref),publication_hash:String(record.publication_hash)});
    await persistence.persist_publication_record(Object.freeze({...key,publication:record}));
    const readback=await persistence.read_publication_record(key);
    if(readback===undefined||canonical(verifyPublication(readback))!==canonical(record)) throw new TypeError("exact durable publication readback mismatch");
  } catch(cause) {
    throw new P2StableError("P2_INTEGRITY_BINDING_INVALID","publication write/readback rejected",{cause});
  }
}

export async function publish_material_set_internal(request:P2OperationRequest,persistence:OwnerLocalPublicationPersistencePort,verifySource?:VerifyProviderSource,verifyArtifact?:VerifyPublishedArtifact):Promise<P2OperationResponse>{
  if(!verifySource||!verifyArtifact) throw new P2StableError("P2_PUBLICATION_NOT_VERIFIED","independent P1 Owner source and durable artifact verifiers required");
  let publication:JsonObject;
  try {
    const material=object(request.input.material_set,"material_set");
    const {material_set_hash,publication_eligible,provider_business_runtime_used,materials,provider_lineage,dependency_closure,...source}=material;
    if(publication_eligible!==true||provider_business_runtime_used!==false||!Array.isArray(materials)||!materials.length||!Array.isArray(provider_lineage)||!provider_lineage.length||!Array.isArray(dependency_closure)||sha256Json({...source,materials,provider_lineage,dependency_closure})!==material_set_hash) throw new TypeError("material set exact hash or eligibility mismatch");
    const verifiedSource=sourceProjection(await verifySource(request.input.authority,request.input.capability_binding),false);
    const artifact=artifactBinding(request.input.publication_artifact_binding);
    publication=buildPublication({...sourceProjection(source),publication_ref:request.input.publication_ref,publication_artifact_binding:artifact});
    assertPublicationSource(publication,verifiedSource);
    await verifyArtifact(artifact,publication);
  }catch(cause){
    throw new P2StableError("P2_PUBLICATION_NOT_VERIFIED","source, material or publication integrity rejected",{cause});
  }
  await persist_published_capability_with_owner(publication,persistence);
  return Object.freeze({outcome_type:"response" as const,runtime_result:Object.freeze({result_kind:"IMMUTABLE_PUBLICATION",publication}),trace_id:request.trace_id,request_id:request.request_id});
}

// The registered V0140 public Operation consumes the M01 capability binding.
export { publish_capability as handler } from "../../code/publication.ts";
