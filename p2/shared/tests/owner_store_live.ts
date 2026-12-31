import {exactM06} from "../../mount/tests/fixture.ts";
import {handler as resolveMountSlots} from "../../mount_slot_binding/resolve_mount_slots/code/handler.ts";
import {project_capability_endpoints} from "../../mount_slot_binding/code/capability_endpoints.ts";
import {handler as publishRegistered} from "../../data_declaration_and_generation/publish_capability/code/handler.ts";
import {decode_publication,serve_committed_publication} from "../../data_declaration_and_generation/code/publication.ts";
import {handler as exchangeRegistered} from "../../unified_bidirectional_exchange/exchange_data/code/handler.ts";
import {handler as consumeRegistered} from "../../data_reception_and_access/consume_publication/code/handler.ts";
import {handler as createSetRegistered} from "../../data_reception_and_access/create_mount_set/code/handler.ts";
import {handler as activateRegistered} from "../../data_reception_and_access/activate_mount_set/code/handler.ts";
import {handler as rollbackRegistered} from "../../data_reception_and_access/rollback_mount/code/handler.ts";
import {handler as realizeRegistered,recover_dependency_with_owner,P1_DEPENDENCY_INTERFACE_REF} from "../../data_reception_and_access/realize_dependency/code/handler.ts";
import { C,I,O,source_view,obligations,fixture,project,extraction } from "../../../p1/runtime/tests/fixtures.ts";
import { resolve_receiving_owner,resolve_extraction_profile,resolve_dependency_closure,derive_public_surface_closure,project_static_artifacts,register_and_handoff_static_projection,BusinessStaticRegistry } from "../../../p1/runtime/code/stage_extension_contract.ts";
import { load_receiving_mounted_entry,invoke_mounted_dependency,verified_mounted_execution } from "../../../p1/runtime/code/business_operation_registry.ts";
import { issue_mounted_execution_receipt } from "../../data_reception_and_access/code/execution_receipt.ts";
import assert from "node:assert/strict";
import { createHash,generateKeyPairSync } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { withOwnerStore, type OwnerStoreConnectionOptions } from "../code/owner_store.ts";
import { IMPLEMENTATION_MATERIAL_REPRESENTATION_ID, readAndVerifyInstalledImplementationMaterial, type LocalImplementationMaterialReadPort } from "../../data_reception_and_access/code/implementation_material_runtime.ts";
import { canonical, sha256Json, object, type JsonObject } from "../code/publication_wire.ts";
import type {MountGovernance} from "../../data_reception_and_access/code/capability_mounts.ts";

const scope = { owner: "emerson-collab/Q.P0-P4", purpose: "owner_local_p2_persistence",
  target: { project_ref: "pltxopywcljsfsfnsfbq", database_name: "postgres", schema_name: "q_p0_p4_skeleton" } };
const run = process.env.GITHUB_RUN_ID, attempt = process.env.GITHUB_RUN_ATTEMPT, temp = process.env.RUNNER_TEMP;
assert.ok(run && /^\d+$/.test(run) && attempt && /^\d+$/.test(attempt) && temp);
const testDomain = "Q.P0_P4_DB_TEST_1504868350_" + run + "_" + attempt + ".CONTRACT.DOMAIN@V0100";
const raceDomain = "Q.P0_P4_DB_TEST_1504868350_" + run + "_" + attempt + "_RACE.CONTRACT.DOMAIN@V0100";
const testRoot = join(temp, "q-ownerstore-live-" + run + "-" + attempt);
const manifestPath = join(testRoot, "manifest"), entryPath = join(testRoot, "entry.ts");
const relativePath = "src/p1/export/example/entry.ts";
const entryBytes = Buffer.from("export function entry(input: {amount:number}) { return {amount:input.amount*2}; }\n");
const sha = (bytes: Uint8Array) => "sha256:" + createHash("sha256").update(bytes).digest("hex");
const field = (name: string, value: string) => name + ":" + Buffer.byteLength(value, "utf8") + ":" + value + "\n";
const providerContractRef = "Q.PROVIDER.CONTRACT.CAPABILITY.EXAMPLE@V0100";
const packageRef = "Q.CAPABILITY_PACKAGE.PROVIDER.EXAMPLE@V0100", publicEntryRef = relativePath+"#entry";
const manifest = Buffer.from(["QCPIM1\n", field("package_ref", packageRef),
  field("package_content_hash", "sha256:" + "a".repeat(64)), field("public_entry_ref", publicEntryRef),
  field("file_count", "1"), "F:" + Buffer.byteLength(relativePath, "utf8") + ":" + relativePath + ":" + sha(entryBytes) + "\n"].join(""));
