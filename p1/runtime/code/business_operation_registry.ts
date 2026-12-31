import crypto from "node:crypto";
import { randomUUID } from "node:crypto";
import { deep_freeze, exact_ref, type RuntimeContext, StableRuntimeError, type HookBinding, type RuntimeInvokeRequest, type RuntimeInvokeResult, type StableRuntimeErrorShape, exact_members, nonempty, normalize_runtime_error, record, type StageExtensionContract, assert_runtime_context } from "#q/p0/runtime_contract";
import { P1_CONTRACT_REF, P1_FRAMEWORK_ANCHOR_CROSSWALK, P1_INTERFACES, P1_SURFACE_ANCHORS, exact_keys, require_p1, type InterfaceLayers, canonical_content_hash_v1, exact_refs, anchor_ref, kind_ref, slot_ref, type SemanticDeliveryLink, P1_PHASE_FIELDS, create_p1_capability_stage_extension, resolve_p1_general_framework_connection, type P1ResolvedGeneralFrameworkConnection, read_source_fact, type BusinessOperationHandler, type P1CapabilityGeneralSlotProjection, type P1PreDispatchSemanticEvidence, type P1SourceSnapshot } from "./stage_extension_contract.ts";
import { assert_p0_composition, initialize_p0 } from "../../../p0/code/stage_handler.ts";
import { AsyncLocalStorage } from "node:async_hooks";
import { in_hook_consumer } from "../../../p0/code/hook_anchor.ts";
import { bind_business_hook } from "./business_hook_consumer.ts";

// Existing interface_routing implementation, consolidated into the V0197 declared framework file.
// Local observations of real consume returns, not publish-condition or commit evidence.
// Weak result keys keep these records scoped to the lifetime of the actual P0 result.
const consume_evidence = new WeakMap<object, Map<string, { readonly subject_ref: string }>>();
export type P1Kind = keyof typeof P1_FRAMEWORK_ANCHOR_CROSSWALK;
export type P1FrameworkAnchorBinding = typeof P1_FRAMEWORK_ANCHOR_CROSSWALK[P1Kind] & { readonly source_method_ref: string };

export function resolve_p1_framework_anchor(input: {surface: string; kind: string; method_ref: string}): P1FrameworkAnchorBinding {
  const surface = P1_SURFACE_ANCHORS[input.surface as keyof typeof P1_SURFACE_ANCHORS];
  const entry = P1_FRAMEWORK_ANCHOR_CROSSWALK[input.kind as P1Kind];
  require_p1(surface && entry && entry.surface === input.surface && (surface.kind_members as readonly string[]).includes(input.kind), "Unknown Surface/Kind; no fallback");
  require_p1(typeof input.method_ref === "string" && input.method_ref.length > 0, "Missing exact source Method");
  const name = entry.framework_interface_ref.slice(`${P1_CONTRACT_REF}#/interfaces/`.length) as keyof typeof P1_INTERFACES;
  const iface = P1_INTERFACES[name];
  require_p1(iface && iface.surface === entry.surface && iface.kind === entry.kind && iface.method_ref === entry.framework_entry_method_ref, "Framework entry mismatch");
  if (entry.surface === "EVENT") require_p1(input.method_ref === entry.framework_entry_method_ref, "EVENT Method must equal existing Framework Method");
  return deep_freeze({ ...entry, source_method_ref: input.method_ref });
}

export function validate_interface_layers(layers: InterfaceLayers): InterfaceLayers {
  const seen = new Set<string>();
  for (const layer of ["path", "static_mount", "dynamic_mount"] as const) {
    require_p1(Array.isArray(layers[layer]) && layers[layer].length > 0, `Unresolved ${layer} layer`);
    for (const field of layers[layer]) {
      require_p1(typeof field === "string" && field.length > 0 && !seen.has(field), "Empty, duplicate or cross-layer field");
      seen.add(field);
    }
  }
  return deep_freeze(structuredClone(layers));
}

/** Validates one actual Interface outcome; does not manufacture a variant. */
export function validate_interface_outcomes(
  interface_id: keyof typeof P1_INTERFACES, value: Readonly<Record<string, unknown>>,
  correlation?: { readonly trace_id: string; readonly request_id: string },
): void {
  const iface = P1_INTERFACES[interface_id];
  if (iface.surface === "EVENT") {
    // 04 event_{publish,consume}_outcome preserves these three correlation fields
    // in both success and StableError variants; this does not create new fields.
    require_p1(
      typeof value.subject_ref === "string" && value.subject_ref.length > 0
        && typeof value.trace_id === "string" && value.trace_id.length > 0
        && typeof value.request_id === "string" && value.request_id.length > 0,
      "EVENT outcome requires subject_ref, trace_id and request_id correlation",
    );
    require_p1(!Object.hasOwn(value, "condition_evaluation_evidence_ref"), "Undeclared EVENT evidence field");
  }
  const success = iface.kind === "HOOK_BIND" ? "binding_receipt" : iface.kind === "HOOK_EVALUATE" ? "hook_decision"
    : iface.kind === "REGISTRY_REGISTER" ? "registration_receipt" : iface.kind === "REGISTRY_RESOLVE" ? "exact_resolution"
    : iface.kind === "REGISTRY_LOOKUP" ? "lookup_result" : "response";
  const variants = ["response", "binding_receipt", "hook_decision", "registration_receipt", "exact_resolution", "lookup_result", "stable_error"];
  for (const variant of variants) require_p1(variant === value.outcome_type || !Object.hasOwn(value, variant), "Cross-Surface or conflicting outcome payload");
  require_p1(value.outcome_type === success || value.outcome_type === "stable_error", "Invalid outcome discriminator");
  if (value.outcome_type === "stable_error") {
    const error = value.stable_error as {code?: unknown; message?: unknown} | undefined;
    require_p1(error && typeof error.code === "string" && typeof error.message === "string" && value[success] === undefined, "StableError and success must be exclusive");
    if (iface.surface === "EVENT") require_p1(!Object.hasOwn(value, "evidence_ref"), "No evaluation or consume-success evidence was produced for this failure");
    if (iface.surface === "EVENT" && (Object.hasOwn(value, "runtime_result") || Object.hasOwn(value, "execution_receipt"))) assert_finalized_p0_fields(value);
  } else {
    require_p1(value[success] !== undefined && value.stable_error === undefined, "Success payload missing or conflicting StableError");
    if (iface.surface === "EVENT") {
      require_p1(typeof value.evidence_ref === "string" && value.evidence_ref.length > 0 && typeof value.subject_ref === "string" && value.subject_ref.length > 0, "EVENT requires subject and evidence references");
      assert_finalized_p0_fields(value);
      // There is no verified publish-condition evidence producer in the exact sources.
      require_p1(iface.kind === "EVENT_CONSUME", "EVENT_PUBLISH condition/commit evidence is not established", "P1_EVENT_PUBLISH_SOURCE_MISSING");
      const observation = consume_evidence.get(value.runtime_result as object)?.get(value.evidence_ref as string);
      require_p1(observation && observation.subject_ref === value.subject_ref, "EVENT evidence was not produced for this outcome and subject");
    }
  }
  if (correlation) require_p1(value.trace_id === correlation.trace_id && value.request_id === correlation.request_id, "Outcome correlation mismatch");
}

