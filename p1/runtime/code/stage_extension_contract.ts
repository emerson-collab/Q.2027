import { inflateRawSync } from "node:zlib";
import { deep_freeze, exact_ref, StableRuntimeError, type HookBinding, type RuntimeOperation, P0_CONTRACT_REF, normalize_runtime_error, type StableRuntimeErrorShape, assert_stage_extension, P0_PROVIDER_SYMBOL_REF, type StageExtensionContract } from "#q/p0/runtime_contract";
import { createHash } from "node:crypto";
import { parse } from "yaml";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { resolve_p1_framework_anchor, validate_interface_layers } from "./business_operation_registry.ts";

// Existing framework_metadata implementation, consolidated into the V0197 declared framework file.
// V0198 retains V0197 references within the supplied contract and SPEC.


export const P1_CONTRACT_REF = "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197" as const;
// Source of the revised contract and qcon.
export const P1_SOURCE_COMMIT = "d5f658eb0731d0b2d6ff72a41f228e7ee0557df7" as const;
export const P1_REGISTRATION_STATUS = "registered" as const;
export const P1_CONTRACT_HASH = "sha256:6c48718e98ebe242d437729850a383b2aff808390f28b723358533df57b5d515" as const;
// V0197 is a single registered source; it has no assembly index.
export const P1_ASSEMBLY_INDEX_CONTENT_HASH = null;

export const P1_SLOT_CATALOG = deep_freeze({
  "capability_ref": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME#/overlay_slot_catalog/capability_general_slots/capability_ref",
    "slot_class": "CAPABILITY_GENERAL_SLOT",
    "source_class": "CAPABILITY_GENERAL",
    "source_export_group": "capability_identity",
    "accepted_source_fact": "capability_ref",
    "cardinality": "ONE_PER_CAPABILITY",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "capability_id": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME#/overlay_slot_catalog/capability_general_slots/capability_id",
    "slot_class": "CAPABILITY_GENERAL_SLOT",
    "source_class": "CAPABILITY_GENERAL",
    "source_export_group": "capability_identity",
    "accepted_source_fact": "capability_id",
    "cardinality": "ONE_PER_CAPABILITY",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "capability_version": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME#/overlay_slot_catalog/capability_general_slots/capability_version",
    "slot_class": "CAPABILITY_GENERAL_SLOT",
    "source_class": "CAPABILITY_GENERAL",
    "source_export_group": "capability_identity",
    "accepted_source_fact": "capability_version",
    "cardinality": "ONE_PER_CAPABILITY",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "capability_contract_ref": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME#/overlay_slot_catalog/capability_general_slots/capability_contract_ref",
    "slot_class": "CAPABILITY_GENERAL_SLOT",
    "source_class": "CAPABILITY_GENERAL",
    "source_export_group": "capability_identity",
    "accepted_source_fact": "capability_contract_ref",
    "cardinality": "ONE_PER_CAPABILITY",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "stage_contract_ref": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME#/overlay_slot_catalog/capability_general_slots/stage_contract_ref",
    "slot_class": "CAPABILITY_GENERAL_SLOT",
    "source_class": "CAPABILITY_GENERAL",
    "source_export_group": "capability_identity",
    "accepted_source_fact": "stage_contract_ref",
    "cardinality": "ONE_PER_CAPABILITY",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "runtime_contract_ref": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME#/overlay_slot_catalog/capability_general_slots/runtime_contract_ref",
    "slot_class": "CAPABILITY_GENERAL_SLOT",
    "source_class": "CAPABILITY_GENERAL",
    "source_export_group": "capability_identity",
    "accepted_source_fact": "runtime_contract_ref",
    "cardinality": "ONE_PER_CAPABILITY",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "operation_id": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME#/overlay_slot_catalog/capability_general_slots/operation_id",
    "slot_class": "CAPABILITY_GENERAL_SLOT",
    "source_class": "CAPABILITY_GENERAL",
    "source_export_group": "operation_identity",
    "accepted_source_fact": "operation_id",
    "cardinality": "ONE_PER_OPERATION",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "operation_ref": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME#/overlay_slot_catalog/capability_general_slots/operation_ref",
    "slot_class": "CAPABILITY_GENERAL_SLOT",
    "source_class": "CAPABILITY_GENERAL",
    "source_export_group": "operation_identity",
    "accepted_source_fact": "operation_ref",
    "cardinality": "ONE_PER_OPERATION",
    "binding_phase": "STATIC_OVERLAY_BIND",
    "source_binding_contexts": [
      {
        "source_export_group": "operation_identity",
        "accepted_source_fact": "operation_ref",
        "cardinality": "ONE_PER_OPERATION",
        "binding_phase": "STATIC_OVERLAY_BIND"
      },
      {
        "source_export_group": "interface_identity",
        "accepted_source_fact": "operation_ref",
        "cardinality": "ONE_PER_INTERFACE",
        "binding_phase": "STATIC_OVERLAY_BIND",
        "value_must_equal_bound_operation_context_operation_ref": true
      }
    ],
    "source_binding_contexts_exhaustive": true,
    "second_operation_ref_slot_created": false
  },
  "interface_ref": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME#/overlay_slot_catalog/capability_general_slots/interface_ref",
    "slot_class": "CAPABILITY_GENERAL_SLOT",
    "source_class": "CAPABILITY_GENERAL",
    "source_export_group": "interface_identity",
    "accepted_source_fact": "interface_ref",
    "cardinality": "ONE_PER_INTERFACE",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "surface": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME#/overlay_slot_catalog/capability_general_slots/surface",
    "slot_class": "CAPABILITY_GENERAL_SLOT",
    "source_class": "CAPABILITY_GENERAL",
    "source_export_group": "interface_identity",
    "accepted_source_fact": "surface",
    "cardinality": "ONE_PER_INTERFACE",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "kind": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME#/overlay_slot_catalog/capability_general_slots/kind",
    "slot_class": "CAPABILITY_GENERAL_SLOT",
    "source_class": "CAPABILITY_GENERAL",
    "source_export_group": "interface_identity",
    "accepted_source_fact": "kind",
    "cardinality": "ONE_PER_INTERFACE",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "method_ref": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME#/overlay_slot_catalog/capability_general_slots/method_ref",
    "slot_class": "CAPABILITY_GENERAL_SLOT",
    "source_class": "CAPABILITY_GENERAL",
    "source_export_group": "interface_identity",
    "accepted_source_fact": "method_ref",
    "cardinality": "ONE_PER_INTERFACE",
    "binding_phase": "STATIC_OVERLAY_BIND"
  }
} as const);

export const P1_SOURCE_GROUPS = deep_freeze({
  "capability_identity": [
    "capability_ref",
    "capability_id",
    "capability_version",
    "capability_contract_ref",
    "stage_contract_ref",
    "runtime_contract_ref"
  ],
  "operation_identity": [
    "operation_id",
    "operation_ref"
  ],
  "interface_identity": [
    "interface_ref",
    "surface",
    "kind",
    "method_ref"
  ]
} as const);

export const P1_INTERFACES = deep_freeze({
  "business_operation_invoke": {
    "surface": "CALL",
    "kind_code": "M1",
    "kind": "CALL_INVOKE",
    "method_ref": "invoke_business_operation",
    "path": [
      "route_key",
      "capability_id",
      "operation_id",
      "trace_id",
      "request_id"
    ],
    "static_mount": [
      "manifest",
      "surface",
      "qreg",
      "qconfig",
      "operation_contract",
      "policy_refs",
      "hook_binding_refs"
    ],
    "dynamic_mount": [
      "input",
      "runtime_context",
      "validated_context",
      "operation_attempt",
      "outcome_type",
      "runtime_result",
      "stable_error",
      "execution_receipt",
      "rule_evidence"
    ]
  },
  "internal_call_invoke": {
    "surface": "CALL",
    "kind_code": "M1",
    "kind": "CALL_INVOKE",
    "method_ref": "invoke_internal_call",
    "path": [
      "local_route_key",
      "trace_id",
      "parent_request_id",
      "call_path",
      "call_depth"
    ],
    "static_mount": [
      "target_operation_contract",
      "cycle_rule",
      "depth_rule",
      "hook_binding_refs"
    ],
    "dynamic_mount": [
      "input",
      "runtime_context",
      "child_request_id",
      "child_call_path",
      "child_call_depth",
      "outcome_type",
      "runtime_result",
      "stable_error",
      "execution_receipt",
      "rule_evidence"
    ]
  },
  "dependency_invoke": {
    "surface": "CALL",
    "kind_code": "M1",
    "kind": "CALL_INVOKE",
    "method_ref": "invoke_dependency",
    "path": [
      "local_dependency_id",
      "trace_id",
      "request_id"
    ],
    "static_mount": [
      "dependency_contract_ref",
      "dependency_client_ref",
      "dependency_binding_ref"
    ],
    "dynamic_mount": [
      "input",
      "context",
      "provider_resolution",
      "dependency_request",
      "outcome_type",
      "runtime_result",
      "stable_error",
      "execution_receipt",
      "rule_evidence"
    ]
  },
  "business_hook_bind": {
    "surface": "HOOK",
    "kind_code": "M2",
    "kind": "HOOK_BIND",
    "method_ref": "bind_business_hook",
    "path": [
      "hook_point_value",
      "consumer_id"
    ],
    "static_mount": [
      "p0_runtime_hook_bind_ref",
      "consumer_contract",
      "order",
      "enabled_rule"
    ],
    "dynamic_mount": [
      "binding_validation",
      "outcome_type",
      "binding_receipt",
      "stable_error"
    ]
  },
  "business_hook_evaluate": {
    "surface": "HOOK",
    "kind_code": "M3",
    "kind": "HOOK_EVALUATE",
    "method_ref": "evaluate_business_hook",
    "path": [
      "hook_point_value",
      "consumer_id",
      "trace_id",
      "request_id"
    ],
    "static_mount": [
      "p0_runtime_hook_evaluate_ref",
      "consumer_contract",
      "order"
    ],
    "dynamic_mount": [
      "hook_envelope",
      "hook_decision",
      "hook_evidence",
      "outcome_type",
      "evidence_ref",
      "stable_error"
    ]
  },
  "business_registry_register": {
    "surface": "REGISTRY",
    "kind_code": "M6",
    "kind": "REGISTRY_REGISTER",
    "method_ref": "register_business_object",
    "path": [
      "object_ref"
    ],
    "static_mount": [
      "object_contract",
      "registry_rule"
    ],
    "dynamic_mount": [
      "registration_receipt",
      "outcome_type",
      "stable_error"
    ]
  },
  "business_registry_resolve": {
    "surface": "REGISTRY",
    "kind_code": "M7",
    "kind": "REGISTRY_RESOLVE",
    "method_ref": "resolve_business_object",
    "path": [
      "resolution_key"
    ],
    "static_mount": [
      "object_contract",
      "registry_rule"
    ],
    "dynamic_mount": [
      "exact_resolution",
      "outcome_type",
      "stable_error"
    ]
  },
  "business_registry_lookup": {
    "surface": "REGISTRY",
    "kind_code": "M8",
    "kind": "REGISTRY_LOOKUP",
    "method_ref": "lookup_business_object",
    "path": [
      "lookup_query"
    ],
    "static_mount": [
      "object_contract",
      "registry_rule"
    ],
    "dynamic_mount": [
      "lookup_result",
      "outcome_type",
      "stable_error"
    ]
  },
  "business_event_publish": {
    "surface": "EVENT",
    "kind_code": "M4",
    "kind": "EVENT_PUBLISH",
    "method_ref": "publish_business_event",
    "path": [
      "subject_ref",
      "trace_id",
      "request_id"
    ],
    "static_mount": [
      "operation_contract",
      "result_contract_ref",
      "receipt_contract_ref",
      "policy_refs"
    ],
    "dynamic_mount": [
      "input",
      "runtime_context",
      "outcome_type",
      "runtime_result",
      "stable_error",
      "execution_receipt",
      "evidence_ref"
    ]
  },
  "business_event_consume": {
    "surface": "EVENT",
    "kind_code": "M5",
    "kind": "EVENT_CONSUME",
    "method_ref": "consume_business_event",
    "path": [
      "subject_ref",
      "trace_id",
      "request_id"
    ],
    "static_mount": [
      "operation_contract",
      "result_contract_ref",
      "receipt_contract_ref",
      "policy_refs"
    ],
    "dynamic_mount": [
      "input",
      "runtime_context",
      "outcome_type",
      "runtime_result",
      "stable_error",
      "execution_receipt",
      "evidence_ref"
    ]
  }
} as const);

export const P1_SURFACE_ANCHORS = deep_freeze({
  "CALL": {
    "surface": "CALL",
    "kind_members": [
      "CALL_INVOKE"
    ]
  },
  "HOOK": {
    "surface": "HOOK",
    "kind_members": [
      "HOOK_BIND",
      "HOOK_EVALUATE"
    ]
  },
  "EVENT": {
    "surface": "EVENT",
    "kind_members": [
      "EVENT_PUBLISH",
      "EVENT_CONSUME"
    ]
  },
  "REGISTRY": {
    "surface": "REGISTRY",
    "kind_members": [
      "REGISTRY_REGISTER",
      "REGISTRY_RESOLVE",
      "REGISTRY_LOOKUP"
    ]
  }
} as const);

export const P1_FRAMEWORK_ANCHOR_CROSSWALK = deep_freeze({
  "CALL_INVOKE": {
    "surface": "CALL",
    "kind": "CALL_INVOKE",
    "framework_interface_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/interfaces/business_operation_invoke",
    "framework_entry_method_ref": "invoke_business_operation",
    "concrete_method_ref_policy": "PRESERVE_CONCRETE_METHOD_REF_SEPARATE_FROM_FRAMEWORK_ENTRY_METHOD"
  },
  "HOOK_BIND": {
    "surface": "HOOK",
    "kind": "HOOK_BIND",
    "framework_interface_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/interfaces/business_hook_bind",
    "framework_entry_method_ref": "bind_business_hook",
    "concrete_method_ref_policy": "PRESERVE_CONCRETE_METHOD_REF_SEPARATE_FROM_FRAMEWORK_ENTRY_METHOD"
  },
  "HOOK_EVALUATE": {
    "surface": "HOOK",
    "kind": "HOOK_EVALUATE",
    "framework_interface_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/interfaces/business_hook_evaluate",
    "framework_entry_method_ref": "evaluate_business_hook",
    "concrete_method_ref_policy": "PRESERVE_CONCRETE_METHOD_REF_SEPARATE_FROM_FRAMEWORK_ENTRY_METHOD"
  },
  "EVENT_PUBLISH": {
    "surface": "EVENT",
    "kind": "EVENT_PUBLISH",
    "framework_interface_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/interfaces/business_event_publish",
    "framework_entry_method_ref": "publish_business_event",
    "concrete_method_ref_policy": "MUST_EQUAL_FRAMEWORK_ENTRY_METHOD_REF_UNDER_EXISTING_EVENT_CONTRACT"
  },
  "EVENT_CONSUME": {
    "surface": "EVENT",
    "kind": "EVENT_CONSUME",
    "framework_interface_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/interfaces/business_event_consume",
    "framework_entry_method_ref": "consume_business_event",
    "concrete_method_ref_policy": "MUST_EQUAL_FRAMEWORK_ENTRY_METHOD_REF_UNDER_EXISTING_EVENT_CONTRACT"
  },
  "REGISTRY_REGISTER": {
    "surface": "REGISTRY",
    "kind": "REGISTRY_REGISTER",
    "framework_interface_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/interfaces/business_registry_register",
    "framework_entry_method_ref": "register_business_object",
    "concrete_method_ref_policy": "PRESERVE_CONCRETE_METHOD_REF_SEPARATE_FROM_FRAMEWORK_ENTRY_METHOD"
  },
  "REGISTRY_RESOLVE": {
    "surface": "REGISTRY",
    "kind": "REGISTRY_RESOLVE",
    "framework_interface_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/interfaces/business_registry_resolve",
    "framework_entry_method_ref": "resolve_business_object",
    "concrete_method_ref_policy": "PRESERVE_CONCRETE_METHOD_REF_SEPARATE_FROM_FRAMEWORK_ENTRY_METHOD"
  },
  "REGISTRY_LOOKUP": {
    "surface": "REGISTRY",
    "kind": "REGISTRY_LOOKUP",
    "framework_interface_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/interfaces/business_registry_lookup",
    "framework_entry_method_ref": "lookup_business_object",
    "concrete_method_ref_policy": "PRESERVE_CONCRETE_METHOD_REF_SEPARATE_FROM_FRAMEWORK_ENTRY_METHOD"
  }
} as const);