const materialRef = "local:ownerstore-live:" + run + ":" + attempt;
const artifactRef = packageRef + "#/implementation_material";
// Isolated test contracts only: the Owner source and committed publication are
// separate files in RUNNER_TEMP. No production Provider authority is asserted.
const providerDomainRef="Q.P0_P4_DB_TEST_1504868350_PROVIDER.CONTRACT.DOMAIN@V0100";
const providerOwnerRef=providerDomainRef+"#/owner";
const publicationRef="Q.P0_P4_DB_TEST_1504868350_PROVIDER.PUBLICATION@V0100";
const locatorRef=providerDomainRef+"#/test_material_locator";
const interfaceRef=providerContractRef+"#/interfaces/run_invoke";
const operationRef=providerContractRef+"#/operations/run";
const sourcePath=join(testRoot,"provider-test-contract.json");
const publicationPath=join(testRoot,"committed-test-publication.json");
const interfaceDeclaration=Object.freeze({
  interface_ref:interfaceRef, operation_ref:operationRef,
  request_contract_ref:providerContractRef+"#/contracts/request",
  response_contract_ref:providerContractRef+"#/contracts/response",
  stable_error_contract_ref:providerContractRef+"#/contracts/stable_error",
  outcome_contract_ref:providerContractRef+"#/contracts/outcome",
});
const endpoint=Object.freeze({slot_ref:providerContractRef+"#/slots/publication",direction:"OUTPUT",value_type:"CapabilityPublicationBinding"});
const materialReadPort:LocalImplementationMaterialReadPort={
 async readExact(input){
  if(input.local_material_binding_ref!==materialRef||input.implementation_artifact_ref!==artifactRef||input.implementation_artifact_hash!==sha(manifest))throw new Error("EXACT_TEST_MATERIAL_BINDING_MISMATCH");
  return {representation_id:IMPLEMENTATION_MATERIAL_REPRESENTATION_ID,manifest_bytes:readFileSync(manifestPath),files:[{relative_path:relativePath,bytes:readFileSync(entryPath)}]};
 }
};
const artifactBinding={artifact_ref:artifactRef,content_hash:sha(manifest),entry_symbol_ref:publicEntryRef,provider_neutral_locator_binding:locatorRef};
async function registeredProvider(){
 const entryRef=publicEntryRef,canonicalArtifact=artifactBinding;
 const ownerRef=providerOwnerRef,ownerEndpoint={...endpoint};
 const publication={owner_ref:ownerRef,endpoints:[ownerEndpoint],q_interface_bindings:[interfaceDeclaration],artifact_binding:canonicalArtifact};
 const adapt=(value:unknown)=>JSON.parse(JSON.stringify(value).replaceAll(I,interfaceRef).replaceAll(C,providerContractRef).replaceAll("Q.TEST.CAPABILITY.SOURCE@V0001","Q.PROVIDER.CAPABILITY.EXAMPLE@V0100").replaceAll("/p1/source/","/p1/example/"));
 const providerView=adapt(source_view()) as ReturnType<typeof source_view>;
 const declared={...adapt(extraction()),public_entry_ref:entryRef,metadata_ref:"src/p1/export/example/metadata.ts#capability_extraction_metadata",public_contract_refs:[providerContractRef],public_type_refs:[interfaceDeclaration.request_contract_ref,interfaceDeclaration.response_contract_ref,interfaceDeclaration.outcome_contract_ref],stable_error_refs:[interfaceDeclaration.stable_error_contract_ref],outcome_contracts:{response:interfaceDeclaration.response_contract_ref,stable_error:interfaceDeclaration.stable_error_contract_ref},public_operation_refs:[operationRef],public_interface_refs:[interfaceRef]};
 const view={...providerView,capability_identity:{...providerView.capability_identity,capability_id:"example",capability_version:"V0100"},extraction:declared};
 const providerOriginal={source_integrity:{owner_ref:ownerRef},owner_declaration:{provider_domain_ref:providerDomainRef,owner_ref:ownerRef,source_integrity_ref:providerContractRef+"#/source_integrity",publication_ref:providerContractRef+"#/publication",governed_data_bindings:[]},contracts:{request:{kind:"request"},response:{kind:"response"},stable_error:{kind:"stable_error"},outcome:{kind:"outcome"}},slots:{publication:ownerEndpoint},publication};
 const projectedSource=project(view,providerOriginal);
 writeFileSync(sourcePath,projectedSource.source_bytes,{flag:"wx"});
 const source=projectedSource.source;
 const profile=resolve_extraction_profile(source),deps=resolve_dependency_closure(profile,[]);
 const closure=derive_public_surface_closure(profile,deps);
 const projection=project_static_artifacts(profile,deps,closure,[]);
 const provider=register_and_handoff_static_projection(profile,closure,projection,new BusinessStaticRegistry(),{source_declaration_ref:providerContractRef+"#/owner_declaration",publication_ref:providerContractRef+"#/publication"}).owner_handoff;
 assert.ok(provider);

 const mountSlot=exactM06.validation.mount.canonical_mount_slot_catalog_ref+"/CAPABILITY";
 const endpoints=project_capability_endpoints();
 const exposed=resolveMountSlots([makeBinding("expose_bindings",ownerEndpoint.slot_ref,endpoints.expose.ref,publicationRef)],provider,null,exactM06.source_catalog,exactM06.validation);
 const durableProvider={
  async persist_publication_record(input:Readonly<{capability_contract_ref:string;publication_hash:string;publication:JsonObject}>){
   assert.equal(input.capability_contract_ref,providerContractRef);assert.equal(input.publication_hash,input.publication.publication_hash);
   writeFileSync(publicationPath,canonical(input.publication),{flag:"wx"});
  },
  async read_publication_record(input:Readonly<{capability_contract_ref:string;publication_hash:string}>){
   const stored=object(JSON.parse(readFileSync(publicationPath,"utf8")),"stored publication");
   assert.equal(stored.capability_contract_ref,input.capability_contract_ref);assert.equal(stored.publication_hash,input.publication_hash);return stored;
  }
 };
 const verifyMaterial=async(binding:JsonObject,p:JsonObject)=>{
  assert.equal(sha(readFileSync(sourcePath)),provider.capability_contract_content_hash,"exact Provider original source hash mismatch");
  assert.deepEqual(binding,artifactBinding);
  const data={publication_hash:String(p.publication_hash),implementation_artifact_ref:artifactRef,implementation_artifact_hash:artifactBinding.content_hash,entry_symbol_ref:publicEntryRef,local_material_binding_ref:materialRef};
  await readAndVerifyInstalledImplementationMaterial({...data,binding_hash:sha256Json(data),verified:true},materialReadPort);
 };
 const published=await publishRegistered(exposed,{publication_ref:publicationRef,handoff:provider,contract_source:source,contract_source_ref:sourcePath,async publicationRecording(){},store:durableProvider,verifyArtifact:verifyMaterial,implementation_bytes:manifest,material_read_port:materialReadPort,local_material_binding_ref:materialRef});
 const record=decode_publication(readFileSync(publicationPath),{module:"data_declaration_and_generation",operation:"publish_capability"});
 assert.equal(record.publication_hash,published.publication_hash);
 const {privateKey,publicKey}=generateKeyPairSync("ed25519");
 return {provider,published,record,durableProvider,verifyMaterial,privateKey,publicKey};
}
type RegisteredProvider=Awaited<ReturnType<typeof registeredProvider>>;
const makeBinding=(direction:"expose_bindings"|"consume_bindings",from:string,to:string,selection:string)=>{
 const mountSlot=exactM06.validation.mount.canonical_mount_slot_catalog_ref+"/CAPABILITY";
 return {id:"isolated-"+direction,category:"CAPABILITY" as const,direction,source_slot_ref:from,mount_slot_ref:mountSlot,target_slot_ref:to,selection,edges:[{from_slot_ref:from,to_slot_ref:mountSlot},{from_slot_ref:mountSlot,to_slot_ref:to}]};
};
async function receiveRegistered(domain:string,source:RegisteredProvider){
 const connection=await exchangeRegistered({branch:"CONNECT",local_endpoint:domain,peer_endpoint:providerDomainRef,peer_publication_store_key:source.publicKey,connection_port:{endpointKey(e:unknown){return String(e);},open(local:unknown,peer:unknown){return {local:String(local),peer:String(peer),send(){return true;},fetch(){return null;},fetchPublication(selection:typeof source.published){return serve_committed_publication(source.durableProvider,source.record,selection,source.privateKey,source.verifyMaterial);}};}}});
 return exchangeRegistered({branch:"FETCH_CAPABILITY_PUBLICATION",connection,selection:source.published});
}
const receivingP1Binding = Object.freeze({
  exact_owner_capability_ref: source_view().capability_identity.capability_ref,
  exact_receiving_operation_ref: O,
  exact_local_dependency_ref: C+"#/dependencies/local",
});
const receivingView=(()=>{
 const v=source_view(), op={...v.operations[0]!,semantic_members:[...v.operations[0]!.semantic_members,C+"#/operation_uses/local"]};
 const view={...v,operations:[op]};
 return {...view,operations:[{...op,enforcement_bindings:obligations(view).map((b,i)=>({source_subject_ref:b.source_subject_ref,source_fact_or_semantic_member_ref:b.source_fact_or_semantic_member_ref,enforcement_ref:O+"/enforcement/member_"+i,verified_binding_evidence_ref:C+"#/bindings/member_"+i}))}]};
})();
function receivingOriginal(domain:string,rollbackAllowed=true){
 const endpoint={slot_ref:C+"#/slots/provider",direction:"INPUT",value_type:"ActiveMountMemberBinding"};
 const declaration={exact_receiving_operation_ref:O,exact_local_dependency_ref:C+"#/dependencies/local",provider_capability_contract_ref:providerContractRef,exact_provider_interface_ref:interfaceRef,receiving_slot_ref:endpoint.slot_ref,operation_use_ref:C+"#/operation_uses/local",p1_dependency_interface_ref:P1_DEPENDENCY_INTERFACE_REF};
 return {owner_declaration:{receiving_domain_ref:domain,owner_ref:C,dependencies:[declaration],endpoints:[endpoint],mount_policy:{allowed_provider_capability_refs:[providerContractRef],rollback_allowed:rollbackAllowed}},slots:{provider:endpoint},dependencies:{local:{operation_ref:O,provider_capability_contract_ref:providerContractRef,provider_interface_ref:interfaceRef}},operation_uses:{local:{operation_ref:O,local_dependency_ref:declaration.exact_local_dependency_ref}}};
}
function receivingOwner(domain:string,rollbackAllowed=true){
 return resolve_receiving_owner(project(receivingView,receivingOriginal(domain,rollbackAllowed)).source,C+"#/owner_declaration");
}
function governedSource(domain:string,store:MountGovernance["store"],source:RegisteredProvider,rollbackAllowed=true){
 const owner=receivingOwner(domain,rollbackAllowed),dependency=owner.dependencies[0]!;
 const consumed=resolveMountSlots([makeBinding("consume_bindings",project_capability_endpoints().consume.ref,dependency.receiving_slot_ref,dependency.exact_local_dependency_ref)],null,owner,exactM06.source_catalog,exactM06.validation);
 // Synthetic acceptance domains must never write production intake rows.
 const governance={owner,store:{...store,async onMountActivated(){}},resolveMountSource:()=>({
  capability_id:"example",provider_domain_ref:providerDomainRef,consumer_domain_ref:domain,contract_source_ref:materialRef,
 }),provider_source:source.provider,async verifyAndResolveArtifact(p:JsonObject){await source.verifyMaterial(object(p.publication_artifact_binding,"artifact"),p);return materialRef;}};
 return {dependency,consumed,governance};
}
async function mountRegistered(domain:string,store:MountGovernance["store"],source:RegisteredProvider,rollbackAllowed=true){
 const received=await receiveRegistered(domain,source);
 const evidence=governedSource(domain,store,source,rollbackAllowed);
 const work=async(tx:MountGovernance["store"])=>{
  const governance={...evidence.governance,store:{...tx,async onMountActivated(){}}};
  const mount=await consumeRegistered(received,governance);
  const mount_set=await createSetRegistered([String(mount.mount_hash)],governance);
  const pointer=await activateRegistered({mount_set_hash:String(mount_set.mount_set_hash)},governance);
  return {mount,mount_set,pointer,...evidence};
 };
 return store.runOwnerTransaction?store.runOwnerTransaction(domain,work):work(store);
}
async function realizeCurrent(domain:string,store:MountGovernance["store"],source:RegisteredProvider){
 const mounted=await mountRegistered(domain,store,source);
 const {execution_handoff}=await realizeRegistered(mounted.dependency,mounted.pointer,mounted.consumed,mounted.governance);
 return {...mounted,dependency_realization_binding:execution_handoff.verified_dependency_realization_binding,operation_use_binding:execution_handoff.verified_operation_use_binding};
}
function recoverCurrent(domain:string,store:MountGovernance["store"],rollbackAllowed=true){
 const owner=receivingOwner(domain,rollbackAllowed);
 return recover_dependency_with_owner(owner.dependencies[0]!,{owner,store});
}
async function token(audience: string) {
  const requestUrl = process.env.ACTIONS_ID_TOKEN_REQUEST_URL, requestToken = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!requestUrl || !requestToken) throw new Error("OIDC_TOKEN_SOURCE_MISSING");
  const url = new URL(requestUrl); url.searchParams.set("audience", audience);
  const response = await fetch(url, { headers: { authorization: "Bearer " + requestToken }, redirect: "error" });
  if (!response.ok) throw new Error("OIDC_TOKEN_ACQUISITION_FAILED");
  const value = (await response.json() as { value?: string }).value;
  if (!value) throw new Error("OIDC_TOKEN_ABSENT");
  return value;
}
const options = (domain: string): OwnerStoreConnectionOptions => ({
  scope, receiving_domain_ref: domain, database_role: "q_p0_p4_skeleton_runtime", ca_certificate_path: join(temp, "supabase-prod-ca-2021.crt"),
  acquire_machine_token: token, material_read_port: materialReadPort,
});
const note = (value: string) => console.log("LIVE_OWNER_STORE_PASS: " + value);
const asString = (value: unknown): string => { assert.equal(typeof value, "string"); return value as string; };
console.log("ISOLATED_TEST_DOMAIN: " + testDomain);
console.log("ISOLATED_TEST_DOMAIN: " + raceDomain);

