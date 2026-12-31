import { consume_category } from "../../code/consumption_boundary.ts";

export function handler(request: unknown, dependencies: unknown, consume_mount_bindings: unknown) {
  return consume_category("RUNTIME", request, dependencies, consume_mount_bindings);
}