export const P1_RUNTIME_SLOTS = deep_freeze({
  "route_key": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/route_key",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P1_DERIVED_RUNTIME",
    "accepted_source_fact": "operation_ref",
    "binding_phase": "PRE_DISPATCH_ROUTE_BIND",
    "derivation_rule_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/route_key_resolution_contract"
  },
  "trace_id": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/trace_id",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "INVOCATION_CORRELATION",
    "accepted_source_fact": "trace_id",
    "binding_phase": "INVOCATION_ENTRY"
  },
  "request_id": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/request_id",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "INVOCATION_CORRELATION",
    "accepted_source_fact": "request_id",
    "binding_phase": "INVOCATION_ENTRY"
  },
  "manifest": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/manifest",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P1_STATIC_RUNTIME_PROJECTION",
    "accepted_source_fact": "bound_capability_general_overlay",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "qreg": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/qreg",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P1_STATIC_RUNTIME_PROJECTION",
    "accepted_source_fact": "bound_operation_interface_registry_projection",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "qconfig": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/qconfig",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P1_STATIC_RUNTIME_PROJECTION",
    "accepted_source_fact": "governed_policy_projection",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "operation_contract": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/operation_contract",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P1_STATIC_RUNTIME_PROJECTION",
    "accepted_source_fact": "operation_ref",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "policy_refs": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/policy_refs",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P1_STATIC_RUNTIME_PROJECTION",
    "accepted_source_fact": "governed_policy_refs",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "hook_binding_refs": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/hook_binding_refs",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P1_STATIC_RUNTIME_PROJECTION",
    "accepted_source_fact": "validated_hook_binding_refs",
    "binding_phase": "STATIC_OVERLAY_BIND"
  },
  "input": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/input",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "INVOCATION_INPUT",
    "accepted_source_fact": "input",
    "binding_phase": "INVOCATION_ENTRY"
  },
  "runtime_context": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/runtime_context",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P0_RUNTIME_INPUT",
    "accepted_source_fact": "runtime_context",
    "binding_phase": "P0_RUNTIME_ENTRY",
    "semantic_owner_ref": "Q.SS.STD.P0.CONTRACT.RUNTIME_CORE@V0135#/runtime_type_contracts/runtime_context"
  },
  "validated_context": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/validated_context",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P1_RUNTIME",
    "accepted_source_fact": "validated_context",
    "binding_phase": "PRE_OPERATION"
  },
  "operation_attempt": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/operation_attempt",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P1_RUNTIME",
    "accepted_source_fact": "operation_attempt",
    "binding_phase": "OPERATION_ATTEMPT"
  },
  "outcome_type": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/outcome_type",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P1_RUNTIME",
    "accepted_source_fact": "outcome_type",
    "binding_phase": "OUTCOME_FINALIZATION"
  },
  "runtime_result": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/runtime_result",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P0_RUNTIME_OUTPUT",
    "accepted_source_fact": "runtime_result",
    "binding_phase": "P0_RUNTIME_RETURN",
    "semantic_owner_ref": "Q.SS.STD.P0.CONTRACT.RUNTIME_CORE@V0135#/runtime_type_contracts/runtime_result"
  },
  "stable_error": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/stable_error",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P1_RUNTIME",
    "accepted_source_fact": "stable_error",
    "binding_phase": "OUTCOME_FINALIZATION"
  },
  "execution_receipt": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/execution_receipt",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P1_RUNTIME",
    "accepted_source_fact": "execution_receipt",
    "binding_phase": "POST_OUTCOME_PRE_RETURN"
  },
  "rule_evidence": {
    "slot_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/rule_evidence",
    "slot_class": "RUNTIME_SLOT",
    "source_class": "P1_RUNTIME",
    "accepted_source_fact": "rule_evidence",
    "binding_phase": "POST_OUTCOME_PRE_RETURN"
  }
} as const);

export const P1_ACTIVE_SURFACES = Object.freeze(Object.keys(P1_SURFACE_ANCHORS));

type PhaseFieldProjection = {
  readonly [K in keyof typeof P1_RUNTIME_SLOTS]: {
    readonly value_ref: typeof P1_RUNTIME_SLOTS[K]["slot_ref"];
    readonly source_class: typeof P1_RUNTIME_SLOTS[K]["source_class"];
    readonly accepted_source_fact: typeof P1_RUNTIME_SLOTS[K]["accepted_source_fact"];
    readonly binding_phase: typeof P1_RUNTIME_SLOTS[K]["binding_phase"];
  };
};
export const P1_PHASE_FIELDS = deep_freeze(Object.fromEntries(
  Object.entries(P1_RUNTIME_SLOTS).map(([key, { slot_ref, source_class, accepted_source_fact, binding_phase }]) =>
    [key, { value_ref: slot_ref, source_class, accepted_source_fact, binding_phase }]),
) as PhaseFieldProjection);

export const P1_CAPABILITY_GENERAL_SLOT_IDS = Object.freeze(Object.keys(P1_SLOT_CATALOG) as (keyof typeof P1_SLOT_CATALOG)[]);

// Existing source_binding implementation, consolidated into the V0197 declared framework file.
/** Internal source adapter types, not additional Capability Contract fields.
 * A source owner supplies its decoder and executable links. P1 never infers them
 * from filenames, handler names or Interface field names.
 */






export function require_p1(condition: unknown, message: string, code = "P1_BINDING_INVALID"): asserts condition {
  if (!condition) throw new StableRuntimeError(code, message);
}
export function exact_keys(value: object, keys: readonly string[]): void {
  require_p1(Object.keys(value).sort().join("\n") === [...keys].sort().join("\n"), "Unexpected or missing members");
}
export function exact_refs(refs: readonly string[]): void {
  require_p1(new Set(refs).size === refs.length && refs.every(exact_ref), "References must be unique and exact-versioned");
}
export function content_hash(bytes: string): string {
  return `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
}
/** sha256_canonical_json_v1 (CAPABILITY_INSTANCE hash_model): canonical
 * JSON of the parsed semantic object — object keys sorted ascending by
 * UTF-16 code unit, array order preserved, compact encoding, ECMAScript
 * number form with -0 normalized to 0; undefined, bigint, function,
 * symbol and cyclic values are rejected. */
export function canonical_json_v1(value: unknown): string {
  const seen = new Set<object>();
  const encode = (v: unknown): string => {
    if (v === null) return "null";
    if (typeof v === "string") return JSON.stringify(v);
    if (typeof v === "number") {
      require_p1(Number.isFinite(v), "canonical_json_v1: non-finite numbers are unsupported");
      return JSON.stringify(v === 0 ? 0 : v);
    }
    if (typeof v === "boolean") return v ? "true" : "false";
    if (Array.isArray(v)) {
      require_p1(!seen.has(v), "canonical_json_v1: cyclic values are unsupported");
      seen.add(v);
      const out = `[${v.map(encode).join(",")}]`;
      seen.delete(v);
      return out;
    }
    if (typeof v === "object") {
      require_p1(!seen.has(v as object), "canonical_json_v1: cyclic values are unsupported");
      seen.add(v as object);
      const keys = Object.keys(v as Record<string, unknown>).sort();
      const out = `{${keys.map(k => `${JSON.stringify(k)}:${encode((v as Record<string, unknown>)[k])}`).join(",")}}`;
      seen.delete(v as object);
      return out;
    }
    throw new StableRuntimeError("P1_BINDING_INVALID", `canonical_json_v1: unsupported value of type ${typeof v}`);
  };
  return encode(value);
}
export function canonical_content_hash_v1(value: unknown): string {
  return content_hash(canonical_json_v1(value));
}
export type GeneralSlot = keyof typeof P1_SLOT_CATALOG;
export type CapabilityIdentity = Readonly<Record<typeof P1_SOURCE_GROUPS.capability_identity[number], string>>;
export type OperationIdentity = Readonly<Record<typeof P1_SOURCE_GROUPS.operation_identity[number], string>>;
export type InterfaceIdentity = Readonly<Record<typeof P1_SOURCE_GROUPS.interface_identity[number], string>> & { readonly operation_ref: string };
export interface InterfaceLayers {
  readonly path: readonly string[];
  readonly static_mount: readonly string[];
  readonly dynamic_mount: readonly string[];
}
export interface SourceInterface extends InterfaceLayers {
  readonly listener_ref?: string;
  readonly interface_identity: InterfaceIdentity;
  readonly semantic_members: readonly string[];
}
/** Source-owner adapter records for concrete, per-member executable links.
 * These records resolve the Contract's binding evidence; they do not add GENERAL
 * Slots or define a new Capability Contract schema or execute Rules.
 */
export interface SourceEnforcementBinding {
  readonly source_subject_ref: string;
  readonly source_fact_or_semantic_member_ref: string;
  readonly enforcement_ref: string;
  readonly verified_binding_evidence_ref: string;
}
export interface SourceOperation {
  /** Exact Owner static CALL binding in the verified source bytes. */
  readonly internal_call_static_ref?: string;
  /** Exact Owner declaration; params remain opaque until an applicable operand schema exists. */
  readonly event_publish?: { readonly interface_ref: string; readonly publish_condition: unknown };
  readonly enforcement_bindings?: readonly SourceEnforcementBinding[];
  readonly operation_identity: OperationIdentity;
  readonly semantic_members: readonly string[];
  readonly policy_refs: readonly string[];
  readonly hook_consumer_refs: readonly string[];
  readonly hook_binding_refs: readonly string[];
  readonly port_refs: readonly string[];
  readonly static_fields: Readonly<Record<"manifest" | "qreg" | "qconfig", unknown>>;
}
export interface SourceView {
  /** Implementation binding supplied by the Source Owner at registration
   * composition time (established after code generation); not read from
   * the Capability Contract — M01 declares identity only.
   * Not a GENERAL Slot or a new external Capability schema. Absence blocks
   * registration: Capability Contract identity alone proves no implementation.
   */
  readonly implementation_ref?: string;
  readonly extraction?: ExtractionDeclaration;
  readonly capability_identity: CapabilityIdentity;
  readonly semantic_members: readonly string[];
  readonly operations: readonly SourceOperation[];
  readonly interfaces: readonly SourceInterface[];
}
export interface P1SourceSnapshot {
  readonly capability_contract_content_hash: string;
  readonly view: SourceView;
}
const snapshots = new WeakMap<P1SourceSnapshot, string>();
export function load_p1_source(
  bytes: string, expected_ref: string, expected_hash: string,
  decode: (bytes: string) => SourceView,
): P1SourceSnapshot {
  require_p1(exact_ref(expected_ref) && content_hash(bytes) === expected_hash, "Source ref/hash mismatch");
  const original: unknown = parse(bytes,{uniqueKeys:true,maxAliasCount:0});
  require_p1(original!==null&&typeof original==="object"&&!Array.isArray(original),"Owner source must be a structured original");
  const view=structuredClone(decode(bytes));
  require_p1(view.capability_identity.capability_contract_ref===expected_ref,"Decoder returned a different source Contract");
  // The existing SourceView is an internal projection. Each source-owned
  // member must be independently read from the verified original, not from
  // the same Decoder. Implementation binding is composition-owned.
  const raw=original as Record<string,unknown>;
  // Some Owner originals declare keyed Operation/Interface nodes while
  // the existing internal SourceView uses ordered arrays. Resolve every
  // keyed node by its declared exact identity; no name fallback.
  for(const key of ["operations","interfaces"] as const){
    const value=raw[key];
    if(value!==null&&typeof value==="object"&&!Array.isArray(value)){
      const nodes=Object.entries(value);
      for(const [id,node] of nodes){
        const record=node as Record<string,unknown>;
        const identity=record?.[key==="operations"?"operation_identity":"interface_identity"] as Record<string,unknown>|undefined;
        require_p1(identity?.[key==="operations"?"operation_ref":"interface_ref"]===expected_ref+"#/"+key+"/"+id,"Owner original node identity mismatch: "+key+"/"+id);
      }
      // The original may also contain independently addressable facts (for
      // example dependency_uses). Project the declared view fields, not those
      // extra facts, and compare every projected field against original bytes.
      const fields=key==="operations"
        ? ["operation_identity","semantic_members","policy_refs","hook_consumer_refs","hook_binding_refs","port_refs","static_fields","internal_call_static_ref","event_publish","enforcement_bindings"]
        : ["interface_identity","semantic_members","path","static_mount","dynamic_mount","listener_ref"];
      raw[key]=nodes.map(([,node])=>Object.fromEntries(fields.filter(f=>Object.hasOwn(node as object,f)).map(f=>[f,(node as Record<string,unknown>)[f]])));
    }
  }
  for(const key of ["capability_identity","semantic_members","operations","interfaces","extraction","implementation_ref"] as const){
    const decoded=view[key],actual=raw[key];
    require_p1(decoded===undefined&&actual===undefined ||
      decoded!==undefined&&actual!==undefined&&canonical_json_v1(decoded)===canonical_json_v1(actual),
      "Decoder source substitution or unsupported unverified projection: "+key);
  }
  const source = deep_freeze({ capability_contract_content_hash: expected_hash, view });
  snapshots.set(source, bytes);
  return source;
}
export function assert_source(source: P1SourceSnapshot): void {
  require_p1(snapshots.has(source), "Source must be loaded from exact verified bytes");
}
/** Resolve only a fragment in the verified original, independently of its decoder. */
export function read_exact_fragment(bytes: string, artifact_ref: string, fragment_ref: string): unknown {
  const prefix = artifact_ref.includes("#/") ? artifact_ref + "/" : artifact_ref + "#/";
  require_p1(exact_ref(artifact_ref) && exact_ref(fragment_ref) && fragment_ref.startsWith(prefix), "Owner fact must reference this exact original");
  const pointer = fragment_ref.slice(prefix.length);
  let value: unknown = parse(bytes, { uniqueKeys: true, maxAliasCount: 0 });
  for (const part of pointer.split("/")) {
    const key = part.replace(/~1/g, "/").replace(/~0/g, "~");
    require_p1(value !== null && typeof value === "object" && Object.hasOwn(value, key), "Owner fact missing from original: " + fragment_ref);
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}

export function read_source_fact(source: P1SourceSnapshot, fragment_ref: string): unknown {
  const bytes = snapshots.get(source);
  require_p1(bytes !== undefined, "Verified Owner source original required");
  return read_exact_fragment(bytes, source.view.capability_identity.capability_contract_ref, fragment_ref);
}
export interface P1CapabilityGeneralFacts {
  readonly source: P1SourceSnapshot;
  readonly capability_identity: CapabilityIdentity;
  readonly operation_identity: readonly OperationIdentity[];
  readonly interface_identity: readonly InterfaceIdentity[];
}
export interface SlotBinding { readonly slot_ref: string; readonly value: string }
export interface SubjectSlots {
  readonly source_export_group: keyof typeof P1_SOURCE_GROUPS;
  readonly source_subject_ref: string;
  readonly bindings: Readonly<Partial<Record<GeneralSlot, SlotBinding>>>;
}
export interface P1CapabilityGeneralSlotProjection {
  readonly source: P1SourceSnapshot;
  readonly capability_contract_content_hash: string;
  readonly subjects: readonly SubjectSlots[];
}
export type BusinessOperationHandler = RuntimeOperation;
/** Links are supplied by the source owner, one per applicable semantic member.
 * These are pre-dispatch bindings, never evidence of post-execution effects.
 */
export type SemanticDeliveryLink = {
  readonly source_subject_ref: string;
  readonly source_slot_ref: string;
  readonly source_fact_or_semantic_member_ref: string;
  readonly selected_surface_anchor_ref: string;
  readonly selected_kind_entry_ref: string;
  readonly exact_p0_accepted_path_or_operation_enforcement_ref: string;
  readonly verified_binding_evidence_ref: string;
} & (
  { readonly path: "operation"; readonly executable: BusinessOperationHandler }
  | { readonly path: "hook_binding_set"; readonly hook_binding: HookBinding }
  | { readonly path: "stage_extension.stage_contract_ref" | "runtime_context.operation_ref"; readonly value: string }
);
export interface P1PreDispatchSemanticEvidence {
  readonly capability_contract_ref: string;
  readonly capability_contract_content_hash: string;
  readonly operation_ref: string;
  readonly interface_ref: string;
  readonly bindings: readonly SemanticDeliveryLink[];
}
export const slot_ref = (name: GeneralSlot): string => P1_SLOT_CATALOG[name].slot_ref;
export function anchor_ref(surface: string): string {
  const index = P1_ACTIVE_SURFACES.indexOf(surface);
  require_p1(index >= 0, "Undeclared P1 Surface");
  return `${P1_CONTRACT_REF}#/interface_profile/active_surfaces/${index}`;
}
export function kind_ref(kind: string): string {
  require_p1(Object.hasOwn(P1_FRAMEWORK_ANCHOR_CROSSWALK, kind), "Undeclared P1 Kind anchor");
  return `${P1_CONTRACT_REF}#/concrete_interface_framework_anchor_crosswalk/anchors/${kind}`;
}

