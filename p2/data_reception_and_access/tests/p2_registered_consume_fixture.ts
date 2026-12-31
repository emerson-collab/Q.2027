// Test-only evidence from actual P1 verification, M01/M02 publication and M03 receipt.
// No caller-supplied Owner verification flag or fabricated M03 token.
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync} from "node:crypto";
import {C,I,O,source_view,project,extraction,obligations} from "../../../p1/runtime/tests/fixtures.ts";
import {resolve_receiving_owner,resolve_extraction_profile,resolve_dependency_closure,derive_public_surface_closure,project_static_artifacts,register_and_handoff_static_projection,BusinessStaticRegistry} from "../../../p1/runtime/code/stage_extension_contract.ts";
import {exactM06} from "../../mount/tests/fixture.ts";
import {handler as resolveMountSlots} from "../../mount_slot_binding/resolve_mount_slots/code/handler.ts";
import {project_capability_endpoints} from "../../mount_slot_binding/code/capability_endpoints.ts";
import {handler as publishRegistered} from "../../data_declaration_and_generation/publish_capability/code/handler.ts";
import {decode_publication,serve_committed_publication} from "../../data_declaration_and_generation/code/publication.ts";
import {handler as exchangeRegistered} from "../../unified_bidirectional_exchange/exchange_data/code/handler.ts";
import {canonical,sha256Json,object,type JsonObject} from "../../shared/code/publication_wire.ts";
import {IMPLEMENTATION_MATERIAL_REPRESENTATION_ID,readAndVerifyInstalledImplementationMaterial,type LocalImplementationMaterialReadPort} from "../code/implementation_material_runtime.ts";
import type {PublicationMountGovernance} from "../consume_publication/code/handler.ts";

import {P1_DEPENDENCY_INTERFACE_REF} from "../realize_dependency/code/handler.ts";

export function registeredReceivingOwner(domain:string,withDependency=false){
 const providerContractRef="Q.PROVIDER.CONTRACT.CAPABILITY.EXAMPLE@V0100";
 const interfaceRef=providerContractRef+"#/interfaces/run_invoke";
 const receivingEndpoint={slot_ref:C+"#/slots/provider",direction:"INPUT",value_type:"ActiveMountMemberBinding"};
 const baseView=source_view();
 const op={...baseView.operations[0]!,semantic_members:[...baseView.operations[0]!.semantic_members,C+"#/operation_uses/local"]};
 const dependencyView={...baseView,operations:[op]};
 const receivingView=withDependency?{...dependencyView,operations:[{...op,enforcement_bindings:obligations(dependencyView).map((b,i)=>({source_subject_ref:b.source_subject_ref,source_fact_or_semantic_member_ref:b.source_fact_or_semantic_member_ref,enforcement_ref:O+"/enforcement/member_"+i,verified_binding_evidence_ref:C+"#/bindings/member_"+i}))}]}:baseView;
 const declaration={exact_receiving_operation_ref:O,exact_local_dependency_ref:C+"#/dependencies/local",provider_capability_contract_ref:providerContractRef,exact_provider_interface_ref:interfaceRef,receiving_slot_ref:receivingEndpoint.slot_ref,operation_use_ref:C+"#/operation_uses/local",p1_dependency_interface_ref:P1_DEPENDENCY_INTERFACE_REF};
 const receiverSource=project(receivingView,{owner_declaration:{receiving_domain_ref:domain,owner_ref:C,dependencies:withDependency?[declaration]:[],endpoints:[receivingEndpoint],mount_policy:{allowed_provider_capability_refs:[providerContractRef],rollback_allowed:true}},slots:{provider:receivingEndpoint},...(withDependency?{dependencies:{local:{operation_ref:O,provider_capability_contract_ref:providerContractRef,provider_interface_ref:interfaceRef}},operation_uses:{local:{operation_ref:O,local_dependency_ref:declaration.exact_local_dependency_ref}}}:{})});
 const receiver=resolve_receiving_owner(receiverSource.source,C+"#/owner_declaration");
 return receiver;
}

export function registeredTestMaterial(){
 const sha=(bytes:Uint8Array)=>"sha256:"+createHash("sha256").update(bytes).digest("hex");
 const field=(name:string,value:string)=>name+":"+Buffer.byteLength(value,"utf8")+":"+value+"\n";
 const publicPath="src/p1/export/example/entry.ts",entryRef=publicPath+"#entry";
 const packageRef="Q.CAPABILITY_PACKAGE.PROVIDER.EXAMPLE@V0100",artifactRef=packageRef+"#/implementation_material",materialRef="local:registered-test-provider";
 const entryBytes=Buffer.from("export function entry(input: {amount:number}) { return {amount:input.amount*2}; }\n");
 const manifest=Buffer.from(["QCPIM1\n",field("package_ref",packageRef),field("package_content_hash","sha256:"+"a".repeat(64)),field("public_entry_ref",entryRef),field("file_count","1"),"F:"+Buffer.byteLength(publicPath,"utf8")+":"+publicPath+":"+sha(entryBytes)+"\n"].join(""));
 return {publicPath,entryRef,artifactRef,materialRef,entryBytes,manifest};
}

