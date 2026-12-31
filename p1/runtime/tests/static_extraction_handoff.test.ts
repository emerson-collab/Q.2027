import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { resolve_extraction_profile,resolve_dependency_closure,derive_public_surface_closure,project_static_artifacts,register_and_handoff_static_projection,STATIC_EXTRACTION_REGISTRY_RULE_REF } from "../code/stage_extension_contract.ts";
import type { ExtractionDeclaration,DependencyDeclaration } from "../code/stage_extension_contract.ts";
import { BusinessStaticRegistry } from "../code/stage_extension_contract.ts";
import { load_p1_source } from "../code/stage_extension_contract.ts";
import { expected } from "./v0197_expectations.ts";
import { C,I,O,extraction,publication,project,source_view,sha,stable_failure } from "./fixtures.ts";
const root=new URL("../../../",import.meta.url);
function profile(declaration=extraction()) {return resolve_extraction_profile(project({...source_view(),extraction:declaration}).source);}
function local(declaration=extraction()) {
  const p=profile(declaration),deps=resolve_dependency_closure(p,p.declaration.declared_dependencies),pub=derive_public_surface_closure(p,deps);
  return {p,deps,pub};
}
for(const declaration of [extraction(),publication().declaration]) test("05 frozen source with "+declaration.public_interface_refs.length+" interfaces",()=>{
  const p=profile(declaration);
  assert.deepEqual(p.declaration,declaration);assert.ok(Object.isFrozen(p));
});
test("05 resolve_extraction_profile revalidates exact source identities before extraction",()=>{
  const view={...source_view(),extraction:extraction(),capability_identity:{...source_view().capability_identity,stage_contract_ref:"Q.OTHER.STAGE@V0001"}};
  const bytes=JSON.stringify(view);const source=load_p1_source(bytes,C,sha(bytes),JSON.parse);
  stable_failure(()=>resolve_extraction_profile(source));
});
test("05 resolve_dependency_closure resolves once and returns empty source-declared closure",()=>{
  const p=profile();const first=resolve_dependency_closure(p,[]);assert.deepEqual(first.dependencies,[]);assert.strictEqual(resolve_dependency_closure(p,[]),first);assert.ok(Object.isFrozen(first));
});
const depA="Q.TEST.DEPENDENCY.A@V0001",depB="Q.TEST.DEPENDENCY.B@V0001";
const graph:DependencyDeclaration[]=[{dependency_ref:depA,category:"OWNER_LOCAL",dependencies:[depB]},{dependency_ref:depB,category:"EXACT_IMPORT",dependencies:[]}];
test("05 resolve_dependency_closure preserves source categories and exact graph",()=>{
  const {deps}=local({...extraction(),declared_dependencies:graph});assert.deepEqual(deps.dependencies,graph);
});
for(const [name,declared_dependencies] of Object.entries({
  unversioned:[{dependency_ref:"Q.TEST.DEPENDENCY.A@CURRENT",category:"OWNER_LOCAL",dependencies:[]}],
  unknown_category:[{dependency_ref:depA,category:"INVENTED_CATEGORY",dependencies:[]}],
  duplicate:[graph[0]!,graph[0]!,graph[1]!],
  implicit:[graph[0]!],
  circular:[{dependency_ref:depA,category:"OWNER_LOCAL",dependencies:[depB]},{dependency_ref:depB,category:"EXACT_IMPORT",dependencies:[depA]}],
  source_cycle:[{dependency_ref:C,category:"OWNER_LOCAL",dependencies:[]}],
})) test(`05 resolve_dependency_closure rejects ${name}`,()=>{
  const p=profile({...extraction(),declared_dependencies});stable_failure(()=>resolve_dependency_closure(p,declared_dependencies));
});
test("05 resolve_dependency_closure rejects caller-added edges even after cache hit",()=>{
  const p=profile();resolve_dependency_closure(p,[]);stable_failure(()=>resolve_dependency_closure(p,graph));
});
test("05 derive_public_surface_closure returns no public exports",()=>{
  const {p,deps,pub}=local();assert.deepEqual(pub.operation_refs,[]);assert.deepEqual(pub.interface_refs,[]);assert.deepEqual(pub.contract_refs,[]);assert.deepEqual(pub.public_type_closure,[]);assert.deepEqual(pub.stable_error_refs,[]);assert.equal(pub.outcome_contracts,null);
});
test("05 derive_public_surface_closure preserves authorized type/error/dependency closure",()=>{
  const fixture=publication(),p=profile(fixture.declaration),deps=resolve_dependency_closure(p,[]);
  const pub=derive_public_surface_closure(p,deps);
  assert.deepEqual(pub.operation_refs,[O]);assert.deepEqual(pub.interface_refs,[I]);assert.deepEqual(pub.contract_refs,[C]);
  assert.deepEqual(pub.public_type_closure,fixture.declaration.public_type_refs);
  assert.deepEqual(pub.stable_error_refs,fixture.declaration.stable_error_refs);
  assert.deepEqual(pub.outcome_contracts,fixture.declaration.outcome_contracts);
  assert.strictEqual(pub.dependency_closure,deps);assert.ok(Object.isFrozen(pub));
});
for(const [name,change] of Object.entries({
  operation:{public_operation_refs:[C+"#/operations/unknown"]},interface:{public_interface_refs:[C+"#/interfaces/unknown"]},
  type:{public_type_refs:["Q.UNKNOWN.TYPE@V0001"]},error:{stable_error_refs:["Q.UNKNOWN.ERROR@V0001"]},
  missing:{public_type_refs:[C+"#/schemas/absent"]},duplicate:{public_interface_refs:[I,I]},
})) test("05 public closure rejects "+name,()=>stable_failure(()=>local({...publication().declaration,...change})));
test("05 public closure rejects public Operation with no authorized public Interface",()=>{
  const f=publication(),extra=`${C}#/operations/other`;
  const view=source_view();const second={...view.operations[0]!,operation_identity:{operation_id:"other",operation_ref:extra}};
  const declaration={...f.declaration,public_operation_refs:[O,extra]};
  const p=resolve_extraction_profile(project({...view,operations:[...view.operations,second],extraction:declaration}).source),deps=resolve_dependency_closure(p,[]);
  stable_failure(()=>derive_public_surface_closure(p,deps));
});
test("05 public closure rejects unresolved Interface layers",()=>{
  const f=publication(),view=source_view();const bad={...view,interfaces:[{...view.interfaces[0]!,path:[]}],extraction:f.declaration};
  const p=resolve_extraction_profile(project(bad).source),deps=resolve_dependency_closure(p,[]);
  stable_failure(()=>derive_public_surface_closure(p,deps));
});
for(const input of [extraction(),publication().declaration]) test(`05 project_static_artifacts ${input.public_interface_refs.length} interfaces: exact four files and field ownership, same dependency closure`,()=>{
  const declaration={...input,declared_dependencies:graph};
  const p=profile(declaration),deps=resolve_dependency_closure(p,graph),pub=derive_public_surface_closure(p,deps);
  const before=new Map(expected.fixed_files.map(path=>[path,sha(readFileSync(new URL(path,root),"utf8"))]));
  const projection=project_static_artifacts(p,deps,pub,[]);
  assert.deepEqual(Object.keys(projection.files),Object.keys(expected.spec_ownership).map(file=>`spec/p1/source/${file}`));
  for(const [file,fields] of Object.entries(expected.spec_ownership))assert.deepEqual(Object.keys(projection.files[`spec/p1/source/${file}`] as object),fields);
  const policy=projection.files["spec/p1/source/capability_policy.qconfig"] as {dependency_closure_policy:unknown};assert.strictEqual(policy.dependency_closure_policy,deps.dependencies);
  for(const leaf of projection.overlay_leaves){const source=p.declaration.source_leaves.find(l=>l.path===leaf.path)!;assert.equal(leaf.bytes,source.bytes);assert.equal(leaf.content_hash,source.content_hash);}
  for(const [path,hash] of before)assert.equal(sha(readFileSync(new URL(path,root),"utf8")),hash);
});
for(const name of ["fixed_mutation","empty","wrong_hash","missing_role","duplicate_leaf","undeclared_role","duplicate_declared_role"] as const) test(`05 project_static_artifacts rejects ${name}`,()=>{
  const d=extraction();let leaves=[...d.source_leaves];let roles=d.declared_operation_roles;
  if(name==="fixed_mutation")leaves[0]={...leaves[0]!,path:expected.fixed_files[7]};
  if(name==="empty")leaves[0]={...leaves[0]!,bytes:"",content_hash:sha("")};
  if(name==="wrong_hash")leaves[0]={...leaves[0]!,content_hash:sha("wrong")};
  if(name==="missing_role")leaves=leaves.slice(1);
  if(name==="duplicate_leaf")leaves.push(leaves[0]!);
  if(name==="undeclared_role")leaves[0]={...leaves[0]!,role:"invented"};
  if(name==="duplicate_declared_role")roles={[O]:["handler","test","handler"]};
  const {p,deps,pub}=local({...d,source_leaves:leaves,declared_operation_roles:roles});stable_failure(()=>project_static_artifacts(p,deps,pub,[]));
});
test("05 project_static_artifacts allows only exact source-declared optional role paths",()=>{
  const d=extraction(),bytes="export const decoder = (input: unknown) => input;\n";
  const optional={path:"src/p1/source/run/decoder.ts",bytes,content_hash:sha(bytes),operation_ref:O,role:"decoder",target_slot_refs:[]};
  const {p,deps,pub}=local({...d,declared_operation_roles:{[O]:["handler","test","decoder"]},source_leaves:[...d.source_leaves,optional]});assert.equal(project_static_artifacts(p,deps,pub,[]).overlay_leaves.length,3);
});
test("05 projection rejects roles for undeclared Operations even without materialized leaves", () => {
  for (const roles of [[], ["handler", "test"]]) {
    const declaration = extraction();
    const {p, deps, pub} = local({...declaration, declared_operation_roles: {
      ...declaration.declared_operation_roles, [`${C}#/operations/undeclared`]: roles,
    }});
    stable_failure(() => project_static_artifacts(p, deps, pub, []));
  }
});
test("05 project_static_artifacts rejects unknown, missing and duplicate target Slots",()=>{
  const {p,deps,pub}=local();stable_failure(()=>project_static_artifacts(p,deps,pub,[`${C}#/slots/invented`]));stable_failure(()=>project_static_artifacts(p,deps,pub,[expected.slots.operation_ref.slot_ref]));
  stable_failure(()=>project_static_artifacts(p,deps,pub,[expected.slots.operation_ref.slot_ref,expected.slots.operation_ref.slot_ref]));
});
test("05 closures cannot be forged, copied or mixed between source profiles",()=>{
  const a=local(),b=local();stable_failure(()=>derive_public_surface_closure(a.p,{...a.deps}));stable_failure(()=>project_static_artifacts(a.p,b.deps,a.pub,[]));
  const projection=project_static_artifacts(a.p,a.deps,a.pub,[]);stable_failure(()=>register_and_handoff_static_projection(a.p,a.pub,{...projection},new BusinessStaticRegistry()));
});
for(const input of [extraction(),publication().declaration]) test(`05 register_and_handoff_static_projection ${input.public_interface_refs.length} interfaces: exact static references, no runtime execution`,()=>{
  const p=profile(input),deps=resolve_dependency_closure(p,[]),pub=derive_public_surface_closure(p,deps);
  const projection=project_static_artifacts(p,deps,pub,[]),registry=new BusinessStaticRegistry();
  const result=register_and_handoff_static_projection(p,pub,projection,registry);
  // The registered ref is the Framework-minted profile ref (a step-5
  // output), never a declaration input (duty restoration 2026-11-29).
  assert.equal(p.extraction_profile_ref,`${C}#/extraction_profile`);
  assert.equal(result.registered_extraction_profile_ref,p.extraction_profile_ref);
  assert.strictEqual(result.source_exact_public_closure,pub);
  assert.deepEqual(result.static_contract_refs,{capability_contract_ref:C,
    capability_contract_content_hash:p.source.capability_contract_content_hash});
  const lookup=registry.lookup_business_object(p.extraction_profile_ref);assert.ok(lookup.outcome_type==="lookup_result"&&lookup.lookup_result.length===1);
  assert.equal(lookup.outcome_type==="lookup_result"&&lookup.lookup_result[0]!.registry_rule,STATIC_EXTRACTION_REGISTRY_RULE_REF);
  assert.ok(!Object.hasOwn(result,"runtime_result"));assert.ok(!Object.hasOwn(result,"execution_receipt"));
});
test("05 handoff compares exact registered Contract lineage, not hash alone",()=>{
  const {p,deps,pub}=local();const projection=project_static_artifacts(p,deps,pub,[]),registry=new BusinessStaticRegistry();
  const original=registry.lookup_business_object.bind(registry);
  registry.lookup_business_object=query=>{const outcome=original(query);return outcome.outcome_type==="lookup_result"?{...outcome,lookup_result:outcome.lookup_result.map(ref=>({...ref,object_contract:"Q.WRONG.CONTRACT@V0001"}))}:outcome;};
  stable_failure(()=>register_and_handoff_static_projection(p,pub,projection,registry));
});
test("05 REGISTRY register/resolve/lookup: exact static records and disjoint success variants",()=>{
  const r=new BusinessStaticRegistry(),reference={object_ref:`${C}#/objects/static`,object_contract:C,registry_rule:`${C}#/registry/static`,content_hash:sha("source projection")};
  const first=r.register_business_object(reference);assert.ok(first.outcome_type==="registration_receipt"&&JSON.stringify(first.registration_receipt)===JSON.stringify(reference));assert.deepEqual(r.register_business_object(reference),first);
  const resolved=r.resolve_business_object(reference.object_ref);assert.ok(resolved.outcome_type==="exact_resolution"&&JSON.stringify(resolved.exact_resolution)===JSON.stringify(reference));
  const lookup=r.lookup_business_object(reference.object_ref);assert.ok(lookup.outcome_type==="lookup_result"&&lookup.lookup_result.length===1);
  const missing=r.resolve_business_object(`${C}#/objects/unknown`);assert.equal(missing.outcome_type,"stable_error");
  const conflict=r.register_business_object({...reference,content_hash:sha("conflicting")});assert.equal(conflict.outcome_type,"stable_error");
});
test("05 REGISTRY refuses callbacks and Runtime artifacts in static registration",()=>{
  let calls=0;const r=new BusinessStaticRegistry();const result=r.register_business_object(Object.assign({object_ref:`${C}#/objects/static`,object_contract:C,registry_rule:`${C}#/registry/static`,content_hash:sha("source projection")},{execute:()=>{calls++;}}));
  assert.equal(result.outcome_type,"stable_error");assert.equal(calls,0);
});

