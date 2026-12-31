import assert from "node:assert/strict";
import test from "node:test";
import { P1_PHASE_FIELDS } from "../code/stage_extension_contract.ts";
import { canonical_content_hash_v1 } from "../code/stage_extension_contract.ts";
import { prepare_p0_request,invoke_existing_p0,finalize_p0_outcome } from "../code/business_operation_registry.ts";
import { expected } from "./v0197_expectations.ts";
import { C,O,fixture,hook,stable_failure } from "./fixtures.ts";

test("04 phase metadata: exact eighteen Runtime Slots and declared binding phases",()=>{
  assert.deepEqual(P1_PHASE_FIELDS,expected.phase_fields);assert.equal(Object.keys(P1_PHASE_FIELDS).length,18);
});
test("04 prepare_p0_request: exact five native fields after owner authorization",async()=>{
  const f=fixture();f.register();const route=f.registry.resolve_route(f.path);
  const request=await prepare_p0_request(route,f.path,f.input,f.context);
  assert.deepEqual(Object.keys(request),expected.request_members);assert.strictEqual(request.input,f.input);assert.strictEqual(request.operation,f.handler);
  assert.strictEqual(request.stage_extension,route.stage_extension);assert.deepEqual(request.runtime_context,f.context);assert.ok(Object.isFrozen(request.runtime_context));
  assert.deepEqual(f.events,["authorization"]);assert.ok(!Object.hasOwn(request,"runtime_result"));assert.ok(!Object.hasOwn(request,"validated_context"));
});
test("04 prepare_p0_request rejects a fabricated registration before authorization",async()=>{
  const f=fixture();f.register();const route=f.registry.resolve_route(f.path);
  await assert.rejects(()=>prepare_p0_request({...route},f.path,f.input,f.context));assert.deepEqual(f.events,[]);
});
for(const field of ["stage_contract_ref","operation_ref","trace_id","request_id","invocation_id","binding_set_ref"] as const) test(`04 prepare_p0_request rejects missing context ${field}`,async()=>{
  const f=fixture();f.register();await assert.rejects(()=>prepare_p0_request(f.registry.resolve_route(f.path),f.path,f.input,{...f.context,[field]:""}));assert.deepEqual(f.events,[]);
});
for(const field of ["stage_contract_ref","operation_ref","trace_id","request_id"] as const) test(`04 prepare_p0_request rejects mismatching context ${field}`,async()=>{
  const f=fixture();f.register();await assert.rejects(()=>prepare_p0_request(f.registry.resolve_route(f.path),f.path,f.input,{...f.context,[field]:"other"}));assert.deepEqual(f.events,[]);
});
test("04 prepare_p0_request refuses added phase fields inside P0 context",async()=>{
  const f=fixture();f.register();await assert.rejects(()=>prepare_p0_request(f.registry.resolve_route(f.path),f.path,f.input,Object.assign({},f.context,{validated_context:{approved:true}})));assert.deepEqual(f.events,[]);
});
for(const authorization of [()=>({authorized:false}),()=>({authorized:true}),()=>({authorized:true,authorization_receipt:""}),()=>{throw new Error("Authorization unavailable");}]) test(`04 authorization failure ${String(authorization)} yields zero attempts, no P0 Receipt`,async()=>{
  let calls=0;const f=fixture({authorization,handler:()=>{calls++;return 1;}});f.register();const result=await f.registry.invoke_business_operation(f.path,f.input,f.context);
  assert.equal(result.outcome_type,"stable_error");assert.equal(result.operation_attempt,0);assert.equal(calls,0);assert.ok(!("runtime_result"in result));assert.ok(!("execution_receipt"in result));
});
test("04 semantic bindings accept exact P0 typed values, reject nonexistent nested paths",()=>{
  const f=fixture();const bindings=f.proof.bindings.map(link=>link.source_slot_ref===expected.slots.stage_contract_ref.slot_ref?{...link,path:"stage_extension.stage_contract_ref" as const,value:expected.contract_ref,exact_p0_accepted_path_or_operation_enforcement_ref:"stage_extension.stage_contract_ref"}:link.source_slot_ref===expected.slots.operation_ref.slot_ref?{...link,path:"runtime_context.operation_ref" as const,value:O,exact_p0_accepted_path_or_operation_enforcement_ref:"runtime_context.operation_ref"}:link);
  assert.doesNotThrow(()=>f.register({...f.proof,bindings}));
  const other=fixture();stable_failure(()=>other.register({...other.proof,bindings:other.proof.bindings.map((link,index)=>index?link:{...link,path:"runtime_context.permission" as never})}));
});
test("04 invoke_existing_p0 requires prepared, single-use request; exact source Handler remains sole executable",async()=>{
  const f=fixture();f.register();const request=await prepare_p0_request(f.registry.resolve_route(f.path),f.path,f.input,f.context);
  await assert.rejects(()=>invoke_existing_p0({...request}));
  const actual=await invoke_existing_p0(request);assert.equal(actual.outcome,"success");assert.equal(actual.operation_attempts,1);
  assert.deepEqual(f.events,["authorization","operation"]);await assert.rejects(()=>invoke_existing_p0(request));assert.equal(f.events.filter(e=>e==="operation").length,1);
});
test("04 finalize_p0_outcome maps actual success then creates same-invocation Receipt",async()=>{
  const f=fixture();f.register();const actual=await invoke_existing_p0(await prepare_p0_request(f.registry.resolve_route(f.path),f.path,f.input,f.context));
  const result=finalize_p0_outcome(actual);assert.equal(result.outcome_type,"response");assert.deepEqual(result.outcome_type==="response"&&result.response,{amount:6});
  assert.strictEqual(result.runtime_result,actual);assert.notStrictEqual(result.execution_receipt,actual);
  const {rule_evidence,...receipt}=result.execution_receipt;
  assert.deepEqual(receipt,{trace_id:"trace",request_id:"request",invocation_id:"invocation",operation_ref:O,outcome_type:"response",operation_attempt:1});
  const observation = {
    rule_ref: `${expected.contract_ref}#/contract_rule_set/rules/P1-OP-103`,
    result: "PASS", trace_id: "trace", request_id: "request", operation_ref: O,
    observation: { route_key: O, interface_ref: f.iface.interface_identity.interface_ref },
  };
  assert.deepEqual(rule_evidence, [{...observation,evidence_ref:canonical_content_hash_v1(observation)}]);
  assert.ok(Object.isFrozen(rule_evidence[0]));
  assert.equal(result.semantic_delivery_status,"SEMANTIC_DELIVERY_NOT_PROVEN");assert.ok(Object.isFrozen(result.execution_receipt));
  stable_failure(()=>finalize_p0_outcome({...actual}),"P1_OUTCOME_NOT_ESTABLISHED");
});
test("04 finalize_p0_outcome refuses results never returned by sole P0",()=>{
  stable_failure(()=>finalize_p0_outcome({outcome:"success",value:"fabricated",trace_id:"trace",request_id:"request",invocation_id:"invocation",operation_attempts:1,hook_evidence:[],recompute_requested:false}),"P1_OUTCOME_NOT_ESTABLISHED");
});
test("04 before_process denial: real P0 outcome, zero attempts, correlated Receipt",async()=>{
  const h=hook("before_process",()=>({decision:"deny"}));let calls=0;const f=fixture({hooks:[h],handler:()=>{calls++;return null;}});f.register();
  const result=await f.registry.invoke_business_operation(f.path,f.input,f.context);
  assert.equal(result.outcome_type,"stable_error");assert.equal(result.operation_attempt,0);assert.equal(calls,0);
  assert.ok("runtime_result"in result&&result.runtime_result.outcome==="denied"&&result.runtime_result.hook_evidence[0]!.decision==="deny");
  assert.ok("execution_receipt"in result&&result.execution_receipt.outcome_type==="stable_error");
});
test("04 Hook order and after_process recompute belong to P0; no second Operation attempt",async()=>{
  const observed:string[]=[];
  const h1=hook("before_process",()=>{observed.push("before-1");return {decision:"continue"};},1);
  const h0=hook("before_process",()=>{observed.push("before-0");return {decision:"continue"};},0);
  const after=hook("after_process",()=>{observed.push("after");return {decision:"recompute"};});
  const f=fixture({hooks:[h1,h0,after],handler:()=>{observed.push("operation");return 7;}});f.register();
  const result=await f.registry.invoke_business_operation(f.path,f.input,f.context);
  assert.deepEqual(observed,["before-0","before-1","operation","after"]);assert.equal(result.operation_attempt,1);
  assert.ok("runtime_result"in result&&result.runtime_result.outcome==="success"&&result.runtime_result.recompute_requested);
});
test("04 Hook substitution or reordering is rejected before owner authorization",async()=>{
  const first=hook("before_process",()=>({decision:"continue"}),0),second=hook("before_process",()=>({decision:"continue"}),1);
  const f=fixture({hooks:[first,second]});f.register();
  for(const hooks of [[{...first},second],[second,first],[]]) {
    const result=await f.registry.invoke_business_operation(f.path,f.input,f.context,hooks);assert.equal(result.operation_attempt,0);assert.equal(result.outcome_type,"stable_error");
  }
  assert.deepEqual(f.events,[]);
});
test("04 source operation failure keeps StableError identity data and unknown business effect",async()=>{
  const f=fixture();f.register();const result=await f.registry.invoke_business_operation(f.path,{amount:-1},f.context);
  assert.ok(result.outcome_type==="stable_error"&&result.stable_error.code==="OWNER_INPUT_INVALID");assert.equal(result.operation_attempt,1);
  assert.ok("runtime_result"in result&&result.runtime_result.outcome==="error"&&result.runtime_result.business_effect_state==="unknown");
});
test("04 after_process error preserves completed effect; on_error cannot replace primary error",async()=>{
  const after=hook("after_process",()=>{throw Object.assign(new Error("After failed"),{code:"OWNER_AFTER_FAILED"});});
  const on_error=hook("on_error",()=>{throw new Error("Secondary hook failed");});
  const f=fixture({hooks:[after,on_error]});f.register();const result=await f.registry.invoke_business_operation(f.path,f.input,f.context);
  assert.ok(result.outcome_type==="stable_error"&&result.stable_error.code==="OWNER_AFTER_FAILED");
  assert.ok("runtime_result"in result&&result.runtime_result.outcome==="error"&&result.runtime_result.business_effect_state==="completed");
});

