import { createHash, randomUUID } from "node:crypto";
import { readPhysicalConnectionInputs, requirePhysicalCredentialAuthorization, type PhysicalConnectionScope } from "./physical_connection_input.ts";

function reject(): never { throw new Error("PHYSICAL_CONNECTION_AUTHORIZATION_OR_TARGET_REJECTED"); }
function exact(value: unknown): string {
  if (typeof value !== "string" || !value || value !== value.trim()) reject();
  return value;
}

/** Existing Q.Secret machine-identity transport. No startup or plaintext fallback.
 * Consume the password only inside a caller-provided server-side PostgreSQL connector.
 * Never log or return the secret to a business Operation.
 */
export async function withPhysicalPostgresCredentials<T>(
  expected: PhysicalConnectionScope,
  acquireMachineToken: (audience: string) => Promise<string>,
  consume: (options: Readonly<{host: string; port: number; database: string; username: string; loginUsername: string; password: string; schema: string}>) => Promise<T>,
): Promise<T> {
  const inputs = readPhysicalConnectionInputs(expected);
  const authorization = requirePhysicalCredentialAuthorization(inputs);
  const project = exact(expected.target.project_ref);
  if (!/^[a-z0-9]{20}$/.test(project)) reject();
  // Provider identity is independently checked before forwarding the OIDC bearer.
  const resolver = new URL(inputs.credential_source.endpoint);
  if (resolver.origin !== `https://${project}.supabase.co` ||
      resolver.pathname !== "/functions/v1/q-secret-runtime-resolve") reject();
  // The explicitly declared path is either the provider's project-specific direct
  // endpoint or its session-mode Supavisor endpoint. The latter routes by the
  // exact project suffix in the login name. Never fall back to another host.
  const direct = inputs.path.host === `db.${project}.supabase.co`;
  const sessionPooler = /^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(inputs.path.host);
  if ((!direct && !sessionPooler) || inputs.path.port !== 5432) reject();
  const trace = randomUUID(), request = randomUUID();
  const token = exact(await acquireMachineToken(`q-secret-runtime:${project}`));
  const response = await fetch(resolver, {
    method: "POST", redirect: "error", cache: "no-store",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ resource_kind: "SECRET", resource_ref: authorization.resource_ref, trace_id: trace, request_id: request }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) reject();
  const result = await response.json() as Record<string, unknown>;
  if (result.outcome_type !== "response" || result.resource_kind !== "SECRET" ||
      result.resource_ref !== authorization.resource_ref ||
      result.machine_principal_ref !== authorization.machine_principal_ref ||
      result.delivery_scope !== "SERVER_ONLY" || result.trace_id !== trace || result.request_id !== request) reject();
  const credentialValue = exact(result.resource_value);
  if (result.value_hash !== createHash("sha256").update(credentialValue).digest("hex")) reject();
  const record = result.resolution_record as Record<string, unknown> | undefined;
  if (!record || record.status !== "SUCCEEDED" || record.resource_ref !== authorization.resource_ref ||
      record.machine_principal_ref !== authorization.machine_principal_ref || record.delivery_scope !== "SERVER_ONLY" ||
      record.value_hash !== result.value_hash || !record.resolution_id || !result.evidence_ref || !result.receipt_ref) reject();
  let credential: Record<string, unknown>;
  try { credential = JSON.parse(credentialValue); } catch { return reject(); }
  if (!credential || Object.keys(credential).length !== 2 || !Object.hasOwn(credential, "username") || !Object.hasOwn(credential, "password")) reject();
  const username = exact(credential.username), password = exact(credential.password);
  if (!/^[a-z_][a-z0-9_]*$/.test(username)) reject();
  return await consume(Object.freeze({ host: inputs.path.host, port: inputs.path.port, database: expected.target.database_name,
    username, loginUsername: sessionPooler ? `${username}.${project}` : username, password, schema: expected.target.schema_name }));
}