export function select_existing_anchor_entry(input: {surface: string; kind: string; method_ref: string; operation_ref: string}, bound_operation_ref: string): P1FrameworkAnchorBinding {
  const anchor = resolve_p1_framework_anchor(input);
  require_p1(exact_ref(input.operation_ref) && input.operation_ref === bound_operation_ref, "Interface/Operation mismatch");
  return anchor;
}
export function resolve_exact_operation_route(operation_ref: string, bound_operation_ref: string, caller_route_key?: string): string {
  require_p1(exact_ref(operation_ref) && operation_ref === bound_operation_ref, "Unbound Operation");
  require_p1(caller_route_key === undefined || caller_route_key === operation_ref, "Caller cannot override route authority");
  return operation_ref;
}
export function preserve_listener_boundary(source_listener_ref: string | null, supplied_listener_ref: string | null): void {
  require_p1(source_listener_ref === supplied_listener_ref && (source_listener_ref === null || exact_ref(source_listener_ref)), "Listener must be explicitly source-declared");
}
export async function dispatch_existing_event(
  registry: BusinessOperationRegistry, interface_ref: string,
  path: BusinessOperationInvokePath, input: unknown, runtime_context: RuntimeContext,
  subject_ref: string, listener: {source_listener_ref: string | null; supplied_listener_ref: string | null} = {source_listener_ref: null, supplied_listener_ref: null},
  completed_outcome?: FinalizedP0Outcome,
) {
  require_p1(typeof subject_ref === "string" && subject_ref.length > 0, "EVENT subject_ref is required");
  exact_keys(path, ["route_key", "capability_id", "operation_id", "trace_id", "request_id"]);
  const route = registry.resolve_route(path, interface_ref);
  require_p1(listener.source_listener_ref === (route.connection.source.listener_ref ?? null), "Listener source does not match frozen Capability");
  preserve_listener_boundary(listener.source_listener_ref, listener.supplied_listener_ref);
  require_p1(route.connection.anchor.surface === "EVENT", "Dispatch requires a bound EVENT Interface");
  if (route.connection.anchor.kind === "EVENT_PUBLISH") {
    // Publication is post-return: it must never invoke the business Operation again.
    require_p1(completed_outcome, "Publish requires the actual completed P0 outcome; it does not execute an Operation", "P1_EVENT_OUTCOME_REQUIRED");
    assert_completed_operation(completed_outcome, route, path, runtime_context);
    require_p1(completed_outcome.outcome_type === "response", "Failed or denied P0 execution cannot publish", "P1_EVENT_EXECUTION_UNSUCCESSFUL");
    const declaration = route.connection.operation.event_publish;
    require_p1(declaration && declaration.interface_ref === interface_ref, "Missing exact Owner Operation event_publish declaration", "P1_EVENT_CONDITION_INVALID");
    const condition = declaration.publish_condition;
    require_p1(condition && typeof condition === "object" && !Array.isArray(condition), "Missing structured Owner publish_condition", "P1_EVENT_CONDITION_INVALID");
    exact_keys(condition, ["type", "params"]);
    const {type, params} = condition as {type: unknown; params: unknown};
    require_p1(typeof type === "string" && ["EQ", "EXISTS", "IN"].includes(type) && params !== undefined && params !== null, "Invalid Owner publish_condition type/params", "P1_EVENT_CONDITION_INVALID");
    // V0191 does not define an Owner operand schema or a commit verifier.
    // Do not traverse guessed Rule/Field keys, compare opaque params, treat P0 success
    // as authoritative commit confirmation, or manufacture evaluation evidence.
    require_p1(false, `Cannot evaluate ${type}: no operand schema, Owner commit confirmation or condition evidence is established`, "P1_EVENT_PUBLISH_SOURCE_MISSING");
  }
  require_p1(completed_outcome === undefined, "EVENT_CONSUME cannot substitute a completed outcome for execution");
  const outcome = await registry.invoke_business_operation(path, input, runtime_context, undefined, interface_ref);
  if (outcome.outcome_type === "stable_error") {
    const event = deep_freeze({ ...outcome, subject_ref });
    validate_interface_outcomes("business_event_consume", event, path);
    return event;
  }
  const evidence_ref = `urn:uuid:${randomUUID()}`;
  const observations = consume_evidence.get(outcome.runtime_result) ?? new Map();
  observations.set(evidence_ref, Object.freeze({subject_ref}));
  consume_evidence.set(outcome.runtime_result, observations);
  const event = deep_freeze({ ...outcome, subject_ref, evidence_ref });
  validate_interface_outcomes("business_event_consume", event, path);
  return event;
}
// Verify the fixed catalog itself, including internal/dependency paths, at module load.
// Interface-layer declarations are verified once their Stage metadata is initialized.
export function validate_request_members(request: object, required: readonly string[]): void { exact_keys(request, required); }

export async function publish_business_event(...args: Parameters<typeof dispatch_existing_event>) {
  require_p1(args[0].resolve_route(args[2], args[1]).connection.anchor.kind === "EVENT_PUBLISH", "Publish requires exact EVENT_PUBLISH Method");
  return dispatch_existing_event(...args);
}
export async function consume_business_event(...args: Parameters<typeof dispatch_existing_event>) {
  require_p1(args[0].resolve_route(args[2], args[1]).connection.anchor.kind === "EVENT_CONSUME", "Consume requires exact EVENT_CONSUME Method");
  return dispatch_existing_event(...args);
}

