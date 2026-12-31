import {
  P0_CONTRACT_REF,
  P0_PROVIDER_SYMBOL_REF,
  StableRuntimeError,
  deep_freeze,
  exact_ref,
} from "#q/p0/runtime_contract";
import type {
  HookBinding,
  RuntimeOperation,
  StageExtensionContract,
} from "#q/p0/runtime_contract";
import { verifyExecutionHandoff,type VerifiedReceivingP1ExecutionHandoff } from "../../../p2/data_reception_and_access/code/execution_receipt.ts";
import {
  ImplementationMaterialRuntimeError,
  readAndVerifyInstalledImplementationMaterial,
} from "../../../p2/data_reception_and_access/code/implementation_material_runtime.ts";
import type {
  LocalImplementationMaterialReadPort,
  ResolvedImplementationBinding,
  VerifiedInstalledImplementationMaterial,
} from "../../../p2/data_reception_and_access/code/implementation_material_runtime.ts";

export type JsonObject = Readonly<Record<string, unknown>>;

export interface PreparedMountedProviderOperation {
  readonly local_material_binding_ref: string;
  readonly implementation_artifact_ref: string;
  readonly implementation_artifact_hash: string;
  readonly entry_symbol_ref: string;
  readonly interface_ref: string;
  readonly operation_ref: string;
  readonly stage_extension: StageExtensionContract;
  readonly hook_binding_set: readonly HookBinding[];
  readonly operation: RuntimeOperation<unknown, unknown>;
}

/**
 * Non-semantic receiving-side port produced by the installable Capability Package
 * receiving preparation. It may resolve only an already-installed, exact local
 * material binding and exact Interface/Operation identities; it may not infer,
 * translate, wrap, or re-own provider business semantics.
 */
export interface PreparedMountedProviderOperationPort {
  resolveExactPreparedOperation(input: Readonly<{
    verified_material: VerifiedInstalledImplementationMaterial;
    local_material_binding_ref: string;
    entry_symbol_ref: string;
    exact_interface_ref: string;
    exact_operation_ref: string;
  }>): Promise<PreparedMountedProviderOperation>;
}

export interface MountedProviderRuntimeBindingDependencies {
  readonly material_read_port: LocalImplementationMaterialReadPort;
  readonly prepared_operation_port: PreparedMountedProviderOperationPort;
}

export interface MountedProviderLocalP0Invocation {
  readonly exact_interface_binding: JsonObject;
  readonly implementation_binding: JsonObject;
  readonly operation_input: unknown;
  readonly runtime_context: JsonObject;
  readonly trace_id: string;
  readonly request_id: string;
}

export interface MountedProviderLocalP0Invoker {
  invoke_local_p0(input: MountedProviderLocalP0Invocation): Promise<unknown>;
}

export class MountedProviderRuntimeBindingError extends StableRuntimeError {
  constructor(code: string, message: string, details?: Readonly<Record<string, unknown>>) {
    super(code, message, details);
    this.name = "MountedProviderRuntimeBindingError";
  }
}

function nonEmptyString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new MountedProviderRuntimeBindingError("MOUNTED_PROVIDER_BINDING_INVALID", `${field} must be a non-empty string`);
  }
  return value;
}

function objectValue(value: unknown, field: string): JsonObject {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new MountedProviderRuntimeBindingError("MOUNTED_PROVIDER_BINDING_INVALID", `${field} must be an object`);
  }
  return value as JsonObject;
}

function resolverBinding(value: JsonObject): ResolvedImplementationBinding {
  if (value.verified !== true) {
    throw new MountedProviderRuntimeBindingError("MOUNTED_PROVIDER_BINDING_INVALID", "verified implementation binding required");
  }
  return Object.freeze({
    publication_hash: nonEmptyString(value.publication_hash, "implementation_binding.publication_hash"),
    implementation_artifact_ref: nonEmptyString(value.implementation_artifact_ref, "implementation_binding.implementation_artifact_ref"),
    implementation_artifact_hash: nonEmptyString(value.implementation_artifact_hash, "implementation_binding.implementation_artifact_hash"),
    entry_symbol_ref: nonEmptyString(value.entry_symbol_ref, "implementation_binding.entry_symbol_ref"),
    local_material_binding_ref: nonEmptyString(value.local_material_binding_ref, "implementation_binding.local_material_binding_ref"),
    binding_hash: nonEmptyString(value.binding_hash, "implementation_binding.binding_hash"),
    verified: true,
  });
}

