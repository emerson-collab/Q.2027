import { expected_source } from "../../../data_declaration_and_generation/code/publication.ts";
import { received_publication } from "../../../unified_bidirectional_exchange/code/functions.ts";
import type {ProviderStaticHandoff} from "../../../../p1/runtime/code/stage_extension_contract.ts";
import { create_mount_internal,persist_created_mount_with_owner,receivingMountPolicy,withMountGovernance,governedMountRequest,type MountGovernance } from "../../code/capability_mounts.ts";
import { canonical, sha256Json, object, text, verifyPublication, assertPublicationSource, type VerifyProviderSource } from "../../../shared/code/publication_wire.ts";
export type JsonObject=Readonly<Record<string,unknown>>;
export interface P2OperationRequest{readonly input:JsonObject;readonly runtime_context:JsonObject;readonly trace_id:string;readonly request_id:string;}
export interface P2OperationResponse{readonly outcome_type:"response";readonly runtime_result:JsonObject;readonly trace_id:string;readonly request_id:string;}
export class P2StableError extends Error{readonly code:string;constructor(code:string,message:string,options?:ErrorOptions){super(message,options);this.name="P2StableError";this.code=code;}}
export const STAGE_CONTRACT_REF="Q.SS.STD.P2.CONTRACT.CROSS_DOMAIN_REALIZATION@V0140" as const;
export const ROLE="consumer" as const;
export const CAPABILITY_ID="external_capability_mounting" as const;
export const OPERATION_ID="consume_publication" as const;

// Internal dependencies of the existing M04 verifier. They must resolve the
// authenticated owner source, M03 committed record and actual installed bytes;
// transport input cannot supply its own verification or grant mount authority.
export interface PublicationVerificationDependencies {
  readonly verifySource: VerifyProviderSource;
  readonly readVerifiedCommittedBytes: (publication: JsonObject) => Promise<Uint8Array>;
  readonly verifyAndResolveArtifact: (publication: JsonObject, ownerGovernance: unknown) => Promise<string>;
  readonly verifyMountPolicy: (publication: JsonObject, receivingDomain: unknown, policy: unknown, ownerGovernance: unknown) => Promise<void>;
}

export async function verify_publication_internal(request:P2OperationRequest,dependencies?:PublicationVerificationDependencies):Promise<P2OperationResponse>{
  if(!dependencies) throw new P2StableError("P2_PUBLICATION_NOT_VERIFIED","independent Provider commit, source, artifact and receiving Owner policy verifiers required");
  try {
    const publication=verifyPublication(request.input.publication);
    const bytes=await dependencies.readVerifiedCommittedBytes(publication);
    const decoded=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes);
    if(decoded!==canonical(publication)) throw new TypeError("committed publication is not exact canonical wire bytes");
    assertPublicationSource(publication,await dependencies.verifySource(publication.authorized_surface_binding,publication));
    const artifact=object(publication.publication_artifact_binding,"publication_artifact_binding");
    const local_material_binding_ref=text(await dependencies.verifyAndResolveArtifact(publication,request.input.owner_governance),"local_material_binding_ref");
    await dependencies.verifyMountPolicy(publication,request.input.receiving_domain_ref,request.input.mount_policy,request.input.owner_governance);
    const payload=Object.freeze({publication_hash:publication.publication_hash,implementation_artifact_ref:artifact.artifact_ref,implementation_artifact_hash:artifact.content_hash,entry_symbol_ref:artifact.entry_symbol_ref,local_material_binding_ref});
    const resolver_state=Object.freeze({...payload,binding_hash:sha256Json(payload),verified:true});
    const verified_publication=Object.freeze({publication,capability_contract_ref:publication.capability_contract_ref,capability_contract_hash:publication.capability_contract_content_hash,q_interface_bindings:publication.q_interface_bindings,publication_hash:publication.publication_hash,resolver_state,verified:true});
    return Object.freeze({outcome_type:"response" as const,runtime_result:Object.freeze({result_kind:"VERIFIED_PUBLICATION",verified_publication}),trace_id:request.trace_id,request_id:request.request_id});
  }catch(cause){
    throw new P2StableError("P2_PUBLICATION_NOT_VERIFIED","exact publication, authority, material or Owner policy verification failed",{cause});
  }
}

// Exact registered M04 Operation parameters are the M03 received token and
// receiving Owner governance. The remaining members are internal composition
// dependencies: independently authenticated Provider extraction and retrieval.
export type PublicationMountGovernance=MountGovernance & Readonly<{
 provider_source:ProviderStaticHandoff;
 verifyAndResolveArtifact:PublicationVerificationDependencies["verifyAndResolveArtifact"];
}>;
export async function handler(publication:unknown,owner_governance:PublicationMountGovernance):Promise<JsonObject>{
 const context={module:"data_reception_and_access",operation:"consume_publication"} as const;
 const record=received_publication(publication,context);
 const {publication_artifact_binding,...source}=expected_source(owner_governance.provider_source);
 const mount_policy=receivingMountPolicy(owner_governance);
 const receiving_domain_ref=owner_governance.owner.receiving_domain_ref;
 if(canonical(record.publication_artifact_binding)!==canonical(publication_artifact_binding)||
 !owner_governance.owner.mount_policy.allowed_provider_capability_refs.includes(record.capability_contract_ref))throw new P2StableError("P2_PUBLICATION_NOT_VERIFIED","publication artifact or receiving Owner policy mismatch");
 return withMountGovernance(owner_governance,async governance=>{
  const verified=await verify_publication_internal(governedMountRequest({publication:record,receiving_domain_ref,mount_policy,owner_governance:governance.owner}),{
   async verifySource(){return source;},
   async readVerifiedCommittedBytes(){return Buffer.from(canonical(record),"utf8");},
   verifyAndResolveArtifact:owner_governance.verifyAndResolveArtifact,
   async verifyMountPolicy(_p,domain,policy,owner){
    if(domain!==receiving_domain_ref||owner!==governance.owner||canonical(policy)!==canonical(mount_policy))throw new TypeError("exact receiving Owner policy mismatch");
   }
  });
  const created=await create_mount_internal(governedMountRequest({verified_publication:verified.runtime_result.verified_publication,receiving_domain_ref,mount_policy}));
  const mount=object(created.runtime_result.mount,"inactive mount");
  await persist_created_mount_with_owner(mount,governance.store);
  // Exact retained readback is also checked against actual installed bytes
  // by the existing receiving-owner Store, before the transaction commits.
  await governance.store.reverify_implementation_material({receiving_domain_ref,mount_hash:String(mount.mount_hash),implementation_binding_hash:String(mount.implementation_binding_hash),resolver_state:object(mount.resolver_state,"resolver_state")});
  return mount;
 });
}
