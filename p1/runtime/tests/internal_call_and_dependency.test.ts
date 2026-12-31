import assert from "node:assert/strict";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "yaml";
import { instrument_p0, observe_p0 } from "../../../p0/tests/p0-observation.ts";
import type { RuntimeContext } from "#q/p0/runtime_contract";
import type { BusinessOperationRegistry as Registry, InternalCallRequest } from "../code/business_operation_registry.ts";
import type { SourceView } from "../code/stage_extension_contract.ts";

instrument_p0();
const { child_binding_ref, internal_fixture, internal_request, limit_ref, member_source, target_source } = await import("./internal-call-fixture.ts");
const { invoke_existing_p0, prepare_p0_request } = await import("../code/business_operation_registry.ts");
const { evaluate_business_hook } = await import("../code/business_hook_consumer.ts");
const { BusinessOperationRegistry } = await import("../code/business_operation_registry.ts");
const { bind_ordinary_dependency_invoker, OrdinaryDependencyClient } = await import("../code/business_operation_registry.ts");
const { C, I, O, allow, fixture, hook, obligations, source_view, with_operation } = await import("./fixtures.ts");

const methods = parse(readFileSync(new URL("../spec/business_runtime.qcon.yaml", import.meta.url), "utf8")).call_methods;
const keyset = (value: object) => Object.keys(value).sort();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

for (const entry of [
  { name: "a cycle is rejected before dispatch", rule: { value: 2 }, code: "P1_CALL_CYCLE", route: O },
  { name: "missing static depth refuses all dispatch", rule: {}, code: "P1_CALL_DEPTH_UNRESOLVED" },
  { name: "invalid static depth refuses dispatch", rule: { value: -1 }, code: "P1_CALL_DEPTH_UNRESOLVED" },
  { name: "ambiguous static depth refuses dispatch", rule: { value: 3, refs: [limit_ref, limit_ref] }, code: "P1_CALL_DEPTH_UNRESOLVED" },
  { name: "zero bound refuses the first child depth", rule: { value: 0 }, code: "P1_CALL_DEPTH_EXCEEDED" },
  { name: "undeclared exact local route is refused", rule: { value: 2 }, code: "P1_ROUTE_UNRESOLVED", route: C + "#/operations/unknown" },
  { name: "copied context cannot admit a child", rule: { value: 2 }, code: "P1_CALL_PARENT_MISMATCH", change: (r: InternalCallRequest) => ({ ...r, runtime_context: { ...r.runtime_context } }) },
  { name: "forged parent identity cannot admit a child", rule: { value: 2 }, code: "P1_CALL_PARENT_MISMATCH", change: (r: InternalCallRequest) => ({ ...r, parent_request_id: "forged" }) },
  { name: "forged ancestry and depth cannot admit a child", rule: { value: 2 }, code: "P1_CALL_PARENT_MISMATCH", change: (r: InternalCallRequest) => ({ ...r, call_path: [O, O], call_depth: 1 }) },
]) test("V0197 internal CALL: " + entry.name, async t => {
  const p0 = observe_p0(t);
  const setup = internal_fixture(({ registry, counts }, context) => {
    assert.deepEqual(counts(), { root: 1, child: 0 });
    const request = internal_request(context, entry.route);
    return registry.invoke_internal_call(entry.change?.(request) ?? request);
  }, entry.rule);
  const result = await setup.registry.invoke_business_operation(setup.root.path, setup.root.input, setup.root.context);
  assert.equal(result.outcome_type, "response");
  if (result.outcome_type !== "response") return;
  const error = result.response as Awaited<ReturnType<Registry["invoke_internal_call"]>>;
  assert.deepEqual(keyset(error), [...methods.invoke_internal_call.stable_error_required].sort());
  assert.equal(error.outcome_type, "stable_error");
  assert.equal(error.stable_error.code, entry.code);
  assert.equal(error.trace_id, setup.root.context.trace_id);
  assert.match(error.child_request_id, uuid);
  assert.notEqual(error.child_request_id, setup.root.context.request_id);
  assert.deepEqual(setup.counts(), { root: 1, child: 0 });
  assert.equal(p0.length, 1);
});

