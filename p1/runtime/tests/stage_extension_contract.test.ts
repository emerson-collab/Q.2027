import assert from "node:assert/strict";
import test from "node:test";
import { create_p1_capability_stage_extension, resolve_p1_general_framework_connection, resolve_p1_framework_anchor } from "../code/stage_extension_contract.ts";
import { project_p1_capability_general_slots, revalidate_general_slots } from "../code/stage_extension_contract.ts";
import { expected } from "./v0197_expectations.ts";
import { C,I,O,fixture,project,source_view,stable_failure,with_operation } from "./fixtures.ts";

test("01 project_p1_capability_general_slots: immutable exact per-subject pairs",()=>{
  const {slots,source}=project();
  assert.strictEqual(slots.source,source);
  assert.equal(slots.capability_contract_content_hash,source.capability_contract_content_hash);
  const groups=[expected.groups.capability_identity,expected.groups.operation_identity,[...expected.groups.interface_identity,"operation_ref"]];
  const identities=[source.view.capability_identity,source.view.operations[0]!.operation_identity,source.view.interfaces[0]!.interface_identity];
  slots.subjects.forEach((subject,index)=>{
    assert.deepEqual(Object.keys(subject.bindings),groups[index]);
    for(const key of groups[index]!) assert.deepEqual(subject.bindings[key as keyof typeof expected.slots],{slot_ref:expected.slots[key as keyof typeof expected.slots].slot_ref,value:(identities[index] as Record<string,string>)[key]});
    assert.ok(Object.isFrozen(subject.bindings));
  });
});
for(const key of expected.groups.capability_identity) test(`01 project: rejects drift in ${key}`,()=>{
  const f=project();stable_failure(()=>project_p1_capability_general_slots({...f.facts,capability_identity:{...f.facts.capability_identity,[key]:"drift"}}));
});
for(const subject of ["operation_identity","interface_identity"] as const) {
  test(`01 project: rejects missing ${subject} subject`,()=>{const f=project();stable_failure(()=>project_p1_capability_general_slots({...f.facts,[subject]:[]}));});
  test(`01 project: rejects duplicated ${subject} subject`,()=>{const f=project();stable_failure(()=>project_p1_capability_general_slots({...f.facts,[subject]:[...f.facts[subject],...f.facts[subject]]}));});
}
test("01 project: refuses an Interface association absent from actual frozen source",()=>{
  const f=project();stable_failure(()=>project_p1_capability_general_slots({...f.facts,interface_identity:[{...f.facts.interface_identity[0]!,operation_ref:`${C}#/operations/other`}]}));
});
test("01 resolve_p1_general_framework_connection: preserves every source semantic and Method",()=>{
  const f=project();const result=resolve_p1_general_framework_connection(f.slots);
  assert.deepEqual(result.general_slots.subjects,f.slots.subjects);
  assert.deepEqual(result.interfaces[0]!.source,f.source.view.interfaces[0]);
  assert.deepEqual(result.interfaces[0]!.operation,f.source.view.operations[0]);
  assert.equal(result.interfaces[0]!.anchor.source_method_ref,"owner_run");
  assert.equal(result.interfaces[0]!.anchor.framework_entry_method_ref,"invoke_business_operation");
  assert.ok(Object.isFrozen(result.interfaces));
});
for(const mutation of ["value","slot","hash","subject","extra"] as const) test(`01 connection: rejects altered ${mutation}`,()=>{
  const f=project();const subjects=[...structuredClone(f.slots.subjects)];
  const binding=subjects[0]!.bindings.capability_ref as {value:string;slot_ref:string};
  if(mutation==="value")binding.value="changed";
  if(mutation==="slot")binding.slot_ref=expected.slots.operation_ref.slot_ref;
  if(mutation==="subject")subjects[0]={...subjects[0]!,source_subject_ref:"unknown"};
  if(mutation==="extra")Object.assign(subjects[0]!.bindings,{runtime_result:{value:"x",slot_ref:"x"}});
  stable_failure(()=>resolve_p1_general_framework_connection({...f.slots,subjects,capability_contract_content_hash:mutation==="hash"?"wrong":f.slots.capability_contract_content_hash}));
});
test("01 connection: rejects missing Interface layer before Operation binding",()=>{
  const view=source_view();const bad={...view,interfaces:[{...view.interfaces[0]!,dynamic_mount:[]}]};
  stable_failure(()=>resolve_p1_general_framework_connection(project(bad).slots));
});
test("01 create_p1_capability_stage_extension: exact native members and empty optional refs",()=>{
  const f=project();const extension=create_p1_capability_stage_extension({general_slots:f.slots,implementation_ref:C,provided_interface_refs:[I]});
  assert.deepEqual(extension,{stage_id:"P1",stage_role:"NONE",stage_contract_ref:expected.contract_ref,implementation_ref:C,provided_interface_refs:[I],consumed_interface_refs:expected.stage_extension.consumed_interface_refs,hook_consumer_refs:[],hook_binding_refs:[],port_refs:[],upstream_runtime_ref:expected.stage_extension.upstream_runtime_ref,runtime_provider_symbol_ref:expected.stage_extension.runtime_provider_symbol_ref,status:"active",rule_version_ref:expected.contract_ref});
  assert.ok(Object.isFrozen(extension.provided_interface_refs));
});
for(const key of ["hook_consumer_refs","hook_binding_refs","port_refs"] as const) test(`01 extension: accepts declared ${key} and rejects invented references`,()=>{
  const refs=[`${C}#/${key}/declared`];
  const f=project(with_operation(source_view(),{[key]:refs}));
  const binding={general_slots:f.slots,implementation_ref:C,provided_interface_refs:[I]};
  assert.deepEqual(create_p1_capability_stage_extension({...binding,[key]:refs})[key],refs);
  stable_failure(()=>create_p1_capability_stage_extension({...binding,[key]:[`${C}#/${key}/unknown`]}));
});
for(const update of [{implementation_ref:"Q.OTHER@CURRENT"},{provided_interface_refs:[]},{provided_interface_refs:[`${C}#/interfaces/unknown`]},{provided_interface_refs:[I,I]}]) test(`01 extension: rejects ${JSON.stringify(update)}`,()=>{
  const f=project();stable_failure(()=>create_p1_capability_stage_extension({general_slots:f.slots,implementation_ref:C,provided_interface_refs:[I],...update}));
});
test("01 register_business_operation: no execution, source route bytes and idempotence",()=>{
  const f=fixture();const route=f.register();
  assert.deepEqual(route,{route_key:O,capability_id:"source",operation_id:"run",interface_ref:I});
  assert.deepEqual(f.events,[]);assert.deepEqual(f.register(),route);assert.ok(Object.isFrozen(route));
});
for(const field of ["manifest","qreg","qconfig","operation_contract","policy_refs","hook_binding_refs"] as const) test(`01 register: rejects changed ${field} value`,()=>{
  const f=fixture();const changed={...f.fields,[field]:{...f.fields[field],value:field.endsWith("refs")?[`${C}#/refs/undeclared`]:"wrong"}};
  stable_failure(()=>f.registry.register_business_operation(f.slots,f.handler,changed as typeof f.fields,f.authorization,f.hooks,f.proof));assert.deepEqual(f.events,[]);
});
for(const property of ["value_ref","source_class","accepted_source_fact","binding_phase"] as const) test(`01 register: rejects changed static ${property}`,()=>{
  const f=fixture();const fields={...f.fields,manifest:{...f.fields.manifest,[property]:"wrong"}};
  stable_failure(()=>f.registry.register_business_operation(f.slots,f.handler,fields as typeof f.fields,f.authorization,[],f.proof));
});
test("01 register: callable Handler and authorization are mandatory",()=>{
  const f=fixture();
  stable_failure(()=>f.registry.register_business_operation(f.slots,null as never,f.fields,f.authorization,[],f.proof));
  stable_failure(()=>f.registry.register_business_operation(f.slots,f.handler,f.fields,null as never,[],f.proof));
});
test("01 register: missing semantic binding rejects generic callable carrier",()=>{
  const view=source_view();const operations=view.operations.map(op=>{const copy={...op} as Record<string,unknown>;delete copy.enforcement_bindings;return copy as unknown as typeof op;});
  const f=fixture({view:{...view,operations}});
  stable_failure(()=>f.register());assert.deepEqual(f.events,[]);
});
test("01 register: each applicable member must have its own exact executable link",()=>{
  const f=fixture();stable_failure(()=>f.register({...f.proof,bindings:f.proof.bindings.slice(1)}));
  stable_failure(()=>f.register({...f.proof,bindings:f.proof.bindings.map((link,index)=>index?link:{...link,exact_p0_accepted_path_or_operation_enforcement_ref:`${O}/enforcement/invented`})}));
});
test("01 register: a conflicting Handler cannot replace a registered Operation",()=>{
  const f=fixture();f.register();stable_failure(()=>f.registry.register_business_operation(f.slots,()=>null,f.fields,f.authorization,[],f.proof));
});
test("01 invoke_business_operation: authorizes before one actual P0 attempt",async()=>{
  const f=fixture();f.register();const result=await f.registry.invoke_business_operation(f.path,f.input,f.context);
  assert.equal(result.outcome_type,"response");assert.ok(result.outcome_type==="response"&&result.response&&JSON.stringify(result.response)==='{"amount":6}');
  assert.equal(result.operation_attempt,1);assert.deepEqual(f.events,["authorization","operation"]);
});
test("01 invoke_business_operation: unresolved route returns stable error with zero attempts",async()=>{
  const f=fixture();const result=await f.registry.invoke_business_operation(f.path,f.input,f.context);
  assert.equal(result.outcome_type,"stable_error");assert.equal(result.operation_attempt,0);assert.deepEqual(f.events,[]);assert.ok(!("runtime_result"in result));
});

