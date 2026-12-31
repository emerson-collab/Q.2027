import { fileURLToPath } from "node:url";

const root_path = fileURLToPath(new URL("../code/stage_handler.ts", import.meta.url));
const invoke_line = "return runtime_pipeline.invoke(request, parent_request);";
let expose_native;

export function initialize(options) {
  expose_native = options.expose_native;
}

export async function load(url, context, next_load) {
  const original = await next_load(url, context);
  if (!url.startsWith("file:") || fileURLToPath(url) !== root_path || new URL(url).search) return original;
  const source = Buffer.from(original.source).toString("utf8");
  if (source.split(invoke_line).length !== 2) throw Error("P0 test observer cannot locate the native invocation");
  const observed = source.replace(invoke_line, `
    const result = runtime_pipeline.invoke(request, parent_request);
    globalThis[Symbol.for("q.test.observe_p0")]?.(request, result);
    return result;`);
  const native = expose_native ? `
    export function native_provider_for_p0_test() {
      initialize_p0();
      return runtime_provider;
    }` : "";
  return { ...original, source: observed + native };
}