// Existing general_slot_binding implementation, consolidated into the V0197 declared framework file.
export function project_p1_capability_general_slots(facts: P1CapabilityGeneralFacts): P1CapabilityGeneralSlotProjection {
  assert_source(facts.source);
  exact_keys(facts, ["source", "capability_identity", "operation_identity", "interface_identity"]);
  const source = facts.source.view;
  const cap = facts.capability_identity;
  const source_cap = source.capability_identity;
  exact_keys(cap, P1_SOURCE_GROUPS.capability_identity);
  require_p1(Object.entries(cap).every(([key, value]) => value.length > 0 && value === source_cap[key as keyof typeof cap]), "Capability facts differ from frozen source");
  const contract = cap.capability_contract_ref;
  require_p1(exact_ref(contract) && exact_ref(cap.capability_ref) && /^V\d{4}$/.test(cap.capability_version), "Capability identity must be exact");
  require_p1(contract.split("@")[1] === cap.capability_version, "Capability version differs from source Contract");
  require_p1(cap.stage_contract_ref === P1_CONTRACT_REF && cap.runtime_contract_ref === P0_CONTRACT_REF, "Exact registered P1 and existing P0 required");
  const subjects: SubjectSlots[] = [];
  function bind(group: keyof typeof P1_SOURCE_GROUPS, subject: string, values: Readonly<Record<string, string>>) {
    const bindings: Partial<Record<GeneralSlot, { slot_ref: string; value: string }>> = {};
    for (const name of P1_SOURCE_GROUPS[group]) bindings[name] = { slot_ref: P1_SLOT_CATALOG[name].slot_ref, value: values[name]! };
    // Interface.operation_ref reuses the Operation Slot, not a thirteenth type.
    if (group === "interface_identity") bindings.operation_ref = { slot_ref: P1_SLOT_CATALOG.operation_ref.slot_ref, value: values.operation_ref! };
    subjects.push({ source_export_group: group, source_subject_ref: subject, bindings });
  }
  bind("capability_identity", cap.capability_ref, cap);
  require_p1(facts.operation_identity.length === source.operations.length && facts.interface_identity.length === source.interfaces.length, "Every source subject must be bound exactly once");
  const operation_refs = new Set<string>();
  for (const op of facts.operation_identity) {
    exact_keys(op, P1_SOURCE_GROUPS.operation_identity);
    require_p1(op.operation_id.length > 0 && op.operation_ref === `${contract}#/operations/${op.operation_id}`, "Operation is not an exact source member");
    require_p1(!operation_refs.has(op.operation_ref), "Duplicate Operation subject");
    operation_refs.add(op.operation_ref);
    const declared = source.operations.filter(o => o.operation_identity.operation_ref === op.operation_ref);
    require_p1(declared.length === 1 && declared[0]!.operation_identity.operation_id === op.operation_id, "Operation not present uniquely in source");
    bind("operation_identity", op.operation_ref, op);
  }
  const interface_refs = new Set<string>();
  for (const iface of facts.interface_identity) {
    exact_keys(iface, [...P1_SOURCE_GROUPS.interface_identity, "operation_ref"]);
    require_p1(Object.values(iface).every(v => typeof v === "string" && v.length > 0) && iface.interface_ref.startsWith(`${contract}#/interfaces/`), "Invalid Interface identity");
    require_p1(!interface_refs.has(iface.interface_ref), "Duplicate Interface subject");
    interface_refs.add(iface.interface_ref);
    const declared = source.interfaces.filter(i => i.interface_identity.interface_ref === iface.interface_ref);
    require_p1(declared.length === 1 && Object.entries(iface).every(([k,v]) => declared[0]!.interface_identity[k as keyof typeof iface] === v), "Interface facts differ from source");
    require_p1(operation_refs.has(iface.operation_ref), "Interface does not link to a bound Operation");
    bind("interface_identity", iface.interface_ref, iface);
  }
  return deep_freeze({ source: facts.source, capability_contract_content_hash: facts.source.capability_contract_content_hash, subjects });
}

export function revalidate_general_slots(projection: P1CapabilityGeneralSlotProjection): P1CapabilityGeneralSlotProjection {
  exact_keys(projection, ["source", "capability_contract_content_hash", "subjects"]);
  assert_source(projection.source);
  const view = projection.source.view;
  const expected = project_p1_capability_general_slots({ source: projection.source, capability_identity: view.capability_identity, operation_identity: view.operations.map(o=>o.operation_identity), interface_identity: view.interfaces.map(i=>i.interface_identity) });
  require_p1(projection.capability_contract_content_hash === expected.capability_contract_content_hash, "Integrity hash mismatch");
  require_p1(projection.subjects.length === expected.subjects.length, "Subject count mismatch");
  for (const subject of projection.subjects) {
    exact_keys(subject, ["source_export_group", "source_subject_ref", "bindings"]);
    const matches = expected.subjects.filter(s => s.source_export_group === subject.source_export_group && s.source_subject_ref === subject.source_subject_ref);
    require_p1(matches.length === 1 && projection.subjects.filter(s=>s.source_subject_ref===subject.source_subject_ref && s.source_export_group===subject.source_export_group).length === 1, "Missing/duplicate subject");
    const bindings = matches[0]!.bindings;
    exact_keys(subject.bindings, Object.keys(bindings));
    for (const name of Object.keys(bindings) as GeneralSlot[]) {
      const actual = subject.bindings[name]!;
      exact_keys(actual, ["slot_ref", "value"]);
      require_p1(actual.slot_ref === bindings[name]!.slot_ref && actual.value === bindings[name]!.value, "Slot ref/value differs from source");
    }
  }
  return expected;
}

/** M02 02-03. Instance materialization per the Projection requirements.
 * The external input forms below are the minimal self-consistent forms
 * derived from what the Projection layer itself declares: the instance
 * identity vocabulary of the generated instance stage (instance_id,
 * instance_version, capability_id, capability_contract_ref), the M01
 * instance variable catalog and its values, the GENERAL Slot projection
 * (identity, content hash, Operation/Interface subjects) as the binding
 * ground truth, and the RDS three-file list for the materialized output.
 * No field is read from the superseded Q.INSTANCE contract.
 *
 * Two output forms exist. Without standard_facts the materializer emits
 * the skeleton descriptor form above (the projection's own internal
 * description of the instance). When the caller additionally supplies
 * standard_facts — the facts the CAPABILITY_INSTANCE standard (V0123)
 * requires but this projection does not carry: the capability profile
 * reference, the P1 alignment facts, and the acceptance and naming
 * rule references — the materializer emits the V0123 standard form:
 * the profile's full required field set with its derived references,
 * the parameter_set and binding_set structures, and the four
 * sha256_canonical_json_v1 content hashes. Facts are explicit inputs
 * only: the materializer derives references and hashes from them,
 * validates them fail-closed, and never invents a fact the caller did
 * not supply.
 *
 * Parameter slot declarations are NOT caller-supplied facts (GEN-006
 * restoration, Owner ruling 2026-11-29): the parameter_set entries are
 * generated only from the Capability Profile's
 * instance_binding_declarations.parameter_slots, which this function
 * reads directly from the target repository's Spec profile
 * (spec/p1/<capability_id>/capability_profile.qcon.yaml, the V0191
 * root expression) and validates for provenance against the validated
 * declaration and the GENERAL Slot projection hash before use. The
 * per-variable override_mode of an entry is the instance's requested
 * mode, an explicit instance-level input
 * (instance_declaration.requested_override_modes); whether a requested
 * mode is within the declaration's allowed modes is NOT checked here —
 * the declaration carries no allowed-mode set in the current standard
 * form (V0105 requested_override_mode_must_be_declared has no lawful
 * set to check against yet), so that check remains unimplemented
 * rather than bypassed.
 */
export interface P1InstanceVariableDeclaration {
  readonly variable_id: string;
  readonly kind: string;
  readonly default: string;
}
export interface P1InstanceParameterSlotFact {
  readonly parameter_contract_ref: string;
  readonly value_type: string;
  readonly override_mode: string;
  readonly validation_rule_refs: readonly string[];
}
export interface P1InstanceStandardFacts {
  readonly profile_schema_ref: string;
  readonly naming_rule_ref: string;
  readonly capability_profile_ref: string;
  readonly acceptance_rule_refs: readonly string[];
  readonly domain_ref: string;
  readonly extraction_profile_ref: string;
  readonly binding_contract_ref: string;
}
export interface P1InstanceDeclaration {
  readonly instance_id: string;
  readonly instance_version: string;
  readonly capability_id: string;
  readonly capability_ref: string;
  readonly capability_version: string;
  readonly capability_contract_ref: string;
  readonly capability_contract_content_hash: string;
  readonly instance_variables: readonly P1InstanceVariableDeclaration[];
  readonly variables: Readonly<Record<string, string>>;
  readonly bindings: {
    readonly operation_refs: readonly string[];
    readonly interface_refs: readonly string[];
  };
  /** The instance's requested override mode per catalog variable
   * (explicit instance-level input; required for the standard form). */
  readonly requested_override_modes?: Readonly<Record<string, string>>;
  readonly standard_facts?: P1InstanceStandardFacts;
}
export interface P1TargetRepository {
  readonly repository_root: string;
  readonly instance_root?: string;
}
export interface P1InstanceVerificationReport {
  readonly instance_id: string;
  readonly instance_version: string;
  readonly capability_id: string;
  readonly capability_contract_ref: string;
  readonly capability_contract_content_hash: string;
  readonly form: "V0123_STANDARD" | "SKELETON_DESCRIPTOR";
  readonly instance_path: string;
  readonly files: readonly { readonly file_name: string; readonly sha256: string }[];
  readonly checks: Readonly<Record<string, true>>;
  readonly verified: true;
}

/** RDS V0153 paths.instances_files: the three static Instance files. */
const INSTANCE_FILE_NAMES = ["instance_profile.qcon.yaml", "instance_parameters.qconfig", "instance_bindings.qreg"] as const;
const PATH_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function blocked(message: string): never {
  throw new StableRuntimeError("P1_INSTANCE_GENERATION_BLOCKED", message);
}

function read_instance_declaration(value: unknown): P1InstanceDeclaration {
  require_p1(typeof value === "object" && value !== null && !Array.isArray(value), "instance_declaration must be an object");
  const record = value as Record<string, unknown>;
  const text = (key: string): string => {
    const field = record[key];
    require_p1(typeof field === "string" && field.length > 0, `instance_declaration.${key} must be a non-empty string`);
    return field as string;
  };
  // Scalar members are read before the exact-key check: an input whose
  // fields cannot be read at all must surface here, not as a key mismatch.
  const scalars = {
    instance_id: text("instance_id"),
    instance_version: text("instance_version"),
    capability_id: text("capability_id"),
    capability_ref: text("capability_ref"),
    capability_version: text("capability_version"),
    capability_contract_ref: text("capability_contract_ref"),
    capability_contract_content_hash: text("capability_contract_content_hash"),
  };
  const required_keys = ["instance_id", "instance_version", "capability_id", "capability_ref", "capability_version", "capability_contract_ref", "capability_contract_content_hash", "instance_variables", "variables", "bindings"];
  require_p1(required_keys.every(k => k in record) && Object.keys(record).every(k => required_keys.includes(k) || k === "standard_facts" || k === "requested_override_modes"),
    "instance_declaration must carry exactly the declared members (standard_facts and requested_override_modes are the only optional members)");
  const catalog = read_variable_catalog(record.instance_variables);
  const declaration: P1InstanceDeclaration = {
    ...scalars,
    instance_variables: catalog,
    variables: read_variable_values(record.variables),
    bindings: read_binding_refs(record.bindings),
    ...(record.requested_override_modes !== undefined ? { requested_override_modes: read_requested_override_modes(record.requested_override_modes) } : {}),
    ...(record.standard_facts !== undefined ? { standard_facts: read_standard_facts(record.standard_facts) } : {}),
  };
  require_p1(PATH_SEGMENT.test(declaration.instance_id) && PATH_SEGMENT.test(declaration.instance_version) && PATH_SEGMENT.test(declaration.capability_id),
    "Instance identity members must be exact single path segments");
  const catalog_ids = declaration.instance_variables.map(v => v.variable_id);
  require_p1(Object.keys(declaration.variables).sort().join("\n") === [...catalog_ids].sort().join("\n"),
    "Instance variables must correspond exactly to the declared variable catalog");
  for (const variable of declaration.instance_variables) {
    if (variable.kind === "STRING") {
      const field = declaration.variables[variable.variable_id];
      require_p1(typeof field === "string" && field.length > 0, `Instance variable ${variable.variable_id} must be a non-empty STRING value`);
    }
  }
  return declaration;
}

function read_variable_catalog(value: unknown): P1InstanceVariableDeclaration[] {
  require_p1(Array.isArray(value) && value.length > 0, "instance_declaration.instance_variables must be a non-empty declared catalog");
  const catalog: P1InstanceVariableDeclaration[] = [];
  const seen = new Set<string>();
  for (const entry of value as unknown[]) {
    require_p1(typeof entry === "object" && entry !== null && !Array.isArray(entry), "Instance variable catalog entries must be objects");
    const record = entry as Record<string, unknown>;
    exact_keys(record, ["variable_id", "kind", "default"]);
    const { variable_id, kind, default: fallback } = record;
    require_p1(typeof variable_id === "string" && variable_id.length > 0 && typeof kind === "string" && kind.length > 0 && typeof fallback === "string" && fallback.length > 0,
      "Instance variable catalog entries must declare variable_id, kind and default");
    require_p1(!seen.has(variable_id as string), "Instance variable catalog ids must be unique");
    seen.add(variable_id as string);
    catalog.push({ variable_id: variable_id as string, kind: kind as string, default: fallback as string });
  }
  return catalog;
}

function read_variable_values(value: unknown): Record<string, string> {
  require_p1(typeof value === "object" && value !== null && !Array.isArray(value), "instance_declaration.variables must be an object");
  const values: Record<string, string> = {};
  for (const [key, field] of Object.entries(value as Record<string, unknown>)) {
    require_p1(typeof field === "string", `Instance variable ${key} must carry a string value in this form`);
    values[key] = field as string;
  }
  return values;
}

function read_binding_refs(value: unknown): P1InstanceDeclaration["bindings"] {
  require_p1(typeof value === "object" && value !== null && !Array.isArray(value), "instance_declaration.bindings must be an object");
  const record = value as Record<string, unknown>;
  exact_keys(record, ["operation_refs", "interface_refs"]);
  const refs = (key: string): string[] => {
    const field = record[key];
    require_p1(Array.isArray(field) && field.every(v => typeof v === "string" && v.length > 0), `instance_declaration.bindings.${key} must be exact refs`);
    const list = field as string[];
    require_p1(new Set(list).size === list.length, `instance_declaration.bindings.${key} must be unique`);
    return [...list];
  };
  return { operation_refs: refs("operation_refs"), interface_refs: refs("interface_refs") };
}

const PARAMETER_VALUE_TYPES = ["STRING", "INTEGER", "NUMBER", "BOOLEAN", "OBJECT", "ARRAY", "EXACT_REF", "SECRET_REF"] as const;
const PARAMETER_OVERRIDE_MODES = ["FIXED", "DEFAULTABLE", "OVERRIDABLE"] as const;

function read_requested_override_modes(value: unknown): Record<string, string> {
  require_p1(typeof value === "object" && value !== null && !Array.isArray(value), "instance_declaration.requested_override_modes must be an object");
  const modes: Record<string, string> = {};
  for (const [key, field] of Object.entries(value as Record<string, unknown>)) {
    require_p1(typeof field === "string" && (PARAMETER_OVERRIDE_MODES as readonly string[]).includes(field),
      `instance_declaration.requested_override_modes.${key} must be one of the declared override modes`);
    modes[key] = field as string;
  }
  return modes;
}