// Existing p0_handoff_outcome implementation, consolidated into the V0197 declared framework file.
export function semantic_obligations(route: Pick<RegisteredOperation, "general_slots" | "connection">) {
  const view = route.general_slots.source.view;
  const op = route.connection.operation;
  const iface = route.connection.source;
  const ids = new Set([view.capability_identity.capability_ref, op.operation_identity.operation_ref, iface.interface_identity.interface_ref]);
  const obligations = route.general_slots.subjects.filter(s=>ids.has(s.source_subject_ref)).flatMap(subject=>Object.entries(subject.bindings).map(([name, binding])=>({
    source_subject_ref: subject.source_subject_ref, source_slot_ref: binding.slot_ref,
    source_fact_or_semantic_member_ref: binding.slot_ref, value: binding.value,
  })));
  for (const [subject, members] of [
    [view.capability_identity.capability_ref, view.semantic_members],
    [op.operation_identity.operation_ref, op.semantic_members],
    [iface.interface_identity.interface_ref, iface.semantic_members],
  ] as const) {
    exact_refs(members);
    for (const member of members) obligations.push({ source_subject_ref: subject, source_slot_ref: member, source_fact_or_semantic_member_ref: member, value: member });
  }
  return obligations;
}
export function verify_semantic_delivery(route: RegisteredOperation): void {
  const proof = route.semantic_delivery_evidence;
  const cap = route.general_slots.source.view.capability_identity;
  const iface = route.connection.source.interface_identity;
  require_p1(proof && proof.capability_contract_ref === cap.capability_contract_ref && proof.capability_contract_content_hash === route.general_slots.capability_contract_content_hash && proof.operation_ref === iface.operation_ref && proof.interface_ref === iface.interface_ref, "Missing exact pre-dispatch source binding", "P1_SEMANTIC_BINDING_MISSING");
  const obligations = semantic_obligations(route);
  require_p1(proof.bindings.length === obligations.length, "Every source subject/member requires its own delivery binding");
  for (const obligation of obligations) {
    const matches = proof.bindings.filter(b=>b.source_subject_ref===obligation.source_subject_ref && b.source_slot_ref===obligation.source_slot_ref && b.source_fact_or_semantic_member_ref===obligation.source_fact_or_semantic_member_ref);
    require_p1(matches.length === 1, "Missing or ambiguous semantic delivery binding");
    const link: SemanticDeliveryLink = matches[0]!;
    exact_refs([link.verified_binding_evidence_ref]);
    require_p1(link.selected_surface_anchor_ref === anchor_ref(iface.surface) && link.selected_kind_entry_ref === kind_ref(iface.kind), "Delivery binding selected a different Anchor/Kind");
    if (link.path === "operation" || link.path === "hook_binding_set") {
      const bindings = route.connection.operation.enforcement_bindings ?? [];
      const source_links = bindings.filter(binding => binding.source_subject_ref === obligation.source_subject_ref
        && binding.source_fact_or_semantic_member_ref === obligation.source_fact_or_semantic_member_ref
        && binding.enforcement_ref === link.exact_p0_accepted_path_or_operation_enforcement_ref
        && binding.verified_binding_evidence_ref === link.verified_binding_evidence_ref);
      require_p1(source_links.length === 1, "Executable enforcement must resolve one source-owned per-member code link");
    }
    if (link.path === "operation") {
      require_p1(link.executable === route.handler && link.exact_p0_accepted_path_or_operation_enforcement_ref.startsWith(`${iface.operation_ref}/`), "Missing exact source-member executable enforcement link");
    } else if (link.path === "hook_binding_set") {
      require_p1(route.hook_binding_set.includes(link.hook_binding) && link.exact_p0_accepted_path_or_operation_enforcement_ref === link.hook_binding.binding_ref, "Unaccepted Hook delivery path");
    } else if (link.path === "stage_extension.stage_contract_ref") {
      require_p1(obligation.source_slot_ref === slot_ref("stage_contract_ref") && link.value === obligation.value && route.stage_extension.stage_contract_ref === link.value && link.exact_p0_accepted_path_or_operation_enforcement_ref === link.path, "Non-equivalent P0 StageExtension member");
    } else if (link.path === "runtime_context.operation_ref") {
      require_p1(obligation.source_slot_ref === slot_ref("operation_ref") && link.value === iface.operation_ref && link.exact_p0_accepted_path_or_operation_enforcement_ref === link.path, "Non-equivalent P0 context member");
    } else require_p1(false, "Undeclared P0 delivery path");
  }
}
const prepared = new WeakSet<object>();
const returned = new WeakMap<object, RuntimeInvokeRequest>();
const request_routes = new WeakMap<object, RegisteredOperation>();
export async function prepare_p0_request(
  route: RegisteredOperation, path: BusinessOperationInvokePath, input: unknown,
  runtime_context: RuntimeContext, hook_binding_set?: readonly HookBinding[],
): Promise<RuntimeInvokeRequest> {
  assert_registered_operation(route);
  require_p1(path.route_key === route.route_key && path.capability_id === route.capability_id && path.operation_id === route.operation_id, "P0 preparation requires exact registered route tuple");
  exact_keys(runtime_context, ["stage_contract_ref", "operation_ref", "trace_id", "request_id", "invocation_id", "binding_set_ref", ...(runtime_context.attributes === undefined ? [] : ["attributes"])]);
  for (const key of ["stage_contract_ref", "operation_ref", "trace_id", "request_id", "invocation_id", "binding_set_ref"] as const) require_p1(typeof runtime_context[key] === "string" && runtime_context[key].length > 0, `Missing P0 context ${key}`);
  require_p1(runtime_context.stage_contract_ref === route.stage_extension.stage_contract_ref && runtime_context.operation_ref === route.route_key && runtime_context.trace_id === path.trace_id && runtime_context.request_id === path.request_id, "P0 context does not match registered invocation");
  require_p1(runtime_context.attributes === undefined || (runtime_context.attributes !== null && typeof runtime_context.attributes === "object" && !Array.isArray(runtime_context.attributes)), "Invalid P0 context attributes");
  const hooks = hook_binding_set ?? route.hook_binding_set;
  require_p1(hooks.length === route.hook_binding_set.length && hooks.every((h,i)=>h===route.hook_binding_set[i]), "Hook substitution/reordering rejected");
  verify_semantic_delivery(route);
  const context = deep_freeze(structuredClone(runtime_context));
  const authorization = await route.authorization(input, context, route.static_phase_fields.policy_refs.value);
  require_p1(authorization && authorization.authorized === true && typeof authorization.authorization_receipt === "string" && authorization.authorization_receipt.length > 0, "Owner authorization denied or unresolved", "P1_AUTHORIZATION_DENIED");
  const request: RuntimeInvokeRequest = Object.freeze({ stage_extension: route.stage_extension, runtime_context: context, input, operation: route.handler, hook_binding_set: hooks });
  prepared.add(request);
  request_routes.set(request, route);
  return request;
}
/** Correlate the assembled child before target authorization or native request preparation. */
export function prepare_internal_call_p0_request(
  route: RegisteredOperation, path: BusinessOperationInvokePath, input: unknown, context: RuntimeContext,
  parent: RuntimeContext, invocation_id: string, binding_set_ref: string,
): Promise<RuntimeInvokeRequest> {
  require_p1(context.trace_id === parent.trace_id && context.request_id === path.request_id
    && context.request_id !== parent.request_id && context.invocation_id === invocation_id
    && context.invocation_id !== parent.invocation_id && context.stage_contract_ref === route.stage_extension.stage_contract_ref
    && context.operation_ref === route.route_key && context.binding_set_ref === binding_set_ref,
  "P0 child context does not match the target and its reservation", "P1_CALL_CHILD_CONTEXT_MISMATCH");
  return prepare_p0_request(route, path, input, context);
}

let p0_invoke: (request: RuntimeInvokeRequest, parent_request?: RuntimeInvokeRequest) => Promise<RuntimeInvokeResult>;
export function install_p0_invoke(authority: unknown, invoke: typeof p0_invoke): void {
  assert_p0_composition(authority);
  p0_invoke = invoke;
}

