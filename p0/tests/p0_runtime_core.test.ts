import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { instrument_p0 } from "./p0-observation.ts";
import { hook_anchor } from "../code/hook_anchor.ts";
import {
  HOOK_POINTS, P0_CONTRACT_REF, P0_BIND_INTERFACE_REF, P0_EVALUATE_INTERFACE_REF,
  StableRuntimeError, deep_freeze, normalize_runtime_error,
} from "#q/p0/runtime_contract";
import type { RuntimeProvider, HookBinding, HookEnvelope, RuntimeContext, RuntimeInvokeRequest, RuntimeInvokeResult, StageExtensionContract } from "#q/p0/runtime_contract";
instrument_p0(true);
const composition = await import("../code/stage_handler.ts") as unknown as {
  native_provider_for_p0_test(): RuntimeProvider;
};
const runtime_provider = composition.native_provider_for_p0_test();

const C = "Q.TEST.P0.STAGE@V0001";
const context = (): RuntimeContext => ({ stage_contract_ref: C, operation_ref: `${C}#/operations/run`, trace_id: "trace", request_id: "request", invocation_id: "invocation", binding_set_ref: `${C}#/bindings/set` });
function binding(point: HookBinding["hook_point_ref"] = "before_process", evaluate: HookBinding["consumer"]["evaluate"] = () => ({ decision: "continue" }), order = 0, id: string = point): HookBinding {
  const consumer_ref = `${C}#/consumers/${id}`;
  return { binding_ref: `${C}#/bindings/${id}`, hook_point_ref: point, consumer_ref, consumer_contract_ref: C, provider_bind_interface_ref: P0_BIND_INTERFACE_REF, provider_evaluate_interface_ref: P0_EVALUATE_INTERFACE_REF, allowed_decision_subset: [...HOOK_POINTS[point].allowed_decisions], order, enabled_rule_ref: `${C}#/rules/enabled`, enabled: true, status: "active", consumer: { consumer_ref, evaluate } };
}
function extension(bindings: readonly HookBinding[] = []): StageExtensionContract {
  return { stage_id: "P1", stage_role: "NONE", stage_contract_ref: C, implementation_ref: C, provided_interface_refs: [`${C}#/interfaces/run`], consumed_interface_refs: [`${P0_CONTRACT_REF}#/interfaces/runtime_execution_invoke`], hook_consumer_refs: [...new Set(bindings.map(b => b.consumer_ref))], hook_binding_refs: bindings.map(b => b.binding_ref), port_refs: [] };
}
function request(bindings: readonly HookBinding[] = [], operation: RuntimeInvokeRequest["operation"] = input => input): RuntimeInvokeRequest {
  return { stage_extension: extension(bindings), runtime_context: context(), input: { amount: 4 }, operation, hook_binding_set: bindings };
}
function failure(result: RuntimeInvokeResult, attempts: 0 | 1, effect: string) {
  assert.equal(result.outcome, "error");
  assert.ok(result.outcome === "error");
  assert.equal(result.operation_attempts, attempts);
  assert.equal(result.business_effect_state, effect);
  assert.equal(typeof result.error.code, "string");
  assert.equal(typeof result.error.message, "string");
}

