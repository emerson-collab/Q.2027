import { expose_category } from "../../code/exposure_boundary.ts";

export function handler(request: unknown, dependencies: unknown, category_mount_bindings: unknown) {
  return expose_category("DYNAMIC", request, dependencies, category_mount_bindings);
}