export async function invoke_existing_p0(request: RuntimeInvokeRequest): Promise<RuntimeInvokeResult> {
  require_p1(prepared.has(request), "P0 request must be prepared after authorization");
  prepared.delete(request); // single use, even if the provider fails to return
  initialize_p0();
  const result = await p0_invoke(request, take_internal_call_parent(request));
  require_p1(result && typeof result === "object", "P0 did not establish an outcome", "P1_OUTCOME_NOT_ESTABLISHED");
  returned.set(result, request);
  return result;
}
export interface ExecutionReceipt {
  readonly trace_id: string; readonly request_id: string; readonly invocation_id: string;
  readonly operation_ref: string; readonly outcome_type: "response" | "stable_error";
  readonly operation_attempt: 0 | 1;
  readonly rule_evidence: readonly RouteRuleEvidence[];
}
interface RouteRuleEvidence {
  readonly rule_ref: string;
  readonly result: "PASS";
  readonly evidence_ref: string;
  readonly trace_id: string;
  readonly request_id: string;
  readonly operation_ref: string;
  readonly observation: { readonly route_key: string; readonly interface_ref: string };
}
interface P0OutcomeBase {
  readonly trace_id: string; readonly request_id: string; readonly invocation_id: string;
  readonly operation_attempt: 0 | 1;
  readonly runtime_result: RuntimeInvokeResult;
  readonly execution_receipt: ExecutionReceipt;
  readonly semantic_delivery_status: "SEMANTIC_DELIVERY_NOT_PROVEN";
}
export type FinalizedP0Outcome = P0OutcomeBase & (
  { readonly outcome_type: "response"; readonly response: unknown }
  | { readonly outcome_type: "stable_error"; readonly stable_error: StableRuntimeErrorShape }
);
const finalized = new WeakMap<object, FinalizedP0Outcome>();
/** Correlate EVENT fields to a genuinely returned and finalized local P0 result. */
export function assert_finalized_p0_fields(value: Readonly<Record<string, unknown>>): void {
  const actual = value.runtime_result;
  require_p1(actual !== null && typeof actual === "object", "EVENT has no actual P0 result");
  const outcome = finalized.get(actual);
  require_p1(outcome && value.outcome_type === outcome.outcome_type
    && value.execution_receipt === outcome.execution_receipt
    && (outcome.outcome_type === "response" ? value.response === outcome.response : value.stable_error === outcome.stable_error)
    && value.operation_attempt === outcome.operation_attempt
    && value.trace_id === outcome.trace_id && value.request_id === outcome.request_id
    && value.invocation_id === outcome.invocation_id, "EVENT fields must correlate to the actual finalized P0 invocation");
}
/** Internal post-return handoff, not another Interface field or P0 request member. */
export function assert_completed_operation(
  outcome: FinalizedP0Outcome, route: RegisteredOperation,
  path: BusinessOperationInvokePath, context: RuntimeContext,
): void {
  assert_registered_operation(route);
  require_p1(outcome && finalized.get(outcome.runtime_result) === outcome, "Publish requires the actual completed P0 outcome", "P1_EVENT_OUTCOME_REQUIRED");
  const request = returned.get(outcome.runtime_result)!;
  const origin = request_routes.get(request)!;
  require_p1(origin.general_slots.capability_contract_content_hash === route.general_slots.capability_contract_content_hash
    && origin.general_slots.source.view.capability_identity.capability_contract_ref === route.general_slots.source.view.capability_identity.capability_contract_ref
    && origin.route_key === route.route_key && origin.handler === route.handler && origin.authorization === route.authorization
    && origin.hook_binding_set.length === route.hook_binding_set.length && origin.hook_binding_set.every((hook, index) => hook === route.hook_binding_set[index])
    && path.route_key === route.route_key && path.capability_id === route.capability_id && path.operation_id === route.operation_id
    && path.trace_id === outcome.trace_id && path.request_id === outcome.request_id
    && context.operation_ref === route.route_key && context.stage_contract_ref === request.runtime_context.stage_contract_ref
    && context.trace_id === outcome.trace_id && context.request_id === outcome.request_id
    && context.invocation_id === outcome.invocation_id && context.binding_set_ref === request.runtime_context.binding_set_ref,
  "Completed outcome belongs to a different source Operation or invocation");
}
export function finalize_p0_outcome(result: RuntimeInvokeResult, expected_request?: RuntimeInvokeRequest): FinalizedP0Outcome {
  const request = returned.get(result);
  require_p1(request && (expected_request === undefined || request === expected_request),
    "Cannot finalize an invented or unrelated P0 outcome", "P1_OUTCOME_NOT_ESTABLISHED");
  const previous = finalized.get(result);
  if (previous) return previous;
  const context = request.runtime_context;
  require_p1(result.trace_id === context.trace_id && result.request_id === context.request_id && result.invocation_id === context.invocation_id && [0,1].includes(result.operation_attempts), "P0 result correlation/attempt mismatch", "P1_OUTCOME_NOT_ESTABLISHED");
  require_p1((result.outcome === "success" && result.operation_attempts === 1) || (result.outcome === "denied" && result.operation_attempts === 0 && result.reason === "before_process_deny") || (result.outcome === "error" && typeof result.error.code === "string" && ["not_started", "completed", "unknown"].includes(result.business_effect_state)), "Invalid actual P0 variant", "P1_OUTCOME_NOT_ESTABLISHED");
  const outcome = result.outcome === "success" ? { outcome_type: "response" as const, response: result.value }
    : { outcome_type: "stable_error" as const, stable_error: result.outcome === "denied" ? new StableRuntimeError("P1_BEFORE_PROCESS_DENIED", "P0 before_process denied execution") : result.error };
  const route = request_routes.get(request)!;
  const rule_observation = {
    rule_ref: `${P1_CONTRACT_REF}#/contract_rule_set/rules/P1-OP-103`,
    result: "PASS" as const, trace_id: result.trace_id, request_id: result.request_id,
    operation_ref: context.operation_ref,
    observation: { route_key: route.route_key, interface_ref: route.interface_ref },
  };
  // A returned invocation has already passed route binding. A rejected route has no receipt.
  const execution_receipt: ExecutionReceipt = {
    trace_id: result.trace_id, request_id: result.request_id, invocation_id: result.invocation_id,
    operation_ref: context.operation_ref, outcome_type: outcome.outcome_type, operation_attempt: result.operation_attempts,
    rule_evidence: [{ ...rule_observation, evidence_ref: canonical_content_hash_v1(rule_observation) }],
  };
  const final_outcome: FinalizedP0Outcome = deep_freeze({ ...outcome, trace_id: result.trace_id, request_id: result.request_id, invocation_id: result.invocation_id, operation_attempt: result.operation_attempts, runtime_result: result, execution_receipt, semantic_delivery_status: "SEMANTIC_DELIVERY_NOT_PROVEN" });
  finalized.set(result, final_outcome);
  return final_outcome;
}

// Existing business_operation_registry implementation, consolidated into the V0197 declared framework file.
export type BusinessOperationAuthorization = (input: unknown, context: RuntimeContext, policy_refs: readonly string[]) =>
  { readonly authorized: boolean; readonly authorization_receipt?: string } | Promise<{ readonly authorized: boolean; readonly authorization_receipt?: string }>;
type StaticName = "manifest" | "qreg" | "qconfig" | "operation_contract" | "policy_refs" | "hook_binding_refs";
export type P1StaticPhaseFieldProjection = {
  readonly [K in StaticName]: typeof P1_PHASE_FIELDS[K] & { readonly value: K extends "policy_refs" | "hook_binding_refs" ? readonly string[] : unknown };
};
export interface BusinessOperationInvokePath {
  readonly route_key: string; readonly capability_id: string; readonly operation_id: string;
  readonly trace_id: string; readonly request_id: string;
}
export interface BusinessOperationRouteBinding {
  readonly route_key: string; readonly capability_id: string; readonly operation_id: string;
  readonly interface_ref: string;
}
export interface RegisteredOperation extends BusinessOperationRouteBinding {
  readonly general_slots: P1CapabilityGeneralSlotProjection;
  readonly connection: P1ResolvedGeneralFrameworkConnection["interfaces"][number];
  readonly handler: BusinessOperationHandler;
  readonly authorization: BusinessOperationAuthorization;
  readonly static_phase_fields: P1StaticPhaseFieldProjection;
  readonly hook_binding_set: readonly HookBinding[];
  readonly stage_extension: StageExtensionContract;
  readonly semantic_delivery_evidence: P1PreDispatchSemanticEvidence;
}
export type BusinessOperationOutcome = FinalizedP0Outcome | {
  readonly outcome_type: "stable_error";
  readonly stable_error: ReturnType<typeof normalize_runtime_error>;
  readonly operation_attempt: 0;
  readonly trace_id: string; readonly request_id: string; readonly invocation_id: string;
};
export interface InternalCallRequest {
  readonly local_route_key: string;
  readonly input: unknown;
  readonly runtime_context: RuntimeContext;
  readonly call_path: readonly string[];
  readonly call_depth: number;
  readonly trace_id: string;
  readonly parent_request_id: string;
}
type InternalCallStableError = Readonly<{
  outcome_type: "stable_error";
  stable_error: StableRuntimeErrorShape;
  trace_id: string;
  child_request_id: string;
}>;
type InternalCallOutcome = InternalCallStableError | Readonly<{
  outcome_type: "response";
  runtime_result: Extract<RuntimeInvokeResult, { outcome: "success" }>;
  child_call_path: readonly string[];
  child_call_depth: number;
  trace_id: string;
  child_request_id: string;
}>;
let read_p0_scope: (request: RuntimeInvokeRequest) => RuntimeContext | undefined;
export function install_p0_scope_reader(authority: unknown, read: typeof read_p0_scope): void {
  assert_p0_composition(authority);
  read_p0_scope = read;
}

// Only Registry admission can issue an association for an exact, prepared child request.
const internal_call_parents = new WeakMap<RuntimeInvokeRequest, RuntimeInvokeRequest>();
export function take_internal_call_parent(request: RuntimeInvokeRequest): RuntimeInvokeRequest | undefined {
  const parent = internal_call_parents.get(request);
  internal_call_parents.delete(request);
  return parent;
}