function pre_reservation(code: string) {
  return (error: unknown) => error instanceof Error && "code" in error
    && error.code === code && !Object.hasOwn(error, "child_request_id") && !Object.hasOwn(error, "outcome_type");
}

test("V0197 internal CALL: a foreign Framework and a completed parent have no scope", async t => {
  const random = t.mock.method(crypto, "randomUUID");
  const p0 = observe_p0(t);
  let after!: Promise<unknown>;
  let release!: () => void;
  const completed = new Promise<void>(resolve => { release = resolve; });
  const foreign = new BusinessOperationRegistry();
  const setup = internal_fixture(async ({ registry }, context) => {
    const request = internal_request(context);
    await assert.rejects(foreign.invoke_internal_call(request), pre_reservation("P1_CALL_PARENT_SCOPE_REQUIRED"));
    after = completed.then(() => registry.invoke_internal_call(request));
    return "parent finished";
  });
  const result = await setup.registry.invoke_business_operation(setup.root.path, setup.root.input, setup.root.context);
  assert.equal(result.outcome_type, "response");
  release();
  await assert.rejects(after, pre_reservation("P1_CALL_PARENT_SCOPE_REQUIRED"));
  assert.equal(random.mock.callCount(), 0);
  assert.equal(p0.length, 1);
  assert.deepEqual(setup.counts(), { root: 1, child: 0 });
});

test("V0197 internal CALL: P0 and in-Operation P1 Hook callbacks reject before reservation", async t => {
  const random = t.mock.method(crypto, "randomUUID");
  const p0 = observe_p0(t);
  const before = hook("before_process", async envelope => {
    await assert.rejects(setup.registry.invoke_internal_call(internal_request(envelope.runtime_context)),
      pre_reservation("P1_CALL_PARENT_SCOPE_REQUIRED"));
    return { decision: "continue" };
  });
  const setup = internal_fixture(async (_fixture, context) => {
    const consumer = {
      consumer_ref: before.consumer_ref,
      evaluate: async () => {
        await assert.rejects(setup.registry.invoke_internal_call(internal_request(context)),
          pre_reservation("P1_CALL_PARENT_SCOPE_REQUIRED"));
        return { decision: "continue" as const };
      },
    };
    const result = await evaluate_business_hook(consumer, {
      hook_point_ref: "before_process", runtime_context: context, trace_id: context.trace_id,
      request_id: context.request_id, invocation_id: context.invocation_id,
    });
    assert.equal(result.outcome_type, "hook_decision");
    return "parent finished";
  }, { value: 2 }, [before]);
  const result = await setup.registry.invoke_business_operation(setup.root.path, setup.root.input, setup.root.context);
  assert.equal(result.outcome_type, "response");
  assert.equal(random.mock.callCount(), 0);
  assert.equal(p0.length, 1);
  assert.deepEqual(setup.counts(), { root: 1, child: 0 });
});

test("V0197 internal CALL: collision is atomic and random source failure rejects before identity", async t => {
  const first_uuid = "3fe62882-4ba9-45e1-9bc9-08e34f6ff050";
  const random = t.mock.method(crypto, "randomUUID", () => first_uuid);
  const p0 = observe_p0(t);
  const setup = internal_fixture(async ({ registry }, context) => {
    const same_trace = internal_request(context);
    const [first, second] = await Promise.allSettled([
      registry.invoke_internal_call(same_trace), registry.invoke_internal_call(same_trace),
    ]);
    assert.equal(first.status, "fulfilled");
    if (first.status === "fulfilled") assert.equal(first.value.child_request_id, first_uuid);
    assert.equal(second.status, "rejected");
    if (second.status === "rejected") assert.ok(pre_reservation("P1_CALL_IDENTITY_UNAVAILABLE")(second.reason));
    random.mock.mockImplementation(() => { throw new Error("test OS source failure"); });
    await assert.rejects(registry.invoke_internal_call(same_trace), pre_reservation("P1_CALL_IDENTITY_UNAVAILABLE"));
    return true;
  }, { value: 2 });
  const result = await setup.registry.invoke_business_operation(setup.root.path, setup.root.input, setup.root.context);
  assert.equal(result.outcome_type, "response");
  assert.equal(random.mock.callCount(), 3);
  assert.equal(p0.length, 2);
  assert.deepEqual(setup.counts(), { root: 1, child: 1 });
});

