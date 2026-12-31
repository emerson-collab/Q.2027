import { assert_p0_composition, initialize_p0 } from "../../../p0/code/stage_handler.ts";
import { run_hook_consumer } from "../../../p0/code/hook_anchor.ts";
import { deep_freeze, normalize_runtime_error, type HookBindRequest, type HookBindResult, type HookConsumer, type HookDecision, type HookEnvelope, type StableRuntimeErrorShape } from "#q/p0/runtime_contract";
import { require_p1 } from "./stage_extension_contract.ts";

// Existing business_hook_consumer implementation, consolidated into the V0197 declared framework file.
export type BusinessHookBindOutcome =
  {readonly outcome_type: "binding_receipt"; readonly binding_receipt: HookBindResult}
  | {readonly outcome_type: "stable_error"; readonly stable_error: StableRuntimeErrorShape};
let p0_bind: (request: HookBindRequest) => HookBindResult;
export function install_p0_bind(authority: unknown, bind: typeof p0_bind): void {
  assert_p0_composition(authority);
  p0_bind = bind;
}
/** P0 owns binding validation and all Hook ordering. No P1 HookAnchor exists. */
export function bind_business_hook(request: HookBindRequest): BusinessHookBindOutcome {
  try {
    initialize_p0();
    return deep_freeze({ outcome_type: "binding_receipt", binding_receipt: p0_bind(request) });
  } catch (error) {
    return deep_freeze({ outcome_type: "stable_error", stable_error: normalize_runtime_error(error, "P1_HOOK_BIND_FAILED") });
  }
}
/** An Interface entry to an external source consumer, not a Hook dispatcher. */
export async function evaluate_business_hook(consumer: HookConsumer, hook_envelope: HookEnvelope): Promise<
  {readonly outcome_type: "hook_decision"; readonly hook_decision: HookDecision; readonly trace_id: string; readonly request_id: string}
  | {readonly outcome_type: "stable_error"; readonly stable_error: StableRuntimeErrorShape; readonly trace_id: string; readonly request_id: string}
> {
  const correlation = { trace_id: hook_envelope.trace_id, request_id: hook_envelope.request_id };
  try {
    require_p1(typeof consumer.evaluate === "function" && consumer.consumer_ref.length > 0, "Missing source Hook consumer");
    const decision = await run_hook_consumer(() => consumer.evaluate(hook_envelope));
    require_p1(["continue", "deny", "recompute"].includes(decision.decision), "Undeclared Hook decision");
    return deep_freeze({ outcome_type: "hook_decision", hook_decision: decision, ...correlation });
  } catch (error) {
    return deep_freeze({ outcome_type: "stable_error", stable_error: normalize_runtime_error(error, "P1_HOOK_EVALUATE_FAILED"), ...correlation });
  }
}
