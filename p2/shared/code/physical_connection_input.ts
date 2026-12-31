import { readFileSync } from "node:fs";

type RecordValue = Record<string, unknown>;

/**
 * Owner-local physical connection input normalization (Owner-approved scope).
 * The runtime material is not a Capability Instance, business Interface, or connection mode.
 * The Owner name is descriptive metadata, not a physical connection admission check.
 * The physical purpose and target must match both materials. Q.Config carries actual non-secret parameter bindings;
 * Q.Reg carries the physical path, parameter reference, and Q.Secret source/authorization
 * reference. The project/database/schema tuple identifies the physical target and owner scope,
 * not a new business identity. These materials must be available before database connection.
 * Only already-authorized material revisions may be read; do not infer identity from an
 * address or treat matching declaration text as proof of a live target. Exact credential
 * authorization must exist before connection; Q.Secret must actually authorize resolution
 * for that principal, and the established session must verify the target before use.
 * Missing or conflicting input is rejected. No startup-credential, environment-variable,
 * hardcoded-value, or local-database fallback is provided. Existing persistence owns use,
 * transaction, recovery and release; this module only closes the non-secret input boundary
 * and checks that a credential reference is present, never fetching or logging secrets.
 */
export interface PhysicalConnectionScope {
  readonly owner: string;
  readonly purpose: string;
  readonly target: Readonly<{
    project_ref: string;
    database_name: string;
    schema_name: string;
  }>;
}

function reject(reason: string): never {
  throw new Error(`PHYSICAL_CONNECTION_INPUT_REJECTED: ${reason}`);
}

function record(value: unknown, fields: readonly string[]): RecordValue {
  if (!value || typeof value !== "object" || Array.isArray(value)) reject("invalid object");
  const result = value as RecordValue;
  if (Object.keys(result).length !== fields.length || fields.some((field) => !Object.hasOwn(result, field))) {
    reject("missing or undeclared field");
  }
  return result;
}

function parse(text: string): unknown {
  let value: unknown;
  try { value = JSON.parse(text); } catch { return reject("invalid connection material"); }
  // Deterministic local JSON representation (also valid YAML), rejecting duplicate keys.
  if (`${JSON.stringify(value, null, 2)}\n` !== text) reject("ambiguous or noncanonical connection material");
  return value;
}

function exactText(value: unknown): string {
  if (typeof value !== "string" || !value || value !== value.trim()) reject("invalid exact text");
  return value;
}

function scope(value: RecordValue, expected: PhysicalConnectionScope): void {
  const t = record(value.target, ["project_ref", "database_name", "schema_name"]);
  if (exactText(value.purpose) !== exactText(expected.purpose) ||
      exactText(t.project_ref) !== exactText(expected.target.project_ref) ||
      exactText(t.database_name) !== exactText(expected.target.database_name) ||
      exactText(t.schema_name) !== exactText(expected.target.schema_name)) reject("purpose or target mismatch");
}

export function resolvePhysicalConnectionInputs(parameterText: string, bindingText: string, expected: PhysicalConnectionScope) {
  const config = record(parse(parameterText), ["owner", "purpose", "target", "parameters"]);
  const raw = parse(bindingText);
  const hasAuthorization = !!raw && typeof raw === "object" && Object.hasOwn(raw, "credential_authorization");
  const binding = record(raw, ["owner", "purpose", "target", "parameter_ref", "path", "credential_source", ...(hasAuthorization ? ["credential_authorization"] : [])]);
  scope(config, expected);
  scope(binding, expected);
  if (binding.parameter_ref !== "connection_parameters.qconfig#/parameters") reject("parameter reference mismatch");
  const parameters = record(config.parameters, ["dialect"]);
  if (parameters.dialect !== "postgresql") reject("unsupported persistence dialect");
  const path = record(binding.path, ["host", "port"]);
  const host = exactText(path.host);
  if (!/^[a-zA-Z0-9.-]+$/.test(host) || !Number.isInteger(path.port) || Number(path.port) < 1 || Number(path.port) > 65535) reject("invalid database endpoint");
  const source = record(binding.credential_source, ["authority", "endpoint", "resource_kind"]);
  if (source.authority !== "Q.Secret" || source.resource_kind !== "SECRET") reject("credential source mismatch");
  const endpoint = exactText(source.endpoint);
  let url: URL;
  try { url = new URL(endpoint); } catch { return reject("invalid credential resolver endpoint"); }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) reject("invalid credential resolver endpoint");
  const authorization = hasAuthorization ? record(binding.credential_authorization, ["resource_ref", "machine_principal_ref"]) : undefined;
  if (authorization && (!/^vault:secret:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(exactText(authorization.resource_ref)) || !exactText(authorization.machine_principal_ref))) reject("invalid Q.Secret authorization reference");
  return Object.freeze({
    scope: Object.freeze({ owner: expected.owner, purpose: expected.purpose, target: Object.freeze({ ...expected.target }) }),
    parameters: Object.freeze({ dialect: "postgresql" as const }),
    path: Object.freeze({ host, port: Number(path.port) }),
    credential_source: Object.freeze({ authority: "Q.Secret" as const, endpoint, resource_kind: "SECRET" as const }),
    credential_authorization: authorization ? Object.freeze({ resource_ref: exactText(authorization.resource_ref), machine_principal_ref: exactText(authorization.machine_principal_ref) }) : undefined,
  });
}

export function readPhysicalConnectionInputs(expected: PhysicalConnectionScope) {
  return resolvePhysicalConnectionInputs(
    readFileSync(new URL("../spec/connection_parameters.qconfig", import.meta.url), "utf8"),
    readFileSync(new URL("../spec/connection_bindings.qreg", import.meta.url), "utf8"),
    expected,
  );
}

// This checks declaration completeness only. A reference is never proof of live Q.Secret authorization.
export function requirePhysicalCredentialAuthorization(inputs: ReturnType<typeof resolvePhysicalConnectionInputs>) {
  if (!inputs.credential_authorization) reject("exact Q.Secret credential authorization is absent");
  return inputs.credential_authorization;
}