test("04 finalize_p0_outcome reuses one finalized actual Outcome and Receipt",async()=>{
  const f=fixture();f.register();const result=await invoke_existing_p0(await prepare_p0_request(f.registry.resolve_route(f.path),f.path,f.input,f.context));
  const first=finalize_p0_outcome(result),second=finalize_p0_outcome(result);assert.strictEqual(first,second);assert.strictEqual(first.execution_receipt,second.execution_receipt);
});

test("04 exact source-owned Hook enforcement link is accepted and actually consumed by P0",async()=>{
  const {source_view,with_operation}=await import("./fixtures.ts");
  const h=hook("before_process",envelope=>({decision:(envelope.input_ref as {amount:number}).amount>0?"continue":"deny"}));
  const view=source_view("CALL_INVOKE",[h]),member=`${C}#/schemas/input`;
  const bound=with_operation(view,{enforcement_bindings:view.operations[0]!.enforcement_bindings!.map(binding=>binding.source_fact_or_semantic_member_ref===member?{...binding,enforcement_ref:h.binding_ref}:binding)});
  const f=fixture({view:bound,hooks:[h]});
  const bindings=f.proof.bindings.map(link=>link.source_fact_or_semantic_member_ref===member?{...link,path:"hook_binding_set" as const,hook_binding:h,exact_p0_accepted_path_or_operation_enforcement_ref:h.binding_ref}:link);
  f.register({...f.proof,bindings});const result=await f.registry.invoke_business_operation(f.path,f.input,f.context);
  assert.equal(result.operation_attempt,1);assert.ok("runtime_result"in result&&result.runtime_result.hook_evidence[0]!.binding_ref===h.binding_ref);
});
test("04 Hook pointer alone cannot carry unbound source semantics",()=>{
  const h=hook("before_process",()=>({decision:"continue"}));const f=fixture({hooks:[h]});
  stable_failure(()=>f.register({...f.proof,bindings:f.proof.bindings.map((link,index)=>index?link:{...link,path:"hook_binding_set" as const,hook_binding:h,exact_p0_accepted_path_or_operation_enforcement_ref:h.binding_ref})}));
});

