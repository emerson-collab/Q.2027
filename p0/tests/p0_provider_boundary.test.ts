import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import test from "node:test";
import type { RuntimeContext, RuntimeInvokeResult } from "#q/p0/runtime_contract";
import type { BusinessOperationRegistry as Registry } from "../../p1/runtime/code/business_operation_registry.ts";
import { instrument_p0, observe_p0 } from "./p0-observation.ts";

instrument_p0();
const { BusinessOperationRegistry } = await import("../../p1/runtime/code/business_operation_registry.ts");
const { prepare_internal_call_p0_request } = await import("../../p1/runtime/code/business_operation_registry.ts");
const { call_route, child_binding_ref, internal_fixture, internal_request, target_source } =
  await import("../../p1/runtime/tests/internal-call-fixture.ts");
const { C, O, source_view } = await import("../../p1/runtime/tests/fixtures.ts");

type Reply = Awaited<ReturnType<Registry["invoke_internal_call"]>>;
const child_route = C + "#/operations/child";
const grandchild_route = C + "#/operations/grandchild";
const provider_alias = "#q/p0/stage_handler";
const pipeline_alias = "#q/p0/runtime_pipeline.ts";
const ids = ({ trace_id, request_id, invocation_id }: RuntimeContext | RuntimeInvokeResult) =>
  ({ trace_id, request_id, invocation_id });

const acquisition = [
  ["package alias", async () => {
    const require = createRequire(import.meta.url);
    for (const specifier of [provider_alias, provider_alias + ".ts", pipeline_alias]) {
      assert.throws(() => require(specifier), { code: "ERR_PACKAGE_IMPORT_NOT_DEFINED" });
    }
  }],
  ["relative path", async () => {
    const provider = await import("../code/stage_handler.ts");
    const pipeline = await import("../code/runtime_pipeline.ts");
    assert_no_invoke(provider, "runtime_provider");
    assert_no_invoke(pipeline, "runtime_pipeline");
    assert.throws(() => pipeline.create_runtime_pipeline({}), { code: "P0_INVALID_REQUEST" });
  }],
  ["computed dynamic import", async () => {
    for (const specifier of [provider_alias, pipeline_alias]) {
      await assert.rejects(import(specifier), { code: "ERR_PACKAGE_IMPORT_NOT_DEFINED" });
    }
    for (const [file, symbol] of [["stage_handler", "runtime_provider"], ["runtime_pipeline", "runtime_pipeline"]]) {
      const url = new URL("../code/" + file + ".ts", import.meta.url);
      assert_no_invoke(await import(url.href), symbol!);
    }
  }],
] as const;

function assert_no_invoke(namespace: object, name: string): void {
  assert.equal(Object.hasOwn(namespace, name), false);
  assert.equal(Object.hasOwn(namespace, "invoke"), false);
  for (const entry of Object.values(namespace)) {
    assert.notEqual(typeof entry?.invoke, "function");
  }
}

for (const [mode, attempt] of acquisition) {
  test("active business callback cannot acquire P0 via " + mode, async t => {
    const p0 = observe_p0(t);
    let callback_runs = 0;
    const setup = internal_fixture(async (_setup, context) => {
      await attempt();
      callback_runs++;
      return ids(context);
    }, { value: 2 });
    const outcome = await setup.registry.invoke_business_operation(setup.root.path, setup.root.input, setup.root.context);
    assert.equal(outcome.outcome_type, "response");
    assert.equal(callback_runs, 1);
    assert.deepEqual(outcome.response, ids(setup.root.context));
    assert.deepEqual(setup.counts(), { root: 1, child: 0 });
    assert.equal(p0.length, 1);
    assert.strictEqual(await p0[0]!.result, outcome.runtime_result);
  });
}

