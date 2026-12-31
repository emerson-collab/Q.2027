import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import {
  HOOK_POINTS, P0_BIND_INTERFACE_REF, P0_EVALUATE_INTERFACE_REF,
  assert_runtime_context, deep_freeze, exact_members, exact_ref, normalize_runtime_error,
  record, require_runtime,
} from "./runtime_contract.ts";
import type {
  HookBinding, HookBindRequest, HookBindResult, HookDecisionValue, HookEnvelope,
  HookEvaluateRequest, HookEvaluateResult, HookEvidence, HookPointRef, StableRuntimeErrorShape,
} from "./runtime_contract.ts";

const hook_consumer_scope = new AsyncLocalStorage<true>();
export function in_hook_consumer(): boolean {
  return hook_consumer_scope.getStore() === true;
}
export function run_hook_consumer<T>(evaluate: () => T): T {
  return hook_consumer_scope.run(true, evaluate);
}

/** Hook data is a detached, read-only projection. Never expose Operation input/context for patching.
 * No byte limit or timer is specified by V0135. Native representation failures (including
 * unrepresentably large or cyclic payloads) fail closed instead of silently truncating data.
 */
export function hook_payload(value: unknown, ancestors = new Set<object>()): unknown {
  if (value === null || typeof value === "string" || typeof value === "boolean" || value === undefined) return value;
  if (typeof value === "number") { require_runtime(Number.isFinite(value), "Unrepresentable Hook payload"); return value; }
  require_runtime(typeof value === "object", "Hook payload must be representable data");
  require_runtime(!ancestors.has(value), "Cyclic Hook payload");
  require_runtime(Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null, "Opaque objects cannot cross Hook payload boundary");
  ancestors.add(value);
  try {
    const result = Array.isArray(value) ? value.map(v => hook_payload(v, ancestors)) : Object.fromEntries(Object.entries(value).map(([key, item]) => [key,
      /password|secret|token|authorization|credential|api[_-]?key/i.test(key) ? "[REDACTED]" : hook_payload(item, ancestors),
    ]));
    // Exercise the host's representation bound, without introducing a P0 byte quota.
    if (ancestors.size === 1) JSON.stringify(result);
    return deep_freeze(result);
  } finally { ancestors.delete(value); }
}
function validate_binding(binding: HookBinding): void {
  require_runtime(record(binding), "Missing Hook binding");
  for (const ref of [binding.binding_ref, binding.consumer_ref, binding.consumer_contract_ref, binding.enabled_rule_ref]) require_runtime(exact_ref(ref), "Binding references must be exact");
  require_runtime(binding.status === "active", "Only active bindings may be supplied");
  require_runtime(binding.provider_bind_interface_ref === P0_BIND_INTERFACE_REF && binding.provider_evaluate_interface_ref === P0_EVALUATE_INTERFACE_REF, "Binding provider differs from declaration");
  require_runtime(Object.hasOwn(HOOK_POINTS, binding.hook_point_ref), "Undeclared Hook Point");
  require_runtime(binding.consumer_ref.startsWith(`${binding.consumer_contract_ref}#/`) && !binding.consumer_contract_ref.includes("#"), "Consumer must belong to its exact Contract");
  require_runtime(record(binding.consumer) && binding.consumer.consumer_ref === binding.consumer_ref && typeof binding.consumer.evaluate === "function", "Consumer identity/callable mismatch");
  const allowed: readonly string[] = HOOK_POINTS[binding.hook_point_ref].allowed_decisions;
  require_runtime(Array.isArray(binding.allowed_decision_subset) && binding.allowed_decision_subset.length > 0 && new Set(binding.allowed_decision_subset).size === binding.allowed_decision_subset.length && Array.from(binding.allowed_decision_subset).every(decision => allowed.includes(decision)), "Binding decision subset exceeds Point policy");
  require_runtime(typeof binding.order === "number" && Number.isFinite(binding.order) && typeof binding.enabled === "boolean", "Order and deterministic enabled rule required");
}
function binding_metadata(binding: HookBinding) {
  return {
    binding_ref: binding.binding_ref, hook_point_ref: binding.hook_point_ref, consumer_ref: binding.consumer_ref,
    consumer_contract_ref: binding.consumer_contract_ref, provider_bind_interface_ref: binding.provider_bind_interface_ref,
    provider_evaluate_interface_ref: binding.provider_evaluate_interface_ref, allowed_decision_subset: [...binding.allowed_decision_subset],
    order: binding.order, enabled_rule_ref: binding.enabled_rule_ref, enabled: binding.enabled, status: binding.status,
  };
}
const compare_text = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