test("V0197 ordinary business reentry preserves the real P0 rejection and zero attempts", async t => {
  const p0 = observe_p0(t);
  const setup = internal_fixture(({ registry, child }) =>
    registry.invoke_business_operation(child.path, 6, child.context));
  const root = await setup.registry.invoke_business_operation(setup.root.path, setup.root.input, setup.root.context);
  assert.equal(root.outcome_type, "response");
  if (root.outcome_type !== "response") return;
  const rejected = root.response as Awaited<ReturnType<Registry["invoke_business_operation"]>>;
  assert.equal(rejected.outcome_type, "stable_error");
  if (rejected.outcome_type !== "stable_error") return;
  assert.equal(rejected.stable_error.code, "P0_REENTRY_FORBIDDEN");
  assert.ok("runtime_result" in rejected);
  assert.equal(rejected.runtime_result.operation_attempts, 0);
  assert.equal(p0.length, 2);
  assert.deepEqual(setup.counts(), { root: 1, child: 0 });
});

test("child CALLs allocate distinct invocation identities and execute independently", async t => {
  const p0 = observe_p0(t);
  const authorized: RuntimeContext[] = [];
  const setup = internal_fixture(async ({ registry }, parent) => {
    const first = await registry.invoke_internal_call(internal_request(parent));
    const second = await registry.invoke_internal_call(internal_request(parent));
    assert.equal(first.outcome_type, "response");
    assert.equal(second.outcome_type, "response");
    assert.equal(authorized.length, 2);
    for (const [index, reply] of [first, second].entries()) {
      const context = authorized[index]!;
      assert.equal(context.request_id, reply.child_request_id);
      assert.match(context.request_id, uuid);
      assert.equal(context.trace_id, parent.trace_id);
      assert.equal(context.stage_contract_ref, parent.stage_contract_ref);
      assert.equal(context.operation_ref, setup.child.path.route_key);
      assert.equal(context.binding_set_ref, child_binding_ref);
      assert.match(context.invocation_id, /^p1-child-[0-9a-f]{32}$/);
      assert.notEqual(context.invocation_id, parent.invocation_id);
      assert.notEqual(context.invocation_id, context.request_id);
      assert.ok(Object.isFrozen(context));
    }
    assert.notEqual(authorized[0]!.invocation_id, authorized[1]!.invocation_id);
    assert.notEqual(authorized[0]!.request_id, authorized[1]!.request_id);
    return parent.invocation_id;
  }, { value: 2 }, [], (input, context) => {
    assert.equal(input, 6);
    authorized.push(context);
    return allow(input, context, []);
  });
  const result = await setup.registry.invoke_business_operation(setup.root.path, setup.root.input, setup.root.context);
  assert.equal(result.outcome_type, "response");
  if (result.outcome_type === "response") assert.equal(result.response, setup.root.context.invocation_id);
  assert.equal(p0.length, 3);
  assert.deepEqual(setup.counts(), { root: 1, child: 2 });
});

