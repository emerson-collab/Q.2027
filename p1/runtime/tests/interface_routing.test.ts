import assert from "node:assert/strict";
import test from "node:test";
import { P1_INTERFACES,P1_FRAMEWORK_ANCHOR_CROSSWALK,P1_SURFACE_ANCHORS } from "../code/stage_extension_contract.ts";
import { resolve_p1_framework_anchor,validate_interface_layers,validate_interface_outcomes,select_existing_anchor_entry,resolve_exact_operation_route,preserve_listener_boundary,dispatch_existing_event,publish_business_event,consume_business_event,validate_request_members } from "../code/business_operation_registry.ts";
import { bind_business_hook,evaluate_business_hook } from "../code/business_hook_consumer.ts";
import { expected,publish_condition_evaluation } from "./v0197_expectations.ts";
import { C,I,O,fixture,hook,source_view,stable_failure,with_operation,obligations } from "./fixtures.ts";
test("03 exact ten Interface, four Surface Anchor and eight Kind catalogs",()=>{
  assert.deepEqual(P1_INTERFACES,expected.interfaces);assert.equal(Object.keys(P1_INTERFACES).length,10);
  assert.deepEqual(P1_SURFACE_ANCHORS,expected.anchors);assert.equal(Object.keys(P1_SURFACE_ANCHORS).length,4);
  assert.deepEqual(P1_FRAMEWORK_ANCHOR_CROSSWALK,expected.kinds);assert.equal(Object.keys(P1_FRAMEWORK_ANCHOR_CROSSWALK).length,8);
});
for(const [name,iface] of Object.entries(expected.interfaces)) {
  test(`03 validate_interface_layers ${name}: exact independent field lists`,()=>{
    const result=validate_interface_layers(iface);assert.deepEqual(result,iface);assert.ok(Object.isFrozen(result));
    for(const layer of ["path","static_mount","dynamic_mount"] as const) assert.deepEqual(result[layer],iface[layer]);
  });
  test(`03 validate_interface_layers ${name}: missing/duplicate/cross-layer fields rejected`,()=>{
    for(const layer of ["path","static_mount","dynamic_mount"] as const) stable_failure(()=>validate_interface_layers({...iface,[layer]:[]}));
    stable_failure(()=>validate_interface_layers({...iface,path:[...iface.path,iface.path[0]]}));
    stable_failure(()=>validate_interface_layers({...iface,dynamic_mount:[iface.path[0],...iface.dynamic_mount]}));
  });
}
for(const [kind,entry] of Object.entries(expected.kinds)) {
  test(`03 select_existing_anchor_entry ${kind}: exact Method policy and owner Operation`,()=>{
    const method_ref=entry.surface === "EVENT"?entry.framework_entry_method_ref:"owner_method";
    const input={surface:entry.surface,kind,method_ref,operation_ref:O};
    const anchor=select_existing_anchor_entry(input,O);
    assert.deepEqual(anchor,{...entry,source_method_ref:method_ref});assert.ok(Object.isFrozen(anchor));
    assert.deepEqual(resolve_p1_framework_anchor(input),anchor);
    stable_failure(()=>select_existing_anchor_entry(input,`${C}#/operations/other`));
    stable_failure(()=>resolve_p1_framework_anchor({...input,surface:"UNKNOWN"}));
    stable_failure(()=>resolve_p1_framework_anchor({...input,method_ref:""}));
    if(entry.surface === "EVENT")stable_failure(()=>resolve_p1_framework_anchor({...input,method_ref:"owner_method"}));
  });
}
test("03 internal/dependency CALL remain separate framework paths, not extra concrete anchors",()=>{
  assert.equal(expected.interfaces.internal_call_invoke.method_ref,"invoke_internal_call");
  assert.equal(expected.interfaces.dependency_invoke.method_ref,"invoke_dependency");
  stable_failure(()=>resolve_p1_framework_anchor({surface:"CALL",kind:"INTERNAL_CALL",method_ref:"invoke_internal_call"}));
});
for(const override of [O.toLowerCase(),` ${O}`,`${O} `,`alias:${O}`,"sha256:"+"a".repeat(64)]) test(`03 resolve_exact_operation_route rejects altered bytes ${override}`,()=>stable_failure(()=>resolve_exact_operation_route(O,O,override)));
test("03 resolve_exact_operation_route: exact bytes survive and unbound refs fail",()=>{
  assert.equal(resolve_exact_operation_route(O,O,O),O);stable_failure(()=>resolve_exact_operation_route(O,`${C}#/operations/other`));stable_failure(()=>resolve_exact_operation_route("Q.NO_VERSION","Q.NO_VERSION"));
});
for(const [id,iface] of Object.entries(expected.interfaces) as [keyof typeof expected.interfaces, typeof expected.interfaces[keyof typeof expected.interfaces]][]) {
  const payload=iface.kind==="HOOK_BIND"?"binding_receipt":iface.kind==="HOOK_EVALUATE"?"hook_decision":iface.kind==="REGISTRY_REGISTER"?"registration_receipt":iface.kind==="REGISTRY_RESOLVE"?"exact_resolution":iface.kind==="REGISTRY_LOOKUP"?"lookup_result":"response";
  test(`03 validate_interface_outcomes ${id}: exclusive StableError, exact correlation`,()=>{
    const failure={outcome_type:"stable_error",stable_error:{code:"OWNER_INVALID",message:"Owner refused"},trace_id:"trace",request_id:"request",...(iface.surface==="EVENT"?{subject_ref:"subject"}:{})};
    assert.doesNotThrow(()=>validate_interface_outcomes(id,failure,{trace_id:"trace",request_id:"request"}));
    stable_failure(()=>validate_interface_outcomes(id,{...failure,[payload]:{}}));
    stable_failure(()=>validate_interface_outcomes(id,{...failure,outcome_type:"unknown"}));
    stable_failure(()=>validate_interface_outcomes(id,{...failure,stable_error:{message:"missing code"}}));
    stable_failure(()=>validate_interface_outcomes(id,failure,{trace_id:"other",request_id:"request"}));
    if(iface.surface !== "EVENT")assert.doesNotThrow(()=>validate_interface_outcomes(id,{outcome_type:payload,[payload]:{},trace_id:"trace",request_id:"request"}));
  });
}
test("03 EVENT failure outcomes preserve existing subject, trace and request correlation",()=>{
  for(const id of ["business_event_publish","business_event_consume"] as const){
    const failure={outcome_type:"stable_error",stable_error:{code:"OWNER_INVALID",message:"Owner refused"},
      subject_ref:"owner-subject",trace_id:"trace",request_id:"request"};
    assert.doesNotThrow(()=>validate_interface_outcomes(id,failure,{trace_id:"trace",request_id:"request"}));
    for(const field of ["subject_ref","trace_id","request_id"] as const){
      stable_failure(()=>validate_interface_outcomes(id,{...failure,[field]:""}));
    }
    stable_failure(()=>validate_interface_outcomes(id,{...failure,subject_ref:undefined}));
    stable_failure(()=>validate_interface_outcomes(id,{...failure,subject_ref:"owner-subject",trace_id:"other"},{trace_id:"trace",request_id:"request"}));
  }
});
test("03 validate_interface_outcomes rejects cross-Surface success payloads",()=>{
  stable_failure(()=>validate_interface_outcomes("business_operation_invoke",{outcome_type:"response",response:1,hook_decision:{decision:"continue"}}));
});
test("03 validate_interface_outcomes rejects an invented EVENT RuntimeResult/Receipt",()=>{
  stable_failure(()=>validate_interface_outcomes("business_event_consume",{outcome_type:"response",response:1,subject_ref:"subject",trace_id:"trace",request_id:"request",runtime_result:{},execution_receipt:{},evidence_ref:"invented"}));
});
for(const kind of ["EVENT_CONSUME"] as const) test(`03 dispatch_existing_event ${kind}: exact source target, opaque input, real P0 result`,async()=>{
  let seen:unknown,calls=0;const input={target_operation_ref:"caller-cannot-select",amount:3};
  const f=fixture({view:source_view(kind),handler:(value,context)=>{seen=value;calls++;assert.equal(context.operation_ref,O);return {delivered:true};}});f.register();
  const method=consume_business_event;
  const result=await method(f.registry,I,f.path,input,f.context,"owner-subject");
  assert.equal(result.outcome_type,"response");assert.strictEqual(seen,input);assert.equal(calls,1);assert.equal(result.subject_ref,"owner-subject");
  assert.ok("runtime_result"in result&&result.runtime_result.outcome==="success");assert.ok("execution_receipt"in result&&result.execution_receipt.invocation_id===f.context.invocation_id);
  const wrong=publish_business_event;
  await assert.rejects(()=>wrong(f.registry,I,f.path,input,f.context,"owner-subject"));assert.equal(calls,1);
});
test("03 dispatch_existing_event rejects CALL, unregistered targets and undeclared Listener",async()=>{
  const f=fixture();f.register();await assert.rejects(()=>dispatch_existing_event(f.registry,I,f.path,f.input,f.context,"subject"));
  const e=fixture({view:source_view("EVENT_CONSUME")});e.register();
  await assert.rejects(()=>dispatch_existing_event(e.registry,I,e.path,e.input,e.context,"subject",{source_listener_ref:`${C}#/listeners/unknown`,supplied_listener_ref:`${C}#/listeners/unknown`}));
  await assert.rejects(()=>dispatch_existing_event(e.registry,`${C}#/interfaces/unknown`,e.path,e.input,e.context,"subject"));
  assert.deepEqual(e.events,[]);
});
test("03 preserve_listener_boundary accepts exact source declaration and rejects substitution",async()=>{
  const ref=`${C}#/listeners/declared`;assert.doesNotThrow(()=>preserve_listener_boundary(null,null));assert.doesNotThrow(()=>preserve_listener_boundary(ref,ref));
  stable_failure(()=>preserve_listener_boundary(null,ref));stable_failure(()=>preserve_listener_boundary(ref,`${C}#/listeners/other`));
  const view=source_view("EVENT_CONSUME");const f=fixture({view:{...view,interfaces:[{...view.interfaces[0]!,listener_ref:ref}]}});f.register();
  const result=await dispatch_existing_event(f.registry,I,f.path,f.input,f.context,"subject",{source_listener_ref:ref,supplied_listener_ref:ref});assert.equal(result.operation_attempt,1);
});
test("03 bind_business_hook returns P0 validation Receipt or stable error without executing consumer",()=>{
  let calls=0;const binding=hook("before_process",()=>{calls++;return {decision:"continue"};});
  const result=bind_business_hook({binding});assert.equal(result.outcome_type,"binding_receipt");
  assert.ok(result.outcome_type==="binding_receipt"&&result.binding_receipt.binding_ref===binding.binding_ref&&result.binding_receipt.outcome==="validated");assert.equal(calls,0);
  const invalid=bind_business_hook({binding:{...binding,provider_bind_interface_ref:"wrong" as never}});assert.equal(invalid.outcome_type,"stable_error");assert.equal(calls,0);
});
test("03 evaluate_business_hook preserves Envelope/Decision and correlated source errors",async()=>{
  const f=fixture();const envelope={hook_point_ref:"before_process" as const,trace_id:"trace",request_id:"request",invocation_id:"invocation",runtime_context:f.context};
  const binding=hook("before_process",seen=>{assert.strictEqual(seen,envelope);return {decision:"continue"};});
  const result=await evaluate_business_hook(binding.consumer,envelope);assert.ok(result.outcome_type==="hook_decision"&&result.hook_decision.decision==="continue");assert.equal(result.trace_id,"trace");
  const error=await evaluate_business_hook({...binding.consumer,evaluate:()=>{throw Object.assign(new Error("Owner Hook failed"),{code:"OWNER_HOOK_FAILED"});}},envelope);
  assert.ok(error.outcome_type==="stable_error"&&error.stable_error.code==="OWNER_HOOK_FAILED");assert.equal(error.request_id,"request");
  const invalid=await evaluate_business_hook({...binding.consumer,evaluate:()=>({decision:"retry" as never})},envelope);assert.equal(invalid.outcome_type,"stable_error");
});
test("03 validate_request_members refuses missing and extra request fields",()=>{
  assert.doesNotThrow(()=>validate_request_members({input:1},["input"]));stable_failure(()=>validate_request_members({},["input"]));stable_failure(()=>validate_request_members({input:1,runtime_result:{}},["input"]));
});