async function writePhase() {
  mkdirSync(testRoot, {recursive:true}); writeFileSync(manifestPath, manifest); writeFileSync(entryPath, entryBytes);
  const source=await registeredProvider();
  note("V0140 Provider test source -> material set -> durable publication; exact source and artifact readback");
  await withOwnerStore(options(testDomain), async store => {
    assert.equal(await store.read_active_mount_set_pointer({receiving_domain_ref:testDomain}), undefined);
    const originalPublication=readFileSync(publicationPath);
    const forged={...source.record,q_interface_bindings:[{...interfaceDeclaration,response_contract_ref:providerContractRef+"#/contracts/forged"}]};
    writeFileSync(publicationPath,canonical(forged));
    try { await assert.rejects(()=>mountRegistered(testDomain,store,source),/hash|readback/i); }
    finally { writeFileSync(publicationPath,originalPublication); }
    const originalSource=readFileSync(sourcePath);
    writeFileSync(sourcePath,Buffer.from("tampered test contract"));
    try { await assert.rejects(()=>mountRegistered(testDomain,store,source),/exact Provider original source hash mismatch/); }
    finally { writeFileSync(sourcePath,originalSource); }
    assert.equal(await store.read_active_mount_set_pointer({receiving_domain_ref:testDomain}),undefined);
    note("tampered Publication Interface and original test Contract bytes rejected before Mount");
    const created=await realizeCurrent(testDomain,store,source);
    const hashA = asString(created.mount_set.mount_set_hash), mountHash = asString(created.mount.mount_hash);
    const bindingHash = asString(created.dependency_realization_binding.binding_hash);
    const pointerA = await store.read_active_mount_set_pointer({receiving_domain_ref:testDomain}); assert.ok(pointerA);
    assert.equal(pointerA.mount_set_hash, hashA);
    assert.equal((await recoverCurrent(testDomain,store)).verified_dependency_realization_binding.binding_hash, bindingHash);
    note("four-table committed mount/set/pointer/dependency with separate Operation-use");
    const handoff=await recoverCurrent(testDomain,store);
    assert.equal(handoff.exact_receiving_p1_operation,receivingP1Binding.exact_receiving_operation_ref);
    assert.deepEqual(handoff.verified_dependency_realization_binding,created.dependency_realization_binding);
    assert.deepEqual(handoff.verified_operation_use_binding,created.operation_use_binding);
    assert.equal(handoff.selected_active_mount.mount_hash,mountHash);
    assert.deepEqual(handoff.exact_interface_binding,interfaceDeclaration);
    assert.deepEqual(handoff.exact_implementation_binding,created.mount.resolver_state);
    note("current PostgreSQL pointer and durable dual bindings produce exact receiving P1 handoff; no P0 invoked");
    const readCurrent=()=>recoverCurrent(testDomain,store);
    const mounted=await load_receiving_mounted_entry(handoff,readCurrent,materialReadPort);
    const f=fixture({view:receivingView,owner_original:receivingOriginal(testDomain),handler:mounted});
    const owner=resolve_receiving_owner(f.source,C+"#/owner_declaration");
    f.register();
    const path={...f.path,trace_id:"trace-mounted-"+run,request_id:"request-mounted-"+run};
    const context={...f.context,trace_id:path.trace_id,request_id:path.request_id,invocation_id:"invocation-mounted-"+run};
    const result=await invoke_mounted_dependency(f.registry,owner,handoff,path,{amount:7},context,readCurrent,materialReadPort);
    assert.equal(result.outcome_type,"response");
    assert.equal(result.operation_attempt,1);
    assert.equal(result.runtime_result.outcome,"success");
    assert.deepEqual((result.runtime_result as {value:unknown}).value,{amount:14});
    const receipt=await issue_mounted_execution_receipt(handoff,path,async h=>verified_mounted_execution(h,result));
    assert.equal(receipt.receipt_hash,sha256Json(receipt.receipt_payload));
    const receiptPath=join(testRoot,"mounted-execution-receipt.json");
    writeFileSync(receiptPath,canonical(receipt));
    assert.deepEqual(JSON.parse(readFileSync(receiptPath,"utf8")),receipt);
    console.log("LIVE_WP04_PASS: exact PostgreSQL handoff -> actual registered receiving P1 -> local P0 mounted material (one attempt) -> observed result -> receipt hash/readback");
    const replay = await realizeCurrent(testDomain,store,source);
    assert.equal(replay.dependency_realization_binding.binding_hash, bindingHash);
    await assert.rejects(() => store.persist_mount_record({receiving_domain_ref:testDomain, mount_hash:mountHash,
      mount:{...created.mount, unexpected_conflicting_test_value:true}}), /exact database readback failed/);
    assert.deepEqual(await store.read_mount_record({receiving_domain_ref:testDomain,mount_hash:mountHash}), created.mount);
    await assert.rejects(() => store.read_mount_record({receiving_domain_ref:raceDomain,mount_hash:mountHash}), /owner scope/);
    note("exact idempotency, immutable conflict rejection, cross-owner denial");
    let abortedMount = "", abortedSet = "";
    await assert.rejects(() => store.runOwnerTransaction(testDomain, async tx => {
      const staged = await mountRegistered(testDomain,tx,source,false);
      abortedMount = asString(staged.mount.mount_hash); abortedSet = asString(staged.mount_set.mount_set_hash);
      throw new Error("INTENTIONAL_TRANSACTION_ABORT");
    }), /INTENTIONAL_TRANSACTION_ABORT/);
    assert.equal((await store.read_active_mount_set_pointer({receiving_domain_ref:testDomain}))?.mount_set_hash, hashA);
    assert.equal(await store.read_mount_record({receiving_domain_ref:testDomain,mount_hash:abortedMount}), undefined);
    assert.equal(await store.read_mount_set_record({receiving_domain_ref:testDomain,mount_set_hash:abortedSet}), undefined);
    note("real transaction rollback after pointer write preserves earlier pointer and removes uncommitted records");
    const alternate = await mountRegistered(testDomain,store,source,false);
    const pointerB = await store.read_active_mount_set_pointer({receiving_domain_ref:testDomain}); assert.ok(pointerB);
    assert.equal(pointerB.mount_set_hash, alternate.mount_set.mount_set_hash);
    assert.notEqual(pointerB.mount_set_hash,hashA);
    await assert.rejects(() => recoverCurrent(testDomain,store,false), /durable dependency readback required before operation use/);
    // Fail after the actual dependency insert inside the second transaction.
    // This must not undo the independently committed Mount Set and pointer B.
    const abortStore:MountGovernance["store"]={...store,runOwnerTransaction:async(domain,work)=>store.runOwnerTransaction(domain,tx=>work({...tx,async persist_dependency_binding_record(input){
      await tx.persist_dependency_binding_record(input);
      assert.ok(await tx.read_dependency_binding_record(input));
      throw new Error("INTENTIONAL_DEPENDENCY_ABORT");
    }}))};
    await assert.rejects(()=>realizeRegistered(alternate.dependency,pointerB,alternate.consumed,{...alternate.governance,store:abortStore}),/INTENTIONAL_DEPENDENCY_ABORT/);
    assert.equal(await store.read_dependency_binding_record({receiving_domain_ref:testDomain,...receivingP1Binding,active_mount_set_hash:asString(alternate.mount_set.mount_set_hash)}),undefined);
    assert.equal((await store.read_active_mount_set_pointer({receiving_domain_ref:testDomain}))?.mount_set_hash,alternate.mount_set.mount_set_hash);
    note("dependency transaction rollback preserves separately committed active mount set");
    // Explicit isolated fixture rollback to the exact retained target; existing handler
    // reverifies all members. No historical dependency is created for alternate B.
    await rollbackRegistered(hashA,created.governance);
    assert.equal((await store.read_active_mount_set_pointer({receiving_domain_ref:testDomain}))?.mount_set_hash, hashA);
    const verifyA = async (tx: MountGovernance["store"]) =>
      tx.reverify_implementation_material({receiving_domain_ref:testDomain,mount_hash:mountHash,
        implementation_binding_hash:asString(created.mount.implementation_binding_hash),resolver_state:created.mount.resolver_state as Readonly<Record<string,unknown>>});
    // An A->B->A logical equality is not an observed version in a new transaction.
    await assert.rejects(() => store.runOwnerTransaction(testDomain,async tx => {
      await verifyA(tx);
      await tx.switch_active_mount_set_pointer({receiving_domain_ref:testDomain,mount_set_hash:hashA,previous_active_pointer:pointerA});
    }), /transaction-local pointer observation/);
    await assert.rejects(() => store.runOwnerTransaction(testDomain,async tx => {
      await tx.read_active_mount_set_pointer({receiving_domain_ref:testDomain}); await verifyA(tx);
      await tx.switch_active_mount_set_pointer({receiving_domain_ref:testDomain,mount_set_hash:hashA,previous_active_pointer:pointerB});
    }), /transaction-local pointer observation/);
    note("missing dependency rejected, retained-target rollback, stale and ABA pointer observation rejected");
    writeFileSync(join(testRoot,"expected.json"),JSON.stringify({hashA,bindingHash}));
  });
  const races = await Promise.allSettled([1,2].map(i => withOwnerStore(options(raceDomain), store =>
    store.runOwnerTransaction(raceDomain, async tx => {
      if (await tx.read_active_mount_set_pointer({receiving_domain_ref:raceDomain})) throw new Error("FIRST_POINTER_ALREADY_COMMITTED");
      return await mountRegistered(raceDomain,tx,source,i===1);
    }))));
  assert.equal(races.filter(x=>x.status==="fulfilled").length,1);
  const rejected = races.find(x=>x.status==="rejected");
  assert.ok(rejected?.status==="rejected" && String(rejected.reason).includes("FIRST_POINTER_ALREADY_COMMITTED"));
  await withOwnerStore(options(raceDomain), async store => {
    const pointer = await store.read_active_mount_set_pointer({receiving_domain_ref:raceDomain}); assert.ok(pointer);
    assert.ok(await store.read_mount_set_record({receiving_domain_ref:raceDomain,mount_set_hash:asString(pointer.mount_set_hash)}));
  });
  note("two independent native sessions: exactly one first-pointer commit under transaction owner lock");
  await registeredPhase(source);
}