test("parent authorization does not admit an independently denied child", async t => {
  const p0 = observe_p0(t);
  let child_authorizations = 0;
  const setup = internal_fixture(async ({ registry }, parent) => {
    const denied = await registry.invoke_internal_call(internal_request(parent));
    assert.equal(denied.outcome_type, "stable_error");
    assert.equal(denied.stable_error.code, "P1_AUTHORIZATION_DENIED");
    assert.deepEqual(keyset(denied), [...methods.invoke_internal_call.stable_error_required].sort());
    return parent.invocation_id;
  }, { value: 2 }, [], () => { child_authorizations++; return { authorized: false }; });
  const result = await setup.registry.invoke_business_operation(setup.root.path, setup.root.input, setup.root.context);
  assert.equal(result.outcome_type, "response");
  if (result.outcome_type === "response") assert.equal(result.response, setup.root.context.invocation_id);
  assert.equal(child_authorizations, 1);
  assert.equal(p0.length, 1);
  assert.deepEqual(setup.counts(), { root: 1, child: 0 });
});

test("standalone Hook native handoff and P1 CALL paths both reject", async t => {
  const p0 = observe_p0(t);
  const random = t.mock.method(crypto, "randomUUID");
  const setup = internal_fixture(() => undefined);
  const { registry, child } = setup;
  const { context } = child;
  const target = registry.resolve_route(child.path);
  let hook_runs = 0;
  const result = await evaluate_business_hook({
    consumer_ref: C + "#/consumers/standalone",
    evaluate: async () => {
      hook_runs++;
      const prepared = await prepare_p0_request(target, child.path, child.input, context);
      const direct = await invoke_existing_p0(prepared);
      assert.equal(direct.outcome, "error");
      if (direct.outcome === "error") assert.equal(direct.error.code, "P0_REENTRY_FORBIDDEN");
      assert.equal(direct.operation_attempts, 0);
      await assert.rejects(registry.invoke_internal_call(internal_request(context)),
        pre_reservation("P1_CALL_PARENT_SCOPE_REQUIRED"));
      return { decision: "continue" };
    },
  }, {
    hook_point_ref: "before_process", runtime_context: context, trace_id: context.trace_id,
    request_id: context.request_id, invocation_id: context.invocation_id,
  });
  assert.equal(result.outcome_type, "hook_decision");
  assert.equal(hook_runs, 1);
  assert.equal(p0.length, 1);
  assert.equal(random.mock.callCount(), 0);
  assert.deepEqual(setup.counts(), { root: 0, child: 0 });
});

const D = C + "#/dependencies/local_dependencies/exact";
const directory_ref = C + "#/framework_bindings/directory";
const relation_ref = C + "#/operational_relations/relations/call";
const binding_ref = C + "#/framework_bindings/binding";
const framework_ref = "Q.TEST.FRAMEWORK.OWNER@V0001";
const client_ref = "Q.TEST.CLIENT.DEPENDENCY@V0001";
const provider_contract = "Q.TEST.CONTRACT.CAPABILITY.PROVIDER@V0001";
const provider_operation = provider_contract + "#/operations/resolve";
const provider_interface = provider_contract + "#/interfaces/resolve";
const directory_entry = { local_dependency_id: "exact", dependency_ref: D,
  operation_use_ref: O + "/dependency_uses/0", owning_framework_ref: framework_ref, client_ref, binding_ref };
const dependency_errors = {
  "no declaration": "P1_DEPENDENCY_UNRESOLVED",
  "duplicate declaration": "P1_DEPENDENCY_UNRESOLVED",
  "framework absent": "P1_DEPENDENCY_FRAMEWORK_UNRESOLVED",
  "framework ambiguous": "P1_DEPENDENCY_FRAMEWORK_UNRESOLVED",
  "client absent": "P1_DEPENDENCY_CLIENT_UNRESOLVED",
  "binding absent": "P1_DEPENDENCY_BINDING_UNRESOLVED",
  "binding mismatch": "P1_DEPENDENCY_BINDING_UNRESOLVED",
  "authorization denied": "P1_AUTHORIZATION_DENIED",
  "inexact local ID": "P1_DEPENDENCY_UNRESOLVED",
  "target error": "P0_OPERATION_FAILED",
};

