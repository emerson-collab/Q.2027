import { parseManifest } from "../../p2/data_reception_and_access/code/implementation_material_runtime.ts";
import { AsyncLocalStorage } from "node:async_hooks";
import { hook_anchor, hook_payload, in_hook_consumer } from "./hook_anchor.ts";
import { assert_p0_composition } from "./stage_handler.ts";
import { createHash } from "node:crypto";
import type { RuntimeOperation } from "./runtime_contract.ts";
import {
  assert_refs, assert_runtime_context, assert_stage_extension, deep_freeze, exact_members,
  normalize_runtime_error, record, require_runtime,
} from "./runtime_contract.ts";
import type { HookEnvelope, HookEvidence, HookPointRef, RuntimeContext, RuntimeInvokeRequest, RuntimeInvokeResult, StableRuntimeErrorShape } from "./runtime_contract.ts";

class RuntimePipeline {
  readonly #invocation = new AsyncLocalStorage<{ active: boolean; request: object; operation_context?: RuntimeContext }>();
  /** Read-only, receiving-local evidence for this exact in-flight request. It grants no reentry. */
  active_operation_context(request: object): RuntimeContext | undefined {
    const scope = this.#invocation.getStore();
    return scope?.active && scope.request === request ? scope.operation_context : undefined;
  }
  async invoke<TInput, TOutput>(
    request: RuntimeInvokeRequest<TInput, TOutput>, parent_request?: RuntimeInvokeRequest,
  ): Promise<RuntimeInvokeResult<TOutput>> {
    const correlation = { trace_id: "", request_id: "", invocation_id: "" };
    const evidence: HookEvidence[] = [];
    const failure = (error: unknown, attempts: 0 | 1, effect: "not_started" | "completed" | "unknown"): RuntimeInvokeResult<TOutput> => Object.freeze({
      ...correlation, outcome: "error", operation_attempts: attempts, business_effect_state: effect,
      error: normalize_runtime_error(error), hook_evidence: deep_freeze([...evidence]),
    });
    let context: RuntimeContext;
    let bindings;
    let operation: RuntimeInvokeRequest<TInput, TOutput>["operation"];
    let input: TInput;
    try {
      const supplied_context = record(request) ? request.runtime_context : undefined;
      if (record(supplied_context)) {
        for (const key of ["trace_id", "request_id", "invocation_id"] as const) {
          const value = supplied_context[key];
          if (typeof value === "string") correlation[key] = value;
        }
      }
      require_runtime(!in_hook_consumer(), "Hook consumers cannot invoke the Runtime", "P0_REENTRY_FORBIDDEN");
      const parent_scope = this.#invocation.getStore();
      // The handoff carries the exact parent only for a child admitted by its Registry.
      require_runtime(parent_request === undefined ? !parent_scope?.active
        : parent_scope?.active && parent_scope.request === parent_request && parent_scope.operation_context,
      "Runtime reentry requires a live P1 handoff", "P0_REENTRY_FORBIDDEN");
      exact_members(request, ["stage_extension", "runtime_context", "input", "operation", "hook_binding_set"]);
      assert_stage_extension(request.stage_extension);
      require_runtime(supplied_context, "Missing RuntimeContext");
      assert_runtime_context(supplied_context);
      context = deep_freeze(structuredClone(supplied_context));
      assert_runtime_context(context);
      require_runtime(context.stage_contract_ref === request.stage_extension.stage_contract_ref, "RuntimeContext/Stage authority mismatch");
      correlation.trace_id = context.trace_id;
      correlation.request_id = context.request_id;
      correlation.invocation_id = context.invocation_id;
      require_runtime(typeof request.operation === "function", "One upstream-resolved callable required");
      verify_mounted_request(request);
      bindings = hook_anchor.freeze_for_invocation(request.hook_binding_set);
      const refs = bindings.map(binding => binding.binding_ref);
      assert_refs(refs);
      require_runtime(refs.length === request.stage_extension.hook_binding_refs.length && refs.every(ref => request.stage_extension.hook_binding_refs.includes(ref)), "Stage binding refs differ from invocation");
      require_runtime(bindings.every(binding => request.stage_extension.hook_consumer_refs.includes(binding.consumer_ref)), "Stage does not declare Hook Consumer");
      operation = request.operation;
      input = request.input; // Opaque, upstream-owned. Never validate, patch or freeze the business input.
    } catch (error) { return failure(error, 0, "not_started"); }
    const snapshot = bindings;
    return this.#invocation.run({ active: true, request }, async () => {
      const evaluate = async (point: HookPointRef, value: unknown) => {
        const safe_context = hook_payload(context) as RuntimeContext;
        const envelope: HookEnvelope = deep_freeze({ ...correlation, hook_point_ref: point, runtime_context: safe_context,
          ...(point === "before_process" ? { input_ref: hook_payload(value) } : point === "after_process" ? { result_ref: hook_payload(value) } : { error_ref: hook_payload(value) as StableRuntimeErrorShape }),
        });
        const result = await hook_anchor.evaluate({ hook_point_ref: point, envelope, frozen_bindings: snapshot });
        evidence.push(...result.evidence);
        return result;
      };
      let attempts: 0 | 1 = 0;
      let effect: "not_started" | "completed" | "unknown" = "not_started";
      try {
        // Do not project opaque business input/results when there is no applicable Consumer.
        const before = await evaluate("before_process", snapshot.some(b => b.enabled && b.hook_point_ref === "before_process") ? input : undefined);
        if (before.stable_error) throw before.stable_error;
        if (before.decision === "deny") return Object.freeze({ ...correlation, outcome: "denied", reason: "before_process_deny", operation_attempts: 0, hook_evidence: deep_freeze([...evidence]) });
        attempts = 1;
        effect = "unknown";
        const scope = this.#invocation.getStore()!;
        let value: TOutput;
        scope.operation_context = context;
        try { value = await operation(input, context); }
        finally { delete scope.operation_context; }
        effect = "completed";
        const after = await evaluate("after_process", snapshot.some(b => b.enabled && b.hook_point_ref === "after_process") ? value : undefined);
        if (after.stable_error) throw after.stable_error;
        return Object.freeze({ ...correlation, outcome: "success", value, recompute_requested: before.decision === "recompute" || after.decision === "recompute", operation_attempts: 1, hook_evidence: deep_freeze([...evidence]) });
      } catch (error) {
        const primary = normalize_runtime_error(error);
        try { await evaluate("on_error", { code: primary.code, message: primary.message, ...(primary.details ? { details: primary.details } : {}) }); }
        catch (secondary) {
          // Envelope failures are secondary too; they must never replace the primary failure.
          evidence.push({ hook_point_ref: "on_error", binding_ref: "", consumer_ref: "", error: normalize_runtime_error(secondary, "P0_ERROR_HOOK_FAILED") });
        }
        return failure(primary, attempts, effect);
      } finally { this.#invocation.getStore()!.active = false; }
    });
  }
}
export function create_runtime_pipeline(authority: unknown) {
  assert_p0_composition(authority);
  return new RuntimePipeline();
}