test("05 project_static_artifacts binds only an exact predeclared source target Slot",()=>{
  const d=extraction(),target=expected.slots.capability_ref.slot_ref;
  const declaration={...d,source_leaves:d.source_leaves.map((leaf,index)=>index?leaf:{...leaf,target_slot_refs:[target]})};
  const {p,deps,pub}=local(declaration);const result=project_static_artifacts(p,deps,pub,[target]);
  assert.deepEqual(result.overlay_leaves[0]!.target_slot_refs,[target]);
  assert.equal(result.overlay_leaves[0]!.bytes,d.source_leaves[0]!.bytes);assert.equal(result.overlay_leaves[0]!.content_hash,d.source_leaves[0]!.content_hash);
});

test("05 handoff rejects conflicting static registration rather than reporting successful delivery",()=>{
  const {p,deps,pub}=local(),projection=project_static_artifacts(p,deps,pub,[]),registry=new BusinessStaticRegistry();
  registry.register_business_object({object_ref:p.extraction_profile_ref,object_contract:C,registry_rule:STATIC_EXTRACTION_REGISTRY_RULE_REF,content_hash:sha("different static projection")});
  stable_failure(()=>register_and_handoff_static_projection(p,pub,projection,registry));
});

test("05 publication refuses a direct Handler file as its public entry",()=>{
  stable_failure(()=>profile({...publication().declaration,public_entry_ref:"src/p1/source/run/handler.ts"}));
});

test("05 extraction decoder cannot replace the hash-bound source selection",()=>{
  const view={...source_view(),extraction:publication().declaration};
  const bytes=JSON.stringify(view);
  stable_failure(()=>load_p1_source(bytes,C,sha(bytes),()=>({...view,extraction:extraction()})));
  stable_failure(()=>load_p1_source(bytes+" ",C,sha(bytes),JSON.parse));
});