test("P0 V0135 projection: three Interfaces, exact slots, unchanged seven Rule IDs and fifty Checks", () => {
  const metadata = JSON.parse(readFileSync(new URL("../spec/runtime_interfaces.json", import.meta.url), "utf8"));
  assert.equal(metadata.source_contract_ref, P0_CONTRACT_REF);
  assert.equal(metadata.source_blob_sha, "cd390974538c385f3e1140554289060a416dda7f");
  assert.deepEqual(Object.keys(metadata.interfaces), ["runtime_execution_invoke", "runtime_hook_bind", "runtime_hook_evaluate"]);
  assert.deepEqual(Object.values(metadata.interfaces).map((i: any) => [i.kind_code, i.kind, i.method_ref]), [["M1", "CALL_INVOKE", "invoke"], ["M2", "HOOK_BIND", "bind"], ["M3", "HOOK_EVALUATE", "evaluate"]]);
  for (const iface of Object.values(metadata.interfaces) as any[]) {
    const members = [...iface.path, ...iface.static_mount, ...iface.dynamic_mount];
    assert.equal(new Set(members).size, members.length);
    for (const name of ["request_contract_ref", "response_contract_ref", "stable_error_contract_ref"]) assert.ok(iface[name].startsWith(`${P0_CONTRACT_REF}#/runtime_type_contracts/`));
  }
  const qcon = readFileSync(new URL("../spec/runtime_core.qcon.yaml", import.meta.url), "utf8");
  assert.deepEqual([...qcon.matchAll(/^  (P0-[A-Z]+-\d{3}):$/gm)].map(m => m[1]), ["P0-IFACE-001", "P0-LAYER-002", "P0-IFACE-003", "P0-CALL-004", "P0-CALL-005", "P0-HOOK-006", "P0-HOOK-007"]);
  assert.equal([...qcon.matchAll(/^          [a-z0-9_]+: true$/gm)].length, 50);
  assert.ok(!qcon.includes("sources:"));
  assert.deepEqual(metadata.interfaces.runtime_execution_invoke.dynamic_mount, ["input", "runtime_context", "runtime_result"]);
});
test("P0 smoke: same provider, one Operation with exact input and immutable correlated context", async () => {
  assert.strictEqual(composition.native_provider_for_p0_test(), runtime_provider);
  const r = request(); const value = { result: "unchanged" }; let calls = 0;
  const result = await runtime_provider.invoke({ ...r, operation: function (input, ctx) {
    calls++; assert.equal(arguments.length, 2); assert.strictEqual(input, r.input);
    assert.notStrictEqual(ctx, r.runtime_context); assert.ok(Object.isFrozen(ctx)); assert.deepEqual(ctx, r.runtime_context); return value;
  } });
  assert.equal(calls, 1); assert.ok(result.outcome === "success"); assert.strictEqual(result.value, value);
  assert.deepEqual(Object.keys(result).sort(), ["trace_id", "request_id", "invocation_id", "outcome", "operation_attempts", "hook_evidence", "value", "recompute_requested"].sort());
  assert.equal(result.recompute_requested, false); assert.equal(result.operation_attempts, 1);
  assert.ok(!Object.isFrozen(value)); assert.ok(!Object.isFrozen(r.input));
});
for (const field of ["stage_extension", "runtime_context", "input", "operation", "hook_binding_set"] as const) test(`P0 exact request missing ${field}: no Hook/Operation`, async () => {
  let calls = 0; const r = { ...request([binding("before_process", () => { calls++; return { decision: "continue" }; })], () => calls++) };
  delete (r as Partial<RuntimeInvokeRequest>)[field];
  failure(await runtime_provider.invoke(r), 0, "not_started"); assert.equal(calls, 0);
});
for (const extra of ["runtime_result", "validated_context", "workflow", Symbol("extra")]) test(`P0 exact request rejects extra ${String(extra)}`, async () => {
  failure(await runtime_provider.invoke({ ...request(), [extra]: true }), 0, "not_started");
});
for (const field of ["stage_id", "stage_role", "stage_contract_ref", "implementation_ref", "provided_interface_refs", "consumed_interface_refs", "hook_consumer_refs", "hook_binding_refs", "port_refs"] as const) test(`P0 StageExtension requires ${field}`, async () => {
  const r = request(); const ext = { ...r.stage_extension }; delete ext[field];
  failure(await runtime_provider.invoke({ ...r, stage_extension: ext as unknown as StageExtensionContract }), 0, "not_started");
});
test("P0 StageExtension keeps stage-owned extra metadata without making it required", async () => {
  const r = request(); const extra = { ...r.stage_extension, stage_connection: { custom: true }, status: "active", rule_version_ref: C };
  assert.equal((await runtime_provider.invoke({ ...r, stage_extension: extra })).outcome, "success");
  assert.deepEqual(extra.stage_connection, { custom: true });
  failure(await runtime_provider.invoke({ ...r, stage_extension: { ...extra, consumed_interface_refs: [P0_EVALUATE_INTERFACE_REF] } }), 0, "not_started");
  failure(await runtime_provider.invoke({ ...r, stage_extension: { ...extra, implementation_ref: "floating" } }), 0, "not_started");
});
for (const field of ["stage_contract_ref", "operation_ref", "trace_id", "request_id", "invocation_id", "binding_set_ref"] as const) test(`P0 RuntimeContext validates ${field}`, async () => {
  const r = request(); failure(await runtime_provider.invoke({ ...r, runtime_context: { ...r.runtime_context, [field]: "" } }), 0, "not_started");
});
test("P0 context rejects bad refs, attributes, authority mismatch and undeclared slots", async () => {
  const r = request();
  for (const ctx of [{ ...r.runtime_context, operation_ref: "floating" }, { ...r.runtime_context, attributes: [] }, { ...r.runtime_context, stage_contract_ref: "Q.OTHER@V0001" }, { ...r.runtime_context, business_slot: true }]) failure(await runtime_provider.invoke({ ...r, runtime_context: ctx as RuntimeContext }), 0, "not_started");
});
test("P0 empty bindings, opaque input/output: no business semantics or numeric payload constraints", async () => {
  const value = new Map([["opaque", Symbol("value")]]);
  const result = await runtime_provider.invoke({ ...request(), input: value, operation: input => input });
  assert.ok(result.outcome === "success"); assert.strictEqual(result.value, value);
});
for (const patch of [
  { status: "draft" }, { binding_ref: "floating" }, { consumer_ref: "Q.OTHER@V0001#/consumer" },
  { provider_bind_interface_ref: `${C}#/interfaces/bind` }, { provider_evaluate_interface_ref: `${C}#/interfaces/evaluate` },
  { consumer_contract_ref: "Q.OTHER@V0001" }, { hook_point_ref: "unknown" }, { allowed_decision_subset: [] },
  { allowed_decision_subset: ["continue", "continue"] }, { allowed_decision_subset: ["patch"] },
  { order: NaN }, { order: Infinity }, { enabled: () => true }, { enabled_rule_ref: "floating" }, { consumer: { consumer_ref: `${C}#/consumers/before_process` } },
]) test(`P0 invalid Binding ${JSON.stringify(patch)}: stable bind failure and invoke zero attempts`, async () => {
  const b = { ...binding(), ...patch } as HookBinding;
  assert.throws(() => runtime_provider.bind({ binding: b }), StableRuntimeError);
  const r = request();
  failure(await runtime_provider.invoke({ ...r, hook_binding_set: [b] }), 0, "not_started");
});
test("P0 bind validates without activation, storage, mutation or arbitrary order bounds", () => {
  const b = binding("before_process", undefined, Number.MAX_VALUE);
  const first = runtime_provider.bind({ binding: b });
  assert.deepEqual(Object.keys(first), ["binding_ref", "outcome", "content_hash"]);
  assert.equal(first.outcome, "validated"); assert.match(first.content_hash, /^sha256:[0-9a-f]{64}$/);
  assert.deepEqual(runtime_provider.bind({ binding: { ...b } }), first);
  assert.ok(!Object.isFrozen(b));
  assert.throws(() => runtime_provider.bind({} as never), StableRuntimeError);
  assert.throws(() => runtime_provider.bind({ binding: b, registry: true } as never), StableRuntimeError);
});
test("P0 bound Hook is never implicitly used by a later invocation", async () => {
  let calls = 0; runtime_provider.bind({ binding: binding("before_process", () => { calls++; return { decision: "deny" }; }) });
  assert.equal((await runtime_provider.invoke(request())).outcome, "success"); assert.equal(calls, 0);
});
test("P0 identity conflict and Stage binding/Consumer refs mismatch fail before hooks", async () => {
  const b = binding(); const r = request([b]);
  failure(await runtime_provider.invoke({ ...r, hook_binding_set: [b, { ...b, order: 2 }] }), 0, "not_started");
  failure(await runtime_provider.invoke({ ...r, stage_extension: { ...r.stage_extension, hook_binding_refs: [] } }), 0, "not_started");
  failure(await runtime_provider.invoke({ ...r, stage_extension: { ...r.stage_extension, hook_consumer_refs: [] } }), 0, "not_started");
});
test("P0 deterministic Point ordering: order, consumer identity, binding identity", async () => {
  const events: string[] = [];
  const a = binding("before_process", () => { events.push("a"); return { decision: "continue" }; }, 1, "a");
  const b = binding("before_process", () => { events.push("b"); return { decision: "continue" }; }, 1, "b");
  const a2 = { ...a, binding_ref: `${a.binding_ref}2`, consumer: { ...a.consumer, evaluate: () => { events.push("a2"); return { decision: "continue" as const }; } } };
  const z = binding("before_process", () => { events.push("z"); return { decision: "continue" }; }, -1e30, "z");
  const after = binding("after_process", () => { events.push("after"); return { decision: "continue" }; });
  const disabled = { ...binding("before_process", () => { throw Error("Disabled must not run"); }, 0, "disabled"), enabled: false };
  assert.equal((await runtime_provider.invoke(request([b, after, a2, a, disabled, z], () => { events.push("operation"); return 0; }))).outcome, "success");
  assert.deepEqual(events, ["z", "a", "a2", "b", "operation", "after"]);
});
test("P0 deny precedence: all Point consumers observed, zero Operation and no after/on_error", async () => {
  let calls = 0; const seen: string[] = [];
  const bindings = [binding("before_process", () => { seen.push("deny"); return { decision: "deny" }; }, 0, "a"), binding("before_process", () => { seen.push("recompute"); return { decision: "recompute" }; }, 1, "b"), binding("after_process", () => { throw Error("No after"); }), binding("on_error", () => { throw Error("No error"); })];
  const result = await runtime_provider.invoke(request(bindings, () => calls++));
  assert.deepEqual(seen, ["deny", "recompute"]); assert.equal(calls, 0); assert.equal(result.operation_attempts, 0);
  assert.deepEqual(Object.keys(result).sort(), ["trace_id", "request_id", "invocation_id", "outcome", "reason", "operation_attempts", "hook_evidence"].sort());
  assert.ok(result.outcome === "denied"); assert.equal(result.reason, "before_process_deny");
});
for (const point of ["before_process", "after_process"] as const) test(`P0 ${point} recompute is metadata; never a second execution`, async () => {
  let calls = 0; const result = await runtime_provider.invoke(request([binding(point, () => ({ decision: "recompute" }))], () => ++calls));
  assert.equal(calls, 1); assert.ok(result.outcome === "success"); assert.equal(result.recompute_requested, true);
});
for (const point of ["before_process", "after_process", "operation"] as const) test(`P0 ${point} primary error and business effect survive failing on_error`, async () => {
  const primary = new StableRuntimeError("OWNER_PRIMARY", "primary", { reason: "owner" }); let calls = 0;
  const errorHook = binding("on_error", envelope => { assert.equal(envelope.error_ref?.code, primary.code); assert.ok(!Object.hasOwn(envelope, "input_ref")); throw new StableRuntimeError("SECONDARY", "secondary"); });
  const hooks = point === "operation" ? [errorHook] : [binding(point, () => { throw primary; }), errorHook];
  const result = await runtime_provider.invoke(request(hooks, () => { calls++; if (point === "operation") throw primary; return 1; }));
  failure(result, point === "before_process" ? 0 : 1, point === "before_process" ? "not_started" : point === "operation" ? "unknown" : "completed");
  assert.ok(result.outcome === "error"); assert.strictEqual(result.error, primary);
  assert.equal(calls, point === "before_process" ? 0 : 1); assert.ok(result.hook_evidence.some(e => e.error?.code === "SECONDARY"));
});
test("P0 stable_error takes precedence over deny; later consumers cannot replace first error", async () => {
  const result = await runtime_provider.invoke(request([binding("before_process", () => ({ decision: "deny" }), 0, "deny"), binding("before_process", () => { throw { code: "FIRST", message: "First" }; }, 1, "first"), binding("before_process", () => { throw Error("Second"); }, 2, "second")]));
  failure(result, 0, "not_started"); assert.ok(result.outcome === "error"); assert.equal(result.error.code, "FIRST"); assert.equal(result.hook_evidence.length, 3);
});
for (const point of ["after_process", "on_error"] as const) test(`P0 ${point} rejects deny outside Point policy`, () => {
  assert.throws(() => runtime_provider.bind({ binding: { ...binding(point), allowed_decision_subset: ["deny"] } }), StableRuntimeError);
});
test("P0 Consumer patch and undeclared decisions fail closed", async () => {
  for (const response of [{ decision: "patch" }, { decision: "continue", patch: {} }]) {
    const b = binding("before_process", () => response as never);
    failure(await runtime_provider.invoke(request([b])), 0, "not_started");
  }
  failure(await runtime_provider.invoke(request([{ ...binding("before_process", () => ({ decision: "deny" })), allowed_decision_subset: ["continue"] }])), 0, "not_started");
});
test("P0 Consumer-reported timeout uses Point policy without a P0 duration", async () => {
  for (const point of ["before_process", "after_process"] as const) {
    const result = await runtime_provider.invoke(request([binding(point, () => { throw Object.assign(Error("Timed out upstream"), { name: "TimeoutError" }); })]));
    assert.equal(result.outcome, point === "before_process" ? "denied" : "success");
    assert.equal(result.hook_evidence[0]?.decision, HOOK_POINTS[point].timeout_decision);
  }
});
test("P0 invocation snapshot prevents in-flight retarget, order and enabled changes", async () => {
  let release!: () => void; const wait = new Promise<void>(resolve => { release = resolve; });
  let entered!: () => void; const started = new Promise<void>(resolve => { entered = resolve; }); const events: string[] = [];
  const first = binding("before_process", async () => { entered(); await wait; return { decision: "continue" }; }, 0, "first");
  const second = binding("before_process", () => { events.push("original"); return { decision: "continue" }; }, 1, "second");
  const pending = runtime_provider.invoke(request([first, second])); await started;
  Object.assign(second, { order: -5, enabled: false, provider_bind_interface_ref: `${C}#/bad` });
  Object.assign(second.consumer, { evaluate: () => { events.push("replacement"); return { decision: "deny" }; } });
  release(); assert.equal((await pending).outcome, "success"); assert.deepEqual(events, ["original"]);
  failure(await runtime_provider.invoke(request([second])), 0, "not_started");
});
test("P0 Hook exposure is minimal, detached, frozen and redacted; success value stays exact", async () => {
  const input = { amount: 4, password: "secret", nested: { token: "sensitive" } }; const value = { api_key: "private", answer: 42 };
  const before = binding("before_process", envelope => {
    assert.deepEqual(envelope.input_ref, { amount: 4, password: "[REDACTED]", nested: { token: "[REDACTED]" } });
    assert.ok(Object.isFrozen(envelope)); assert.ok(Object.isFrozen(envelope.input_ref)); assert.ok(Object.isFrozen(envelope.runtime_context.attributes));
    assert.ok(!("result_ref" in envelope)); assert.throws(() => Object.assign(envelope.input_ref!, { amount: 99 }));
    return { decision: "continue", evidence: { token: "never emit", observed: true } };
  });
  const after = binding("after_process", envelope => { assert.deepEqual(envelope.result_ref, { api_key: "[REDACTED]", answer: 42 }); assert.ok(!("input_ref" in envelope)); return { decision: "continue" }; });
  const r = request([before, after], () => value);
  const result = await runtime_provider.invoke({ ...r, input, runtime_context: { ...r.runtime_context, attributes: { token: "private", nested: { value: true } } } });
  assert.ok(result.outcome === "success"); assert.strictEqual(result.value, value); assert.equal(input.amount, 4); assert.equal(input.password, "secret");
  assert.deepEqual(result.hook_evidence[0]?.consumer_evidence, { token: "[REDACTED]", observed: true });
});
test("P0 rejects cyclic/unrepresentable Hook payloads without invented size limits", async () => {
  const cycle: any = {}; cycle.self = cycle;
  const r = request([binding()]); failure(await runtime_provider.invoke({ ...r, input: cycle }), 0, "not_started");
  failure(await runtime_provider.invoke({ ...r, input: { bigint: 1n } }), 0, "not_started");
});
test("P0 reentry rejected while independent concurrent invocations remain valid", async () => {
  let nested: RuntimeInvokeResult | undefined;
  const b = binding("before_process", async () => { nested = await runtime_provider.invoke(request()); return { decision: "continue" }; });
  const results = await Promise.all([runtime_provider.invoke(request([b])), runtime_provider.invoke(request())]);
  assert.deepEqual(results.map(r => r.outcome), ["success", "success"]); failure(nested!, 0, "not_started");
  assert.ok(nested?.outcome === "error"); assert.equal(nested.error.code, "P0_REENTRY_FORBIDDEN");
});
test("P0 M3 rejects forged snapshots, point mismatch, mutable envelope, extra members and bad correlation", async () => {
  const frozen = hook_anchor.freeze_for_invocation([binding()]);
  const envelope: HookEnvelope = deep_freeze({ hook_point_ref: "before_process", trace_id: "trace", request_id: "request", invocation_id: "invocation", runtime_context: context() });
  const valid = { hook_point_ref: "before_process" as const, envelope, frozen_bindings: frozen };
  assert.equal((await hook_anchor.evaluate(valid)).decision, "continue");
  for (const r of [{ ...valid, frozen_bindings: Object.freeze([binding()]) }, { ...valid, hook_point_ref: "after_process" }, { ...valid, envelope: { ...envelope } }, { ...valid, extra: true }, { ...valid, envelope: deep_freeze({ ...envelope, trace_id: "different" }) }]) await assert.rejects(() => hook_anchor.evaluate(r as never), StableRuntimeError);
});
test("P0 normalization keeps code/message; deep_freeze handles shared cyclic data", () => {
  const primary = new StableRuntimeError("OWNER", "owner"); assert.strictEqual(normalize_runtime_error(primary), primary);
  assert.equal(normalize_runtime_error({ code: "SOURCE", message: "source", details: { ref: C } }).code, "SOURCE");
  assert.equal(normalize_runtime_error(Error("failure")).message, "failure");
  const cyclic: any = {}; cyclic.self = cyclic; deep_freeze(cyclic); assert.ok(Object.isFrozen(cyclic));
});