export interface MountedOperationBinding {
  readonly implementation_artifact_hash: string;
  readonly entry_symbol_ref: string;
  readonly exact_interface_ref: string;
  readonly interface_binding_hash: string;
}
type LoadedOperation = Readonly<{ original: Buffer; manifest?: Buffer; binding: MountedOperationBinding }>;
const mounted_operations = new WeakMap<object, LoadedOperation>();
const mounted_requests = new WeakMap<object, MountedOperationBinding | null>();

function verify_hash(bytes: Uint8Array, expected: string): void {
  require_runtime("sha256:" + createHash("sha256").update(bytes).digest("hex") === expected,
    "Receiving-local mounted implementation bytes differ from the exact handoff hash", "P0_MOUNTED_ARTIFACT_HASH");
}

/** Resolve the upstream-selected export locally. Module loading may only
 * establish function declarations, with no execution during initialization. */
function verify_mounted_material(bytes: Uint8Array, binding: MountedOperationBinding, manifest?: Uint8Array): void {
  if (!manifest) { verify_hash(bytes, binding.implementation_artifact_hash); return; }
  verify_hash(manifest, binding.implementation_artifact_hash);
  const parsed = parseManifest(manifest);
  require_runtime(parsed.public_entry_ref === binding.entry_symbol_ref, "Mounted manifest entry differs from verified handoff", "P0_MOUNTED_INTERFACE");
  const parts = parsed.public_entry_ref.split("#");
  require_runtime(parts.length === 2 && parts[0] && parts[1], "Mounted manifest requires exact file#symbol", "P0_MOUNTED_ARTIFACT_FORMAT");
  const entry = parsed.files.find(file => file.relative_path === parts[0]);
  require_runtime(entry, "Mounted manifest has no exact entry file", "P0_MOUNTED_ARTIFACT_FORMAT");
  verify_hash(bytes, entry.content_hash);
}
export async function load_mounted_operation(bytes: Uint8Array, binding: MountedOperationBinding, manifestBytes?: Uint8Array): Promise<RuntimeOperation> {
  const original = Buffer.from(bytes);
  const expected = Object.freeze({ ...binding });
  const manifest = manifestBytes && Buffer.from(manifestBytes);
  verify_mounted_material(original, expected, manifest);
  const source = new TextDecoder("utf-8", { fatal: true }).decode(original);
  const { default: ts } = await import("typescript");
  const compiled = ts.transpileModule(source, { fileName: "mounted.mts", reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext, removeComments: true } });
  require_runtime(!compiled.diagnostics?.some(diag => diag.category === ts.DiagnosticCategory.Error),
    "Invalid mounted executable module", "P0_MOUNTED_ARTIFACT_FORMAT");
  const file = ts.createSourceFile("mounted.mjs", compiled.outputText, ts.ScriptTarget.ES2022, true, ts.ScriptKind.JS);
  const entry = manifest ? expected.entry_symbol_ref.split("#").at(-1) : expected.entry_symbol_ref.split("/").at(-1);
  let entries = 0;
  for (const statement of file.statements) {
    const exported = (ts.isFunctionDeclaration(statement) || ts.isVariableStatement(statement))
      && statement.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)
      && !statement.modifiers.some(m => m.kind === ts.SyntaxKind.DefaultKeyword);
    if (ts.isFunctionDeclaration(statement) && statement.body && statement.name) {
      require_runtime(!statement.asteriskToken && !(exported && statement.name.text === "then"),
        "Mounted exports cannot be generators or thenables", "P0_MOUNTED_ARTIFACT_FORMAT");
      if (exported && statement.name.text === entry) entries++;
    } else if (ts.isVariableStatement(statement) && statement.declarationList.flags & ts.NodeFlags.Const) {
      for (const decl of statement.declarationList.declarations) {
        require_runtime(ts.isIdentifier(decl.name) && decl.initializer
          && (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer) && !decl.initializer.asteriskToken)
          && !(exported && decl.name.text === "then"),
        "Mounted module initialization must only declare functions", "P0_MOUNTED_ARTIFACT_FORMAT");
        if (exported && decl.name.text === entry) entries++;
      }
    } else {
      const empty_export = ts.isExportDeclaration(statement) && !statement.moduleSpecifier
        && statement.exportClause && ts.isNamedExports(statement.exportClause) && statement.exportClause.elements.length === 0;
      require_runtime(empty_export || ts.isEmptyStatement(statement),
        "Mounted module requires a self-contained entry with no execution during initialization", "P0_MOUNTED_ARTIFACT_FORMAT");
    }
  }
  require_runtime(entry && entries === 1, "The exact mounted entry export must be callable", "P0_MOUNTED_ARTIFACT_FORMAT");
  const identity = createHash("sha256").update(JSON.stringify(expected)).digest("hex");
  const url = "data:text/javascript;base64," + Buffer.from(compiled.outputText).toString("base64") + "#" + identity;
  const exported: Record<string, unknown> = await import(url);
  const operation = exported[entry] as RuntimeOperation;
  require_runtime(typeof operation === "function", "Mounted entry missing from local module", "P0_MOUNTED_ARTIFACT_FORMAT");
  mounted_operations.set(operation, { original, ...(manifest ? {manifest} : {}), binding: expected });
  return operation;
}