for (const descendants of [1, 2]) {
  test("admitted CALL keeps each P0 and Operation at one attempt, depth " + descendants, async t => {
    const p0 = observe_p0(t);
    const registry = new BusinessOperationRegistry();
    const events: string[] = [];
    const contexts: RuntimeContext[] = [];
    const replies: Reply[] = [];
    const enter = (name: string, context: RuntimeContext) => {
      events.push(name + ":start");
      contexts.push(context);
    };
    if (descendants === 2) {
      call_route(registry, target_source("grandchild"), (input, context) => {
        enter("grandchild", context);
        events.push("grandchild:end");
        return Number(input) * 2;
      });
    }
    call_route(registry, target_source("child"), async (input, context) => {
      enter("child", context);
      let value = Number(input);
      if (descendants === 2) {
        const reply = await registry.invoke_internal_call(internal_request(context, grandchild_route, [O, child_route]));
        assert.equal(reply.outcome_type, "response");
        assert.deepEqual(ids(context), ids(p0[1]!.request.runtime_context));
        replies.push(reply);
        value += Number(reply.runtime_result.value);
      }
      events.push("child:end");
      return value;
    }, { value: 2 });
    const root = call_route(registry, source_view(), async (_input, context) => {
      enter("root", context);
      const reply = await registry.invoke_internal_call(internal_request(context));
      assert.equal(reply.outcome_type, "response");
      assert.deepEqual(ids(context), ids(p0[0]!.request.runtime_context));
      replies.push(reply);
      // A second request after the await can still prove the original parent scope.
      const cycle = await registry.invoke_internal_call(internal_request(context, O));
      assert.equal(cycle.outcome_type, "stable_error");
      assert.equal(cycle.stable_error.code, "P1_CALL_CYCLE");
      events.push("root:end");
      return reply.runtime_result.value;
    }, { value: 2 });
    const result = await registry.invoke_business_operation(root.path, root.input, root.context);
    assert.equal(result.outcome_type, "response");
    assert.equal(result.response, descendants === 1 ? 6 : 18);
    assert.deepEqual(events, [
      "root:start", "child:start",
      ...(descendants === 2 ? ["grandchild:start", "grandchild:end"] : []), "child:end", "root:end",
    ]);
    assert.equal(p0.length, descendants + 1);
    assert.deepEqual(contexts.map(ctx => ctx.operation_ref), [O, child_route, grandchild_route].slice(0, descendants + 1));
    assert.equal(new Set(contexts.map(ctx => ctx.request_id)).size, descendants + 1);
    assert.equal(new Set(contexts.map(ctx => ctx.invocation_id)).size, descendants + 1);
    assert.equal(new Set(contexts.map(ctx => ctx.trace_id)).size, 1);
    const actual = await Promise.all(p0.map(call => call.result));
    for (const [index, runtime] of actual.entries()) {
      assert.equal(runtime.operation_attempts, 1);
      assert.deepEqual(ids(runtime), ids(contexts[index]!));
      assert.deepEqual(contexts[index], p0[index]!.request.runtime_context);
    }
    assert.strictEqual(result.runtime_result, actual[0]);
    for (const [index, reply] of replies.reverse().entries()) {
      assert.equal(reply.outcome_type, "response");
      assert.strictEqual(reply.runtime_result, actual[index + 1]);
      assert.equal(reply.child_request_id, contexts[index + 1]!.request_id);
      assert.equal(reply.trace_id, root.context.trace_id);
      assert.equal(reply.child_call_depth, index + 1);
      assert.deepEqual(reply.child_call_path, contexts.slice(0, index + 2).map(ctx => ctx.operation_ref));
    }
  });
}

test("denied child authorization has zero dispatch and the original parent returns the StableError", async t => {
  const p0 = observe_p0(t);
  let authorization_context: RuntimeContext | undefined;
  const setup = internal_fixture(async ({ registry }, parent) => {
    const error = await registry.invoke_internal_call(internal_request(parent));
    assert.equal(error.outcome_type, "stable_error");
    assert.equal(error.stable_error.code, "P1_AUTHORIZATION_DENIED");
    assert.equal(error.child_request_id, authorization_context?.request_id);
    assert.equal(error.trace_id, parent.trace_id);
    assert.deepEqual(ids(parent), ids(p0[0]!.request.runtime_context));
    assert.equal(p0.length, 1);
    return error;
  }, { value: 2 }, [], (_input, context) => {
    authorization_context = context;
    return { authorized: false };
  });
  const result = await setup.registry.invoke_business_operation(setup.root.path, setup.root.input, setup.root.context);
  assert.equal(result.outcome_type, "response");
  assert.equal((result.response as Reply).outcome_type, "stable_error");
  assert.strictEqual(result.runtime_result, await p0[0]!.result);
  assert.deepEqual(setup.counts(), { root: 1, child: 0 });
});

test("admitted child cannot dispatch a grandchild beyond the authoritative bound", async t => {
  const p0 = observe_p0(t);
  const registry = new BusinessOperationRegistry();
  let grandchild_executions = 0;
  let grandchild_authorizations = 0;
  call_route(registry, target_source("grandchild"), () => grandchild_executions++, undefined,
    () => { grandchild_authorizations++; return { authorized: false }; });
  call_route(registry, target_source("child"), async (_input, context) => {
    const denied = await registry.invoke_internal_call(internal_request(context, grandchild_route, [O, child_route]));
    assert.equal(denied.outcome_type, "stable_error");
    assert.equal(denied.stable_error.code, "P1_CALL_DEPTH_EXCEEDED");
    return denied;
  }, { value: 1 });
  const root = call_route(registry, source_view(), (_input, context) =>
    registry.invoke_internal_call(internal_request(context)), { value: 2 });
  const result = await registry.invoke_business_operation(root.path, root.input, root.context);
  assert.equal(result.outcome_type, "response");
  const child = result.response as Reply;
  assert.equal(child.outcome_type, "response");
  assert.equal((child.runtime_result.value as Reply).outcome_type, "stable_error");
  assert.deepEqual(p0.map(call => call.request.runtime_context.operation_ref), [O, child_route]);
  assert.equal(grandchild_authorizations, 0);
  assert.equal(grandchild_executions, 0);
});