test("01 registration supports additional source-declared Interface only for the same executable binding",async()=>{
  const {obligations,allow}=await import("./fixtures.ts");
  const first=source_view();const view={...first,interfaces:[...first.interfaces,{...first.interfaces[0]!,interface_identity:{...first.interfaces[0]!.interface_identity,interface_ref:`${C}#/interfaces/second`,method_ref:"owner_second"}}]};
  const links=view.interfaces.flatMap((_,iface)=>obligations(view,iface).map((ob,index)=>({source_subject_ref:ob.source_subject_ref,source_fact_or_semantic_member_ref:ob.source_fact_or_semantic_member_ref,enforcement_ref:`${O}/enforcement/member_${index}`,verified_binding_evidence_ref:`${C}#/bindings/member_${index}`})));
  const unique=[...new Map(links.map(link=>[JSON.stringify(link),link])).values()];
  const boundView=with_operation(view,{enforcement_bindings:unique});
  let attempts=0;const handler=()=>{attempts++;return "owner";};
  const a=fixture({view:boundView,handler,authorization:allow});a.register();
  const b=fixture({view:boundView,handler,authorization:allow,registry:a.registry,interface_index:1});b.register();
  const result=await a.registry.invoke_business_operation(b.path,b.input,b.context,undefined,b.iface.interface_identity.interface_ref);
  assert.equal(result.outcome_type,"response");assert.equal(attempts,1);
  const ambiguous=await a.registry.invoke_business_operation(a.path,a.input,a.context);assert.equal(ambiguous.outcome_type,"stable_error");assert.equal(attempts,1);
  stable_failure(()=>a.registry.register_business_operation(a.slots,handler,a.fields,()=>({authorized:true,authorization_receipt:"different"}),[],a.proof));
});