class HookAnchor {
  // Provenance only: no Binding registry, activation or lifecycle state. Weak keys expire with each invocation.
  readonly #snapshots = new WeakSet<readonly HookBinding[]>();
  bind(request: HookBindRequest): HookBindResult {
    exact_members(request, ["binding"]);
    validate_binding(request.binding);
    return deep_freeze({ binding_ref: request.binding.binding_ref, outcome: "validated", content_hash: `sha256:${createHash("sha256").update(JSON.stringify(binding_metadata(request.binding))).digest("hex")}` });
  }
  freeze_for_invocation(bindings: readonly HookBinding[]): readonly HookBinding[] {
    require_runtime(Array.isArray(bindings), "Explicit Hook binding set required");
    const identities = new Set<string>();
    const snapshot = Array.from(bindings, binding => {
      validate_binding(binding);
      require_runtime(!identities.has(binding.binding_ref), "Conflicting active binding identity");
      identities.add(binding.binding_ref);
      const evaluate = binding.consumer.evaluate;
      const consumer = { consumer_ref: binding.consumer_ref, evaluate: (envelope: HookEnvelope) => evaluate.call(consumer, envelope) };
      return deep_freeze({ ...binding_metadata(binding), consumer });
    });
    snapshot.sort((a, b) => a.order - b.order || compare_text(a.consumer_ref, b.consumer_ref) || compare_text(a.binding_ref, b.binding_ref));
    const frozen = deep_freeze(snapshot);
    this.#snapshots.add(frozen);
    return frozen;
  }
  async evaluate(request: HookEvaluateRequest): Promise<HookEvaluateResult> {
    exact_members(request, ["hook_point_ref", "envelope", "frozen_bindings"]);
    const { hook_point_ref: point, envelope, frozen_bindings: bindings } = request;
    require_runtime(Object.hasOwn(HOOK_POINTS, point), "Undeclared Hook Point");
    require_runtime(this.#snapshots.has(bindings) && Object.isFrozen(bindings), "M3 requires the validated invocation snapshot");
    require_runtime(record(envelope) && Object.isFrozen(envelope) && envelope.hook_point_ref === point, "Hook Point/envelope mismatch");
    exact_members(envelope, ["hook_point_ref", "trace_id", "request_id", "invocation_id", "runtime_context", ...[point === "before_process" ? "input_ref" : point === "after_process" ? "result_ref" : "error_ref"].filter(key => Object.hasOwn(envelope, key))]);
    assert_runtime_context(envelope.runtime_context);
    require_runtime(Object.isFrozen(envelope.runtime_context) && ["trace_id", "request_id", "invocation_id"].every(key => envelope[key as "trace_id"] === envelope.runtime_context[key as "trace_id"]), "Hook envelope correlation/immutability mismatch");
    const evidence: HookEvidence[] = [];
    const decisions: HookDecisionValue[] = [];
    let stable_error: StableRuntimeErrorShape | undefined;
    for (const binding of bindings) {
      if (binding.hook_point_ref !== point || !binding.enabled) continue;
      const identity = { hook_point_ref: point, binding_ref: binding.binding_ref, consumer_ref: binding.consumer_ref };
      try {
        const response = await run_hook_consumer(() => binding.consumer.evaluate(envelope));
        require_runtime(record(response), "Invalid Consumer decision");
        exact_members(response, ["decision", ...(Object.hasOwn(response, "evidence") ? ["evidence"] : [])]);
        require_runtime(binding.allowed_decision_subset.includes(response.decision) && (HOOK_POINTS[point].allowed_decisions as readonly string[]).includes(response.decision), "Consumer decision exceeds binding/Point policy");
        require_runtime(response.evidence === undefined || record(response.evidence), "Invalid Hook evidence");
        const consumer_evidence = response.evidence === undefined ? undefined : hook_payload(response.evidence) as Readonly<Record<string, unknown>>;
        decisions.push(response.decision);
        evidence.push({ ...identity, decision: response.decision, ...(consumer_evidence === undefined ? {} : { consumer_evidence }) });
      } catch (error) {
        const normalized = normalize_runtime_error(error, "P0_HOOK_CONSUMER_FAILED");
        // A Consumer may report its upstream timeout; P0 invents no local duration.
        if (record(error) && error.name === "TimeoutError") {
          const decision = HOOK_POINTS[point].timeout_decision;
          decisions.push(decision);
          evidence.push({ ...identity, decision });
        } else {
          stable_error ??= normalized;
          let safe_details: Readonly<Record<string, unknown>> | undefined;
          try { safe_details = normalized.details ? hook_payload(normalized.details) as Readonly<Record<string, unknown>> : undefined; }
          catch { /* Unrepresentable secondary detail is not exposed. Preserve code/message. */ }
          evidence.push({ ...identity, error: { code: normalized.code, message: normalized.message, ...(safe_details ? { details: safe_details } : {}) } });
        }
      }
    }
    const decision = HOOK_POINTS[point].precedence.find(candidate => decisions.includes(candidate)) ?? "continue";
    return deep_freeze({ decision, evidence, ...(stable_error === undefined ? {} : { stable_error }) });
  }
}
/** The composition root delegates binding here; the Pipeline retains Hook evaluation. */
export const hook_anchor = new HookAnchor();