test("P1 child preparation rejects the exact parent context and mismatched child members before authorization", async t => {
  const p0 = observe_p0(t);
  let authorized = 0;
  const setup = internal_fixture(({ registry, child }, parent) => {
    const target = registry.resolve_route(child.path);
    const child_request_id = randomUUID();
    const invocation_id = "test-child-invocation";
    const path = { ...child.path, trace_id: parent.trace_id, request_id: child_request_id };
    const child_context: RuntimeContext = {
      ...parent, stage_contract_ref: target.stage_extension.stage_contract_ref,
      trace_id: parent.trace_id, request_id: child_request_id, invocation_id,
      operation_ref: target.route_key, binding_set_ref: child_binding_ref,
    };
    const invalid_contexts = [
      parent, { ...child_context, trace_id: "other" }, { ...child_context, request_id: parent.request_id },
      { ...child_context, invocation_id: parent.invocation_id }, { ...child_context, stage_contract_ref: "other" },
      { ...child_context, operation_ref: parent.operation_ref }, { ...child_context, binding_set_ref: "other" },
    ];
    for (const invalid of invalid_contexts) {
      assert.throws(() => prepare_internal_call_p0_request(target, path, child.input, invalid, parent, invocation_id, child_binding_ref),
        { code: "P1_CALL_CHILD_CONTEXT_MISMATCH" });
    }
    return ids(parent);
  }, { value: 2 }, [], () => { authorized++; return { authorized: false }; });
  const result = await setup.registry.invoke_business_operation(setup.root.path, setup.root.input, setup.root.context);
  assert.equal(result.outcome_type, "response");
  assert.equal(p0.length, 1);
  assert.equal(authorized, 0);
  assert.deepEqual(setup.counts(), { root: 1, child: 0 });
});

test("a failed child retains its actual post-entry P0 result and attempt", async t => {
  const p0 = observe_p0(t);
  const registry = new BusinessOperationRegistry();
  const failure = new Error("child failed after entry");
  call_route(registry, target_source("child"), () => { throw failure; });
  const root = call_route(registry, source_view(), (_input, context) =>
    registry.invoke_internal_call(internal_request(context)), { value: 2 });
  const result = await registry.invoke_business_operation(root.path, root.input, root.context);
  assert.equal(result.outcome_type, "response");
  const rejected = result.response as Reply;
  assert.equal(rejected.outcome_type, "stable_error");
  assert.equal(rejected.stable_error.message, failure.message);
  assert.equal(p0.length, 2);
  const raw = await p0[1]!.result;
  assert.equal(raw.outcome, "error");
  assert.equal(raw.operation_attempts, 1);
  assert.strictEqual(rejected.stable_error.details?.runtime_result, raw);
  assert.equal(raw.request_id, rejected.child_request_id);
  assert.equal(raw.trace_id, rejected.trace_id);
});

test("child authorization that returns after the parent exits cannot dispatch into P0", async t => {
  const p0 = observe_p0(t);
  const registry = new BusinessOperationRegistry();
  let child_executions = 0;
  type Decision = { authorized: boolean; authorization_receipt?: string };
  let finish_authorization!: (decision: Decision) => void;
  const authorization = new Promise<Decision>(resolve => { finish_authorization = resolve; });
  call_route(registry, target_source("child"), () => child_executions++, undefined, () => authorization);
  let pending: Promise<Reply> | undefined;
  const root = call_route(registry, source_view(), (_input, context) => {
    pending = registry.invoke_internal_call(internal_request(context));
    return "parent finished";
  }, { value: 2 });
  const result = await registry.invoke_business_operation(root.path, root.input, root.context);
  assert.equal(result.outcome_type, "response");
  assert.equal(result.response, "parent finished");
  assert.ok(pending);
  finish_authorization({ authorized: true, authorization_receipt: C + "#/receipts/authorization" });
  const rejected = await pending;
  assert.equal(rejected.outcome_type, "stable_error");
  assert.equal(rejected.stable_error.code, "P1_CALL_PARENT_SCOPE_REQUIRED");
  assert.equal(rejected.trace_id, root.context.trace_id);
  assert.equal(child_executions, 0);
  assert.equal(p0.length, 1);
});