// Actual registered M01–M04 entrypoints, not the historical operation envelope.
// Every source/material here is an explicitly isolated engineering test Owner.
async function registeredPhase(source:RegisteredProvider){
 const domain="Q.P0_P4_DB_TEST_1504868350_"+run+"_"+attempt+"_CANONICAL.CONTRACT.DOMAIN@V0100";
 console.log("ISOLATED_TEST_DOMAIN: "+domain);
 const received=await receiveRegistered(domain,source);
 const published=source.published;
 await withOwnerStore(options(domain),async store=>{
  const {governance,dependency,consumed}=governedSource(domain,store,source);
  assert.equal(await store.read_active_mount_set_pointer({receiving_domain_ref:domain}),undefined);
  await assert.rejects(()=>consumeRegistered({identity:published},governance),/Only the exact verified M03 received Publication/);
  const mount=await consumeRegistered(received,governance);
  assert.equal(mount.status,"INACTIVE");
  assert.equal(await store.read_active_mount_set_pointer({receiving_domain_ref:domain}),undefined);
  const set=await createSetRegistered([String(mount.mount_hash)],governance);
  const pointer=await activateRegistered({mount_set_hash:String(set.mount_set_hash)},governance);
  assert.equal(pointer.mount_set_hash,set.mount_set_hash);
  await assert.rejects(()=>realizeRegistered({...dependency},pointer,consumed,governance),/exact verified receiving Owner dependency/);
  const realized=await realizeRegistered(dependency,pointer,consumed,governance),handoff=realized.execution_handoff;
  assert.equal(realized.result.mount_hash,mount.mount_hash);
  const readCurrent=()=>recoverCurrent(domain,store);
  assert.deepEqual(await readCurrent(),handoff);
  const mounted=await load_receiving_mounted_entry(handoff,readCurrent,materialReadPort);
  const f=fixture({view:receivingView,owner_original:receivingOriginal(domain),handler:mounted});
  const verifiedReceiver=resolve_receiving_owner(f.source,C+"#/owner_declaration");f.register();
  const path={...f.path,trace_id:"canonical-trace-"+run,request_id:"canonical-request-"+run};
  const ctx={...f.context,trace_id:path.trace_id,request_id:path.request_id,invocation_id:"canonical-invoke-"+run};
  const result=await invoke_mounted_dependency(f.registry,verifiedReceiver,handoff,path,{amount:8},ctx,readCurrent,materialReadPort);
  assert.equal(result.operation_attempt,1);assert.equal(result.outcome_type,"response");assert.equal(result.runtime_result.outcome,"success");assert.deepEqual((result.runtime_result as {value:unknown}).value,{amount:16});
  const receipt=await issue_mounted_execution_receipt(handoff,path,async h=>verified_mounted_execution(h,result));
  const receiptPath=join(testRoot,"canonical-execution-receipt.json");writeFileSync(receiptPath,canonical(receipt));assert.deepEqual(JSON.parse(readFileSync(receiptPath,"utf8")),receipt);assert.equal(receipt.receipt_hash,sha256Json(receipt.receipt_payload));
  const rolled=await rollbackRegistered(String(set.mount_set_hash),governance);assert.deepEqual(rolled,pointer);
  console.log("LIVE_WP04_CANONICAL_PASS: registered M01 M02 M03 M04 -> PostgreSQL exact records -> receiving P1 local P0 execution -> verified receipt and rollback readback");
 });
}