export function registeredProviderFixture(){
 const providerContractRef="Q.PROVIDER.CONTRACT.CAPABILITY.EXAMPLE@V0100";
 const providerDomainRef="Q.TEST_PROVIDER.CONTRACT.DOMAIN@V0100";
 const providerOwnerRef=providerDomainRef+"#/owner";
 const publicationRef="Q.TEST_PROVIDER.PUBLICATION@V0100";
 const interfaceRef=providerContractRef+"#/interfaces/run_invoke",operationRef=providerContractRef+"#/operations/run";
 const interfaceDeclaration={interface_ref:interfaceRef,operation_ref:operationRef,request_contract_ref:providerContractRef+"#/contracts/request",response_contract_ref:providerContractRef+"#/contracts/response",stable_error_contract_ref:providerContractRef+"#/contracts/stable_error",outcome_contract_ref:providerContractRef+"#/contracts/outcome"};
 const endpoint={slot_ref:providerContractRef+"#/slots/publication",direction:"OUTPUT",value_type:"CapabilityPublicationBinding"};
 const sha=(bytes:Uint8Array)=>"sha256:"+createHash("sha256").update(bytes).digest("hex");
 const {publicPath,entryRef,artifactRef,materialRef,entryBytes,manifest}=registeredTestMaterial();
 const canonicalArtifact={artifact_ref:artifactRef,content_hash:sha(manifest),entry_symbol_ref:entryRef,provider_neutral_locator_binding:providerDomainRef+"#/locator"};
 const materialPort:LocalImplementationMaterialReadPort={async readExact(input){
  assert.equal(input.local_material_binding_ref,materialRef);assert.equal(input.implementation_artifact_ref,artifactRef);assert.equal(input.implementation_artifact_hash,sha(manifest));
  return {representation_id:IMPLEMENTATION_MATERIAL_REPRESENTATION_ID,manifest_bytes:Buffer.from(manifest),files:[{relative_path:publicPath,bytes:Buffer.from(entryBytes)}]};
 }};
 const ownerRef=providerOwnerRef,ownerEndpoint={...endpoint};
 const publication={owner_ref:ownerRef,endpoints:[ownerEndpoint],q_interface_bindings:[interfaceDeclaration],artifact_binding:canonicalArtifact};
 const adapt=(value:unknown)=>JSON.parse(JSON.stringify(value).replaceAll(I,interfaceRef).replaceAll(C,providerContractRef).replaceAll("Q.TEST.CAPABILITY.SOURCE@V0001","Q.PROVIDER.CAPABILITY.EXAMPLE@V0100").replaceAll("/p1/source/","/p1/example/"));
 const providerView=adapt(source_view()) as ReturnType<typeof source_view>;
 const declared={...adapt(extraction()),public_entry_ref:entryRef,metadata_ref:"src/p1/export/example/metadata.ts#capability_extraction_metadata",public_contract_refs:[providerContractRef],public_type_refs:[interfaceDeclaration.request_contract_ref,interfaceDeclaration.response_contract_ref,interfaceDeclaration.outcome_contract_ref],stable_error_refs:[interfaceDeclaration.stable_error_contract_ref],outcome_contracts:{response:interfaceDeclaration.response_contract_ref,stable_error:interfaceDeclaration.stable_error_contract_ref},public_operation_refs:[operationRef],public_interface_refs:[interfaceRef]};
 const view={...providerView,capability_identity:{...providerView.capability_identity,capability_id:"example",capability_version:"V0100"},extraction:declared};
 const providerOriginal={source_integrity:{owner_ref:ownerRef},owner_declaration:{provider_domain_ref:providerDomainRef,owner_ref:ownerRef,source_integrity_ref:providerContractRef+"#/source_integrity",publication_ref:providerContractRef+"#/publication",governed_data_bindings:[]},contracts:{request:{kind:"request"},response:{kind:"response"},stable_error:{kind:"stable_error"},outcome:{kind:"outcome"}},slots:{publication:ownerEndpoint},publication};
 const source=project(view,providerOriginal).source;
 const profile=resolve_extraction_profile(source),deps=resolve_dependency_closure(profile,[]);
 const closure=derive_public_surface_closure(profile,deps);
 const projection=project_static_artifacts(profile,deps,closure,[]);
 const provider=register_and_handoff_static_projection(profile,closure,projection,new BusinessStaticRegistry(),{source_declaration_ref:providerContractRef+"#/owner_declaration",publication_ref:providerContractRef+"#/publication"}).owner_handoff;
 assert.ok(provider);


 const mountSlot=exactM06.validation.mount.canonical_mount_slot_catalog_ref+"/CAPABILITY";
 const target=project_capability_endpoints().expose.ref;
 const exposed=resolveMountSlots([{id:"test-expose",category:"CAPABILITY",direction:"expose_bindings",source_slot_ref:ownerEndpoint.slot_ref,mount_slot_ref:mountSlot,target_slot_ref:target,selection:publicationRef,edges:[{from_slot_ref:ownerEndpoint.slot_ref,to_slot_ref:mountSlot},{from_slot_ref:mountSlot,to_slot_ref:target}]}],provider,null,exactM06.source_catalog,exactM06.validation);
 let committedBytes:Buffer|undefined;
 const durableProvider={
  async persist_publication_record(input:Readonly<{capability_contract_ref:string;publication_hash:string;publication:JsonObject}>){
   assert.equal(input.capability_contract_ref,providerContractRef);assert.equal(input.publication_hash,input.publication.publication_hash);assert.equal(committedBytes,undefined);
   committedBytes=Buffer.from(canonical(input.publication));
  },
  async read_publication_record(input:Readonly<{capability_contract_ref:string;publication_hash:string}>){
   assert.ok(committedBytes);const stored=object(JSON.parse(committedBytes.toString("utf8")),"stored publication");
   assert.equal(stored.capability_contract_ref,input.capability_contract_ref);assert.equal(stored.publication_hash,input.publication_hash);return stored;
  }
 };
 const verifyMaterial=async(binding:JsonObject,p:JsonObject)=>{
  assert.deepEqual(binding,canonicalArtifact);
  const data={publication_hash:String(p.publication_hash),implementation_artifact_ref:artifactRef,implementation_artifact_hash:canonicalArtifact.content_hash,entry_symbol_ref:entryRef,local_material_binding_ref:materialRef};
  await readAndVerifyInstalledImplementationMaterial({...data,binding_hash:sha256Json(data),verified:true},materialPort);
 };
 const authority={publication_ref:publicationRef,handoff:provider,contract_source:source,
  contract_source_ref:"memory://provider/contract.json",store:durableProvider,verifyArtifact:verifyMaterial,
  implementation_bytes:manifest,material_read_port:materialPort,local_material_binding_ref:materialRef};
 return {authority,exposed,providerDomainRef,interfaceDeclaration,mountSlot,materialRef,readPublication(){
  assert.ok(committedBytes);
  return decode_publication(committedBytes,{module:"data_declaration_and_generation",operation:"publish_capability"});
 }};
}

