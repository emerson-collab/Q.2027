import { reject, type OperationContext } from "./boundary.ts";

/** M02 data_categories only. These are not a MOUNT catalog. */
export const DATA_FILES = Object.freeze({
  STATIC: "static.json",
  DYNAMIC: "dynamic.json",
  RUNTIME: "runtime.json",
} as const);
export type DataCategory = keyof typeof DATA_FILES;
export type DataFilename = (typeof DATA_FILES)[DataCategory];

const context: OperationContext = { module: "data_declaration_and_generation", operation: "data_categories" };

export function data_filename(category: unknown): DataFilename {
  if (category !== "STATIC" && category !== "DYNAMIC" && category !== "RUNTIME") {
    reject(context, "NOT_A_DATA_CATEGORY", "Only STATIC, DYNAMIC and RUNTIME belong to the triad");
  }
  return DATA_FILES[category];
}

/** Filename/category structure only; does NOT produce a VerifiedTriadSet. */
export function check_complete_file_names(names: readonly string[]): void {
  const required = Object.values(DATA_FILES);
  if (names.length !== 3 || new Set(names).size !== 3 || !required.every((name) => names.includes(name))) {
    reject(context, "INCOMPLETE_THREE_FILE_SET", "Require exactly static.json, dynamic.json and runtime.json");
  }
}
