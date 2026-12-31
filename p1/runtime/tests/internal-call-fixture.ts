import { BusinessOperationRegistry } from "../code/business_operation_registry.ts";
import type { BusinessOperationAuthorization, InternalCallRequest } from "../code/business_operation_registry.ts";
import type { SourceOperation, SourceView } from "../code/stage_extension_contract.ts";
import type { RuntimeContext } from "#q/p0/runtime_contract";
import { C, I, O, allow, fixture, hook, obligations, source_view, with_operation } from "./fixtures.ts";

export const limit_ref = C + "#/rules/internal_depth";
export const child_binding_ref = C + "#/bindings/child_set";
const cycle_ref = C + "#/rules/internal_cycle";
const internal_static_ref = C + "#/framework_bindings/internal_call";

export function member_source(view: SourceView, members: readonly string[], extra: Partial<SourceOperation> = {}): SourceView {
  const op = view.operations[0]!;
  const configured = with_operation(view, { semantic_members: [...op.semantic_members, ...members], ...extra });
  const cap = view.capability_identity.capability_contract_ref;
  return with_operation(configured, {
    enforcement_bindings: obligations(configured).map((ob, index) => ({
      source_subject_ref: ob.source_subject_ref, source_fact_or_semantic_member_ref: ob.source_fact_or_semantic_member_ref,
      enforcement_ref: op.operation_identity.operation_ref + "/enforcement/member_" + index,
      verified_binding_evidence_ref: cap + "#/bindings/member_" + index,
    })),
  });
}

export function target_source(name: string, cap = C): SourceView {
  const view: SourceView = JSON.parse(JSON.stringify(source_view())
    .replaceAll(O, C + "#/operations/" + name).replaceAll(I, C + "#/interfaces/" + name).replaceAll(C, cap));
  return with_operation(view, {
    operation_identity: { operation_id: name, operation_ref: cap + "#/operations/" + name },
  });
}

export function internal_request(
  context: RuntimeContext, local_route_key = C + "#/operations/child", call_path = [context.operation_ref],
): InternalCallRequest {
  return { local_route_key, input: 6, runtime_context: context, call_path,
    call_depth: call_path.length - 1, trace_id: context.trace_id, parent_request_id: context.request_id };
}

type DepthRule = { value?: unknown; refs?: readonly string[] };

export function call_route(
  registry: BusinessOperationRegistry, view: SourceView, handler: (input: unknown, context: RuntimeContext) => unknown,
  static_rule?: DepthRule, authorization: BusinessOperationAuthorization = allow, hooks: readonly ReturnType<typeof hook>[] = [],
) {
  const op = view.operations[0]!;
  const operation_ref = op.operation_identity.operation_ref;
  const binding_set_ref = operation_ref === O ? C + "#/bindings/root_set"
    : operation_ref.endsWith("/child") ? child_binding_ref : C + "#/bindings/grandchild_set";
  const binding_name = binding_set_ref.split("/").at(-1)!;
  const members = [binding_set_ref, ...(static_rule ? [cycle_ref, limit_ref, internal_static_ref] : [])];
  const refs = static_rule?.refs ?? (static_rule && Object.hasOwn(static_rule, "value") ? [limit_ref] : []);
  const route = fixture({
    registry, hooks, handler, authorization,
    view: member_source(view, members, {
      static_fields: { ...op.static_fields, qconfig: { binding_set_ref } },
      ...(static_rule ? { internal_call_static_ref: internal_static_ref } : {}),
    }),
    owner_original: {
      bindings: { [binding_name]: { operation_ref } },
      ...(static_rule ? {
        rules: { internal_cycle: "REJECT_REPEATED_ROUTE_KEY", internal_depth: static_rule.value },
        framework_bindings: { internal_call: { operation_ref, cycle_rule: cycle_ref, depth_rule: refs } },
      } : {}),
    },
  });
  route.register();
  return route;
}

type InternalFixture = {
  registry: BusinessOperationRegistry;
  root: ReturnType<typeof fixture>;
  child: ReturnType<typeof fixture>;
  counts: () => { root: number; child: number };
};
export function internal_fixture(
  run: (setup: InternalFixture, context: RuntimeContext) => unknown,
  static_rule: DepthRule = {},
  hooks: readonly ReturnType<typeof hook>[] = [],
  child_authorization: BusinessOperationAuthorization = allow,
): InternalFixture {
  const registry = new BusinessOperationRegistry();
  let target_entries = 0;
  let root_entries = 0;
  const child = call_route(registry, target_source("child"), () => ++target_entries, undefined, child_authorization);
  const root = call_route(registry, source_view("CALL_INVOKE", hooks), (_input, context) => {
    root_entries++;
    return run(setup, context);
  }, static_rule, allow, hooks);
  const setup = { registry, root, child, counts: () => ({ root: root_entries, child: target_entries }) };
  return setup;
}