function verify_binding(loaded: LoadedOperation, binding: MountedOperationBinding): void {
  verify_mounted_material(loaded.original, binding, loaded.manifest);
  require_runtime(loaded.binding.entry_symbol_ref === binding.entry_symbol_ref
    && loaded.binding.exact_interface_ref === binding.exact_interface_ref
    && loaded.binding.interface_binding_hash === binding.interface_binding_hash,
  "Mounted callable and exact Interface differ from the execution handoff", "P0_MOUNTED_INTERFACE");
}

/** The exact callable remains the regular RuntimeInvokeRequest.operation.
 * Keep additional provenance local to this prepared request. */
export function bind_mounted_request(request: RuntimeInvokeRequest, binding: MountedOperationBinding): void {
  require_runtime(!mounted_requests.has(request), "Mounted request admission is single-use", "P0_MOUNTED_OPERATION_REQUIRED");
  const loaded = mounted_operations.get(request.operation);
  require_runtime(loaded, "Mounted invocation requires the exact locally loaded operation", "P0_MOUNTED_OPERATION_REQUIRED");
  verify_binding(loaded, binding);
  mounted_requests.set(request, Object.freeze({ ...binding }));
}

export function verify_mounted_request<TInput, TOutput>(request: RuntimeInvokeRequest<TInput, TOutput>): void {
  const loaded = mounted_operations.get(request.operation);
  const binding = mounted_requests.get(request);
  if (!loaded && binding === undefined) return;
  if (binding) mounted_requests.set(request, null);
  require_runtime(loaded && binding, "Mounted operation has no prepared P1 execution handoff", "P0_MOUNTED_OPERATION_REQUIRED");
  verify_binding(loaded, binding);
}
