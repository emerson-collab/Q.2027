/** Diagnostics are implementation details, not additions to external schemas. */
export const BLOCKED_CODE = "INSUFFICIENT_WITHIN_FOUR_MODULE_CONTRACT_BOUNDARY" as const;

export type ModuleId =
  | "mount_slot_binding"
  | "data_declaration_and_generation"
  | "unified_bidirectional_exchange"
  | "data_reception_and_access";

export interface OperationContext {
  readonly module: ModuleId;
  readonly operation: string;
}

export class P2BoundaryError extends Error {
  constructor(
    readonly status: "REJECTED" | "BLOCKED",
    readonly code: string,
    readonly context: OperationContext,
    readonly details: readonly string[],
  ) {
    super(`${status} — ${code}: ${context.module}/${context.operation}: ${details.join("; ")}`);
    this.name = "P2BoundaryError";
    Object.freeze(this.details);
  }
}

export function reject(context: OperationContext, code: string, detail: string): never {
  throw new P2BoundaryError("REJECTED", code, context, [detail]);
}

export function blocked(context: OperationContext, ...missing: string[]): never {
  throw new P2BoundaryError("BLOCKED", BLOCKED_CODE, context, missing);
}

/** Presence proves neither schema conformance nor authority. Never calls inputs. */
export function require_explicit_inputs(
  context: OperationContext,
  inputs: Readonly<Record<string, unknown>>,
): void {
  const missing = Object.keys(inputs).filter((key) => inputs[key] === undefined || inputs[key] === null);
  if (missing.length > 0) reject(context, "MISSING_EXPLICIT_INPUT", missing.join(", "));
}

export function is_record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