function exactInterfaceAndOperation(binding: JsonObject): Readonly<{ interface_ref: string; operation_ref: string }> {
  const interface_ref = nonEmptyString(binding.interface_ref, "exact_interface_binding.interface_ref");
  const operation_ref = nonEmptyString(binding.operation_ref, "exact_interface_binding.operation_ref");
  if (!exact_ref(interface_ref) || !exact_ref(operation_ref)) {
    throw new MountedProviderRuntimeBindingError("MOUNTED_PROVIDER_EXACT_IDENTITY_REQUIRED", "exact Interface and Operation refs are required; name-based inference is forbidden");
  }
  return Object.freeze({ interface_ref, operation_ref });
}

function verifyPreparedOperation(
  prepared: PreparedMountedProviderOperation,
  verifiedMaterial: VerifiedInstalledImplementationMaterial,
  exactInterfaceRef: string,
  exactOperationRef: string,
): void {
  if (
    prepared.local_material_binding_ref !== verifiedMaterial.local_material_binding_ref
    || prepared.implementation_artifact_ref !== verifiedMaterial.implementation_artifact_ref
    || prepared.implementation_artifact_hash !== verifiedMaterial.implementation_artifact_hash
    || prepared.entry_symbol_ref !== verifiedMaterial.public_entry_ref
  ) {
    throw new MountedProviderRuntimeBindingError("MOUNTED_PROVIDER_PREPARATION_MISMATCH", "prepared provider operation is not bound to the exact verified implementation material");
  }
  if (prepared.interface_ref !== exactInterfaceRef || prepared.operation_ref !== exactOperationRef) {
    throw new MountedProviderRuntimeBindingError("MOUNTED_PROVIDER_PREPARATION_MISMATCH", "prepared provider operation does not preserve exact Interface/Operation identity");
  }
  const extension = prepared.stage_extension;
  if (
    extension.stage_id !== "P1"
    || extension.stage_role !== "NONE"
    || extension.stage_contract_ref !== "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197"
    || extension.upstream_runtime_ref !== P0_CONTRACT_REF
    || extension.runtime_provider_symbol_ref !== P0_PROVIDER_SYMBOL_REF
    || extension.status !== "active"
    || !extension.provided_interface_refs.includes(exactInterfaceRef)
  ) {
    throw new MountedProviderRuntimeBindingError("MOUNTED_PROVIDER_STAGE_EXTENSION_INVALID", "prepared provider StageExtension is not bound to the receiving repository's single P0 runtime and exact Interface");
  }
}

// V0140 has no independent P2 mounted execution. Keep the legacy factory
// fail-closed for existing callers. Never expose or inject the local P0 provider.
export function createMountedProviderLocalP0Invoker(dependencies:MountedProviderRuntimeBindingDependencies):MountedProviderLocalP0Invoker{
 if(Object.prototype.hasOwnProperty.call(dependencies,"p0_runtime_provider"))throw new MountedProviderRuntimeBindingError("MOUNTED_PROVIDER_SECOND_RUNTIME_FORBIDDEN","alternative P0 RuntimeProvider forbidden");
 return Object.freeze({async invoke_local_p0(_input:MountedProviderLocalP0Invocation):Promise<never>{throw new MountedProviderRuntimeBindingError("P2_RECEIVING_P1_HANDOFF_REQUIRED","receiving P1 owns execution after current verified handoff");}});
}

// Receiving-side preparation only. The existing P1 composition is responsible
// for calling its single local P0 with the exact prepared material.
export async function prepareMountedProviderOperation(handoff:VerifiedReceivingP1ExecutionHandoff,dependencies:MountedProviderRuntimeBindingDependencies):Promise<PreparedMountedProviderOperation>{
 if(Object.prototype.hasOwnProperty.call(dependencies,"p0_runtime_provider"))throw new MountedProviderRuntimeBindingError("MOUNTED_PROVIDER_SECOND_RUNTIME_FORBIDDEN","alternative P0 RuntimeProvider forbidden");
 const h=verifyExecutionHandoff(handoff);
 const exact=exactInterfaceAndOperation(h.exact_interface_binding);
 const binding=resolverBinding(h.exact_implementation_binding);
 let material:VerifiedInstalledImplementationMaterial;
 try{material=await readAndVerifyInstalledImplementationMaterial(binding,dependencies.material_read_port);}
 catch(error){if(error instanceof ImplementationMaterialRuntimeError)throw new MountedProviderRuntimeBindingError(error.code,error.message);throw error;}
 const prepared=await dependencies.prepared_operation_port.resolveExactPreparedOperation(Object.freeze({verified_material:material,local_material_binding_ref:material.local_material_binding_ref,entry_symbol_ref:material.public_entry_ref,exact_interface_ref:exact.interface_ref,exact_operation_ref:exact.operation_ref}));
 verifyPreparedOperation(prepared,material,exact.interface_ref,exact.operation_ref);
 return prepared;
}
