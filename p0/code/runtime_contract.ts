/** Technical projection of P0.CONTRACT.V0135.yaml (blob cd390974538c385f3e1140554289060a416dda7f). */
export const P0_CONTRACT_REF = "Q.SS.STD.P0.CONTRACT.RUNTIME_CORE@V0135" as const;
export const P0_PROVIDER_SYMBOL_REF = "#q/p0/stage_handler::runtime_provider" as const;
export const P0_BIND_INTERFACE_REF = `${P0_CONTRACT_REF}#/interfaces/runtime_hook_bind` as const;
export const P0_EVALUATE_INTERFACE_REF = `${P0_CONTRACT_REF}#/interfaces/runtime_hook_evaluate` as const;

export type HookPointRef = "before_process" | "after_process" | "on_error";
export type HookDecisionValue = "continue" | "deny" | "recompute";
export const HOOK_POINTS = deep_freeze({
  before_process: { allowed_decisions: ["continue", "deny", "recompute"], precedence: ["deny", "recompute", "continue"], timeout_decision: "deny" },
  after_process: { allowed_decisions: ["continue", "recompute"], precedence: ["recompute", "continue"], timeout_decision: "continue" },
  on_error: { allowed_decisions: ["continue"], precedence: ["continue"], timeout_decision: "continue" },
} as const);

export interface StageExtensionContract {
  readonly stage_id: string;
  readonly stage_role: string;
  readonly stage_contract_ref: string;
  readonly implementation_ref: string;
  readonly provided_interface_refs: readonly string[];
  readonly consumed_interface_refs: readonly string[];
  readonly hook_consumer_refs: readonly string[];
  readonly hook_binding_refs: readonly string[];
  readonly port_refs: readonly string[];
  // Consuming stages may retain their own connection metadata; these are not P0 required fields.
  readonly [stage_owned_member: string]: unknown;
}
export interface RuntimeContext {
  readonly stage_contract_ref: string;
  readonly operation_ref: string;
  readonly trace_id: string;
  readonly request_id: string;
  readonly invocation_id: string;
  readonly binding_set_ref: string;
  readonly attributes?: Readonly<Record<string, unknown>>;
}
export interface StableRuntimeErrorShape {
  readonly code: string;
  readonly message: string;
  readonly details?: Readonly<Record<string, unknown>>;
}
export class StableRuntimeError extends Error implements StableRuntimeErrorShape {
  readonly code: string;
  readonly details?: Readonly<Record<string, unknown>>;
  constructor(code: string, message: string, details?: Readonly<Record<string, unknown>>, options?: ErrorOptions) {
    super(message, options);
    this.name = "StableRuntimeError";
    this.code = code;
    if (details !== undefined) this.details = deep_freeze(structuredClone(details));
  }
  toJSON(): StableRuntimeErrorShape {
    return { code: this.code, message: this.message, ...(this.details === undefined ? {} : { details: this.details }) };
  }
}
export interface HookEnvelope {
  readonly hook_point_ref: HookPointRef;
  readonly trace_id: string;
  readonly request_id: string;
  readonly invocation_id: string;
  readonly runtime_context: RuntimeContext;
  readonly input_ref?: unknown;
  readonly result_ref?: unknown;
  readonly error_ref?: StableRuntimeErrorShape;
}
export interface HookDecision {
  readonly decision: HookDecisionValue;
  readonly evidence?: Readonly<Record<string, unknown>>;
}
export interface HookConsumer {
  readonly consumer_ref: string;
  evaluate(envelope: HookEnvelope): HookDecision | Promise<HookDecision>;
}
/** In-process representation of a consuming stage's exact active binding. */
export interface HookBinding {
  readonly binding_ref: string;
  readonly hook_point_ref: HookPointRef;
  readonly consumer_ref: string;
  readonly consumer_contract_ref: string;
  readonly provider_bind_interface_ref: typeof P0_BIND_INTERFACE_REF;
  readonly provider_evaluate_interface_ref: typeof P0_EVALUATE_INTERFACE_REF;
  readonly allowed_decision_subset: readonly HookDecisionValue[];
  readonly order: number;
  readonly enabled_rule_ref: string;
  readonly enabled: boolean;
  readonly status: string;
  readonly consumer: HookConsumer;
  // Optional stage-owned descriptive metadata, not additional activation requirements.
  readonly canonical_name?: string;
  readonly rule_version_ref?: string;
}
export interface HookBindRequest { readonly binding: HookBinding }
export interface HookBindResult { readonly binding_ref: string; readonly outcome: "validated"; readonly content_hash: string }
export interface HookEvidence {
  readonly hook_point_ref: HookPointRef;
  readonly binding_ref: string;
  readonly consumer_ref: string;
  readonly decision?: HookDecisionValue;
  readonly consumer_evidence?: Readonly<Record<string, unknown>>;
  readonly error?: StableRuntimeErrorShape;
}
export interface HookEvaluateRequest {
  readonly hook_point_ref: HookPointRef;
  readonly envelope: HookEnvelope;
  readonly frozen_bindings: readonly HookBinding[];
}
export interface HookEvaluateResult {
  readonly decision: HookDecisionValue;
  readonly evidence: readonly HookEvidence[];
  readonly stable_error?: StableRuntimeErrorShape;
}
export type RuntimeOperation<TInput = unknown, TOutput = unknown> = (input: TInput, runtime_context: RuntimeContext) => TOutput | Promise<TOutput>;
export interface RuntimeInvokeRequest<TInput = unknown, TOutput = unknown> {
  readonly stage_extension: StageExtensionContract;
  readonly runtime_context: RuntimeContext;
  readonly input: TInput;
  readonly operation: RuntimeOperation<TInput, TOutput>;
  readonly hook_binding_set: readonly HookBinding[];
}
interface RuntimeResultBase {
  readonly trace_id: string; readonly request_id: string; readonly invocation_id: string;
  readonly hook_evidence: readonly HookEvidence[];
}
export type RuntimeInvokeResult<TOutput = unknown> = RuntimeResultBase & (
  | { readonly outcome: "success"; readonly operation_attempts: 1; readonly value: TOutput; readonly recompute_requested: boolean }
  | { readonly outcome: "denied"; readonly operation_attempts: 0; readonly reason: "before_process_deny" }
  | { readonly outcome: "error"; readonly operation_attempts: 0 | 1; readonly error: StableRuntimeErrorShape; readonly business_effect_state: "not_started" | "completed" | "unknown" }
);
export type RuntimeResult<TOutput = unknown> = RuntimeInvokeResult<TOutput>;
export interface RuntimeProvider {
  invoke<TInput = unknown, TOutput = unknown>(request: RuntimeInvokeRequest<TInput, TOutput>): Promise<RuntimeInvokeResult<TOutput>>;
  bind(request: HookBindRequest): HookBindResult;
  /** Compatibility diagnostic for existing callers; not a Runtime Interface. */
  probe(): RuntimeProbe;
}
export interface RuntimeProbe {
  readonly status: "ready";
  readonly contract_ref: typeof P0_CONTRACT_REF;
  readonly runtime_provider_count: 1; readonly runtime_pipeline_count: 1; readonly hook_anchor_count: 1;
  readonly persistence: "NONE";
}