async function recoverPhase() {
  const expected = JSON.parse(readFileSync(join(testRoot,"expected.json"),"utf8")) as {hashA:string;bindingHash:string};
  await withOwnerStore(options(testDomain), async store => {
    const recovered = await recoverCurrent(testDomain,store);
    assert.equal(recovered.active_mount_set.mount_set_hash,expected.hashA);
    assert.equal(recovered.verified_dependency_realization_binding.binding_hash,expected.bindingHash);
    note("fresh Node process recovered pointer, set, exact members, material and committed dependency");
    writeFileSync(entryPath,Buffer.from("tampered\n"));
    try { await assert.rejects(() => recoverCurrent(testDomain,store)); }
    finally { writeFileSync(entryPath,entryBytes); }
    assert.equal((await recoverCurrent(testDomain,store)).verified_dependency_realization_binding.binding_hash,expected.bindingHash);
    note("actual installed material byte tamper rejected; exact restored bytes recover");
  });
}
try {
  if (process.argv[2]==="write") { await writePhase(); }
  else if (process.argv[2]==="recover") await recoverPhase();
  else throw new Error("Unknown live test phase");
} catch (e) {
  // Driver connection diagnostics are not logged; the named check and code remain useful.
  if (e instanceof assert.AssertionError) console.error("LIVE_OWNER_STORE_ASSERTION_FAILED: " + e.message);
  else if (e instanceof Error) console.error("LIVE_OWNER_STORE_FAILED: " + e.name + ": " + e.message.replace(/postgres(?:ql)?:\/\/[^\s]+/g,"[connection omitted]"));
  process.exitCode=1;
}