test("03 EVENT validation rejects substituted Receipt and mismatched actual P0 correlation",async()=>{
  const f=fixture({view:source_view("EVENT_CONSUME")});f.register();
  const result=await consume_business_event(f.registry,I,f.path,f.input,f.context,"subject");
  assert.doesNotThrow(()=>validate_interface_outcomes("business_event_consume",result,f.path));
  stable_failure(()=>validate_interface_outcomes("business_event_consume",{...result,execution_receipt:{}},f.path));
  stable_failure(()=>validate_interface_outcomes("business_event_consume",{...result,trace_id:"different"},f.path));
});

// The exact 03/M02 sources have no operand schema. These tests deliberately do
// not invent a successful EQ/EXISTS/IN fixture and call it source conformance.
function publish_view(condition: unknown = {type:"EQ",params:{}}) {
  const view=source_view("EVENT_PUBLISH");
  return with_operation(view,{event_publish:{interface_ref:I,publish_condition:condition}});
}
async function complete(f: ReturnType<typeof fixture>) {
  const outcome=await f.registry.invoke_business_operation(f.path,f.input,f.context,undefined,I);
  assert.ok("runtime_result" in outcome);
  return outcome;
}
test("03 EVENT_PUBLISH requires post-return handoff and never runs Operation from dispatch",async()=>{
  const f=fixture({view:publish_view()});f.register();
  for(const method of [dispatch_existing_event,publish_business_event]) {
    await assert.rejects(()=>method(f.registry,I,f.path,f.input,f.context,"subject"),{code:"P1_EVENT_OUTCOME_REQUIRED"});
  }
  assert.deepEqual(f.events,[]);
});
for(const type of publish_condition_evaluation.allowed_predicate_forms) test(`03 ${type}: exact Owner declaration refuses missing operand schema without guessing params`,async()=>{
  const f=fixture({view:publish_view({type,params:{}})});f.register();
  const outcome=await complete(f);
  for(const method of [dispatch_existing_event,publish_business_event]) {
    await assert.rejects(()=>method(f.registry,I,f.path,{publish_condition:true,target_operation_ref:"caller"},f.context,"subject",undefined,outcome),
      error=>error instanceof Error && (error as Error & {code:string}).code==="P1_EVENT_PUBLISH_SOURCE_MISSING" && error.message.includes(type) && error.message.includes("operand schema"));
  }
  assert.deepEqual(f.events,["authorization","operation"]);
  assert.equal(outcome.outcome_type,"response");assert.equal(outcome.execution_receipt.outcome_type,"response");
  assert.equal(outcome.runtime_result.outcome,"success");assert.equal(outcome.semantic_delivery_status,"SEMANTIC_DELIVERY_NOT_PROVEN");
  assert.ok(!Object.hasOwn(outcome,"evidence_ref"));
});
for(const condition of [null,"always",{}, {type:"AND",params:{}},{type:"EQ"},{type:"IN",params:null},{type:"EXISTS",params:undefined}, {type:"EQ",params:{},extra:true}]) {
  test(`03 malformed condition rejected: ${JSON.stringify(condition)}`,async()=>{
    const f=fixture({view:publish_view(condition)});f.register();const outcome=await complete(f);
    await assert.rejects(()=>publish_business_event(f.registry,I,f.path,f.input,f.context,"subject",undefined,outcome));
    assert.deepEqual(f.events,["authorization","operation"]);
  });
}
test("03 missing/cross-Operation event declaration is never replaced by caller condition",async()=>{
  for(const view of [source_view("EVENT_PUBLISH"),with_operation(publish_view(),{event_publish:{interface_ref:`${C}#/interfaces/other`,publish_condition:{type:"EQ",params:{}}}})]) {
    const f=fixture({view});f.register();const outcome=await complete(f);
    await assert.rejects(()=>publish_business_event(f.registry,I,f.path,{event_publish:{interface_ref:I,publish_condition:{type:"EQ",params:true}}},f.context,"subject",undefined,outcome),{code:"P1_EVENT_CONDITION_INVALID"});
    assert.deepEqual(f.events,["authorization","operation"]);
  }
});
test("03 publish rejects cloned outcomes, different source bytes, executables and correlations",async()=>{
  const f=fixture({view:publish_view()});f.register();const outcome=await complete(f);
  await assert.rejects(()=>publish_business_event(f.registry,I,f.path,f.input,f.context,"subject",undefined,{...outcome}),{code:"P1_EVENT_OUTCOME_REQUIRED"});
  for(const context of [{...f.context,invocation_id:"other"},{...f.context,trace_id:"other"},{...f.context,binding_set_ref:`${C}#/bindings/other`}]) {
    await assert.rejects(()=>publish_business_event(f.registry,I,f.path,f.input,context,"subject",undefined,outcome),{code:"P1_BINDING_INVALID"});
  }
  for(const other of [fixture({view:publish_view({type:"IN",params:{}})}),fixture({view:publish_view(),handler:()=>7}),fixture({view:publish_view(),handler:f.handler,authorization:()=>({authorized:true,authorization_receipt:"other"})})]) {
    other.register();await assert.rejects(()=>publish_business_event(other.registry,I,other.path,other.input,other.context,"subject",undefined,outcome),{code:"P1_BINDING_INVALID"});
    assert.deepEqual(other.events,[]);
  }
  assert.deepEqual(f.events,["authorization","operation"]);
});
for(const value of [true,false]) test(`03 guessed ${value} condition/commit/evidence in input cannot authorize publication`,async()=>{
  const committed=new Map<string,number>();
  const f=fixture({view:publish_view({type:"EQ",params:value}),handler:()=>{committed.set("effect",1);return {committed:value};}});f.register();
  const outcome=await complete(f);const receipt=outcome.execution_receipt;
  await assert.rejects(()=>publish_business_event(f.registry,I,f.path,{committed:true,evidence_ref:"invocation#p0-outcome"},f.context,"subject",undefined,outcome),{code:"P1_EVENT_PUBLISH_SOURCE_MISSING"});
  // Actual test-owned effect survives; response fields are not commit proof.
  assert.equal(committed.get("effect"),1);assert.equal(outcome.outcome_type,"response");
  assert.strictEqual(outcome.execution_receipt,receipt);assert.equal(receipt.outcome_type,"response");
});
for(const mode of ["denied","error","completed_error"] as const) test(`03 publish blocks actual P0 ${mode} without another attempt`,async()=>{
  let attempts=0;
  const hooks=mode==="denied"?[hook("before_process",()=>({decision:"deny"}))]:mode==="completed_error"?[hook("after_process",()=>{throw Error("post-effect failure");})]:[];
  const base=source_view("EVENT_PUBLISH",hooks);
  const view=with_operation(base,{event_publish:{interface_ref:I,publish_condition:{type:"EQ",params:{}}}});
  const f=fixture({view,hooks,handler:()=>{attempts++;if(mode==="error")throw Error("operation failure");return 1;}});f.register();
  const outcome=await complete(f);const actual=outcome.runtime_result;
  await assert.rejects(()=>publish_business_event(f.registry,I,f.path,f.input,f.context,"subject",undefined,outcome),{code:"P1_EVENT_EXECUTION_UNSUCCESSFUL"});
  assert.equal(attempts,mode==="denied"?0:1);assert.equal(outcome.outcome_type,"stable_error");
  assert.strictEqual(outcome.runtime_result,actual);assert.equal(outcome.execution_receipt.outcome_type,"stable_error");
  if(mode==="completed_error")assert.ok(actual.outcome==="error"&&actual.business_effect_state==="completed");
});
test("03 consume evidence records real return/subject and rejects fabricated or exchanged evidence",async()=>{
  const f=fixture({view:source_view("EVENT_CONSUME")});f.register();
  const first=await consume_business_event(f.registry,I,f.path,f.input,f.context,"subject");
  const second=await consume_business_event(f.registry,I,f.path,f.input,{...f.context,invocation_id:"second"},"subject");
  assert.ok("evidence_ref" in first && "evidence_ref" in second);
  assert.notEqual(first.evidence_ref,`${f.context.invocation_id}#p0-outcome`);
  for(const change of [{evidence_ref:"invented"},{evidence_ref:second.evidence_ref},{subject_ref:"different"},{execution_receipt:second.execution_receipt},{runtime_result:second.runtime_result},{operation_attempt:0},{condition_evaluation_evidence_ref:first.evidence_ref}]) {
    stable_failure(()=>validate_interface_outcomes("business_event_consume",{...first,...change},f.path));
  }
  stable_failure(()=>validate_interface_outcomes("business_event_publish",first,f.path),"P1_EVENT_PUBLISH_SOURCE_MISSING");
  assert.doesNotThrow(()=>validate_interface_outcomes("business_event_consume",{...first},f.path));
});
for(const mode of ["authorization","denied","error"] as const) test(`03 consume ${mode} has exclusive error and no invented success/condition evidence`,async()=>{
  const hooks=mode==="denied"?[hook("before_process",()=>({decision:"deny"}))]:[];
  const f=fixture({view:source_view("EVENT_CONSUME",hooks),hooks,...(mode==="authorization"?{authorization:()=>({authorized:false})}:{}),handler:()=>{throw Error("failed");}});f.register();
  const outcome=await consume_business_event(f.registry,I,f.path,f.input,f.context,"subject");
  assert.equal(outcome.outcome_type,"stable_error");assert.equal(outcome.operation_attempt,mode==="error"?1:0);
  assert.ok(!Object.hasOwn(outcome,"response"));assert.ok(!Object.hasOwn(outcome,"evidence_ref"));
  assert.doesNotThrow(()=>validate_interface_outcomes("business_event_consume",outcome,f.path));
  stable_failure(()=>validate_interface_outcomes("business_event_consume",{...outcome,evidence_ref:"fake"},f.path));
});
test("03 EVENT source binding rejects missing, duplicate and foreign Operation relations",()=>{
  const base=source_view("EVENT_CONSUME");
  const foreign=`Q.OTHER.CONTRACT.CAPABILITY@V0001#/operations/run`;
  for(const view of [
    {...base,operations:[]},
    {...base,operations:[...base.operations,...base.operations]},
    {...base,interfaces:[...base.interfaces,...base.interfaces]},
    {...base,interfaces:[{...base.interfaces[0]!,interface_identity:{...base.interfaces[0]!.interface_identity,operation_ref:foreign}}]},
  ]) stable_failure(()=>fixture({view}));
});

