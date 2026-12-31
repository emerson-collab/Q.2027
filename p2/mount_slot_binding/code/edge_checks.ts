import { is_record, reject } from "../../shared/code/boundary.ts";

/** The only edge fields declared by M01 slot_edge_contract. */
export interface SlotEdge {
  readonly from_slot_ref: string;
  readonly to_slot_ref: string;
}
export type BindingDirection = "expose_bindings" | "consume_bindings";
const context = { module: "mount_slot_binding", operation: "resolve_mount_slots" } as const;

export function check_slot_edge(value: unknown): asserts value is SlotEdge {
  if (!is_record(value)
    || typeof value.from_slot_ref !== "string" || value.from_slot_ref.length === 0
    || typeof value.to_slot_ref !== "string" || value.to_slot_ref.length === 0) {
    reject(context, "MISSING_SLOT_REF", "Both declared edge Slot refs are required; field names are not substitutes");
  }
}

/**
 * A partial, structural check only. Caller refs are untrusted inputs. This does
 * not resolve catalogs, validate source authority/value types, or mint bindings.
 * No cardinality is imposed on the complete declaration set.
 */
export function check_exact_two_hops(
  direction: BindingDirection,
  edges: readonly unknown[],
  source_slot_ref: string,
  mount_slot_ref: string,
  target_slot_ref: string,
): void {
  if (direction !== "expose_bindings" && direction !== "consume_bindings") {
    reject(context, "WRONG_BINDING_DIRECTION", "Only expose_bindings and consume_bindings are declared");
  }
  if (edges.length !== 2) reject(context, "NOT_EXACTLY_TWO_HOPS", "Each binding needs exactly two ordered hops");
  const [first, second] = edges;
  check_slot_edge(first);
  check_slot_edge(second);
  for (const ref of [source_slot_ref, mount_slot_ref, target_slot_ref]) {
    if (typeof ref !== "string" || ref.length === 0) reject(context, "MISSING_SLOT_REF", "Exact endpoint and MOUNT refs required");
  }
  if (first.from_slot_ref !== source_slot_ref || first.to_slot_ref !== mount_slot_ref
    || second.from_slot_ref !== mount_slot_ref || second.to_slot_ref !== target_slot_ref) {
    reject(context, "TWO_HOP_EDGE_MISMATCH", "Ordered Source → same MOUNT → Target refs must match exactly");
  }
}