test("04 V0135 connection preserves P1 extras and correlates the sole provider result to Outcome",async()=>{
  const {P0_CONTRACT_REF,P0_BIND_INTERFACE_REF,P0_EVALUATE_INTERFACE_REF}=await import("#q/p0/runtime_contract");
  const {probe_runtime}=await import("../../../p0/code/stage_handler.ts");
  const h=hook("before_process",envelope=>{
    assert.ok(Object.isFrozen(envelope.runtime_context));
    assert.equal(envelope.invocation_id,"invocation");
    return {decision:"continue"};
  });
  const f=fixture({hooks:[h]});f.register();const route=f.registry.resolve_route(f.path);
  assert.equal(f.view.capability_identity.runtime_contract_ref,P0_CONTRACT_REF);
  assert.equal(h.provider_bind_interface_ref,P0_BIND_INTERFACE_REF);assert.equal(h.provider_evaluate_interface_ref,P0_EVALUATE_INTERFACE_REF);
  assert.equal(route.stage_extension.upstream_runtime_ref,P0_CONTRACT_REF);
  assert.equal(route.stage_extension.status,"active");assert.equal(route.stage_extension.rule_version_ref,expected.contract_ref);
  assert.equal(probe_runtime().contract_ref,P0_CONTRACT_REF);
  const request=await prepare_p0_request(route,f.path,f.input,f.context);
  const actual=await invoke_existing_p0(request),outcome=finalize_p0_outcome(actual);
  assert.equal(actual.outcome,"success");assert.strictEqual(outcome.runtime_result,actual);
  for(const field of ["trace_id","request_id","invocation_id"] as const) {
    assert.equal(actual[field],f.context[field]);assert.equal(outcome[field],actual[field]);assert.equal(outcome.execution_receipt[field],actual[field]);
  }
  assert.equal(actual.hook_evidence[0]!.binding_ref,h.binding_ref);
  assert.deepEqual(f.events,["authorization","operation"]);
});
test("04 before_process recompute uses one real Operation and after_process, preserving exact value",async()=>{
  const events:string[]=[];const value={source_value:true};let calls=0;
  const before=hook("before_process",()=>{events.push("before");return {decision:"recompute"};});
  const after=hook("after_process",()=>{events.push("after");return {decision:"continue"};});
  const f=fixture({hooks:[before,after],handler:()=>{calls++;events.push("operation");return value;}});f.register();
  const outcome=await f.registry.invoke_business_operation(f.path,f.input,f.context);
  assert.deepEqual(events,["before","operation","after"]);assert.equal(calls,1);
  assert.ok(outcome.outcome_type==="response");assert.strictEqual(outcome.response,value);
  assert.ok("runtime_result"in outcome&&outcome.runtime_result.outcome==="success"&&outcome.runtime_result.recompute_requested);
});
test("04 Operation primary error survives secondary on_error in actual P0 Result and P1 Outcome",async()=>{
  const on_error=hook("on_error",envelope=>{
    assert.equal(envelope.error_ref?.code,"OWNER_OPERATION_PRIMARY");
    throw Object.assign(Error("Secondary"),{code:"OWNER_SECONDARY"});
  });let calls=0;
  const f=fixture({hooks:[on_error],handler:()=>{calls++;throw Object.assign(Error("Primary"),{code:"OWNER_OPERATION_PRIMARY"});}});f.register();
  const outcome=await f.registry.invoke_business_operation(f.path,f.input,f.context);
  assert.equal(calls,1);assert.ok(outcome.outcome_type==="stable_error");assert.equal(outcome.stable_error.code,"OWNER_OPERATION_PRIMARY");
  assert.ok("runtime_result"in outcome&&outcome.runtime_result.outcome==="error");
  assert.strictEqual(outcome.stable_error,outcome.runtime_result.error);assert.equal(outcome.runtime_result.business_effect_state,"unknown");
  assert.ok(outcome.runtime_result.hook_evidence.some(e=>e.error?.code==="OWNER_SECONDARY"));
  assert.equal(outcome.execution_receipt.invocation_id,f.context.invocation_id);
});

test("04 completed EVENT handoff verifies actual registration/Operation and keeps business Receipt",async()=>{
  const {assert_completed_operation}=await import("../code/business_operation_registry.ts");
  const f=fixture();f.register();const route=f.registry.resolve_route(f.path);
  const outcome=await f.registry.invoke_business_operation(f.path,f.input,f.context);assert.ok("runtime_result" in outcome);
  assert.doesNotThrow(()=>assert_completed_operation(outcome,route,f.path,f.context));
  stable_failure(()=>assert_completed_operation({...outcome},route,f.path,f.context),"P1_EVENT_OUTCOME_REQUIRED");
  stable_failure(()=>assert_completed_operation(outcome,{...route},f.path,f.context));
  stable_failure(()=>assert_completed_operation(outcome,route,{...f.path,operation_id:"different"},f.context));
  stable_failure(()=>assert_completed_operation(outcome,route,f.path,{...f.context,operation_ref:`${C}#/operations/other`}));
  assert.equal(outcome.execution_receipt.operation_ref,O);assert.equal(outcome.execution_receipt.outcome_type,"response");
  assert.deepEqual(f.events,["authorization","operation"]);
});
