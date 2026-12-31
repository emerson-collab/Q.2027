import {handoffFixture} from "../../../p2/mount/tests/p2_v0140_fixture.ts";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import {
  P0_CONTRACT_REF,
  P0_PROVIDER_SYMBOL_REF,
  deep_freeze,
} from "../../../p0/code/runtime_contract.ts";
import {
  IMPLEMENTATION_MATERIAL_REPRESENTATION_ID,
} from "../../../p2/data_reception_and_access/code/implementation_material_runtime.ts";
import {
  MountedProviderRuntimeBindingError,
  createMountedProviderLocalP0Invoker,
  prepareMountedProviderOperation,
} from "../code/mounted_provider_runtime_binding.ts";

function shaBytes(bytes: Uint8Array): string {
  return `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
}
function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value !== null && typeof value === "object") return Object.fromEntries(Object.keys(value as Record<string, unknown>).sort().map((key) => [key, stable((value as Record<string, unknown>)[key])]));
  return value;
}
function shaJson(value: unknown): string { return `sha256:${createHash("sha256").update(JSON.stringify(stable(value)), "utf8").digest("hex")}`; }
function field(name: string, value: string): string { return `${name}:${Buffer.byteLength(value, "utf8")}:${value}\n`; }

function fixture() {
  const exact_interface_ref = "Q.PROVIDER.CONTRACT.CAPABILITY.EXAMPLE@V0100#/interfaces/run_invoke";
  const exact_operation_ref = "Q.PROVIDER.CONTRACT.CAPABILITY.EXAMPLE@V0100#/operations/run";
  const package_ref = "Q.CAPABILITY_PACKAGE.PROVIDER.EXAMPLE@V0100";
  const public_entry_ref = "entry/example.ts#entry";
  const file = Object.freeze({ relative_path: "entry/example.ts", bytes: Buffer.from("export const entry = {};\n", "utf8") });
  const manifest = Buffer.from(
    `QCPIM1\n${field("package_ref", package_ref)}${field("package_content_hash", `sha256:${"a".repeat(64)}`)}${field("public_entry_ref", public_entry_ref)}${field("file_count", "1")}F:${Buffer.byteLength(file.relative_path, "utf8")}:${file.relative_path}:${shaBytes(file.bytes)}\n`,
    "utf8",
  );
  const resolverPayload = {
    publication_hash: `sha256:${"b".repeat(64)}`,
    implementation_artifact_ref: `${package_ref}#/implementation_material`,
    implementation_artifact_hash: shaBytes(manifest),
    entry_symbol_ref: public_entry_ref,
    local_material_binding_ref: "local:mounted-provider:example",
  };
  const implementation_binding = Object.freeze({ ...resolverPayload, binding_hash: shaJson(resolverPayload), verified: true });
  const stage_extension = deep_freeze({
    stage_id: "P1" as const,
    stage_role: "NONE" as const,
    stage_contract_ref: "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197",
    implementation_ref: "Q.PROVIDER.CONTRACT.CAPABILITY.EXAMPLE@V0100",
    provided_interface_refs: [exact_interface_ref],
    consumed_interface_refs: [`${P0_CONTRACT_REF}#/interfaces/runtime_execution_invoke`],
    hook_consumer_refs: [],
    hook_binding_refs: [],
    port_refs: [],
    upstream_runtime_ref: P0_CONTRACT_REF,
    runtime_provider_symbol_ref: P0_PROVIDER_SYMBOL_REF,
    status: "active" as const,
    rule_version_ref: "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197",
  });
  return { exact_interface_ref, exact_operation_ref, file, manifest, implementation_binding, stage_extension };
}