for (const name of ["success", "no declaration", "duplicate declaration", "framework absent", "framework ambiguous",
  "client absent", "binding absent", "binding mismatch", "authorization denied", "inexact local ID", "target error"] as const) {
  test("V0197 ordinary dependency: " + name, async t => {
    const p0 = observe_p0(t);
    const client_entry = t.mock.method(OrdinaryDependencyClient.prototype, "invoke");
    let target_hits = 0;
    let authorizations = 0;
    const owner_registry = new BusinessOperationRegistry();
    const target = fixture({
      registry: owner_registry, view: target_source("resolve", provider_contract),
      authorization: (...args) => { authorizations++; return name === "authorization denied" ? { authorized: false } : allow(...args); },
      handler: (input, context) => {
        target_hits++;
        if (name === "target error") throw new Error("target executed and failed");
        assert.equal(input, 7);
        assert.deepEqual(context, target.context);
        return 14;
      },
    });
    target.register();
    const source = fixture({
      view: member_source(source_view(), [directory_ref]),
      owner_original: {
        dependencies: { local_dependencies: { exact: { provider_capability_contract_ref: provider_contract,
          provider_operations: [provider_operation], provider_interfaces: [provider_interface] } } },
        operations: { run: { dependency_uses: [{ local_dependency_ref: "exact", relation_ref, provider_operation_ref: provider_operation }] } },
        operational_relations: { relations: { call: { consumer_operation_ref: O, local_dependency_ref: "exact",
          provider_operation_ref: provider_operation, provider_interface_ref: provider_interface } } },
        framework_bindings: {
          directory: name === "no declaration" ? [] : name === "duplicate declaration" ? [directory_entry, directory_entry] : [directory_entry],
          ...(name === "binding absent" ? {} : { binding: {
            consumer_operation_ref: O, dependency_ref: D, owning_framework_ref: framework_ref, client_ref,
            provider_operation_ref: name === "binding mismatch" ? O : provider_operation, provider_interface_ref: provider_interface,
          } }),
        },
      },
    });
    source.register();
    const owner = { owning_framework_ref: framework_ref, registry: owner_registry };
    const frameworks = name === "framework absent" ? [] : name === "framework ambiguous" ? [owner, owner] : [owner];
    const clients = name === "client absent" ? [] : [new OrdinaryDependencyClient(client_ref, framework_ref, D)];
    const invoke_dependency = bind_ordinary_dependency_invoker(source.registry.resolve_route(source.path), directory_ref, frameworks, clients);
    const { trace_id, request_id } = target.context;
    const result = await invoke_dependency({
      local_dependency_id: name === "inexact local ID" ? "Exact" : "exact",
      context: target.context, input: 7, trace_id, request_id,
    });
    assert.equal(result.trace_id, trace_id);
    assert.equal(result.request_id, request_id);
    const executed = name === "success" || name === "target error";
    assert.equal(target_hits, Number(executed));
    assert.equal(p0.length, Number(executed));
    assert.equal(client_entry.mock.callCount(), Number(executed));
    assert.equal(authorizations, Number(executed || name === "authorization denied"));
    if (name === "success") {
      assert.equal(result.outcome_type, "response");
      if (result.outcome_type !== "response") return;
      assert.deepEqual(keyset(result), [...methods.invoke_dependency.response_required].sort());
      assert.equal(result.runtime_result.outcome, "success");
      assert.equal(result.runtime_result.operation_attempts, 1);
      assert.equal(result.runtime_result.request_id, request_id);
      assert.equal(result.runtime_result.invocation_id, target.context.invocation_id);
      if (result.runtime_result.outcome === "success") assert.equal(result.runtime_result.value, 14);
    } else {
      assert.equal(result.outcome_type, "stable_error");
      assert.deepEqual(keyset(result), [...methods.invoke_dependency.stable_error_required].sort());
      if (result.outcome_type !== "stable_error") return;
      assert.equal(result.stable_error.code, dependency_errors[name]);
      if (name === "target error") {
        const raw = await p0[0]!.result;
        assert.ok(raw);
        assert.equal(raw.outcome, "error");
        assert.equal(raw.operation_attempts, 1);
        assert.equal(result.stable_error.message, "target executed and failed");
      }
    }
  });
}