function read_standard_facts(value: unknown): P1InstanceStandardFacts {
  require_p1(typeof value === "object" && value !== null && !Array.isArray(value), "instance_declaration.standard_facts must be an object");
  const record = value as Record<string, unknown>;
  exact_keys(record, ["profile_schema_ref", "naming_rule_ref", "capability_profile_ref", "acceptance_rule_refs", "domain_ref", "extraction_profile_ref", "binding_contract_ref"]);
  const exact = (key: string): string => {
    const field = record[key];
    require_p1(exact_ref(field), `instance_declaration.standard_facts.${key} must be an exact-versioned reference`);
    return field as string;
  };
  const acceptance = record.acceptance_rule_refs;
  require_p1(Array.isArray(acceptance) && acceptance.length > 0 && acceptance.every(r => exact_ref(r)) && new Set(acceptance).size === acceptance.length,
    "instance_declaration.standard_facts.acceptance_rule_refs must be unique exact-versioned references");
  const domain_ref = record.domain_ref;
  require_p1(typeof domain_ref === "string" && domain_ref.length > 0 && !/\s/.test(domain_ref) && !domain_ref.includes("@"),
    "instance_declaration.standard_facts.domain_ref must be a non-empty domain reference");
  return {
    profile_schema_ref: exact("profile_schema_ref"),
    naming_rule_ref: exact("naming_rule_ref"),
    capability_profile_ref: exact("capability_profile_ref"),
    acceptance_rule_refs: acceptance as string[],
    domain_ref: domain_ref as string,
    extraction_profile_ref: exact("extraction_profile_ref"),
    binding_contract_ref: exact("binding_contract_ref"),
  };
}

/** GEN-006 direct declaration path: read the Capability Profile's
 * instance_binding_declarations from the target repository's Spec
 * profile and derive the parameter slot facts from its
 * parameter_slots — the only lawful source for parameter_set entries.
 * Provenance is validated before any fact is used: the profile must
 * belong to the validated declaration's Capability (contract ref and
 * capability id), its GENERAL Slot projection hash must equal the
 * projection this call was given, every slot must answer a catalog
 * variable through the declaration's own instance_variable_bindings,
 * and every slot reference must carry the declaration's own derivation
 * form. The override_mode of each derived slot is the instance's
 * requested mode (explicit declaration input), never a declared fact.
 * Any failure is fail-closed: no slot fact is derived from any other
 * channel. */
function read_profile_parameter_slots(
  repository_root: string,
  declaration: P1InstanceDeclaration,
  projection_content_hash: string,
): Record<string, P1InstanceParameterSlotFact> {
  const catalog = declaration.instance_variables;
  const contract_ref = declaration.capability_contract_ref;
  const profile_path = join(repository_root, "spec", "p1", declaration.capability_id, "capability_profile.qcon.yaml");
  require_p1(existsSync(profile_path),
    `Capability Profile ${profile_path} is not present in the target repository; the GEN-006 declaration source (instance_binding_declarations) is unavailable, so no parameter slot facts can be derived`);
  let profile: Record<string, unknown>;
  try {
    profile = JSON.parse(readFileSync(profile_path, "utf8")) as Record<string, unknown>;
  } catch {
    blocked(`Capability Profile ${profile_path} cannot be parsed; the GEN-006 declaration source cannot be verified. ` +
      "BUILD_INSTANCE_PLAN, MATERIALIZE_INSTANCE and VERIFY_INSTANCE are not attempted; no verification_report is established.");
  }
  require_p1(profile!.contract_ref === contract_ref && profile!.capability_id === declaration.capability_id,
    "Capability Profile in the target repository does not belong to the declared Capability");
  const slot_projection = profile!.general_slot_projection as Record<string, unknown> | undefined;
  require_p1(typeof slot_projection === "object" && slot_projection !== null && slot_projection.capability_contract_content_hash === projection_content_hash,
    "Capability Profile GENERAL Slot projection hash differs from the projection supplied to this call; the declaration's provenance cannot be verified");
  const section = profile!.instance_binding_declarations;
  require_p1(typeof section === "object" && section !== null && !Array.isArray(section),
    "Capability Profile carries no instance_binding_declarations; the GEN-006 declaration source is absent");
  const section_record = section as Record<string, unknown>;
  for (const group of ["parameter_slots", "policy_refs", "provider_refs", "port_refs", "instance_variable_bindings"]) {
    require_p1(Array.isArray(section_record[group]), `instance_binding_declarations.${group} must be a declared group array`);
  }
  const variable_ref_of = (variable_id: string): string => `${contract_ref}#/instance_variability/instance_variables/${variable_id}`;
  const bindings = new Map<string, Record<string, unknown>>();
  for (const raw of section_record.instance_variable_bindings as unknown[]) {
    require_p1(typeof raw === "object" && raw !== null && !Array.isArray(raw), "instance_variable_bindings entries must be objects");
    const entry = raw as Record<string, unknown>;
    require_p1(typeof entry.instance_variable_ref === "string", "instance_variable_bindings entries must carry instance_variable_ref");
    require_p1(!bindings.has(entry.instance_variable_ref as string), `instance_variable_bindings declares ${entry.instance_variable_ref} more than once`);
    bindings.set(entry.instance_variable_ref as string, entry);
  }
  const catalog_refs = catalog.map(v => variable_ref_of(v.variable_id));
  require_p1(catalog_refs.every(ref => bindings.has(ref)) && bindings.size === catalog.length,
    "instance_variable_bindings must declare exactly the catalog variables of the declared Capability");
  const parameter_slot_variables = catalog.filter(v => bindings.get(variable_ref_of(v.variable_id))!.projection_group === "parameter_slots");
  const slot_entries = new Map<string, Record<string, unknown>>();
  for (const raw of section_record.parameter_slots as unknown[]) {
    require_p1(typeof raw === "object" && raw !== null && !Array.isArray(raw), "parameter_slots entries must be objects");
    const entry = raw as Record<string, unknown>;
    require_p1(typeof entry.parameter_id === "string" && !slot_entries.has(entry.parameter_id as string),
      "parameter_slots entries must carry a unique parameter_id");
    slot_entries.set(entry.parameter_id as string, entry);
  }
  require_p1(slot_entries.size === parameter_slot_variables.length && parameter_slot_variables.every(v => slot_entries.has(v.variable_id)),
    "instance_binding_declarations.parameter_slots must declare exactly one slot per parameter variable of the catalog");
  const requested = declaration.requested_override_modes ?? {};
  const derived: Record<string, P1InstanceParameterSlotFact> = {};
  for (const variable of parameter_slot_variables) {
    const entry = slot_entries.get(variable.variable_id)!;
    require_p1(entry.instance_variable_ref === variable_ref_of(variable.variable_id),
      `parameter slot ${variable.variable_id}.instance_variable_ref differs from the declared catalog reference`);
    require_p1(entry.parameter_contract_ref === `${contract_ref}#/instance_binding_declarations/parameter_slots/${variable.variable_id}`,
      `parameter slot ${variable.variable_id}.parameter_contract_ref differs from the declaration's own derivation`);
    require_p1((PARAMETER_VALUE_TYPES as readonly string[]).includes(entry.value_type as string),
      `parameter slot ${variable.variable_id}.value_type must be one of the declared value types`);
    const validation = entry.validation_rule_refs;
    require_p1(Array.isArray(validation) && validation.every(r => exact_ref(r)) && new Set(validation).size === validation.length,
      `parameter slot ${variable.variable_id}.validation_rule_refs must be unique exact-versioned references`);
    require_p1(typeof entry.required === "boolean" && typeof entry.secret_allowed === "boolean",
      `parameter slot ${variable.variable_id} must declare required and secret_allowed`);
    const override_mode = requested[variable.variable_id];
    require_p1(typeof override_mode === "string",
      `instance_declaration.requested_override_modes must state the requested override mode for parameter ${variable.variable_id}`);
    derived[variable.variable_id] = {
      parameter_contract_ref: entry.parameter_contract_ref as string,
      value_type: entry.value_type as string,
      override_mode: override_mode as string,
      validation_rule_refs: validation as string[],
    };
  }
  return derived;
}

function read_target_repository(value: unknown): P1TargetRepository {
  require_p1(typeof value === "object" && value !== null && !Array.isArray(value), "target_repository must be an object");
  const record = value as Record<string, unknown>;
  const root = record.repository_root;
  require_p1(typeof root === "string" && root.length > 0, "target_repository.repository_root must be a non-empty string");
  require_p1(Object.keys(record).every(k => k === "repository_root" || k === "instance_root"), "target_repository carries undeclared members");
  if (record.instance_root !== undefined) require_p1(typeof record.instance_root === "string" && record.instance_root.length > 0, "target_repository.instance_root must be a non-empty string");
  return record.instance_root === undefined
    ? { repository_root: record.repository_root as string }
    : { repository_root: record.repository_root as string, instance_root: record.instance_root as string };
}

/** V0123 standard form bodies. Derivations follow the standard's
 * identity.derivations expressions literally; the four content hashes
 * follow hash_model sha256_canonical_json_v1 (profile hash excludes
 * profile_content_hash and instance_content_hash; each set hash
 * excludes its own hash field; the instance hash covers the aggregate
 * manifest of the three files' content hashes, entries sorted by
 * canonical_relative_path). The parameter_set_id / binding_set_id
 * derivation is not specified by the standard; the mechanism uses
 * <instance_id>.parameter_set / <instance_id>.binding_set. */
function build_standard_instance_bodies(
  declaration: P1InstanceDeclaration,
  general_slots: P1CapabilityGeneralSlotProjection,
  facts: P1InstanceStandardFacts,
  parameter_slots: Readonly<Record<string, P1InstanceParameterSlotFact>>,
  bound: (name: GeneralSlot) => string,
): Record<(typeof INSTANCE_FILE_NAMES)[number], unknown> {
  const upper = (text: string): string => text.toUpperCase();
  const instance_ref = `Q.CAPABILITY_INSTANCE.${upper(declaration.capability_id)}.${upper(declaration.instance_id)}@${declaration.instance_version}`;
  const parameter_set_ref = `${instance_ref}#parameter_set`;
  const binding_set_ref = `${instance_ref}#binding_set`;
  const schema_base = facts.profile_schema_ref.split("#")[0]!;
  const omit = (body: Record<string, unknown>, fields: readonly string[]): Record<string, unknown> =>
    Object.fromEntries(Object.entries(body).filter(([k]) => !fields.includes(k)));

  const parameter_entries = declaration.instance_variables
    .filter(variable => variable.variable_id in parameter_slots)
    .map(variable => {
    const slot = parameter_slots[variable.variable_id]!;
    return {
      parameter_id: variable.variable_id,
      instance_variable_ref: `${declaration.capability_contract_ref}#/instance_variability/instance_variables/${variable.variable_id}`,
      parameter_contract_ref: slot.parameter_contract_ref,
      value_type: slot.value_type,
      value_or_secret_ref: declaration.variables[variable.variable_id]!,
      override_mode: slot.override_mode,
      validation_rule_refs: [...slot.validation_rule_refs],
    };
  });
  const parameters_body: Record<string, unknown> = {
    parameter_set_id: `${declaration.instance_id}.parameter_set`,
    parameter_set_version: declaration.instance_version,
    owner_instance_ref: instance_ref,
    schema_ref: `${schema_base}#/parameter_set`,
    parameter_entries,
  };
  const parameter_set_content_hash = canonical_content_hash_v1(omit(parameters_body, ["parameter_set_content_hash"]));
  parameters_body.parameter_set_content_hash = parameter_set_content_hash;

  const interface_operation = new Map<string, string>();
  for (const subject of general_slots.subjects) {
    if (subject.source_export_group === "interface_identity") {
      interface_operation.set(subject.source_subject_ref, subject.bindings.operation_ref!.value);
    }
  }
  const binding_entries: Record<string, unknown>[] = [{
    binding_id: "capability",
    binding_kind: "capability_instance",
    instance_variable_ref: null,
    source_ref: instance_ref,
    target_ref: declaration.capability_contract_ref,
    binding_contract_ref: facts.binding_contract_ref,
    status: "active",
    policy_refs: [],
  }];
  for (const operation_ref of declaration.bindings.operation_refs) {
    binding_entries.push({
      binding_id: `operation.${operation_ref.split("#/operations/")[1] ?? operation_ref}`,
      binding_kind: "operation",
      instance_variable_ref: null,
      source_ref: declaration.capability_contract_ref,
      target_ref: operation_ref,
      binding_contract_ref: facts.binding_contract_ref,
      status: "active",
      policy_refs: [],
    });
  }
  for (const interface_ref of declaration.bindings.interface_refs) {
    binding_entries.push({
      binding_id: `interface.${interface_ref.split("#/interfaces/")[1] ?? interface_ref}`,
      binding_kind: "interface",
      instance_variable_ref: null,
      source_ref: interface_operation.get(interface_ref) ?? declaration.capability_contract_ref,
      target_ref: interface_ref,
      binding_contract_ref: facts.binding_contract_ref,
      status: "active",
      policy_refs: [],
    });
  }
  const bindings_body: Record<string, unknown> = {
    binding_set_id: `${declaration.instance_id}.binding_set`,
    binding_set_version: declaration.instance_version,
    owner_instance_ref: instance_ref,
    schema_ref: `${schema_base}#/binding_set`,
    binding_entries,
  };
  const binding_set_content_hash = canonical_content_hash_v1(omit(bindings_body, ["binding_set_content_hash"]));
  bindings_body.binding_set_content_hash = binding_set_content_hash;

  const profile_body: Record<string, unknown> = {
    instance_id: declaration.instance_id,
    canonical_name: declaration.instance_id,
    stable_code: upper(declaration.instance_id),
    instance_version: declaration.instance_version,
    instance_ref,
    instance_status: "draft",
    capability_id: declaration.capability_id,
    capability_ref: declaration.capability_ref,
    capability_contract_ref: declaration.capability_contract_ref,
    capability_contract_content_hash: declaration.capability_contract_content_hash,
    capability_profile_ref: facts.capability_profile_ref,
    stage_contract_ref: bound("stage_contract_ref"),
    profile_schema_ref: facts.profile_schema_ref,
    parameter_set_ref,
    binding_set_ref,
    extension_refs: [],
    acceptance_rule_refs: [...facts.acceptance_rule_refs],
    naming_rule_ref: facts.naming_rule_ref,
    p1_alignment: {
      domain_ref: facts.domain_ref,
      runtime_contract_ref: bound("runtime_contract_ref"),
      extraction_profile_ref: facts.extraction_profile_ref,
    },
    selected_operation_refs: [...declaration.bindings.operation_refs],
    selected_interface_refs: [...declaration.bindings.interface_refs],
    parameter_set_content_hash,
    binding_set_content_hash,
  };
  const profile_content_hash = canonical_content_hash_v1(omit(profile_body, ["profile_content_hash", "instance_content_hash"]));
  profile_body.profile_content_hash = profile_content_hash;
  const manifest = [
    { canonical_relative_path: "instance_bindings.qreg", verified_file_hash: binding_set_content_hash },
    { canonical_relative_path: "instance_parameters.qconfig", verified_file_hash: parameter_set_content_hash },
    { canonical_relative_path: "instance_profile.qcon.yaml", verified_file_hash: profile_content_hash },
  ].sort((a, b) => a.canonical_relative_path < b.canonical_relative_path ? -1 : 1);
  profile_body.instance_content_hash = canonical_content_hash_v1(manifest);

  return {
    "instance_profile.qcon.yaml": profile_body,
    "instance_parameters.qconfig": parameters_body,
    "instance_bindings.qreg": bindings_body,
  };
}

