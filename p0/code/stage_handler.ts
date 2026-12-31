import { hook_anchor } from "./hook_anchor.ts";
import { create_runtime_pipeline } from "./runtime_pipeline.ts";
import { P0_CONTRACT_REF, require_runtime } from "./runtime_contract.ts";
import type { HookBindRequest, RuntimeInvokeRequest, RuntimeProbe, RuntimeProvider } from "./runtime_contract.ts";
import { install_p0_invoke } from "../../p1/runtime/code/business_operation_registry.ts";
import { install_p0_bind } from "../../p1/runtime/code/business_hook_consumer.ts";
import { install_p0_scope_reader } from "../../p1/runtime/code/business_operation_registry.ts";

const composition_authority = Object.freeze({});
let runtime_provider: RuntimeProvider | undefined;

export function assert_p0_composition(authority: unknown): void {
  require_runtime(authority === composition_authority, "Only the local composition root can wire P0");
}

export function initialize_p0(): void {
  if (runtime_provider) return;
  const runtime_pipeline = create_runtime_pipeline(composition_authority);
  // Only this composition holds both P0 operations. Each recipient gets one callable.
  const invoke = <Input, Output>(request: RuntimeInvokeRequest<Input, Output>, parent_request?: RuntimeInvokeRequest) => {
    return runtime_pipeline.invoke(request, parent_request);
  };
  const bind = (request: HookBindRequest) => hook_anchor.bind(request);
  const provider = Object.freeze({ invoke, bind, probe: probe_runtime });
  runtime_provider = provider;
  install_p0_invoke(composition_authority, (request, parent_request) => provider.invoke(request, parent_request));
  install_p0_bind(composition_authority, request => provider.bind(request));
  install_p0_scope_reader(composition_authority, request => runtime_pipeline.active_operation_context(request));
}

export function probe_runtime(): RuntimeProbe {
  initialize_p0();
  return Object.freeze({ status: "ready", contract_ref: P0_CONTRACT_REF, runtime_provider_count: 1, runtime_pipeline_count: 1, hook_anchor_count: 1, persistence: "NONE" });
}
