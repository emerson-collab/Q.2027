// Test expectations projected from the P1 V0197 framework projection (checked against registered SPEC).
export const expected = {
  "contract_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197",
  "stage_extension": {
    "stage_id": "P1",
    "stage_role": "NONE",
    "stage_contract_ref": "binding.general_slots.stage_contract_ref.value",
    "implementation_ref": "binding.implementation_ref",
    "provided_interface_refs": "binding.provided_interface_refs",
    "consumed_interface_refs": [
      "Q.SS.STD.P0.CONTRACT.RUNTIME_CORE@V0135#/interfaces/runtime_execution_invoke"
    ],
    "hook_consumer_refs": "binding.hook_consumer_refs ?? []",
    "hook_binding_refs": "binding.hook_binding_refs ?? []",
    "port_refs": "binding.port_refs ?? []",
    "upstream_runtime_ref": "Q.SS.STD.P0.CONTRACT.RUNTIME_CORE@V0135",
    "runtime_provider_symbol_ref": "#q/p0/stage_handler::runtime_provider",
    "status": "active",
    "rule_version_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197"
  },
  "functions": [
    "project_p1_capability_general_slots",
    "resolve_p1_framework_anchor",
    "resolve_p1_general_framework_connection",
    "create_p1_capability_stage_extension",
    "register_business_operation",
    "invoke_business_operation"
  ],
  "slots": {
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
  },
  "groups": {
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
  },
  "interfaces": {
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
  },
  "anchors": {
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
  },
  "kinds": {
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
  },
  "routing_functions": [
    "validate_interface_layers",
    "validate_interface_outcomes",
    "select_existing_anchor_entry",
    "dispatch_existing_event",
    "preserve_listener_boundary",
    "resolve_exact_operation_route"
  ],
  "phase_fields": {
    "route_key": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/route_key",
      "source_class": "P1_DERIVED_RUNTIME",
      "accepted_source_fact": "operation_ref",
      "binding_phase": "PRE_DISPATCH_ROUTE_BIND"
    },
    "trace_id": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/trace_id",
      "source_class": "INVOCATION_CORRELATION",
      "accepted_source_fact": "trace_id",
      "binding_phase": "INVOCATION_ENTRY"
    },
    "request_id": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/request_id",
      "source_class": "INVOCATION_CORRELATION",
      "accepted_source_fact": "request_id",
      "binding_phase": "INVOCATION_ENTRY"
    },
    "manifest": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/manifest",
      "source_class": "P1_STATIC_RUNTIME_PROJECTION",
      "accepted_source_fact": "bound_capability_general_overlay",
      "binding_phase": "STATIC_OVERLAY_BIND"
    },
    "qreg": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/qreg",
      "source_class": "P1_STATIC_RUNTIME_PROJECTION",
      "accepted_source_fact": "bound_operation_interface_registry_projection",
      "binding_phase": "STATIC_OVERLAY_BIND"
    },
    "qconfig": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/qconfig",
      "source_class": "P1_STATIC_RUNTIME_PROJECTION",
      "accepted_source_fact": "governed_policy_projection",
      "binding_phase": "STATIC_OVERLAY_BIND"
    },
    "operation_contract": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/operation_contract",
      "source_class": "P1_STATIC_RUNTIME_PROJECTION",
      "accepted_source_fact": "operation_ref",
      "binding_phase": "STATIC_OVERLAY_BIND"
    },
    "policy_refs": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/policy_refs",
      "source_class": "P1_STATIC_RUNTIME_PROJECTION",
      "accepted_source_fact": "governed_policy_refs",
      "binding_phase": "STATIC_OVERLAY_BIND"
    },
    "hook_binding_refs": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/hook_binding_refs",
      "source_class": "P1_STATIC_RUNTIME_PROJECTION",
      "accepted_source_fact": "validated_hook_binding_refs",
      "binding_phase": "STATIC_OVERLAY_BIND"
    },
    "input": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/input",
      "source_class": "INVOCATION_INPUT",
      "accepted_source_fact": "input",
      "binding_phase": "INVOCATION_ENTRY"
    },
    "runtime_context": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/runtime_context",
      "source_class": "P0_RUNTIME_INPUT",
      "accepted_source_fact": "runtime_context",
      "binding_phase": "P0_RUNTIME_ENTRY"
    },
    "validated_context": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/validated_context",
      "source_class": "P1_RUNTIME",
      "accepted_source_fact": "validated_context",
      "binding_phase": "PRE_OPERATION"
    },
    "operation_attempt": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/operation_attempt",
      "source_class": "P1_RUNTIME",
      "accepted_source_fact": "operation_attempt",
      "binding_phase": "OPERATION_ATTEMPT"
    },
    "outcome_type": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/outcome_type",
      "source_class": "P1_RUNTIME",
      "accepted_source_fact": "outcome_type",
      "binding_phase": "OUTCOME_FINALIZATION"
    },
    "runtime_result": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/runtime_result",
      "source_class": "P0_RUNTIME_OUTPUT",
      "accepted_source_fact": "runtime_result",
      "binding_phase": "P0_RUNTIME_RETURN"
    },
    "stable_error": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/stable_error",
      "source_class": "P1_RUNTIME",
      "accepted_source_fact": "stable_error",
      "binding_phase": "OUTCOME_FINALIZATION"
    },
    "execution_receipt": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/execution_receipt",
      "source_class": "P1_RUNTIME",
      "accepted_source_fact": "execution_receipt",
      "binding_phase": "POST_OUTCOME_PRE_RETURN"
    },
    "rule_evidence": {
      "value_ref": "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/runtime_slots/rule_evidence",
      "source_class": "P1_RUNTIME",
      "accepted_source_fact": "rule_evidence",
      "binding_phase": "POST_OUTCOME_PRE_RETURN"
    }
  },
  "request_members": [
    "stage_extension",
    "runtime_context",
    "input",
    "operation",
    "hook_binding_set"
  ],
  "outcomes": {
    "call_outcome": {
      "discriminator": "outcome_type",
      "allowed_values": [
        "response",
        "stable_error"
      ],
      "exactly_one_variant": true
    },
    "hook_bind_outcome": {
      "discriminator": "outcome_type",
      "allowed_values": [
        "binding_receipt",
        "stable_error"
      ],
      "exactly_one_variant": true
    },
    "hook_evaluate_outcome": {
      "discriminator": "outcome_type",
      "allowed_values": [
        "hook_decision",
        "stable_error"
      ],
      "exactly_one_variant": true
    },
    "registry_register_outcome": {
      "discriminator": "outcome_type",
      "allowed_values": [
        "registration_receipt",
        "stable_error"
      ],
      "exactly_one_variant": true
    },
    "registry_resolve_outcome": {
      "discriminator": "outcome_type",
      "allowed_values": [
        "exact_resolution",
        "stable_error"
      ],
      "exactly_one_variant": true
    },
    "registry_lookup_outcome": {
      "discriminator": "outcome_type",
      "allowed_values": [
        "lookup_result",
        "stable_error"
      ],
      "exactly_one_variant": true
    },
    "event_publish_outcome": {
      "discriminator": "outcome_type",
      "allowed_values": [
        "response",
        "stable_error"
      ],
      "exactly_one_variant": true,
      "success_requires": [
        "runtime_result",
        "execution_receipt",
        "evidence_ref"
      ],
      "correlation_preserved_by": [
        "subject_ref",
        "trace_id",
        "request_id"
      ]
    },
    "event_consume_outcome": {
      "discriminator": "outcome_type",
      "allowed_values": [
        "response",
        "stable_error"
      ],
      "exactly_one_variant": true,
      "success_requires": [
        "runtime_result",
        "execution_receipt",
        "evidence_ref"
      ],
      "correlation_preserved_by": [
        "subject_ref",
        "trace_id",
        "request_id"
      ]
    }
  },
  "extraction_functions": [
    "resolve_extraction_profile",
    "resolve_dependency_closure",
    "derive_public_surface_closure",
    "project_static_artifacts",
    "register_and_handoff_static_projection"
  ],
  "spec_ownership": {
    "capability_profile.qcon.yaml": [
      "capability_identity",
      "public_entry_ref",
      "runtime_contract_ref",
      "metadata_ref",
      "capability_contract_ref",
      "capability_contract_content_hash",
    ],
    "capability_objects.qreg": [
      "operation_refs",
      "interface_refs",
      "public_operation_refs",
      "public_interface_refs",
      "extraction_profile_registration"
    ],
    "capability_policy.qconfig": [
      "public_boundary_policy",
      "dependency_closure_policy",
      "compatibility_policy",
      "source_integrity_policy"
    ],
    "capability_interfaces.json": [
      "public_interface_contracts",
      "outcome_contracts",
      "public_type_closure",
      "surface_kind_method",
      "path",
      "static_mount",
      "dynamic_mount"
    ]
  },
  "fixed_files": [
    "p1/runtime/spec/business_interfaces.json",
    "p1/runtime/spec/dynamic_mount_field_collection.txt",
    "p1/runtime/spec/path_field_collection.txt",
    "p1/runtime/spec/static_mount_field_collection.txt",
    "p1/runtime/spec/business_runtime.qcon.yaml",
    "p1/runtime/spec/business_runtime.qconfig",
    "p1/runtime/spec/business_runtime.qreg",
    "p1/runtime/code/business_hook_consumer.ts",
    "p1/runtime/code/business_operation_registry.ts",
    "p1/runtime/code/stage_extension_contract.ts"
  ]
} as const;

// Legacy unsupported Owner examples used only for rejection tests.
export const publish_condition_evaluation = { allowed_predicate_forms: ["EQ", "EXISTS", "IN"] } as const;