export function generate_p1_capability_instance(
  general_slots: P1CapabilityGeneralSlotProjection,
  instance_declaration: unknown,
  target_repository: unknown,
): P1InstanceVerificationReport {
  revalidate_general_slots(general_slots);
  require_p1(instance_declaration !== undefined && instance_declaration !== null,
    "Explicit instance_declaration is required", "P1_INSTANCE_INPUT_MISSING");
  require_p1(target_repository !== undefined && target_repository !== null,
    "Explicit target_repository is required", "P1_INSTANCE_INPUT_MISSING");

  // VALIDATE_INPUTS: read the explicit external inputs, then verify the
  // Capability/Operation/Interface correspondence against the projection.
  // Inputs that cannot even be read cannot be verified: fail closed.
  let declaration: P1InstanceDeclaration;
  let repository: P1TargetRepository;
  try {
    declaration = read_instance_declaration(instance_declaration);
    repository = read_target_repository(target_repository);
  } catch (error) {
    if (error instanceof StableRuntimeError) throw error;
    blocked("BLOCKED at VALIDATE_INPUTS: the explicit instance_declaration or target_repository cannot be read, so " +
      "Instance identity, Capability/hash matching, parameter/binding declarations and repository authorization cannot be verified. " +
      "BUILD_INSTANCE_PLAN, MATERIALIZE_INSTANCE and VERIFY_INSTANCE are not attempted; no verification_report is established.");
  }
  const capability_subject = general_slots.subjects.find(s => s.source_export_group === "capability_identity");
  require_p1(capability_subject !== undefined, "Projection carries no Capability subject");
  const bound = (name: GeneralSlot): string => capability_subject!.bindings[name]!.value;
  require_p1(declaration!.capability_id === bound("capability_id") && declaration!.capability_ref === bound("capability_ref") &&
    declaration!.capability_version === bound("capability_version") && declaration!.capability_contract_ref === bound("capability_contract_ref"),
    "Instance declaration Capability identity differs from the GENERAL Slot projection");
  require_p1(declaration!.capability_contract_content_hash === general_slots.capability_contract_content_hash,
    "Instance declaration Capability content hash differs from the GENERAL Slot projection");
  const subject_refs = (group: keyof typeof P1_SOURCE_GROUPS): string[] =>
    general_slots.subjects.filter(s => s.source_export_group === group).map(s => s.source_subject_ref);
  const same_refs = (a: readonly string[], b: readonly string[]): boolean =>
    a.length === b.length && [...a].sort().join("\n") === [...b].sort().join("\n");
  require_p1(same_refs(declaration!.bindings.operation_refs, subject_refs("operation_identity")) &&
    same_refs(declaration!.bindings.interface_refs, subject_refs("interface_identity")),
    "Instance binding refs differ from the projected Operation/Interface subjects");
  // VALIDATE_INPUTS: never accept a self-supplied variable catalog just
  // because its values agree. Read the declared catalog from the original.
  const original_catalog=read_source_fact(general_slots.source,
    declaration!.capability_contract_ref+"#/instance_variability/instance_variables");
  const declared_catalog=Array.isArray(original_catalog)?original_catalog:
    original_catalog!==null&&typeof original_catalog==="object"?Object.values(original_catalog):null;
  require_p1(declared_catalog!==null&&canonical_json_v1(declared_catalog)===canonical_json_v1(declaration!.instance_variables),
    "Instance variable catalog differs from exact Owner original");
  const repository_root = resolve(repository!.repository_root);
  require_p1(existsSync(repository_root) && statSync(repository_root).isDirectory(), "Target repository root is not an existing directory");
  const instance_path = `instances/${declaration!.capability_id}/${declaration!.instance_id}/${declaration!.instance_version}`;
  const instance_dir = join(repository_root, instance_path);
  if (repository!.instance_root !== undefined) {
    require_p1(resolve(repository!.instance_root) === instance_dir, "target_repository.instance_root differs from the exact Instance path");
  }

  // BUILD_INSTANCE_PLAN: the Instance identity, parameters, bindings and
  // the three static files with their content hashes, from the validated
  // inputs only. File bodies follow the Spec JSON form of the skeleton's
  // own qcon/qconfig/qreg files. With standard_facts supplied the bodies
  // take the V0123 standard form; without them, the skeleton descriptor
  // form.
  const facts = declaration!.standard_facts;
  // GEN-006: for the standard form, the parameter slot facts are
  // derived here from the Capability Profile's binding declarations in
  // the target repository — never from caller-supplied facts.
  const derived_slots = facts === undefined
    ? undefined
    : read_profile_parameter_slots(repository_root, declaration!, general_slots.capability_contract_content_hash);
  let bodies: Record<(typeof INSTANCE_FILE_NAMES)[number], unknown>;
  if (facts === undefined) {
    const profile = {
      instance_id: declaration!.instance_id,
      instance_version: declaration!.instance_version,
      capability_id: declaration!.capability_id,
      capability_ref: declaration!.capability_ref,
      capability_version: declaration!.capability_version,
      capability_contract_ref: declaration!.capability_contract_ref,
      capability_contract_content_hash: declaration!.capability_contract_content_hash,
      instance_variability: { mode: "DECLARED", instance_variables: declaration!.instance_variables },
      realization_ref: instance_path,
    };
    const parameters = {
      capability_contract_ref: declaration!.capability_contract_ref,
      instance_id: declaration!.instance_id,
      instance_version: declaration!.instance_version,
      parameters: Object.fromEntries(declaration!.instance_variables.map(v => [v.variable_id, declaration!.variables[v.variable_id]!])),
    };
    const bindings = {
      capability_contract_ref: declaration!.capability_contract_ref,
      instance_id: declaration!.instance_id,
      instance_version: declaration!.instance_version,
      operations: subject_refs("operation_identity"),
      interfaces: subject_refs("interface_identity"),
      general_slots: {
        capability_contract_content_hash: general_slots.capability_contract_content_hash,
        subjects: general_slots.subjects,
      },
    };
    bodies = {
      "instance_profile.qcon.yaml": profile,
      "instance_parameters.qconfig": parameters,
      "instance_bindings.qreg": bindings,
    };
  } else {
    bodies = build_standard_instance_bodies(declaration!, general_slots, facts, derived_slots!, bound);
  }
  const plan = INSTANCE_FILE_NAMES.map(file_name => {
    const content = `${JSON.stringify(bodies[file_name], null, 2)}\n`;
    return { file_name, content, sha256: content_hash(content) };
  });

  // MATERIALIZE_INSTANCE: write exactly the planned bytes at the exact path.
  try {
    mkdirSync(instance_dir, { recursive: true });
    for (const file of plan) writeFileSync(join(instance_dir, file.file_name), file.content, "utf8");
  } catch (error) {
    blocked(`MATERIALIZE_INSTANCE failed: ${error instanceof Error ? error.message : String(error)}. ` +
      "VERIFY_INSTANCE is not attempted; no verification_report is established.");
  }

  // VERIFY_INSTANCE: read the files back, verify hashes and values, and
  // only then return the verification_report. No second Runtime is
  // created and nothing is activated: materialization is static files.
  for (const file of plan) {
    const readback = readFileSync(join(instance_dir, file.file_name), "utf8");
    require_p1(readback === file.content && content_hash(readback) === file.sha256,
      `Materialized ${file.file_name} differs from the Instance plan on readback`);
  }
  const readback_parameters = JSON.parse(readFileSync(join(instance_dir, "instance_parameters.qconfig"), "utf8")) as any;
  const readback_profile = JSON.parse(readFileSync(join(instance_dir, "instance_profile.qcon.yaml"), "utf8")) as any;
  const readback_bindings = JSON.parse(readFileSync(join(instance_dir, "instance_bindings.qreg"), "utf8")) as any;
  if (facts === undefined) {
    const planned_parameters = bodies["instance_parameters.qconfig"] as typeof readback_parameters;
    require_p1(JSON.stringify(readback_parameters.parameters) === JSON.stringify(planned_parameters.parameters),
      "Materialized Instance parameters differ from the declared values on readback");
    require_p1(readback_profile.instance_id === declaration!.instance_id && readback_profile.instance_version === declaration!.instance_version &&
      readback_profile.capability_contract_ref === declaration!.capability_contract_ref &&
      readback_profile.capability_contract_content_hash === declaration!.capability_contract_content_hash,
      "Materialized Instance profile differs from the declared identity on readback");
    require_p1(JSON.stringify(readback_bindings.general_slots.subjects) === JSON.stringify(general_slots.subjects),
      "Materialized Instance bindings differ from the GENERAL Slot projection on readback");
  } else {
    // Standard form: recompute every derivation and content hash from
    // the read-back semantic objects; any drift fails closed.
    const planned = bodies["instance_profile.qcon.yaml"] as Record<string, unknown>;
    const omit_fields = (body: Record<string, unknown>, fields: readonly string[]): Record<string, unknown> =>
      Object.fromEntries(Object.entries(body).filter(([k]) => !fields.includes(k)));
    require_p1(readback_profile.instance_ref === planned.instance_ref && readback_profile.canonical_name === declaration!.instance_id &&
      readback_profile.stable_code === declaration!.instance_id.toUpperCase() && readback_profile.instance_status === "draft" &&
      readback_profile.parameter_set_ref === `${planned.instance_ref}#parameter_set` && readback_profile.binding_set_ref === `${planned.instance_ref}#binding_set`,
      "Materialized standard-form profile derivations differ on readback");
    require_p1(readback_parameters.owner_instance_ref === planned.instance_ref && readback_bindings.owner_instance_ref === planned.instance_ref &&
      readback_parameters.parameter_set_version === declaration!.instance_version && readback_bindings.binding_set_version === declaration!.instance_version,
      "Materialized standard-form set ownership/version differs on readback");
    const parameter_entries = readback_parameters.parameter_entries as { parameter_id: string; value_or_secret_ref: string }[];
    const parameter_variables = declaration!.instance_variables.filter(v => derived_slots !== undefined && v.variable_id in derived_slots);
    require_p1(parameter_entries.length === parameter_variables.length &&
      parameter_variables.every(v => parameter_entries.filter(e => e.parameter_id === v.variable_id).length === 1 &&
        parameter_entries.find(e => e.parameter_id === v.variable_id)!.value_or_secret_ref === declaration!.variables[v.variable_id]),
      "Materialized standard-form parameter entries differ from the declared catalog and values on readback");
    const binding_entries = readback_bindings.binding_entries as { binding_kind: string; target_ref: string }[];
    const targets_of = (kind: string): string[] => binding_entries.filter(e => e.binding_kind === kind).map(e => e.target_ref).sort();
    require_p1(JSON.stringify(targets_of("operation")) === JSON.stringify([...declaration!.bindings.operation_refs].sort()) &&
      JSON.stringify(targets_of("interface")) === JSON.stringify([...declaration!.bindings.interface_refs].sort()),
      "Materialized standard-form binding entries differ from the projected subjects on readback");
    require_p1(canonical_content_hash_v1(omit_fields(readback_parameters, ["parameter_set_content_hash"])) === readback_parameters.parameter_set_content_hash &&
      canonical_content_hash_v1(omit_fields(readback_bindings, ["binding_set_content_hash"])) === readback_bindings.binding_set_content_hash &&
      canonical_content_hash_v1(omit_fields(readback_profile, ["profile_content_hash", "instance_content_hash"])) === readback_profile.profile_content_hash &&
      canonical_content_hash_v1([
        { canonical_relative_path: "instance_bindings.qreg", verified_file_hash: readback_bindings.binding_set_content_hash },
        { canonical_relative_path: "instance_parameters.qconfig", verified_file_hash: readback_parameters.parameter_set_content_hash },
        { canonical_relative_path: "instance_profile.qcon.yaml", verified_file_hash: readback_profile.profile_content_hash },
      ]) === readback_profile.instance_content_hash,
      "Materialized standard-form content hashes do not recompute on readback");
  }

  return deep_freeze({
    instance_id: declaration!.instance_id,
    instance_version: declaration!.instance_version,
    capability_id: declaration!.capability_id,
    capability_contract_ref: declaration!.capability_contract_ref,
    capability_contract_content_hash: declaration!.capability_contract_content_hash,
    form: facts === undefined ? "SKELETON_DESCRIPTOR" as const : "V0123_STANDARD" as const,
    instance_path,
    files: plan.map(({ file_name, sha256 }) => ({ file_name, sha256 })),
    checks: {
      general_slots_exact: true,
      capability_operation_interface_refs_match: true,
      instance_identity_explicit: true,
      instance_capability_ref_and_hash_match: true,
      parameter_inputs_declared: true,
      binding_inputs_declared: true,
      target_repository_authorized: true,
      instance_path_and_files_exact: true,
      plan_and_content_hashes_valid: true,
      materialization_readback_verified: true,
      no_second_runtime_or_activation: true,
      invalid_input_fails_closed: true,
    },
    verified: true,
  });
}

// Existing owner_source implementation, consolidated into the V0197 declared framework file.
export interface OwnerEndpoint {
  readonly slot_ref: string;
  readonly direction: "INPUT" | "OUTPUT";
  readonly value_type: string;
}
export interface OwnerInterfaceBinding {
  readonly interface_ref: string;
  readonly operation_ref: string;
  readonly request_contract_ref: string;
  readonly response_contract_ref: string;
  readonly stable_error_contract_ref: string;
  readonly outcome_contract_ref: string;
}
export interface OwnerArtifactBinding {
  readonly artifact_ref: string;
  readonly content_hash: string;
  readonly provider_neutral_locator_binding: string;
  readonly entry_symbol_ref: string;
}
export interface ReceivingDependency {
  readonly exact_receiving_operation_ref: string;
  readonly exact_local_dependency_ref: string;
  readonly provider_capability_contract_ref: string;
  readonly exact_provider_interface_ref: string;
  readonly receiving_slot_ref: string;
  readonly operation_use_ref: string;
  readonly p1_dependency_interface_ref: string;
}
interface ReceivingDeclaration {
  readonly receiving_domain_ref: string;
  readonly owner_ref: string;
  readonly endpoints: readonly OwnerEndpoint[];
  readonly dependencies: readonly ReceivingDependency[];
  readonly mount_policy: Readonly<{
    allowed_provider_capability_refs: readonly string[];
    rollback_allowed: boolean;
  }>;
}
export interface ReceivingOwner extends ReceivingDeclaration {
  readonly exact_owner_capability_ref: string;
}
const receiving = new WeakMap<ReceivingOwner, P1SourceSnapshot>();

export function object_value(value: unknown): Record<string, unknown> {
  require_p1(typeof value === "object" && value !== null && !Array.isArray(value), "Owner declaration must be a record");
  return value as Record<string, unknown>;
}
export function owner_endpoints(value: unknown, direction: OwnerEndpoint["direction"]): readonly OwnerEndpoint[] {
  require_p1(Array.isArray(value) && value.length > 0, "Owner must declare endpoints");
  const refs = new Set<string>();
  return value.map(value => {
    const row = object_value(value);
    exact_keys(row, ["slot_ref", "direction", "value_type"]);
    require_p1(exact_ref(row.slot_ref) && !refs.has(row.slot_ref) && row.direction === direction
      && typeof row.value_type === "string" && row.value_type.length > 0, "Invalid Owner endpoint");
    refs.add(row.slot_ref);
    return { slot_ref: row.slot_ref, direction, value_type: row.value_type };
  });
}

/** Build the local view from an exact fragment of the receiving Capability's original Owner bytes. */
export function resolve_receiving_owner(source: P1SourceSnapshot, declaration_ref: string): ReceivingOwner {
  const declaration = object_value(read_source_fact(source, declaration_ref));
  exact_keys(declaration, ["receiving_domain_ref", "owner_ref", "endpoints", "dependencies", "mount_policy"]);
  require_p1(exact_ref(declaration.receiving_domain_ref) && exact_ref(declaration.owner_ref), "Exact receiving Domain and Owner required");
  const endpoints = owner_endpoints(declaration.endpoints, "INPUT");
  const mount_policy = object_value(declaration.mount_policy);
  exact_keys(mount_policy, ["allowed_provider_capability_refs", "rollback_allowed"]);
  require_p1(Array.isArray(mount_policy.allowed_provider_capability_refs)
    && mount_policy.allowed_provider_capability_refs.every(exact_ref)
    && new Set(mount_policy.allowed_provider_capability_refs).size === mount_policy.allowed_provider_capability_refs.length
    && typeof mount_policy.rollback_allowed === "boolean", "Exact receiving Owner mount policy required");
  require_p1(Array.isArray(declaration.dependencies), "Receiving P1 dependency declarations required");
  const keys = new Set<string>();
  const dependencies = declaration.dependencies.map(value => {
    const row = object_value(value);
    exact_keys(row, ["exact_receiving_operation_ref", "exact_local_dependency_ref", "provider_capability_contract_ref",
      "exact_provider_interface_ref", "receiving_slot_ref", "operation_use_ref", "p1_dependency_interface_ref"]);
    require_p1(Object.values(row).every(exact_ref), "Receiving P1 dependency identities must be exact");
    require_p1(typeof row.exact_local_dependency_ref === "string"
      && row.exact_local_dependency_ref.startsWith(source.view.capability_identity.capability_contract_ref + "#/")
      && !keys.has(row.exact_local_dependency_ref), "Receiving dependency must be source-owned and unique");
    require_p1(source.view.operations.some(op => op.operation_identity.operation_ref === row.exact_receiving_operation_ref
      && op.semantic_members.includes(row.exact_local_dependency_ref as string)
      && op.semantic_members.includes(row.operation_use_ref as string))
      && row.p1_dependency_interface_ref === P1_CONTRACT_REF + "#/interfaces/dependency_invoke"
      && endpoints.some(endpoint => endpoint.slot_ref === row.receiving_slot_ref), "Dependency must be declared by the receiving Operation and endpoint");
    const dependency = object_value(read_source_fact(source, row.exact_local_dependency_ref));
    require_p1(typeof row.operation_use_ref === "string", "Exact receiving P1 Operation-use ref required");
    const operation_use = object_value(read_source_fact(source, row.operation_use_ref));
    require_p1(dependency.operation_ref === row.exact_receiving_operation_ref
      && dependency.provider_capability_contract_ref === row.provider_capability_contract_ref
      && dependency.provider_interface_ref === row.exact_provider_interface_ref
      && operation_use.operation_ref === row.exact_receiving_operation_ref
      && operation_use.local_dependency_ref === row.exact_local_dependency_ref,
    "Receiving P1 dependency and Operation-use originals must match the declared binding");
    keys.add(row.exact_local_dependency_ref);
    return row as unknown as ReceivingDependency;
  });
  const result = deep_freeze({
    receiving_domain_ref: declaration.receiving_domain_ref, owner_ref: declaration.owner_ref, endpoints,
    dependencies, exact_owner_capability_ref: source.view.capability_identity.capability_ref,
    mount_policy: { allowed_provider_capability_refs: mount_policy.allowed_provider_capability_refs as string[],
      rollback_allowed: mount_policy.rollback_allowed },
  });
  receiving.set(result, source);
  return result;
}
export function assert_receiving_owner(owner: ReceivingOwner): void {
  require_p1(receiving.has(owner), "Exact receiving P1 Owner declaration has not been verified");
}

