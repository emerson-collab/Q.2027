import { register } from "node:module";
import type { TestContext } from "node:test";
import type { RuntimeInvokeRequest, RuntimeInvokeResult } from "../code/runtime_contract.ts";

const key = Symbol.for("q.test.observe_p0");
type Invocation = {
  readonly request: RuntimeInvokeRequest;
  readonly result: Promise<RuntimeInvokeResult>;
};
type TestObserver = (request: Invocation["request"], result: Invocation["result"]) => void;
const globals = globalThis as typeof globalThis & { [key]?: TestObserver };

/** Call before importing the composition. Only the native P0 unit tests opt in to its private port. */
export function instrument_p0(expose_native = false): void {
  register("./p0-test-loader.mjs", { parentURL: import.meta.url, data: { expose_native } });
}
export function observe_p0(t: TestContext): Invocation[] {
  const calls: Invocation[] = [];
  globals[key] = (request, result) => calls.push({ request, result });
  t.after(() => { delete globals[key]; });
  return calls;
}
