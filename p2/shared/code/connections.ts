import { reject } from "./boundary.ts";
import type { DataCategory } from "./categories.ts";

const generation = "02.DATA_DECLARATION_AND_GENERATION.yaml";
const exchange = "03.UNIFIED_BIDIRECTIONAL_EXCHANGE.yaml";
const reception = "04.DATA_RECEPTION_AND_ACCESS.yaml";

/** Intra-P2 declarations only; no external MOUNT Slot catalog or cardinality. */
export const SET_CONNECTIONS = Object.freeze([
  Object.freeze({
    from_slot_ref: `${generation}#/mount_output_slots/COMMITTED_TRIAD`,
    to_slot_ref: `${exchange}#/mount_duplex_slots/OUTBOUND_COMMITTED_SET`,
    value_type: "DataTriadRealizationResult",
  }),
  Object.freeze({
    from_slot_ref: `${exchange}#/mount_duplex_slots/INBOUND_RECEIVED_SET`,
    to_slot_ref: `${reception}#/mount_input_slots/RECEIVED_TRIAD`,
    value_type: "ReceivedTriadBundle",
  }),
]);

export function check_set_connection(from_slot_ref: string, to_slot_ref: string, value_type: string): void {
  if (!SET_CONNECTIONS.some((edge) => edge.from_slot_ref === from_slot_ref
    && edge.to_slot_ref === to_slot_ref && edge.value_type === value_type)) {
    reject({ module: "unified_bidirectional_exchange", operation: "exchange_data" },
      "UNDECLARED_SET_CONNECTION", "Source, target, direction and value type must match a declared intra-P2 set edge");
  }
}

/** Categories are only data-flow references; CAPABILITY has no triad file. */
export function category_slot_refs(category: DataCategory): Readonly<{
  expose_input: string; expose_value_type: "ResolvedCategoryExposeBindings";
  consume_output: string; consume_value_type: "DataConsumptionBinding";
}> {
  if (category !== "STATIC" && category !== "DYNAMIC" && category !== "RUNTIME") {
    reject({ module: "mount_slot_binding", operation: "resolve_mount_slots" },
      "NOT_A_DATA_CATEGORY", "No data category Slot is declared for this input");
  }
  return Object.freeze({
    expose_input: `${generation}#/mount_input_slots/${category}`,
    expose_value_type: "ResolvedCategoryExposeBindings",
    consume_output: `${reception}#/mount_output_slots/${category}`,
    consume_value_type: "DataConsumptionBinding",
  });
}