export function assert_receiving_operation_source(owner: ReceivingOwner, source: P1SourceSnapshot): void {
  const declared = receiving.get(owner);
  require_p1(declared && declared.capability_contract_content_hash === source.capability_contract_content_hash
    && declared.view.capability_identity.capability_contract_ref === source.view.capability_identity.capability_contract_ref,
  "Receiving Operation must be registered from the exact P1 Owner original");
}

// Existing static_reference_registry implementation, consolidated into the V0197 declared framework file.
export interface StaticReference {
  readonly object_ref: string;
  readonly object_contract: string;
  readonly registry_rule: string;
  readonly content_hash: string;
}
type StaticError = {readonly outcome_type: "stable_error"; readonly stable_error: StableRuntimeErrorShape};
function failure(error: unknown): StaticError {
  return deep_freeze({outcome_type:"stable_error",stable_error:normalize_runtime_error(error,"P1_STATIC_REGISTRY_FAILED")});
}
/** A static reference map. No callback, Handler, Runtime or publisher is stored. */
export class BusinessStaticRegistry {
  readonly #refs = new Map<string, StaticReference>();
  register_business_object(reference: StaticReference): {readonly outcome_type:"registration_receipt";readonly registration_receipt:StaticReference} | StaticError {
    try {
      exact_keys(reference,["object_ref","object_contract","registry_rule","content_hash"]);
      exact_refs([reference.object_ref]); exact_refs([reference.object_contract]); exact_refs([reference.registry_rule]);
      require_p1(/^sha256:[a-f0-9]{64}$/.test(reference.content_hash),"Static object hash required");
      const existing=this.#refs.get(reference.object_ref);
      require_p1(!existing || (existing.content_hash===reference.content_hash && existing.object_contract===reference.object_contract && existing.registry_rule===reference.registry_rule),"Conflicting static reference registration");
      const stored=existing ?? deep_freeze({...reference}); this.#refs.set(stored.object_ref,stored);
      return deep_freeze({outcome_type:"registration_receipt",registration_receipt:stored});
    } catch(error) { return failure(error); }
  }
  resolve_business_object(resolution_key: string): {readonly outcome_type:"exact_resolution";readonly exact_resolution:StaticReference} | StaticError {
    try {
      exact_refs([resolution_key]);
      const exact_resolution=this.#refs.get(resolution_key);require_p1(exact_resolution,"Static reference unresolved");
      return deep_freeze({outcome_type:"exact_resolution",exact_resolution});
    } catch(error) { return failure(error); }
  }
  lookup_business_object(lookup_query: string): {readonly outcome_type:"lookup_result";readonly lookup_result:readonly StaticReference[]} | StaticError {
    try {
      exact_refs([lookup_query]);const found=this.#refs.get(lookup_query);
      return deep_freeze({outcome_type:"lookup_result",lookup_result:found?[found]:[]});
    } catch(error) { return failure(error); }
  }
}
export const business_static_registry=new BusinessStaticRegistry();
export const register_business_object=business_static_registry.register_business_object.bind(business_static_registry);
export const resolve_business_object=business_static_registry.resolve_business_object.bind(business_static_registry);
export const lookup_business_object=business_static_registry.lookup_business_object.bind(business_static_registry);

// Existing static_extraction_handoff implementation, consolidated into the V0197 declared framework file.
/** Static projections only. Returned file plans are not written or executed by P1.
 *
 * Duty restoration (Owner ruling 2026-11-29, faithfulness repair): the
 * extraction profile reference is NOT a source-declaration input. It is
 * minted by the Framework when the profile is resolved (step 1), from
 * the source Capability's own contract reference, carried by the
 * ExtractionProfile, declared in the step-4 projection (the qreg
 * extraction_profile_registration field) and returned by step 5 as
 * registered_extraction_profile_ref — its standard-defined place as a
 * registration output. Likewise the registry rule
 * is a parameter of the Framework's own registration act (the static
 * extraction registry rule, P1-REG-101), supplied by the Framework at
 * step 5, never by the Capability-side declaration. Neither fact may be
 * demanded from the source owner as a pre-registration input.
 */









export interface DependencyDeclaration {
  readonly dependency_ref: string;
  readonly category: string;
  readonly dependencies: readonly string[];
}
export interface SourceLeaf {
  readonly path: string;
  readonly bytes: string;
  readonly content_hash: string;
  readonly operation_ref: string;
  readonly role: string;
  readonly target_slot_refs: readonly string[];
}
export interface ExtractionDeclaration {
  readonly public_entry_ref: string | null;
  readonly metadata_ref: string | null;
  readonly public_contract_refs: readonly string[];
  readonly public_type_refs: readonly string[];
  readonly stable_error_refs: readonly string[];
  readonly outcome_contracts: unknown;
  readonly public_operation_refs: readonly string[];
  readonly public_interface_refs: readonly string[];
  readonly dependency_categories: readonly string[];
  readonly declared_dependencies: readonly DependencyDeclaration[];
  readonly source_leaves: readonly SourceLeaf[];
  readonly declared_operation_roles: Readonly<Record<string, readonly string[]>>;
  readonly compatibility_policy: unknown;
  readonly public_boundary_policy: unknown;
}
export interface ExtractionProfile {
  readonly source: P1SourceSnapshot;
  readonly declaration: ExtractionDeclaration;
  /** Framework-minted at profile resolution from the source contract
   * reference; declared by the step-4 projection and registered by
   * step 5. Never a declaration input. */
  readonly extraction_profile_ref: string;
}
/** The Framework's own registry rule for static-extraction
 * registration: V0191 P1-REG-101,
 * whose checks govern this registration act. A Framework parameter,
 * supplied at step 5 — not a Capability-side declaration input. */
