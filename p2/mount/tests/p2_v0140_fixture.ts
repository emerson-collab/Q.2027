// Independent test-only V0140 source and digest oracle. Not production Owner authority.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import type {JsonObject} from "../../shared/code/publication_wire.ts";
export const domain="Q.TEST_RECEIVER.CONTRACT.DOMAIN@V0100";
export const provider="Q.PROVIDER.CONTRACT.CAPABILITY.EXAMPLE@V0100";
export const p1Interface="Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/interfaces/dependency_invoke";
export const receiving=Object.freeze({exact_owner_capability_ref:"Q.TEST_RECEIVER.CONTRACT.CAPABILITY.EXAMPLE@V0100",exact_receiving_operation_ref:"Q.TEST_RECEIVER.CONTRACT.CAPABILITY.EXAMPLE@V0100#/operations/use_provider",exact_local_dependency_ref:"Q.TEST_RECEIVER.CONTRACT.CAPABILITY.EXAMPLE@V0100#/dependencies/provider"});
export function canonical(value:unknown):string{
  if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";
  if(value!==null&&typeof value==="object"){const o=value as JsonObject;return "{"+Object.keys(o).sort().map(k=>JSON.stringify(k)+":"+canonical(o[k])).join(",")+"}";}
  const s=JSON.stringify(value);if(s===undefined)throw Error("invalid test JSON");return s;
}
export const sha=(v:unknown)=>"sha256:"+createHash("sha256").update(canonical(v),"utf8").digest("hex");
export const rawSha=(v:Uint8Array)=>"sha256:"+createHash("sha256").update(v).digest("hex");
export const req=(input:JsonObject)=>({input,runtime_context:{},trace_id:"trace-p2",request_id:"request-p2"});
export function fixture(ref=provider,artifactOverride?:{artifact_ref:string;content_hash:string;entry_symbol_ref:string;provider_neutral_locator_binding:string}){
  const providerDomain="Q.TEST_PROVIDER.CONTRACT.DOMAIN@V0100";
  const interfaceBinding=Object.freeze({interface_ref:ref+"#/interfaces/run_invoke",operation_ref:ref+"#/operations/run",request_contract_ref:ref+"#/contracts/request",response_contract_ref:ref+"#/contracts/response",stable_error_contract_ref:ref+"#/contracts/stable_error",outcome_contract_ref:ref+"#/contracts/outcome"});
  const endpoint=Object.freeze({slot_ref:ref+"#/slots/publication",direction:"OUTPUT",value_type:"CapabilityPublicationBinding"});
  const contracts=[interfaceBinding.request_contract_ref,interfaceBinding.response_contract_ref,interfaceBinding.stable_error_contract_ref,interfaceBinding.outcome_contract_ref];
  const original={test_only:true,interfaces:[interfaceBinding],operations:[{operation_ref:interfaceBinding.operation_ref}],contracts};
  const bytes=Buffer.from(canonical(original));
  const authority=Object.freeze({owner_ref:providerDomain+"#/owner",static_extraction_authority_ref:ref+"#/test_static_extraction",source_integrity_ref:ref+"#/test_source_integrity"});
  const capabilityBinding={capability_contract_ref:ref,capability_contract_content_hash:rawSha(bytes)};
  const source=Object.freeze({provider_domain_ref:providerDomain,...capabilityBinding,q_interface_bindings:[interfaceBinding],provider_endpoint_projection:[endpoint],authorized_surface_binding:authority});
  const artifactBytes=Buffer.from("export const entry = {};\n");
  const artifact=Object.freeze(artifactOverride??{artifact_ref:"Q.CAPABILITY_PACKAGE.TEST.EXAMPLE@V0100#/implementation_material",content_hash:rawSha(artifactBytes),entry_symbol_ref:"entry/example.ts#entry",provider_neutral_locator_binding:providerDomain+"#/locator"});
  const preimage={...source,publication_ref:ref+"#/test_publication",publication_artifact_binding:artifact};
  const publication=Object.freeze({...preimage,publication_hash:sha(preimage)});
  const verifySource=async(a:unknown,c:unknown)=>{
    assert.deepEqual(a,authority);
    const selector=c as JsonObject;assert.equal(selector.capability_contract_ref,ref);assert.equal(selector.capability_contract_content_hash,rawSha(bytes));
    return structuredClone(source);
  };
  const verifyArtifact=async(a:JsonObject)=>{assert.deepEqual(a,artifact);if(!artifactOverride)assert.equal(a.content_hash,rawSha(artifactBytes));};
  const publication_verification={
    verifySource,
    async readVerifiedCommittedBytes(p:JsonObject){assert.deepEqual(p,publication);return Buffer.from(canonical(publication));},
    async verifyAndResolveArtifact(p:JsonObject){await verifyArtifact(p.publication_artifact_binding as JsonObject);return "local:mounted-provider:example";},
    async verifyMountPolicy(p:JsonObject,d:unknown,policy:unknown){assert.deepEqual(p,publication);assert.equal(typeof d,"string");assert.ok(policy!==null&&typeof policy==="object");}
  };
  return {source,authority,capabilityBinding,interfaceBinding,artifact,publication,verifySource,verifyArtifact,publication_verification,verification:{},owner_governance:"isolated unit test"};
}
export function receivingVerifier(expected:JsonObject,ref=provider){
  const b=fixture(ref).interfaceBinding;
  return async(d:string,actual:JsonObject)=>{assert.ok(d.length);assert.deepEqual(actual,expected);return {...expected,exact_interface_ref:b.interface_ref,exact_provider_operation_ref:b.operation_ref,p1_dependency_interface_ref:p1Interface};};
}
export function mountFixture(d=domain,ref=provider,policy:JsonObject={},artifactOverride?:Parameters<typeof fixture>[1]){
  const f=fixture(ref,artifactOverride),p=f.publication,a=f.artifact;
  const preimage={publication_hash:p.publication_hash,implementation_artifact_ref:a.artifact_ref,implementation_artifact_hash:a.content_hash,entry_symbol_ref:a.entry_symbol_ref,local_material_binding_ref:"local:mounted-provider:example"};
  const resolver_state={...preimage,binding_hash:sha(preimage),verified:true};
  const verified_publication={publication:p,capability_contract_ref:ref,capability_contract_hash:p.capability_contract_content_hash,q_interface_bindings:p.q_interface_bindings,publication_hash:p.publication_hash,resolver_state,verified:true};
  const m={receiving_domain_ref:d,publication_hash:p.publication_hash,resolver_state_binding_hash:resolver_state.binding_hash,implementation_binding_hash:sha(resolver_state),mount_policy:policy};
  const {resolver_state_binding_hash:_,...stored}=m;
  const mount={...stored,verified_publication,resolver_state,mount_hash:sha(m),status:"INACTIVE",active_pointer_owned:false};
  const members=[{provider_capability_contract_ref:ref,mount_hash:mount.mount_hash}];
  const set={receiving_domain_ref:d,members,mount_set_hash:sha({receiving_domain_ref:d,members}),status:"ACTIVE",member_mounts:[mount]};
  return {mount,set,...f};
}
export function dependencyFixture(d=domain,declared=receiving,ref=provider,artifactOverride?:Parameters<typeof fixture>[1]){
  const f=mountFixture(d,ref,{},artifactOverride),m=f.mount;
  const input={receiving_domain_ref:d,active_mount_set:f.set,selected_mount:m,receiving_p1_binding:declared};
  const preimage={receiving_domain_ref:d,...declared,active_mount_set_hash:f.set.mount_set_hash,verified_provider_binding:{publication_hash:m.publication_hash,mount_hash:m.mount_hash,exact_interface_ref:f.interfaceBinding.interface_ref,interface_binding_hash:sha(f.interfaceBinding),implementation_binding_hash:m.implementation_binding_hash},p1_dependency_interface_ref:p1Interface};
  const binding={...preimage,binding_hash:sha(preimage)};
  return {...f,input,binding,verifyReceiving:receivingVerifier(declared,ref)};
}