export function deep_freeze<T>(value: T, seen = new WeakSet<object>()): T {
  if (value === null || (typeof value !== "object" && typeof value !== "function") || seen.has(value as object)) return value;
  seen.add(value as object);
  for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(value))) {
    if ("value" in descriptor) deep_freeze(descriptor.value, seen);
  }
  return Object.freeze(value);
}
export function exact_ref(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_.:-]+@V\d{4}(#\/[^\s]+)?$/.test(value);
}
export function require_runtime(condition: unknown, message: string, code = "P0_INVALID_REQUEST"): asserts condition {
  if (!condition) throw new StableRuntimeError(code, message);
}
export function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
export function exact_members(value: unknown, members: readonly string[]): void {
  require_runtime(record(value), "Expected a request object");
  const keys = Reflect.ownKeys(value);
  require_runtime(keys.length === members.length && members.every(key => Object.hasOwn(value, key)), "Request members differ from Contract");
}
export function nonempty(value: unknown): value is string { return typeof value === "string" && value.trim().length > 0; }
export function assert_refs(value: unknown): asserts value is readonly string[] {
  require_runtime(Array.isArray(value) && Array.from(value).every(exact_ref) && new Set(value).size === value.length, "Expected unique exact versioned references");
}
export function assert_stage_extension(extension: StageExtensionContract): void {
  require_runtime(record(extension), "Missing StageExtensionContract");
  require_runtime(nonempty(extension.stage_id) && nonempty(extension.stage_role), "Missing stage identity/role");
  require_runtime(exact_ref(extension.stage_contract_ref) && exact_ref(extension.implementation_ref), "Invalid stage/implementation authority");
  for (const refs of [extension.provided_interface_refs, extension.consumed_interface_refs, extension.hook_consumer_refs, extension.hook_binding_refs, extension.port_refs]) assert_refs(refs);
  // Only P0-owned Interface refs can be resolved here. Business refs remain stage-owned.
  for (const ref of extension.consumed_interface_refs) {
    if (ref.startsWith("Q.SS.STD.P0.CONTRACT.RUNTIME_CORE@")) {
      require_runtime(ref === `${P0_CONTRACT_REF}#/interfaces/runtime_execution_invoke` || ref === P0_BIND_INTERFACE_REF, "Wrong P0 authority or internal Interface consumed publicly");
    }
  }
  if (Object.hasOwn(extension, "upstream_runtime_ref")) require_runtime(extension.upstream_runtime_ref === P0_CONTRACT_REF, "Wrong P0 runtime authority");
  if (Object.hasOwn(extension, "runtime_provider_symbol_ref")) require_runtime(extension.runtime_provider_symbol_ref === P0_PROVIDER_SYMBOL_REF, "Another Runtime provider is forbidden");
}
export function assert_runtime_context(context: RuntimeContext): void {
  require_runtime(record(context), "Missing RuntimeContext");
  exact_members(context, ["stage_contract_ref", "operation_ref", "trace_id", "request_id", "invocation_id", "binding_set_ref", ...(Object.hasOwn(context, "attributes") ? ["attributes"] : [])]);
  for (const ref of [context.stage_contract_ref, context.operation_ref, context.binding_set_ref]) require_runtime(exact_ref(ref), "Invalid RuntimeContext identity ref");
  for (const id of [context.trace_id, context.request_id, context.invocation_id]) require_runtime(nonempty(id), "Missing RuntimeContext correlation");
  require_runtime(context.attributes === undefined || record(context.attributes), "Invalid RuntimeContext attributes");
}
export function normalize_runtime_error(error: unknown, fallback_code = "P0_OPERATION_FAILED"): StableRuntimeError {
  if (error instanceof StableRuntimeError && nonempty(error.code) && nonempty(error.message)) return error;
  if (record(error) && nonempty(error.code) && nonempty(error.message)) {
    try { return new StableRuntimeError(error.code, error.message, record(error.details) ? error.details : undefined); }
    catch { return new StableRuntimeError(error.code, error.message); }
  }
  return new StableRuntimeError(fallback_code, error instanceof Error && nonempty(error.message) ? error.message : "Runtime execution failed");
}