export const STATIC_EXTRACTION_REGISTRY_RULE_REF = `${P1_CONTRACT_REF}#/contract_rule_set/rules/P1-REG-101`;
const profiles = new WeakSet<object>();
export function resolve_extraction_profile(source: P1SourceSnapshot): ExtractionProfile {
  assert_source(source);
  project_p1_capability_general_slots({ source, capability_identity: source.view.capability_identity,
    operation_identity: source.view.operations.map(op => op.operation_identity),
    interface_identity: source.view.interfaces.map(iface => iface.interface_identity) });
  const declaration = source.view.extraction;
  require_p1(declaration, "Source extraction declaration required");
  require_p1(source.view.capability_identity.runtime_contract_ref === P0_CONTRACT_REF, "Extraction requires existing P0");
  // The profile reference is minted here, by the Framework, from the
  // exact source identity — it is a product of this resolution, not an
  // input the source declaration carries.
  const extraction_profile_ref = `${source.view.capability_identity.capability_contract_ref}#/extraction_profile`;
  exact_refs([extraction_profile_ref]);
  exact_keys(declaration, ["public_entry_ref", "metadata_ref", "public_operation_refs", "public_interface_refs",
    "public_contract_refs", "public_type_refs", "stable_error_refs", "outcome_contracts", "dependency_categories",
    "declared_dependencies", "source_leaves", "declared_operation_roles", "compatibility_policy", "public_boundary_policy"]);
  for (const ref of [declaration.public_entry_ref, declaration.metadata_ref])
    require_p1(ref === null || (typeof ref === "string" && ref.trim().length > 0), "Invalid extraction reference");
  require_p1(!/(^|\/)handler\.ts($|#)/.test(declaration.public_entry_ref ?? ""), "Direct Handler export forbidden");
  const profile = deep_freeze({ source, declaration, extraction_profile_ref });
  profiles.add(profile);
  return profile;
}
export interface DependencyClosure {
  readonly profile: ExtractionProfile;
  readonly dependencies: readonly DependencyDeclaration[];
}
const dependencies = new WeakMap<ExtractionProfile, DependencyClosure>();
export function resolve_dependency_closure(profile: ExtractionProfile, declared_dependencies: readonly DependencyDeclaration[]): DependencyClosure {
  require_p1(profiles.has(profile), "Unresolved extraction profile");
  require_p1(JSON.stringify(declared_dependencies) === JSON.stringify(profile.declaration.declared_dependencies), "Only source-declared dependencies accepted");
  const cached = dependencies.get(profile);
  if (cached) return cached;
  const nodes = new Map<string, DependencyDeclaration>();
  const categories = profile.declaration.dependency_categories;
  require_p1(new Set(categories).size === categories.length && categories.every(c=>c.length > 0), "Ambiguous dependency categories");
  for (const dep of declared_dependencies) {
    exact_refs([dep.dependency_ref]); exact_refs(dep.dependencies);
    require_p1(!nodes.has(dep.dependency_ref) && categories.includes(dep.category), "Dependency must be classified exactly once");
    require_p1(dep.dependency_ref !== profile.source.view.capability_identity.capability_contract_ref, "Circular source dependency");
    nodes.set(dep.dependency_ref, dep);
  }
  const active = new Set<string>(), done = new Set<string>();
  function visit(ref: string): void {
    require_p1(nodes.has(ref) && !active.has(ref), "Implicit or circular dependency");
    if (done.has(ref)) return;
    active.add(ref);
    for (const child of nodes.get(ref)!.dependencies) visit(child);
    active.delete(ref); done.add(ref);
  }
  for (const ref of nodes.keys()) visit(ref);
  const closure = deep_freeze({ profile, dependencies: [...nodes.values()] });
  dependencies.set(profile, closure);
  return closure;
}
export interface PublicClosure {
  readonly profile: ExtractionProfile;
  readonly dependency_closure: DependencyClosure;
  readonly operation_refs: readonly string[];
  readonly interface_refs: readonly string[];
  readonly contract_refs: readonly string[];
  readonly public_type_closure: readonly string[];
  readonly stable_error_refs: readonly string[];
  readonly outcome_contracts: unknown;
}
const public_closures = new WeakSet<object>();
export function derive_public_surface_closure(profile: ExtractionProfile, closure: DependencyClosure): PublicClosure {
  require_p1(profiles.has(profile) && dependencies.get(profile) === closure, "Use the already-resolved source dependency closure");
  const d = profile.declaration;
  const data = {
    operation_refs: d.public_operation_refs, interface_refs: d.public_interface_refs,
    contract_refs: d.public_contract_refs, public_type_closure: d.public_type_refs,
    stable_error_refs: d.stable_error_refs, outcome_contracts: d.outcome_contracts,
  };
  for (const refs of [data.operation_refs, data.interface_refs, data.contract_refs, data.public_type_closure, data.stable_error_refs]) {
    require_p1(Array.isArray(refs), "Expected a list of public references");
    exact_refs(refs);
  }
  for (const ref of data.operation_refs) require_p1(profile.source.view.operations.some(o=>o.operation_identity.operation_ref===ref), "Public Operation not declared by source");
  for (const ref of data.interface_refs) {
    const iface = profile.source.view.interfaces.find(i=>i.interface_identity.interface_ref===ref);
    require_p1(iface && data.operation_refs.includes(iface.interface_identity.operation_ref), "Public Interface outside authorized Operation closure");
    validate_interface_layers(iface); resolve_p1_framework_anchor(iface.interface_identity);
  }
  for (const ref of data.operation_refs) require_p1(data.interface_refs.some(interface_ref =>
    profile.source.view.interfaces.some(iface => iface.interface_identity.interface_ref === interface_ref && iface.interface_identity.operation_ref === ref)), "Public Operation lacks an authorized public Interface");
  const cap = profile.source.view.capability_identity.capability_contract_ref;
  const allowed = [cap, ...closure.dependencies.map(d=>d.dependency_ref)];
  for(const ref of [...data.operation_refs,...data.interface_refs,...data.contract_refs,...data.public_type_closure,...data.stable_error_refs]){
    require_p1(allowed.some(base=>ref===base||ref.startsWith(base+"#/")),"Public closure has unresolved dependency");
    if(ref===cap)continue;
    if(ref.startsWith(cap+"#/"))read_source_fact(profile.source,ref);
    else require_p1(false,"Public closure dependency has no independently verified original node: "+ref);
  }
  const result = deep_freeze({ profile, dependency_closure: closure, ...data });
  public_closures.add(result);
  return result;
}
export interface StaticProjection {
  readonly profile: ExtractionProfile;
  readonly dependency_closure: DependencyClosure;
  readonly public_closure: PublicClosure;
  readonly files: Readonly<Record<string, unknown>>;
  readonly overlay_leaves: readonly SourceLeaf[];
}
const projections = new WeakSet<object>();
export function project_static_artifacts(profile: ExtractionProfile, closure: DependencyClosure, public_closure: PublicClosure, exact_target_slot_refs: readonly string[]): StaticProjection {
  require_p1(public_closures.has(public_closure) && public_closure.profile === profile && public_closure.dependency_closure === closure && dependencies.get(profile) === closure, "Projection must reuse the same dependency/public closure");
  require_p1(new Set(exact_target_slot_refs).size === exact_target_slot_refs.length, "Duplicate target Slot");
  const declared_slots = Object.values(P1_SLOT_CATALOG).map(s=>s.slot_ref as string);
  require_p1(exact_target_slot_refs.every(ref=>declared_slots.includes(ref)), "Unknown target Slot; no invented target tokens");
  const { source, declaration: d } = profile;
  const view = source.view, cap = view.capability_identity;
  require_p1(Object.keys(d.declared_operation_roles).every(ref =>
    view.operations.some(op => op.operation_identity.operation_ref === ref)),
  "Operation roles must belong to exact source-declared Operations");
  require_p1(/^[A-Za-z0-9_-]+$/.test(cap.capability_id) && cap.capability_id !== "business_runtime", "Unsafe or Framework-owned Capability directory");
  const paths = new Set<string>(), used_slots = new Set<string>();
  for (const leaf of d.source_leaves) {
    const op = view.operations.find(o=>o.operation_identity.operation_ref===leaf.operation_ref);
    require_p1(op && /^[A-Za-z0-9_-]+$/.test(op.operation_identity.operation_id), "Leaf has no exact source Operation");
    const roles = d.declared_operation_roles[leaf.operation_ref] ?? [];
    require_p1(roles.includes(leaf.role), "Undeclared Operation role");
    const opid = op.operation_identity.operation_id;
    const required_path = leaf.role === "handler" ? `src/p1/${cap.capability_id}/${opid}/handler.ts` : leaf.role === "test" ? `tests/p1/${cap.capability_id}/${opid}/handler.test.ts` : null;
    // Optional role paths need an exact source path under this Operation, never a new hierarchy.
    require_p1(required_path ? leaf.path === required_path : new RegExp(`^src/p1/${cap.capability_id}/${opid}/[A-Za-z0-9_-]+\\.ts$`).test(leaf.path), "Leaf violates exact physical directory");
    require_p1(!paths.has(leaf.path) && leaf.bytes.trim().length > 0 && content_hash(leaf.bytes) === leaf.content_hash, "Duplicate, empty or corrupt source leaf");
    paths.add(leaf.path);
    // Membership and uniqueness are checked against the declared SlotRefs below.
    for (const ref of leaf.target_slot_refs) {
      require_p1(exact_target_slot_refs.includes(ref) && !used_slots.has(ref), "Missing/ambiguous target Slot binding"); used_slots.add(ref);
    }
  }
  require_p1(used_slots.size === exact_target_slot_refs.length, "Unbound target Slot");
  for (const op of view.operations) {
    const roles = d.declared_operation_roles[op.operation_identity.operation_ref] ?? [];
    require_p1(new Set(roles).size === roles.length && roles.every(role => typeof role === "string" && role.length > 0), "Duplicate or unresolved source Operation role");
    require_p1(roles.includes("handler") && roles.includes("test"), "Source must declare Handler and test roles");
    for (const role of roles) require_p1(d.source_leaves.filter(l=>l.operation_ref===op.operation_identity.operation_ref && l.role===role).length === 1, "Missing/duplicate declared role leaf");
  }
  const public_interfaces = view.interfaces.filter(i=>public_closure.interface_refs.includes(i.interface_identity.interface_ref));
  const root = `spec/p1/${cap.capability_id}`;
  const files = {
    [`${root}/capability_profile.qcon.yaml`]: { capability_identity: cap, public_entry_ref: d.public_entry_ref, runtime_contract_ref: cap.runtime_contract_ref, metadata_ref: d.metadata_ref, capability_contract_ref: cap.capability_contract_ref, capability_contract_content_hash: source.capability_contract_content_hash },
    [`${root}/capability_objects.qreg`]: { operation_refs: view.operations.map(o=>o.operation_identity.operation_ref), interface_refs: view.interfaces.map(i=>i.interface_identity.interface_ref), public_operation_refs: public_closure.operation_refs, public_interface_refs: public_closure.interface_refs, extraction_profile_registration: profile.extraction_profile_ref },
    [`${root}/capability_policy.qconfig`]: { public_boundary_policy: d.public_boundary_policy, dependency_closure_policy: closure.dependencies, compatibility_policy: d.compatibility_policy, source_integrity_policy: { capability_contract_ref: cap.capability_contract_ref, capability_contract_content_hash: source.capability_contract_content_hash } },
    [`${root}/capability_interfaces.json`]: { public_interface_contracts: public_closure.interface_refs, outcome_contracts: public_closure.outcome_contracts, public_type_closure: public_closure.public_type_closure, surface_kind_method: public_interfaces.map(i=>i.interface_identity), path: public_interfaces.map(i=>i.path), static_mount: public_interfaces.map(i=>i.static_mount), dynamic_mount: public_interfaces.map(i=>i.dynamic_mount) },
  };
  const projection = deep_freeze({ profile, dependency_closure: closure, public_closure, files, overlay_leaves: [...d.source_leaves] });
  projections.add(projection);
  return projection;
}
export interface ProviderStaticHandoff {
  readonly provider_domain_ref: string;
  readonly capability_contract_ref: string;
  readonly capability_contract_content_hash: string;
  readonly authority_binding: Readonly<{
    owner_ref: string;
    static_extraction_authority_ref: string;
    source_integrity_ref: string;
  }>;
  readonly endpoints: readonly OwnerEndpoint[];
  readonly q_interface_bindings: readonly OwnerInterfaceBinding[];
  readonly artifact_binding: OwnerArtifactBinding;
  readonly governed_data_bindings: readonly unknown[];
}
interface OwnerFragments {
  readonly source_declaration_ref: string;
  readonly publication_ref: string;
}
const provider_handoffs = new WeakMap<ProviderStaticHandoff, { registry: BusinessStaticRegistry; hash: string }>();

export function assert_provider_handoff(handoff: ProviderStaticHandoff): void {
  const binding = provider_handoffs.get(handoff);
  require_p1(binding, "Verified Provider P1 static extraction handoff required");
  const found = binding.registry.resolve_business_object(handoff.authority_binding.static_extraction_authority_ref);
  require_p1(found.outcome_type === "exact_resolution"
    && found.exact_resolution.object_contract === handoff.capability_contract_ref
    && found.exact_resolution.registry_rule === STATIC_EXTRACTION_REGISTRY_RULE_REF
    && found.exact_resolution.content_hash === binding.hash, "Provider P1 static extraction authority readback mismatch");
}

function project_owner_handoff(profile: ExtractionProfile, closure: PublicClosure, refs: OwnerFragments): ProviderStaticHandoff {
  const source = profile.source;
  const original = object_value(read_source_fact(source, refs.source_declaration_ref));
  exact_keys(original, ["provider_domain_ref", "owner_ref", "source_integrity_ref", "publication_ref", "governed_data_bindings"]);
  require_p1(exact_ref(original.provider_domain_ref) && exact_ref(original.owner_ref) && exact_ref(original.source_integrity_ref)
    && original.publication_ref === refs.publication_ref && Array.isArray(original.governed_data_bindings),
  "Exact Provider Owner source binding and governed data declarations required");
  // The integrity reference belongs to the Owner original. Do not infer it from the P1 registry receipt.
  const integrity = object_value(read_source_fact(source, original.source_integrity_ref));
  require_p1(integrity.owner_ref === original.owner_ref, "Source integrity must bind the same exact Provider Owner");
  const projected = object_value(read_source_fact(source, refs.publication_ref));
  exact_keys(projected, ["owner_ref", "endpoints", "q_interface_bindings", "artifact_binding"]);
  require_p1(projected.owner_ref === original.owner_ref && Array.isArray(projected.q_interface_bindings) && projected.q_interface_bindings.length > 0,
    "Publication must match the Owner original");
  const endpoints = owner_endpoints(projected.endpoints, "OUTPUT").slice().sort((a,b) => a.slot_ref < b.slot_ref ? -1 : Number(a.slot_ref > b.slot_ref));
  const capability = source.view.capability_identity.capability_contract_ref;
  require_p1(endpoints.every(endpoint => endpoint.slot_ref.startsWith(capability + "#/") && endpoint.value_type === "CapabilityPublicationBinding"),
    "Provider endpoint must belong to this exact Capability and publication value type");
  for (const endpoint of endpoints) read_source_fact(source, endpoint.slot_ref);
  const refs_seen = new Set<string>();
  const q_interface_bindings = projected.q_interface_bindings.map(input => {
    const value = object_value(input);
    exact_keys(value, ["interface_ref", "operation_ref", "request_contract_ref", "response_contract_ref",
      "stable_error_contract_ref", "outcome_contract_ref"]);
    require_p1(Object.values(value).every(exact_ref)
      && typeof value.interface_ref === "string" && !refs_seen.has(value.interface_ref)
      && closure.interface_refs.includes(value.interface_ref)
      && source.view.interfaces.some(i => i.interface_identity.interface_ref === value.interface_ref
        && i.interface_identity.operation_ref === value.operation_ref)
      && closure.operation_refs.includes(value.operation_ref as string), "Publication Interface binding outside public closure");
    for (const key of ["request_contract_ref", "response_contract_ref", "stable_error_contract_ref", "outcome_contract_ref"]) {
      const ref = value[key] as string;
      const declared = key === "stable_error_contract_ref" ? closure.stable_error_refs : [...closure.contract_refs, ...closure.public_type_closure];
      require_p1(declared.includes(ref), "Publication contract not in exact public closure");
      if (ref.startsWith(capability + "#/")) read_source_fact(source, ref);
    }
    refs_seen.add(value.interface_ref);
    return value as unknown as OwnerInterfaceBinding;
  }).sort((a,b) => a.interface_ref < b.interface_ref ? -1 : Number(a.interface_ref > b.interface_ref));
  require_p1(q_interface_bindings.length === closure.interface_refs.length, "Publication must preserve the exact public Interface closure");
  const artifact = object_value(projected.artifact_binding);
  exact_keys(artifact, ["artifact_ref", "content_hash", "provider_neutral_locator_binding", "entry_symbol_ref"]);
  require_p1(exact_ref(artifact.artifact_ref) && exact_ref(artifact.provider_neutral_locator_binding)
    && typeof artifact.entry_symbol_ref === "string" && artifact.entry_symbol_ref === profile.declaration.public_entry_ref
    && typeof artifact.content_hash === "string" && /^sha256:[0-9a-f]{64}$/.test(artifact.content_hash),
  "Exact public executable material declaration required");
  return deep_freeze({ provider_domain_ref: original.provider_domain_ref, capability_contract_ref: capability,
    capability_contract_content_hash: source.capability_contract_content_hash,
    authority_binding: { owner_ref: original.owner_ref, source_integrity_ref: original.source_integrity_ref,
      static_extraction_authority_ref: profile.extraction_profile_ref },
    endpoints, q_interface_bindings, artifact_binding: artifact as unknown as OwnerArtifactBinding,
    governed_data_bindings: original.governed_data_bindings,
  });
}

export interface StaticExtractionHandoff {
  readonly registered_extraction_profile_ref: string;
  readonly owner_handoff?: ProviderStaticHandoff;
  readonly static_contract_refs: Readonly<{
    capability_contract_ref: string;
    capability_contract_content_hash: string;
  }>;
  readonly source_exact_public_closure: PublicClosure;
}

export function register_and_handoff_static_projection(profile: ExtractionProfile, public_closure: PublicClosure,
  projection: StaticProjection, registry: BusinessStaticRegistry, owner_fragments?: OwnerFragments): StaticExtractionHandoff {
  require_p1(projections.has(projection) && projection.profile === profile && projection.public_closure === public_closure, "Unverified static projection");
  const object_ref = profile.extraction_profile_ref;
  const owner_handoff = owner_fragments ? project_owner_handoff(profile, public_closure, owner_fragments) : undefined;
  const hash = owner_handoff
    ? canonical_content_hash_v1({ files: projection.files, overlay_leaves: projection.overlay_leaves, owner_handoff })
    : content_hash(JSON.stringify({ files: projection.files, overlay_leaves: projection.overlay_leaves }));
  const reference = { object_ref, object_contract: profile.source.view.capability_identity.capability_contract_ref, registry_rule: STATIC_EXTRACTION_REGISTRY_RULE_REF, content_hash: hash };
  const registered = registry.register_business_object(reference);
  require_p1(registered.outcome_type === "registration_receipt", "Static extraction registration failed");
  const outcome = registry.lookup_business_object(object_ref);
  require_p1(outcome.outcome_type === "lookup_result", "Static extraction lookup failed");
  const lookup = outcome.lookup_result;
  require_p1(lookup.length === 1 && Object.entries(reference).every(([key, value]) => lookup[0]![key as keyof typeof reference] === value), "Registered extraction source ref/hash mismatch");
  if (owner_handoff) provider_handoffs.set(owner_handoff, { registry, hash });
  return deep_freeze({ registered_extraction_profile_ref: object_ref, ...(owner_handoff ? { owner_handoff } : {}), static_contract_refs: { capability_contract_ref: profile.source.view.capability_identity.capability_contract_ref, capability_contract_content_hash: profile.source.capability_contract_content_hash }, source_exact_public_closure: public_closure });
}

// Existing stage_extension_contract implementation, consolidated into the V0197 declared framework file.
export { resolve_p1_framework_anchor } from "./business_operation_registry.ts";


export interface P1ResolvedGeneralFrameworkConnection {
  readonly general_slots: P1CapabilityGeneralSlotProjection;
  readonly interfaces: readonly {
    readonly source: SourceInterface;
    readonly operation: SourceOperation;
    readonly anchor: ReturnType<typeof resolve_p1_framework_anchor>;
  }[];
}
export function resolve_p1_general_framework_connection(general_slots: P1CapabilityGeneralSlotProjection): P1ResolvedGeneralFrameworkConnection {
  const slots = revalidate_general_slots(general_slots);
  const view = slots.source.view;
  const interfaces = view.interfaces.map(source => {
    validate_interface_layers(source);
    const operation = view.operations.find(o=>o.operation_identity.operation_ref===source.interface_identity.operation_ref);
    require_p1(operation, "Source Interface/Operation relation unresolved");
    return { source, operation, anchor: resolve_p1_framework_anchor(source.interface_identity) };
  });
  return deep_freeze({ general_slots: slots, interfaces });
}
export interface P1CapabilityOverlayBinding {
  readonly general_slots: P1CapabilityGeneralSlotProjection;
  readonly implementation_ref: string;
  readonly provided_interface_refs: readonly string[];
  readonly hook_consumer_refs?: readonly string[];
  readonly hook_binding_refs?: readonly string[];
  readonly port_refs?: readonly string[];
}
export function create_p1_capability_stage_extension(binding: P1CapabilityOverlayBinding): StageExtensionContract {
  const slots = revalidate_general_slots(binding.general_slots);
  const view = slots.source.view;
  exact_refs(binding.provided_interface_refs);
  require_p1(binding.provided_interface_refs.length > 0 && binding.provided_interface_refs.every(ref=>view.interfaces.some(i=>i.interface_identity.interface_ref===ref)), "Provided Interface must belong to source");
  for (const key of ["hook_consumer_refs", "hook_binding_refs", "port_refs"] as const) {
    const refs = binding[key] ?? [];
    exact_refs(refs);
    require_p1(refs.every(ref=>view.operations.some(o=>o[key].includes(ref))), "Undeclared Hook/Port ref");
  }
  require_p1(exact_ref(binding.implementation_ref), "Nonexact implementation ref");
  const extension: StageExtensionContract = deep_freeze({
    stage_id: "P1", stage_role: "NONE", stage_contract_ref: view.capability_identity.stage_contract_ref,
    implementation_ref: binding.implementation_ref, provided_interface_refs: [...binding.provided_interface_refs],
    consumed_interface_refs: [`${P0_CONTRACT_REF}#/interfaces/runtime_execution_invoke`],
    hook_consumer_refs: [...binding.hook_consumer_refs ?? []], hook_binding_refs: [...binding.hook_binding_refs ?? []], port_refs: [...binding.port_refs ?? []],
    upstream_runtime_ref: P0_CONTRACT_REF, runtime_provider_symbol_ref: P0_PROVIDER_SYMBOL_REF,
    status: "active", rule_version_ref: P1_CONTRACT_REF,
  });
  assert_stage_extension(extension);
  return extension;
}

// Validate only after this module's declared metadata has initialized.
for (const iface of Object.values(P1_INTERFACES)) validate_interface_layers(iface);

/** M06 / P1-MSS-001. The composition's existing Q.Standard readback supplies
 * exact registered rows and archive bytes. A CALL_INPUT object cannot assert
 * its own authority; the generator consumes only an independently verified
 * readback token. No new Interface or Slot is declared here. */
const m06SpecPaths = [
 "qcon/business_runtime.qcon.yaml","interface/business_interfaces.json",
 "interface/path_field_collection.txt","interface/static_mount_field_collection.txt",
 "interface/dynamic_mount_field_collection.txt","qconfig/business_runtime.qconfig",
 "qreg/business_runtime.qreg"
] as const;
const m06Root="spec/p1/business_runtime/";
const m06Ref=P1_CONTRACT_REF+"#/p2_mount_spec_source_generator";
const p2Ref="Q.SS.STD.P2.CONTRACT.CROSS_DOMAIN_REALIZATION@V0140";
const p2ArchiveHash="8f946fd8902e72397c80e85c61b2b2d58d6d6ccb6aff2645c3c8f5f733fc757f";
const p2Members=Object.freeze({
 m01:"01.MOUNT_SLOT_BINDING.yaml",m02:"02.DATA_DECLARATION_AND_GENERATION.yaml",
 m03:"03.UNIFIED_BIDIRECTIONAL_EXCHANGE.yaml",m04:"04.DATA_RECEPTION_AND_ACCESS.yaml"
});
const p2MemberHashes=Object.freeze({
 m01:"7350523e6c670f7e647e9ddd58a34efbd67d9863f0af5e3225c5c9b9d240ec9d",
 m02:"66edd3181231bd39e0f337579c564df044c4621dbdb3aeb799cef8d1f2fa4cd1",
 m03:"819b016580b9e034190354ad954a20026e33f02d7d7836ad738f1505cc3ca2f6",
 m04:"f0e2286f58944519071b0bd4f5045e5481f850cbcb521091204131c094dd06a5"
});
export type ExactSevenP1SpecFileBytes=Readonly<Record<typeof m06SpecPaths[number],string>>;
export type ExactP2FourModuleContractBytes=Readonly<Record<keyof typeof p2Members,string>>;
type M06Interface=Readonly<{interface_id:string;interface_ref:string;spec_interface_ref:string;surface:string;kind:string;method_ref:string;path:readonly string[];static_mount:readonly string[];dynamic_mount:readonly string[]}>;
export interface P1SpecP2MountSourceSlotCatalog {
 readonly contract_ref:typeof P1_CONTRACT_REF; readonly source_commit:string;
 readonly interfaces:readonly M06Interface[];
}
export interface ExactP1SpecMountValidationEvidence {
 readonly spec:P1SpecP2MountSourceSlotCatalog & Readonly<{exact_spec_file_count:7;exact_framework_interface_count:number;exact_framework_anchor_count:number;fields:readonly Readonly<{layer:string;count:number}>[];registry_interface_refs:readonly string[]}>;
 readonly mount:Readonly<{canonical_mount_slot_catalog_ref:string;categories:readonly string[];p2_source:Readonly<{contract_ref:string;archive_sha256:string;module_paths:Readonly<Record<keyof typeof p2Members,string>>}>;single_slot_catalog_identity:true;p2_mount_binding_resolved:false}>;
}
type RegisteredSpecReadback = Readonly<{
 contract: Readonly<{artifact_ref:string;source_hash:string;artifacts:readonly Readonly<{artifact_ref:string;artifact_hash:string;artifact_kind:string}>[]}>;
 archive: Readonly<{archive_id:string;archive_sha256:string;archive_zip_bytes:Uint8Array;member_manifest:readonly Readonly<{path:string;sha256:string;size_bytes:number}>[]}>;
 source_commit:string; source_files:ExactSevenP1SpecFileBytes;
}>;
export type ExactRegisteredP1SpecSourceBinding = Readonly<{contract_ref:string;contract_hash:string;artifact_ref:string;artifact_hash:string;source_commit:string}>;
const m06Registered = new WeakMap<ExactRegisteredP1SpecSourceBinding,Readonly<{original:string;files:ExactSevenP1SpecFileBytes}>>();
const m06Pairs = new WeakMap<P1SpecP2MountSourceSlotCatalog,ExactP1SpecMountValidationEvidence>();
function m06Same(a:unknown,b:unknown){return canonical_json_v1(a)===canonical_json_v1(b)}
function m06Record(x:unknown,label:string):Record<string,any>{require_p1(x!==null&&typeof x==="object"&&!Array.isArray(x),label);return x as Record<string,any>}
function m06Sha(bytes:Uint8Array|string):string{return "sha256:"+createHash("sha256").update(bytes).digest("hex")}
function m06Utf8(b:Uint8Array):string{return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b)}
function m06ReadZip(archive:Uint8Array):Map<string,Buffer>{
 const b=Buffer.from(archive),members=new Map<string,Buffer>();let at=0;
 while(at+30<=b.length&&b.readUInt32LE(at)===0x04034b50){
  const flags=b.readUInt16LE(at+6),method=b.readUInt16LE(at+8),packed=b.readUInt32LE(at+18),size=b.readUInt32LE(at+22),nl=b.readUInt16LE(at+26),xl=b.readUInt16LE(at+28);
  const start=at+30+nl+xl;require_p1(!(flags&9)&&start+packed<=b.length&&size<=2_000_000,"unsupported or invalid SPEC ZIP member");
  const name=m06Utf8(b.subarray(at+30,at+30+nl));require_p1(!members.has(name),"duplicate SPEC archive member");
  const payload=b.subarray(start,start+packed);
  require_p1(method===0||method===8,"unsupported SPEC ZIP compression");
  const data=method===0?Buffer.from(payload):inflateRawSync(payload,{maxOutputLength:2_000_000});
  require_p1(data.length===size,"SPEC archive member length mismatch");members.set(name,data);at=start+packed;
 }
 return members;
}
/** Internal composition adapter: read through authenticated Q.Standard
 * authority, not from the M06 CALL_INPUT. No DB schema or provider is created. */
export async function read_registered_p1_spec_source_binding(readback:()=>Promise<RegisteredSpecReadback>):Promise<ExactRegisteredP1SpecSourceBinding>{
 const r=await readback();require_p1(r.contract.artifact_ref===P1_CONTRACT_REF&&r.contract.source_hash===P1_CONTRACT_HASH,"registered P1 Contract ref/hash mismatch");
 const refs=r.contract.artifacts.filter(a=>a.artifact_kind==="SPEC");require_p1(refs.length===1,"missing or ambiguous registered SPEC material");
 const spec=refs[0]!;require_p1(spec.artifact_ref===r.archive.archive_id&&spec.artifact_hash===r.archive.archive_sha256&&m06Sha(r.archive.archive_zip_bytes)===spec.artifact_hash,"registered archive ref/hash mismatch");
 require_p1(/^[0-9a-f]{40}$/.test(r.source_commit),"observed repository commit required");
 const members=m06ReadZip(r.archive.archive_zip_bytes),anchor="P1.CONTRACT.V0197.yaml",expected=[anchor,...m06SpecPaths.map(p=>m06Root+p)];
 require_p1(members.size===8&&r.archive.member_manifest.length===8&&new Set(r.archive.member_manifest.map(m=>m.path)).size===8,"exact Contract anchor and seven SPEC members required");
 for(const p of expected){const bytes=members.get(p),m=r.archive.member_manifest.find(x=>x.path===p);require_p1(bytes&&m&&m.size_bytes===bytes.length&&m.sha256===m06Sha(bytes),"archive member mismatch: "+p);}
 const original=m06Utf8(members.get(anchor)!);require_p1(m06Sha(original)===P1_CONTRACT_HASH,"Contract anchor byte hash mismatch");
 exact_keys(r.source_files,[...m06SpecPaths]);for(const p of m06SpecPaths)require_p1(m06Sha(r.source_files[p])===m06Sha(members.get(m06Root+p)!),"observed repository SPEC differs from registered archive: "+p);
 const token=deep_freeze({contract_ref:r.contract.artifact_ref,contract_hash:r.contract.source_hash,artifact_ref:spec.artifact_ref,artifact_hash:spec.artifact_hash,source_commit:r.source_commit});
 m06Registered.set(token,{original,files:deep_freeze(structuredClone(r.source_files))});return token;
}
export function assert_m06_pair(source:P1SpecP2MountSourceSlotCatalog,validation:ExactP1SpecMountValidationEvidence):void{
 require_p1(m06Pairs.get(source)===validation&&validation!==undefined,"Exact M06 source and validation readback pair required");
}
function m06Section(original:string):string{
 const lines=original.split("\n"),first=lines.indexOf("p2_mount_spec_source_generator:");require_p1(first>=0,"missing authoritative M06");
 let end=first+1;while(end<lines.length&&(lines[end]!.trim()===""||lines[end]!.startsWith("  ")))end++;
 const out=lines.slice(first+1,end);while(out.length&&out.at(-1)!.trim()==="")out.pop();
 return out.map(l=>l===""?"":l.slice(2)).join("\n")+"\n";
}
export function generate_p2_mount_spec_source_slots(parameters:{
 readonly source_files:ExactSevenP1SpecFileBytes;readonly source_commit:string;
 readonly module_contract:string;readonly p2_module_contracts:ExactP2FourModuleContractBytes;
 readonly registered_source_binding:ExactRegisteredP1SpecSourceBinding;
}):Readonly<{source_catalog:P1SpecP2MountSourceSlotCatalog;validation:ExactP1SpecMountValidationEvidence}>{
 exact_keys(parameters,["source_files","source_commit","module_contract","p2_module_contracts","registered_source_binding"]);
 const proof=m06Registered.get(parameters.registered_source_binding);require_p1(proof,"trusted Q.Standard registered SPEC readback required");
 require_p1(parameters.source_commit===parameters.registered_source_binding.source_commit,"source commit provenance mismatch");
 exact_keys(parameters.source_files,[...m06SpecPaths]);for(const p of m06SpecPaths)require_p1(parameters.source_files[p]===proof.files[p],"seven SPEC source bytes differ: "+p);
 const original=m06Record(parse(proof.original,{uniqueKeys:true,maxAliasCount:0}),"P1 original");
 const qcon=m06Record(parse(proof.files["qcon/business_runtime.qcon.yaml"],{uniqueKeys:true,maxAliasCount:0}),"qcon");
 const iface=m06Record(parse(proof.files["interface/business_interfaces.json"],{uniqueKeys:true,maxAliasCount:0}),"interface");
 const config=m06Record(parse(proof.files["qconfig/business_runtime.qconfig"],{uniqueKeys:true,maxAliasCount:0}),"qconfig");
 const reg=m06Record(parse(proof.files["qreg/business_runtime.qreg"],{uniqueKeys:true,maxAliasCount:0}),"qreg");
 // Revision d5f658eb retains the previous source_hash in qcon. Pin both
 // revised originals independently before comparing their projections.
 require_p1(m06Sha(proof.files["qcon/business_runtime.qcon.yaml"])==="sha256:08b531089b6a93145b1dfe5325aa0440657462188437c96b0d678c797d95f78a","Revised qcon bytes differ");
 require_p1(qcon.contract_ref===P1_CONTRACT_REF&&qcon.source_hash==="sha256:9882835af81425726a550cfa8ffa4c0e8d85e64e32ee928e77b01626214e3afb"&&iface.contract_ref===P1_CONTRACT_REF,"SPEC authority ref/hash mismatch");
 // Project only the three documented wording differences into a copy.
 // Every projected assertion must still match the supplied qcon exactly.
 const projectedRules = structuredClone(original.contract_rule_set);
 for (const [id, before, after] of [
   ["P1-PUB-102", "owned, and preserves", "owned, preserves"],
   ["P1-PUB-104", "public surfaces and AI-expanded", "public surfaces, AI-expanded"],
   ["P1-HAND-101", "Contract ref/hash;", "Contract ref/hash, and derived public closure;"],
 ] as const) {
   const rule = projectedRules.rules[id];
   require_p1(rule.assertion.includes(before), "Unexpected contract assertion: " + id);
   rule.assertion = rule.assertion.replace(before, after);
 }
 const expectedProjection: Record<string, unknown> = { ...original, contract_rule_set: projectedRules };
 for(const k of Object.keys(qcon).filter(k=>!["contract_ref","source_hash"].includes(k)))require_p1(Object.hasOwn(expectedProjection,k)&&m06Same(qcon[k],expectedProjection[k]),"SPEC semantic projection differs: "+k);
 require_p1(config.runtime_owner==="P0"&&config.second_runtime_forbidden===true&&config.static_projection_must_not_execute_business_operation===true&&config.p1_has_no_downstream_publication_execution===true,"runtime and extraction boundary differs");
 const declared=m06Record(original.interfaces,"Contract interfaces"),provided=m06Record(iface.interfaces,"SPEC interfaces");
 const ids=Object.keys(declared);require_p1(ids.length>0&&m06Same(Object.keys(provided).sort(),[...ids].sort()),"Interface set differs");
 const layers=["path","static_mount","dynamic_mount"] as const;
 const interfaces:M06Interface[]=ids.map(id=>{
  const d=m06Record(declared[id],"original Interface"),i=m06Record(provided[id],"SPEC Interface");
  for(const k of ["surface","kind_code","kind","method_ref",...layers])require_p1(m06Same(i[k],d[k]),"Interface member differs: "+id+"/"+k);
  for(const layer of layers)require_p1(Array.isArray(i[layer])&&i[layer].every((v:unknown)=>typeof v==="string"&&v.length>0)&&new Set(i[layer]).size===i[layer].length,"invalid Interface layer");
  const fields=layers.flatMap(l=>i[l]);require_p1(new Set(fields).size===fields.length,"Interface layer overlap");
  return {interface_id:id,interface_ref:P1_CONTRACT_REF+"#/interfaces/"+id,spec_interface_ref:m06Root+"interface/business_interfaces.json#/interfaces/"+id,surface:i.surface,kind:i.kind,method_ref:i.method_ref,path:i.path,static_mount:i.static_mount,dynamic_mount:i.dynamic_mount};
 });
 require_p1(m06Same([...reg.interfaces].sort(),interfaces.map(i=>i.interface_ref).sort()),"qreg Interface identities differ");
 const fields=layers.map(layer=>{const actual=proof.files[`interface/${layer}_field_collection.txt` as typeof m06SpecPaths[number]].split(/\r?\n/).map(x=>x.trim()).filter(Boolean);const union=[...new Set(interfaces.flatMap(i=>i[layer]))];require_p1(m06Same([...actual].sort(),union.sort()),"field collection differs: "+layer);return {layer,count:actual.length};});
 const anchors=m06Record(qcon.concrete_interface_framework_anchor_crosswalk.anchors,"framework anchors");
 for(const [kind,a] of Object.entries(anchors)){const i=interfaces.find(x=>x.interface_ref===a.framework_interface_ref);require_p1(i&&i.kind===kind&&i.surface===a.surface&&i.method_ref===a.framework_entry_method_ref,"anchor Interface differs");}
 // Step 2 independently checks exact serialized M06 and all four registered
 // P2 package members, including their reciprocal catalog/Slot references.
 require_p1(parameters.module_contract===m06Section(proof.original),"M06 section bytes differ");
 const module=m06Record(parse(parameters.module_contract,{uniqueKeys:true,maxAliasCount:0}),"M06");
 require_p1(module.baseline.p2_registered_package.contract_ref===p2Ref&&module.baseline.p2_registered_package.archive_sha256===p2ArchiveHash,"P2 package binding mismatch");
 exact_keys(parameters.p2_module_contracts,Object.keys(p2Members));
 const catalogRef=m06Ref+"/mount_slot_catalog",modules:Record<string,Record<string,any>>={};
 for(const key of Object.keys(p2Members) as (keyof typeof p2Members)[]){const bytes=parameters.p2_module_contracts[key];require_p1(m06Sha(bytes)==="sha256:"+p2MemberHashes[key],"registered P2 member bytes mismatch: "+key);const m=m06Record(parse(bytes,{uniqueKeys:true,maxAliasCount:0}),key);require_p1(m.mount_slot_catalog_ref===catalogRef&&!Object.hasOwn(m,"mount_slot_catalog")&&!Object.hasOwn(m,"slot_catalog"),"P2 canonical catalog mismatch");modules[key]=m;}
 const categories=["STATIC","DYNAMIC","RUNTIME","CAPABILITY"];require_p1(m06Same(Object.keys(module.mount_slot_catalog),categories),"M06 four Slot identities differ");
 for(const category of categories){const row=module.mount_slot_catalog[category],m02=modules.m02!.mount_input_slots[category],m04=modules.m04!.mount_output_slots[category];require_p1(row.slot_ref==="#/p2_mount_spec_source_generator/mount_slot_catalog/"+category&&m02.from_mount_slot_ref===catalogRef+"/"+category&&m04.to_mount_slot_ref===catalogRef+"/"+category&&m02.value_type===row.expose_value_type&&m04.value_type===row.consume_value_type,"reciprocal MOUNT Slot mismatch");if(category!=="CAPABILITY")require_p1(row.expose_target_slot_ref===p2Ref+"#/mount_input_slots/"+category&&row.consume_source_slot_ref===p2Ref+"#/mount_output_slots/"+category,"MOUNT exact P2 endpoint mismatch");}
 for(const [name,type] of [["SOURCE_CATALOG","P1SpecP2MountSourceSlotCatalog"],["VALIDATION","ExactP1SpecMountValidationEvidence"]]){const out=module.output_slots[name!],input=modules.m01!.operations.resolve_mount_slots.parameters["m06_"+name!.toLowerCase()];require_p1(out.value_type===type&&out.slot_ref==="#/p2_mount_spec_source_generator/output_slots/"+name&&input.type===type&&input.source_slot_ref===m06Ref+"/output_slots/"+name,"reciprocal M06 evidence output mismatch");}
 const source_catalog:P1SpecP2MountSourceSlotCatalog=deep_freeze({contract_ref:P1_CONTRACT_REF,source_commit:parameters.source_commit,interfaces});
 const validation:ExactP1SpecMountValidationEvidence=deep_freeze({spec:{...source_catalog,exact_spec_file_count:7 as const,exact_framework_interface_count:interfaces.length,exact_framework_anchor_count:Object.keys(anchors).length,fields,registry_interface_refs:reg.interfaces},mount:{canonical_mount_slot_catalog_ref:catalogRef,categories,p2_source:{contract_ref:p2Ref,archive_sha256:p2ArchiveHash,module_paths:p2Members},single_slot_catalog_identity:true as const,p2_mount_binding_resolved:false as const}});
 m06Pairs.set(source_catalog,validation);return deep_freeze({source_catalog,validation});
}