test("03 CALL completion hands off to the same Owner EVENT binding with no second P0 invoke",async()=>{
  const publish_ref=`${C}#/interfaces/publish`;
  const base=source_view();
  const view={...base,interfaces:[...base.interfaces,{...source_view("EVENT_PUBLISH").interfaces[0]!,interface_identity:{...source_view("EVENT_PUBLISH").interfaces[0]!.interface_identity,interface_ref:publish_ref},semantic_members:[`${publish_ref}/layers`]}]};
  const links=[0,1].flatMap(i=>obligations(view,i).map((ob,index)=>({source_subject_ref:ob.source_subject_ref,source_fact_or_semantic_member_ref:ob.source_fact_or_semantic_member_ref,enforcement_ref:`${O}/enforcement/member_${index}`,verified_binding_evidence_ref:`${C}#/bindings/member_${index}`})));
  const unique=[...new Map(links.map(link=>[`${link.source_subject_ref}|${link.source_fact_or_semantic_member_ref}`,link])).values()];
  const source=with_operation(view,{enforcement_bindings:unique,event_publish:{interface_ref:publish_ref,publish_condition:{type:"EXISTS",params:{}}}});
  const f=fixture({view:source});f.register();
  const event=fixture({view:source,interface_index:1,registry:f.registry,handler:f.handler,authorization:f.authorization});event.register();
  const outcome=await f.registry.invoke_business_operation(f.path,f.input,f.context);assert.ok("runtime_result" in outcome);
  await assert.rejects(()=>publish_business_event(f.registry,publish_ref,f.path,f.input,f.context,"subject",undefined,outcome),{code:"P1_EVENT_PUBLISH_SOURCE_MISSING"});
  assert.deepEqual(f.events,["authorization","operation"]);assert.deepEqual(event.events,[]);
  assert.equal(outcome.execution_receipt.operation_ref,O);assert.equal(outcome.execution_receipt.outcome_type,"response");
});