type LiveTrace = { roots: number; request_ids: Set<string>; invocation_ids: Set<string> };
type OperationScope = {
  readonly request: RuntimeInvokeRequest;
  readonly route: RegisteredOperation;
  readonly path: readonly string[];
  readonly trace: LiveTrace;
};
const registered_operations = new WeakSet<object>();
export function assert_registered_operation(operation: RegisteredOperation): void {
  require_p1(registered_operations.has(operation), "P0 handoff requires an actual registered Operation");
}
const static_names: readonly StaticName[] = ["manifest", "qreg", "qconfig", "operation_contract", "policy_refs", "hook_binding_refs"];
function static_fields_match(a: unknown, b: unknown): boolean {
  // Projections are static JSON-shaped source data, never executable values.
  function canonical(value: unknown): string {
    if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
    if (value !== null && typeof value === "object") return `{${Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
    require_p1(value === null || ["string", "number", "boolean"].includes(typeof value), "Static fields require source data");
    return JSON.stringify(value);
  }
  return canonical(a) === canonical(b);
}
export class BusinessOperationRegistry {
  readonly #routes = new Map<string, RegisteredOperation[]>();
  readonly #operation = new AsyncLocalStorage<OperationScope>();
  readonly #traces = new Map<string, LiveTrace>();
  register_business_operation(
    general_slots: P1CapabilityGeneralSlotProjection, handler: BusinessOperationHandler,
    static_phase_fields: P1StaticPhaseFieldProjection, authorization: BusinessOperationAuthorization,
    hook_binding_set: readonly HookBinding[] = [], semantic_delivery_evidence?: P1PreDispatchSemanticEvidence,
  ): BusinessOperationRouteBinding {
    require_p1(typeof handler === "function" && typeof authorization === "function", "Executable and owner authorization required");
    exact_keys(static_phase_fields, static_names);
    for (const name of static_names) {
      const field = static_phase_fields[name];
      exact_keys(field, ["value_ref", "source_class", "accepted_source_fact", "binding_phase", "value"]);
      const declared = P1_PHASE_FIELDS[name];
      for (const key of ["value_ref", "source_class", "accepted_source_fact", "binding_phase"] as const) require_p1(field[key] === declared[key], "Static field phase/source mismatch");
    }
    const resolved = resolve_p1_general_framework_connection(general_slots);
    const implementation_ref = resolved.general_slots.source.view.implementation_ref;
    require_p1(typeof implementation_ref === "string" && implementation_ref.length > 0,
      "Source-owner implementation_ref binding is missing; Capability Contract Ref is not an implementation default",
      "P1_IMPLEMENTATION_BINDING_MISSING");
    exact_refs([implementation_ref]);
    require_p1(semantic_delivery_evidence, "Source-member executable binding is required", "P1_SEMANTIC_BINDING_MISSING");
    const connection = resolved.interfaces.find(i=>i.source.interface_identity.interface_ref === semantic_delivery_evidence.interface_ref);
    require_p1(connection && connection.operation.operation_identity.operation_ref === static_phase_fields.operation_contract.value, "Selected source Interface/Operation mismatch");
    require_p1(["CALL_INVOKE", "EVENT_PUBLISH", "EVENT_CONSUME"].includes(connection.anchor.kind), "Interface Kind is not an executable Operation entry");
    const op = connection.operation;
    for (const name of ["manifest", "qreg", "qconfig"] as const) require_p1(static_fields_match(static_phase_fields[name].value, op.static_fields[name]), "Static projection differs from source");
    for (const name of ["policy_refs", "hook_binding_refs"] as const) {
      exact_refs(static_phase_fields[name].value);
      require_p1(static_fields_match(static_phase_fields[name].value, op[name]), "Policy/Hook snapshot differs from source");
    }
    require_p1(hook_binding_set.length === op.hook_binding_refs.length && hook_binding_set.every((h,i)=>h.binding_ref===op.hook_binding_refs[i] && op.hook_consumer_refs.includes(h.consumer_ref)), "Hook snapshot must preserve declared refs/order");
    for (const hook of hook_binding_set) {
      const outcome = bind_business_hook({ binding: hook });
      if (outcome.outcome_type === "stable_error") throw normalize_runtime_error(outcome.stable_error);
    }
    const cap = resolved.general_slots.source.view.capability_identity;
    const stage_extension = create_p1_capability_stage_extension({ general_slots, implementation_ref, provided_interface_refs: [connection.source.interface_identity.interface_ref], hook_consumer_refs: op.hook_consumer_refs, hook_binding_refs: op.hook_binding_refs, port_refs: op.port_refs });
    const route_key = resolve_exact_operation_route(op.operation_identity.operation_ref, connection.source.interface_identity.operation_ref);
    const route: RegisteredOperation = deep_freeze({ route_key, capability_id: cap.capability_id, operation_id: op.operation_identity.operation_id, interface_ref: connection.source.interface_identity.interface_ref, general_slots: resolved.general_slots, connection, handler, authorization, static_phase_fields: structuredClone(static_phase_fields), hook_binding_set: [...hook_binding_set], stage_extension, semantic_delivery_evidence });
    verify_semantic_delivery(route);
    const existing = this.#routes.get(route_key) ?? [];
    for (const registered of existing) {
      require_p1(registered.handler === handler && registered.authorization === authorization && registered.capability_id === route.capability_id && registered.operation_id === route.operation_id && registered.general_slots.capability_contract_content_hash === route.general_slots.capability_contract_content_hash && static_fields_match(registered.static_phase_fields, route.static_phase_fields) && registered.hook_binding_set.length === route.hook_binding_set.length && registered.hook_binding_set.every((h,i)=>h===route.hook_binding_set[i]), "Conflicting route registration");
      if (registered.interface_ref === route.interface_ref) {
        const evidence_metadata = (proof: P1PreDispatchSemanticEvidence) => ({ ...proof, bindings: proof.bindings.map(link => {
          const { executable: _executable, hook_binding: _hook, ...metadata } = link as typeof link & {executable?: unknown; hook_binding?: HookBinding};
          return { ...metadata, ...(link.path === "hook_binding_set" ? {binding_ref: link.hook_binding.binding_ref} : {}) };
        }) });
        require_p1(static_fields_match(evidence_metadata(registered.semantic_delivery_evidence), evidence_metadata(route.semantic_delivery_evidence)), "Conflicting source semantic binding registration");
        return this.#public_route(registered);
      }
    }
    registered_operations.add(route);
    this.#routes.set(route_key, [...existing, route]);
    return this.#public_route(route);
  }
  #public_route(route: RegisteredOperation): BusinessOperationRouteBinding {
    return deep_freeze({ route_key: route.route_key, capability_id: route.capability_id, operation_id: route.operation_id, interface_ref: route.interface_ref });
  }
  resolve_route(path: BusinessOperationInvokePath, interface_ref?: string): RegisteredOperation {
    const candidates = (this.#routes.get(path.route_key) ?? []).filter(r=>r.capability_id===path.capability_id && r.operation_id===path.operation_id && (interface_ref === undefined ? r.connection.anchor.kind === "CALL_INVOKE" : r.interface_ref===interface_ref));
    require_p1(candidates.length === 1, "Route must resolve one registered Interface/Operation", "P1_ROUTE_UNRESOLVED");
    const route = candidates[0]!;
    resolve_exact_operation_route(route.route_key, route.connection.source.interface_identity.operation_ref, path.route_key);
    return route;
  }
  resolve_exact_call_route(route_key: string, interface_ref?: string): RegisteredOperation {
    const candidates = (this.#routes.get(route_key) ?? []).filter(route =>
      route.connection.anchor.kind === "CALL_INVOKE" && (interface_ref === undefined || route.interface_ref === interface_ref));
    require_p1(candidates.length === 1, "CALL requires exactly one existing registered Operation route", "P1_ROUTE_UNRESOLVED");
    const route = candidates[0]!;
    resolve_exact_operation_route(route.route_key, route.connection.source.interface_identity.operation_ref, route_key);
    return route;
  }

  async invoke_internal_call(request: InternalCallRequest): Promise<InternalCallOutcome> {
    initialize_p0();
    const scope = this.#operation.getStore();
    const parent = scope && read_p0_scope(scope.request);
    require_p1(!in_hook_consumer() && scope && parent,
      "Internal CALL requires the active local P1 Operation outside Hook evaluation", "P1_CALL_PARENT_SCOPE_REQUIRED");
    let child_request_id: string;
    try {
      child_request_id = crypto.randomUUID();
    } catch {
      throw new StableRuntimeError("P1_CALL_IDENTITY_UNAVAILABLE", "The child request identity could not be reserved");
    }
    require_p1(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(child_request_id)
      && !scope.trace.request_ids.has(child_request_id), "Invalid or conflicting child request identity", "P1_CALL_IDENTITY_UNAVAILABLE");
    // Check and reserve synchronously in the same live trace, including later rejected attempts.
    scope.trace.request_ids.add(child_request_id);
    const rejected = (stable_error: StableRuntimeErrorShape): InternalCallStableError =>
      deep_freeze({ outcome_type: "stable_error", stable_error, trace_id: parent.trace_id, child_request_id });
    let target: RegisteredOperation;
    let child_request: RuntimeInvokeRequest;
    try {
      exact_members(request, ["local_route_key", "input", "runtime_context", "call_path", "call_depth", "trace_id", "parent_request_id"]);
      require_p1(request.runtime_context === parent && request.trace_id === parent.trace_id
        && request.parent_request_id === parent.request_id && request.input !== undefined
        && Array.isArray(request.call_path) && request.call_path.length === scope.path.length
        && scope.path.every((key, index) => key === request.call_path[index])
        && request.call_depth === scope.path.length - 1,
      "Internal CALL request does not match the actual parent scope", "P1_CALL_PARENT_MISMATCH");
      require_p1(nonempty(request.local_route_key), "Missing exact local route", "P1_ROUTE_UNRESOLVED");
      target = this.resolve_exact_call_route(request.local_route_key);
      require_p1(!scope.path.includes(target.route_key), "Internal CALL repeats an ancestor route", "P1_CALL_CYCLE");

      const owner = scope.route.connection.operation;
      const static_ref = owner.internal_call_static_ref;
      require_p1(exact_ref(static_ref) && owner.semantic_members.includes(static_ref),
        "An exact static CALL binding is required", "P1_CALL_DEPTH_UNRESOLVED");
      const source = scope.route.general_slots.source;
      const rules = read_source_fact(source, static_ref);
      require_p1(record(rules) && rules.operation_ref === scope.route.route_key,
        "The static CALL binding must belong to the active Operation", "P1_CALL_DEPTH_UNRESOLVED");
      const bounds = rules.depth_rule;
      require_p1(Array.isArray(bounds) && bounds.length === 1 && exact_ref(bounds[0]) && owner.semantic_members.includes(bounds[0]),
        "An exact static Owner depth rule is required", "P1_CALL_DEPTH_UNRESOLVED");
      const max_depth = read_source_fact(source, bounds[0]);
      require_p1(typeof max_depth === "number" && Number.isSafeInteger(max_depth) && max_depth >= 0,
        "The static Owner depth limit is invalid", "P1_CALL_DEPTH_UNRESOLVED");
      require_p1(scope.path.length <= max_depth, "Child depth exceeds the static Owner bound", "P1_CALL_DEPTH_EXCEEDED");
      require_p1(exact_ref(rules.cycle_rule) && owner.semantic_members.includes(rules.cycle_rule)
        && read_source_fact(source, rules.cycle_rule) === "REJECT_REPEATED_ROUTE_KEY",
      "An exact static Owner cycle rule is required", "P1_CALL_CYCLE_RULE_UNRESOLVED");

      const qconfig = target.static_phase_fields.qconfig.value;
      const binding_set_ref = record(qconfig) ? qconfig.binding_set_ref : undefined;
      const target_source = target.general_slots.source;
      require_p1(exact_ref(binding_set_ref) && target.connection.operation.semantic_members.includes(binding_set_ref),
        "The child requires a source-owned binding-set identity", "P1_CALL_TARGET_BINDING_UNRESOLVED");
      const binding = read_source_fact(target_source, binding_set_ref);
      require_p1(record(binding) && binding.operation_ref === target.route_key,
        "Binding set does not belong to the child Operation", "P1_CALL_TARGET_BINDING_UNRESOLVED");

      // V0135 accepts supplied correlation strings. This child-only allocator is an implementation decision.
      let invocation_id: string;
      try {
        invocation_id = "p1-child-" + crypto.randomBytes(16).toString("hex");
      } catch {
        throw new StableRuntimeError("P1_CALL_INVOCATION_ID_UNAVAILABLE", "The child invocation identity could not be allocated");
      }
      require_p1(!scope.trace.invocation_ids.has(invocation_id),
        "Conflicting child invocation identity", "P1_CALL_INVOCATION_ID_UNAVAILABLE");
      scope.trace.invocation_ids.add(invocation_id);
      const child_context: RuntimeContext = {
        stage_contract_ref: target.stage_extension.stage_contract_ref,
        operation_ref: target.route_key,
        trace_id: parent.trace_id,
        request_id: child_request_id,
        invocation_id,
        binding_set_ref,
      };
      child_request = await prepare_internal_call_p0_request(target, {
        route_key: target.route_key, capability_id: target.capability_id, operation_id: target.operation_id,
        trace_id: parent.trace_id, request_id: child_request_id,
      }, request.input, child_context, parent, invocation_id, binding_set_ref);
      require_p1(read_p0_scope(scope.request) === parent,
        "The parent must remain active after child authorization", "P1_CALL_PARENT_SCOPE_REQUIRED");
    } catch (error) {
      return rejected(normalize_runtime_error(error, "P1_PRE_DISPATCH_FAILED"));
    }

    const child_call_path = Object.freeze([...scope.path, target.route_key]);
    internal_call_parents.set(child_request, scope.request);
    const runtime_result = await this.#operation.run({
      request: child_request, route: target, path: child_call_path, trace: scope.trace,
    }, () => invoke_existing_p0(child_request));
    const outcome = finalize_p0_outcome(runtime_result, child_request);
    if (outcome.outcome_type === "stable_error") {
      // Carry the actual native outcome and attempts inside the error's existing details member.
      const { code, message, details } = outcome.stable_error;
      return rejected({ code, message, details: { ...details, runtime_result } });
    }
    require_p1(runtime_result.outcome === "success", "Child P0 result must match the finalized outcome");
    return Object.freeze({
      outcome_type: "response", runtime_result, child_call_path,
      child_call_depth: child_call_path.length - 1, trace_id: parent.trace_id, child_request_id,
    });
  }

  async invoke_business_operation(path: BusinessOperationInvokePath, input: unknown, runtime_context: RuntimeContext, hook_binding_set?: readonly HookBinding[], interface_ref?: string): Promise<BusinessOperationOutcome> {
    let request: RuntimeInvokeRequest;
    let route: RegisteredOperation;
    try {
      exact_keys(path, ["route_key", "capability_id", "operation_id", "trace_id", "request_id"]);
      route = this.resolve_route(path, interface_ref);
      request = await prepare_p0_request(route, path, input, runtime_context, hook_binding_set);
    } catch (error) {
      return deep_freeze({ outcome_type: "stable_error", stable_error: normalize_runtime_error(error, "P1_PRE_DISPATCH_FAILED"), operation_attempt: 0, trace_id: path.trace_id, request_id: path.request_id, invocation_id: runtime_context.invocation_id });
    }
    // A provider throw/missing outcome propagates as unknown; never invent zero attempts.
    const trace_id = request.runtime_context.trace_id;
    const trace = this.#traces.get(trace_id) ?? {
      roots: 0, request_ids: new Set<string>(), invocation_ids: new Set<string>(),
    };
    trace.roots++;
    trace.request_ids.add(request.runtime_context.request_id);
    trace.invocation_ids.add(request.runtime_context.invocation_id);
    this.#traces.set(trace_id, trace);
    try {
      const result = await this.#operation.run({ request, route, path: Object.freeze([route.route_key]), trace },
        () => invoke_existing_p0(request));
      return finalize_p0_outcome(result);
    } finally {
      if (--trace.roots === 0) this.#traces.delete(trace_id);
    }
  }
}
export const business_operation_registry = new BusinessOperationRegistry();
export const register_business_operation = business_operation_registry.register_business_operation.bind(business_operation_registry);
export const invoke_business_operation = business_operation_registry.invoke_business_operation.bind(business_operation_registry);
export const invoke_internal_call = business_operation_registry.invoke_internal_call.bind(business_operation_registry);

// Existing ordinary_dependency implementation, consolidated into the V0197 declared framework file.
export interface DependencyCallRequest {
  readonly local_dependency_id: string;
  readonly input: unknown;
  readonly context: RuntimeContext;
  readonly trace_id: string;
  readonly request_id: string;
}
type Correlation = Readonly<{ trace_id: string; request_id: string }>;
export type DependencyCallOutcome = Correlation & (
  { readonly outcome_type: "response"; readonly runtime_result: RuntimeInvokeResult }
  | { readonly outcome_type: "stable_error"; readonly stable_error: StableRuntimeErrorShape }
);
export interface DependencyFramework {
  readonly owning_framework_ref: string;
  readonly registry: BusinessOperationRegistry;
}

const composed_clients = new WeakSet<OrdinaryDependencyClient>();

/** A composed local Client. Its only execution entry uses one already authorized request. */
export class OrdinaryDependencyClient {
  readonly client_ref: string;
  readonly owning_framework_ref: string;
  readonly dependency_ref: string;
  constructor(client_ref: string, owning_framework_ref: string, dependency_ref: string) {
    this.client_ref = client_ref;
    this.owning_framework_ref = owning_framework_ref;
    this.dependency_ref = dependency_ref;
    Object.freeze(this);
    composed_clients.add(this);
  }
  invoke(request: RuntimeInvokeRequest): Promise<RuntimeInvokeResult> {
    return invoke_existing_p0(request);
  }
}

function owner_record(source: P1SourceSnapshot, ref: unknown, code: string): Record<string, unknown> {
  require_p1(exact_ref(ref), "Exact Owner declaration Ref required", code);
  try {
    const value = read_source_fact(source, ref);
    require_p1(record(value), "Owner declaration must be a record", code);
    return value;
  } catch {
    throw new StableRuntimeError(code, "Owner declaration is absent or invalid");
  }
}

function exact_one<T>(matches: readonly T[], code: string, message: string): T {
  require_p1(matches.length === 1, message, code);
  return matches[0]!;
}

/** Bind the existing dependency method to one source-owned consuming Operation.
 * The directory and bindings are read from verified Owner bytes, not from the CALL payload.
 */
export function bind_ordinary_dependency_invoker(
  consumer: RegisteredOperation, directory_ref: string,
  frameworks: readonly DependencyFramework[], clients: readonly OrdinaryDependencyClient[],
): (request: DependencyCallRequest) => Promise<DependencyCallOutcome> {
  assert_registered_operation(consumer);
  const source = consumer.general_slots.source;
  const source_ref = source.view.capability_identity.capability_contract_ref;
  const framework_directory = frameworks.map(framework => Object.freeze({ ...framework }));
  const client_directory = [...clients];

  return async function invoke_dependency(request): Promise<DependencyCallOutcome> {
    require_p1(nonempty(request?.trace_id) && nonempty(request?.request_id),
      "Dependency CALL has no request correlation", "P1_DEPENDENCY_CORRELATION_REQUIRED");
    const correlation = { trace_id: request.trace_id, request_id: request.request_id };
    let prepared: RuntimeInvokeRequest;
    let client: OrdinaryDependencyClient;
    try {
      exact_members(request, ["local_dependency_id", "input", "context", "trace_id", "request_id"]);
      require_p1(nonempty(request.local_dependency_id) && request.input !== undefined,
        "Dependency CALL requires an exact local dependency ID and input");
      assert_runtime_context(request.context);
      require_p1(request.context.trace_id === correlation.trace_id && request.context.request_id === correlation.request_id,
        "Dependency CALL context disagrees with its request");
      require_p1(consumer.connection.operation.semantic_members.includes(directory_ref),
        "The consuming Operation must declare the exact dependency directory", "P1_DEPENDENCY_UNRESOLVED");

      const directory = read_source_fact(source, directory_ref);
      require_p1(Array.isArray(directory) && directory.every(record),
        "Invalid Owner dependency directory", "P1_DEPENDENCY_UNRESOLVED");
      const entry = exact_one(directory.filter(row => row.local_dependency_id === request.local_dependency_id),
        "P1_DEPENDENCY_UNRESOLVED", "Local dependency must match one Owner declaration");
      const local_key = request.local_dependency_id.replace(/~/g, "~0").replace(/\//g, "~1");
      require_p1(entry.dependency_ref === source_ref + "#/dependencies/local_dependencies/" + local_key,
        "Local dependency identity disagrees with the Owner directory member", "P1_DEPENDENCY_UNRESOLVED");
      const dependency = owner_record(source, entry.dependency_ref, "P1_DEPENDENCY_UNRESOLVED");
      require_p1(exact_ref(entry.operation_use_ref) && entry.operation_use_ref.startsWith(consumer.route_key + "/dependency_uses/"),
        "The dependency use must be declared by the consuming Operation", "P1_DEPENDENCY_UNRESOLVED");
      const use = owner_record(source, entry.operation_use_ref, "P1_DEPENDENCY_UNRESOLVED");
      const relation = owner_record(source, use.relation_ref, "P1_DEPENDENCY_UNRESOLVED");
      require_p1(use.local_dependency_ref === request.local_dependency_id
        && relation.consumer_operation_ref === consumer.route_key && relation.local_dependency_ref === request.local_dependency_id
        && exact_ref(dependency.provider_capability_contract_ref)
        && (!Object.hasOwn(relation, "provider_capability_contract_ref")
          || relation.provider_capability_contract_ref === dependency.provider_capability_contract_ref)
        && exact_ref(use.provider_operation_ref) && use.provider_operation_ref === relation.provider_operation_ref
        && exact_ref(relation.provider_interface_ref)
        && Array.isArray(dependency.provider_operations) && dependency.provider_operations.includes(use.provider_operation_ref)
        && Array.isArray(dependency.provider_interfaces) && dependency.provider_interfaces.includes(relation.provider_interface_ref),
      "Dependency, Operation use and relation must agree exactly", "P1_DEPENDENCY_UNRESOLVED");

      require_p1(exact_ref(entry.owning_framework_ref), "Exact owning Framework Ref required", "P1_DEPENDENCY_FRAMEWORK_UNRESOLVED");
      const framework = exact_one(framework_directory.filter(record => record.owning_framework_ref === entry.owning_framework_ref),
        "P1_DEPENDENCY_FRAMEWORK_UNRESOLVED", "Dependency requires exactly one declared owning Framework");
      const target = framework.registry.resolve_exact_call_route(use.provider_operation_ref, relation.provider_interface_ref);
      require_p1(target.general_slots.source.view.capability_identity.capability_contract_ref === dependency.provider_capability_contract_ref,
        "Owning Framework does not carry the declared Capability contract", "P1_DEPENDENCY_FRAMEWORK_UNRESOLVED");

      require_p1(exact_ref(entry.client_ref), "Exact dependency Client Ref required", "P1_DEPENDENCY_CLIENT_UNRESOLVED");
      client = exact_one(client_directory.filter(record => record.client_ref === entry.client_ref),
        "P1_DEPENDENCY_CLIENT_UNRESOLVED", "Dependency requires exactly one declared Client");
      require_p1(composed_clients.has(client) && client.owning_framework_ref === framework.owning_framework_ref && client.dependency_ref === entry.dependency_ref,
        "Declared Client does not belong to the resolved Framework and dependency", "P1_DEPENDENCY_CLIENT_UNRESOLVED");

      const binding = owner_record(source, entry.binding_ref, "P1_DEPENDENCY_BINDING_UNRESOLVED");
      require_p1(binding.consumer_operation_ref === consumer.route_key
        && binding.dependency_ref === entry.dependency_ref && binding.owning_framework_ref === framework.owning_framework_ref
        && binding.client_ref === client.client_ref && binding.provider_operation_ref === target.route_key
        && binding.provider_interface_ref === target.interface_ref,
      "Binding disagrees with the exact consumer, dependency, Framework, Client or target", "P1_DEPENDENCY_BINDING_UNRESOLVED");

      prepared = await prepare_p0_request(target, {
        ...correlation, route_key: target.route_key, capability_id: target.capability_id, operation_id: target.operation_id,
      }, request.input, request.context);
    } catch (error) {
      return deep_freeze({ outcome_type: "stable_error", stable_error: normalize_runtime_error(error, "P1_PRE_DISPATCH_FAILED"), ...correlation });
    }

    const actual = finalize_p0_outcome(await client.invoke(prepared), prepared);
    return deep_freeze(actual.outcome_type === "response"
      ? { outcome_type: "response", runtime_result: actual.runtime_result, ...correlation }
      : { outcome_type: "stable_error", stable_error: actual.stable_error, ...correlation });
  };
}

// Receiving P1's mounted-dependency entry. P2 establishes durable facts, never invokes P0.
import { load_mounted_operation, bind_mounted_request, type MountedOperationBinding } from "../../../p0/code/runtime_pipeline.ts";
import { canonical_json_v1, assert_receiving_operation_source, type ReceivingOwner } from "./stage_extension_contract.ts";
import { verifyExecutionHandoff, type VerifiedReceivingP1ExecutionHandoff } from "../../../p2/data_reception_and_access/code/execution_receipt.ts";
import { readAndVerifyInstalledImplementationMaterial, type LocalImplementationMaterialReadPort, type ResolvedImplementationBinding } from "../../../p2/data_reception_and_access/code/implementation_material_runtime.ts";
type FreshMountedHandoff = () => Promise<VerifiedReceivingP1ExecutionHandoff>;

async function read_mounted_entry(handoff:VerifiedReceivingP1ExecutionHandoff, readCurrent:FreshMountedHandoff, port:LocalImplementationMaterialReadPort) {
  const h=verifyExecutionHandoff(handoff), current=verifyExecutionHandoff(await readCurrent());
  require_p1(canonical_json_v1(h)===canonical_json_v1(current),"Mounted handoff is no longer current");
  const resolver=h.exact_implementation_binding as unknown as ResolvedImplementationBinding;
  const request={local_material_binding_ref:resolver.local_material_binding_ref,implementation_artifact_ref:resolver.implementation_artifact_ref,implementation_artifact_hash:resolver.implementation_artifact_hash};
  const read=await port.readExact(request);
  const material=await readAndVerifyInstalledImplementationMaterial(resolver,{readExact:async()=>read});
  const entry=material.files.find(f=>f.relative_path===material.public_entry_ref.split("#")[0]);
  require_p1(entry,"Exact mounted entry absent from verified material");
  const binding:MountedOperationBinding={implementation_artifact_hash:resolver.implementation_artifact_hash,entry_symbol_ref:material.public_entry_ref,exact_interface_ref:String(h.exact_interface_binding.interface_ref),interface_binding_hash:canonical_content_hash_v1(h.exact_interface_binding)};
  return {entry,binding,manifest:read.manifest_bytes};
}
export async function load_receiving_mounted_entry(handoff:VerifiedReceivingP1ExecutionHandoff,readCurrent:FreshMountedHandoff,port:LocalImplementationMaterialReadPort) {
  const entry=await read_mounted_entry(handoff,readCurrent,port);
  return load_mounted_operation(entry.entry.bytes,entry.binding,entry.manifest);
}
const mounted_outcomes = new WeakMap<object,{handoff:VerifiedReceivingP1ExecutionHandoff;route:RegisteredOperation;path:BusinessOperationInvokePath;context:RuntimeContext}>();
export async function invoke_mounted_dependency(registry:BusinessOperationRegistry,owner:ReceivingOwner,handoff:VerifiedReceivingP1ExecutionHandoff,path:BusinessOperationInvokePath,input:unknown,context:RuntimeContext,readCurrent:FreshMountedHandoff,port:LocalImplementationMaterialReadPort):Promise<FinalizedP0Outcome>{
  const h=verifyExecutionHandoff(handoff), route=registry.resolve_route(path);
  assert_receiving_operation_source(owner,route.general_slots.source);
  const dep=h.verified_dependency_realization_binding;
  const declaration=owner.dependencies.find(d=>d.exact_local_dependency_ref===dep.exact_local_dependency_ref&&d.exact_receiving_operation_ref===route.route_key);
  require_p1(owner.receiving_domain_ref===h.active_mount_set.receiving_domain_ref&&owner.exact_owner_capability_ref===dep.exact_owner_capability_ref&&route.route_key===h.exact_receiving_p1_operation&&declaration&&declaration.exact_provider_interface_ref===h.exact_interface_binding.interface_ref&&declaration.p1_dependency_interface_ref===dep.p1_dependency_interface_ref,"Receiving Owner's original dependency does not authorize mounted handoff");
  const request=await prepare_p0_request(route,path,input,context);
  // Re-read after authorization; the verified callable is bound to this request only.
  const entry=await read_mounted_entry(h,readCurrent,port);
  bind_mounted_request(request,entry.binding);
  const result=await invoke_existing_p0(request), outcome=finalize_p0_outcome(result,request);
  assert_completed_operation(outcome,route,path,request.runtime_context);
  mounted_outcomes.set(outcome,{handoff:h,route,path,context:request.runtime_context});
  return outcome;
}
export function verified_mounted_execution(handoff:VerifiedReceivingP1ExecutionHandoff,outcome:FinalizedP0Outcome) {
  const proof=mounted_outcomes.get(outcome);
  require_p1(proof&&canonical_json_v1(proof.handoff)===canonical_json_v1(handoff),"No actual completed mounted invocation for this handoff");
  assert_completed_operation(outcome,proof.route,proof.path,proof.context);
  require_p1(outcome.outcome_type==="response"&&outcome.operation_attempt===1,"Only a successful actual mounted invocation can establish response evidence");
  return {handoff:proof.handoff,exact_receiving_operation_ref:proof.route.route_key,operation_id:proof.route.operation_id,runtime_contract_ref:proof.route.general_slots.source.view.capability_identity.runtime_contract_ref,trace_id:outcome.trace_id,request_id:outcome.request_id,outcome_type:outcome.outcome_type,runtime_result:outcome.runtime_result,second_runtime_used:false as const};
}