test("P0 StableError serialization reports exactly code, message and optional details", async () => {
  const primary = new StableRuntimeError("OWNER", "primary", { reason: "owner" });
  const result = await runtime_provider.invoke(request([], () => { throw primary; }));
  failure(result, 1, "unknown");
  assert.ok(result.outcome === "error");
  assert.strictEqual(result.error, primary);
  assert.deepEqual(JSON.parse(JSON.stringify(result)).error, { code: "OWNER", message: "primary", details: { reason: "owner" } });
  assert.deepEqual(JSON.parse(JSON.stringify(new StableRuntimeError("OWNER", "primary"))), { code: "OWNER", message: "primary" });
});

test("P0 invalid RuntimeContext read fails as a result before Hook or Operation", async () => {
  let attempts = 0;
  const r = request([binding("before_process", () => { attempts++; return { decision: "continue" }; })], () => attempts++);
  const invalid = { ...r, get runtime_context(): RuntimeContext { throw Error("invalid context"); } };
  const result = await runtime_provider.invoke(invalid);
  failure(result, 0, "not_started");
  assert.equal(attempts, 0);
  assert.deepEqual(result.hook_evidence, []);
});

test("P0 sparse Stage refs and invocation Hook bindings fail before execution", async () => {
  const r = request();
  const stage = { ...r.stage_extension, provided_interface_refs: new Array<string>(1) };
  failure(await runtime_provider.invoke({ ...r, stage_extension: stage }), 0, "not_started");
  const active = extension([binding()]);
  const result = await runtime_provider.invoke({ ...r, stage_extension: active, hook_binding_set: new Array<HookBinding>(1) });
  failure(result, 0, "not_started");
  assert.deepEqual(result.hook_evidence, []);
  assert.throws(() => runtime_provider.bind({ binding: { ...binding(), allowed_decision_subset: new Array<"continue">(1) } }),
    StableRuntimeError);
});