function exactPreparation(){
 const f=fixture();
 const h=handoffFixture({artifact_ref:f.implementation_binding.implementation_artifact_ref,content_hash:shaBytes(f.manifest),entry_symbol_ref:f.implementation_binding.entry_symbol_ref,provider_neutral_locator_binding:"Q.TEST_PROVIDER.CONTRACT.DOMAIN@V0100#/locator"}).handoff;
 let reads=0,prepares=0,operationCalls=0;
 const dependencies={
   material_read_port:{async readExact(input:Readonly<{local_material_binding_ref:string;implementation_artifact_ref:string;implementation_artifact_hash:string}>){reads++;assert.equal(input.implementation_artifact_hash,shaBytes(f.manifest));return {representation_id:IMPLEMENTATION_MATERIAL_REPRESENTATION_ID,manifest_bytes:f.manifest,files:[f.file]};}},
   prepared_operation_port:{async resolveExactPreparedOperation(input:Readonly<{exact_interface_ref:string;exact_operation_ref:string}>){prepares++;assert.equal(input.exact_interface_ref,f.exact_interface_ref);assert.equal(input.exact_operation_ref,f.exact_operation_ref);return {local_material_binding_ref:f.implementation_binding.local_material_binding_ref,implementation_artifact_ref:f.implementation_binding.implementation_artifact_ref,implementation_artifact_hash:f.implementation_binding.implementation_artifact_hash,entry_symbol_ref:f.implementation_binding.entry_symbol_ref,interface_ref:f.exact_interface_ref,operation_ref:f.exact_operation_ref,stage_extension:f.stage_extension,hook_binding_set:[],async operation(input:unknown){operationCalls++;return input;}};}}
 };
 return {f,h,dependencies,counts:()=>({reads,prepares,operationCalls})};
}
test("V0140 mounted provider preparation verifies actual local material and exact Operation without invoking P0",async()=>{
 const x=exactPreparation();const p=await prepareMountedProviderOperation(x.h,x.dependencies);
 assert.equal(p.operation_ref,x.f.exact_operation_ref);assert.equal(p.interface_ref,x.f.exact_interface_ref);
 assert.deepEqual(x.counts(),{reads:1,prepares:1,operationCalls:0});
});
test("V0140 mounted provider binding refuses old direct P0 invocation and caller attributes",async()=>{
 const x=exactPreparation(),invoker=createMountedProviderLocalP0Invoker(x.dependencies);
 await assert.rejects(()=>invoker.invoke_local_p0({exact_interface_binding:x.h.exact_interface_binding,implementation_binding:x.h.exact_implementation_binding,operation_input:{},runtime_context:{attributes:{exact_resource_ref:"resource:test"}},trace_id:"trace",request_id:"request"}),(e:unknown)=>e instanceof MountedProviderRuntimeBindingError&&e.code==="P2_RECEIVING_P1_HANDOFF_REQUIRED");
 assert.deepEqual(x.counts(),{reads:0,prepares:0,operationCalls:0});
});
test("mounted provider preparation refuses Interface-only binding without exact operation_ref",async()=>{
 const x=exactPreparation();await assert.rejects(()=>prepareMountedProviderOperation({...x.h,exact_interface_binding:{interface_ref:x.f.exact_interface_ref}},x.dependencies));
 assert.deepEqual(x.counts(),{reads:0,prepares:0,operationCalls:0});
});
test("V0140 rejects alternative P0 RuntimeProvider injection at the receiving boundary",async()=>{
 const x=exactPreparation(),deps={...x.dependencies,p0_runtime_provider:undefined};
 assert.throws(()=>createMountedProviderLocalP0Invoker(deps),(e:unknown)=>e instanceof MountedProviderRuntimeBindingError&&e.code==="MOUNTED_PROVIDER_SECOND_RUNTIME_FORBIDDEN");
 await assert.rejects(()=>prepareMountedProviderOperation(x.h,deps),MountedProviderRuntimeBindingError);
});
test("V0140 preparation rejects real byte tamper before resolving or invoking the Operation",async()=>{
 const x=exactPreparation();
 await assert.rejects(()=>prepareMountedProviderOperation(x.h,{...x.dependencies,material_read_port:{async readExact(){return {representation_id:IMPLEMENTATION_MATERIAL_REPRESENTATION_ID,manifest_bytes:x.f.manifest,files:[{relative_path:x.f.file.relative_path,bytes:Buffer.from("tampered")}]};}}}),(e:unknown)=>e instanceof MountedProviderRuntimeBindingError&&e.code==="IMPLEMENTATION_MATERIAL_FILE_HASH_MISMATCH");
 assert.equal(x.counts().prepares,0);assert.equal(x.counts().operationCalls,0);
});