export function handoffFixture(artifactOverride?:Parameters<typeof fixture>[1]){
 const f=dependencyFixture(domain,receiving,provider,artifactOverride);
 const use={dependency_realization_binding_hash:f.binding.binding_hash,...receiving,active_mount_set_hash:f.set.mount_set_hash};
 const handoff={exact_receiving_p1_operation:receiving.exact_receiving_operation_ref,verified_dependency_realization_binding:f.binding,verified_operation_use_binding:{...use,operation_use_binding_hash:sha(use)},active_mount_set:f.set,selected_active_mount:f.mount,exact_interface_binding:f.interfaceBinding,exact_implementation_binding:f.mount.resolver_state};
 return {...f,handoff};
}

// Revision d5f658eb lists the pre-V0155 layout. Check every declared
// member against its V0155 location without searching for a fallback.
export function skeletonPaths(paths: string[]): string[] {
  const testPaths: Record<string,string> = {
    "tests/l3/p2/rule_traceability_review.test.ts":"p2/tests/rule_traceability_review.test.ts",
    "tests/p2/mount/support/fixture.ts":"p2/mount/tests/fixture.ts",
    "tests/p2/mount/capability_endpoints.test.ts":"p2/mount_slot_binding/tests/capability_endpoints.test.ts",
    "tests/p2/mount/mount_structure.test.ts":"p2/mount_slot_binding/tests/mount_structure.test.ts",
    "tests/p2/mount/data_wire_format.test.ts":"p2/data_declaration_and_generation/tests/data_wire_format.test.ts",
    "tests/p2/mount/registered_source_inventory.test.ts":"p2/data_declaration_and_generation/tests/registered_source_inventory.test.ts",
    "tests/p2/mount/mounted_capability_delivery.test.ts":"p2/data_reception_and_access/tests/mounted_capability_delivery.test.ts",
  };
  const projected = paths.map(path => testPaths[path] ?? path
    .replace(/^spec\/p2\/mount\//,"p2/mount/spec/")
    .replace(/^src\/(p2\/.+)\/([^/]+)$/,"$1/code/$2")
    .replace(/^tests\/p2\/mount\//,"p2/mount/tests/"));
  assert.equal(new Set(projected).size, paths.length);
  return projected;
}