export async function registeredConsumeFixture(domain:string,store:PublicationMountGovernance["store"],withDependency=false){
 const {authority,exposed,providerDomainRef,interfaceDeclaration,mountSlot,materialRef,readPublication}=registeredProviderFixture();
 const {handoff:provider,store:durableProvider,verifyArtifact:verifyMaterial}=authority;
 const receiver=registeredReceivingOwner(domain,withDependency);
 const published=await publishRegistered(exposed,{...authority,async publicationRecording(){}});
 const record=readPublication();
 const {privateKey,publicKey}=generateKeyPairSync("ed25519");
 const connection=await exchangeRegistered({branch:"CONNECT",local_endpoint:domain,peer_endpoint:providerDomainRef,peer_publication_store_key:publicKey,connection_port:{endpointKey(e:unknown){return String(e);},open(local:unknown,peer:unknown){return {local:String(local),peer:String(peer),send(){return true;},fetch(){return null;},fetchPublication(selection:typeof published){return serve_committed_publication(durableProvider,record,selection,privateKey,verifyMaterial);}};}}});
 const received=await exchangeRegistered({branch:"FETCH_CAPABILITY_PUBLICATION",connection,selection:published});
 const materialRechecks:string[]=[];
 const verifiedStore:PublicationMountGovernance["store"]={async onMountActivated(){},...store,async reverify_implementation_material(input){
  assert.equal(input.receiving_domain_ref,domain);
  const retained=await store.read_mount_record({receiving_domain_ref:domain,mount_hash:input.mount_hash});
  assert.ok(retained);
  assert.equal(retained.implementation_binding_hash,input.implementation_binding_hash);
  assert.deepEqual(retained.resolver_state,input.resolver_state);
  assert.equal(sha256Json(input.resolver_state),input.implementation_binding_hash);
  await verifyMaterial(object(record.publication_artifact_binding,"artifact"),{...record});
  materialRechecks.push(input.mount_hash);
 }};
 const governance:PublicationMountGovernance={owner:receiver,store:verifiedStore,provider_source:provider,async verifyAndResolveArtifact(p){await verifyMaterial(object(p.publication_artifact_binding,"artifact"),p);return materialRef;}};
 const dependency=receiver.dependencies[0];
 const consumeTarget=project_capability_endpoints().consume.ref;
 const consumeEdges=dependency?resolveMountSlots([{id:"test-consume",category:"CAPABILITY",direction:"consume_bindings",source_slot_ref:consumeTarget,mount_slot_ref:mountSlot,target_slot_ref:dependency.receiving_slot_ref,selection:dependency.exact_local_dependency_ref,edges:[{from_slot_ref:consumeTarget,to_slot_ref:mountSlot},{from_slot_ref:mountSlot,to_slot_ref:dependency.receiving_slot_ref}]}],null,receiver,exactM06.source_catalog,exactM06.validation):undefined;
 return {received,governance:{...governance,resolveMountSource:()=>({
  capability_id:"example",provider_domain_ref:providerDomainRef,consumer_domain_ref:domain,contract_source_ref:materialRef,
 })},publication:record,interfaceBinding:interfaceDeclaration,materialRechecks,dependency,consumeEdges};
}