test("01 exported registration/invocation functions use the same existing P0 dispatch path",async()=>{
  const api=await import("../code/business_operation_registry.ts");const f=fixture();
  const route=api.register_business_operation(f.slots,f.handler,f.fields,f.authorization,[],f.proof);
  assert.equal(route.route_key,O);const outcome=await api.invoke_business_operation(f.path,f.input,f.context);
  assert.equal(outcome.operation_attempt,1);assert.equal(outcome.outcome_type,"response");
});

test("01 StageExtension preserves the explicit implementation Ref independently of the Capability Contract", () => {
  const f = project();
  const implementation_ref = "Q.TEST.IMPLEMENTATION.SOURCE@V0001";
  const extension = create_p1_capability_stage_extension({general_slots: f.slots, implementation_ref, provided_interface_refs: [I]});
  assert.equal(extension.implementation_ref, implementation_ref);
  assert.equal(extension.stage_contract_ref, expected.contract_ref);
});
test("01 registration preserves the source owner's explicit implementation binding", async () => {
  const implementation_ref = "Q.TEST.IMPLEMENTATION.SOURCE@V0001";
  const f = fixture({view: {...source_view(), implementation_ref}});
  f.register();
  assert.equal(f.registry.resolve_route(f.path).stage_extension.implementation_ref, implementation_ref);
  const outcome = await f.registry.invoke_business_operation(f.path, f.input, f.context);
  assert.equal(outcome.operation_attempt, 1);
  assert.deepEqual(f.events, ["authorization", "operation"]);
});
test("01 absent source implementation authority blocks registration before execution", () => {
  const {implementation_ref: _implementation, ...view} = source_view();
  const f = fixture({view});
  stable_failure(() => f.register(), "P1_IMPLEMENTATION_BINDING_MISSING");
  assert.deepEqual(f.events, []);
  stable_failure(() => f.registry.resolve_route(f.path), "P1_ROUTE_UNRESOLVED");
});
