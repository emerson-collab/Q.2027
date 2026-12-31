import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readPhysicalConnectionInputs } from "../code/physical_connection_input.ts";
import { withPhysicalPostgresCredentials } from "../code/physical_connection_runtime.ts";

const scope = { owner: "emerson-collab/Q.P0-P4", purpose: "owner_local_p2_persistence",
  target: { project_ref: "pltxopywcljsfsfnsfbq", database_name: "postgres", schema_name: "q_p0_p4_skeleton" } };
const inputs = readPhysicalConnectionInputs(scope);
if (!inputs.credential_authorization) {
  throw new Error("NOT_VERIFIED: exact Q.Secret credential authorization absent; PostgreSQL login not attempted");
} else {
  const tokenUrl = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const requestToken = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  assert.ok(tokenUrl && requestToken, "OIDC runtime authorization required");
  await withPhysicalPostgresCredentials(scope, async audience => {
    const url = new URL(tokenUrl);
    url.searchParams.set("audience", audience);
    const response = await fetch(url, { headers: { authorization: `Bearer ${requestToken}` }, redirect: "error" });
    if (!response.ok) throw new Error("OIDC token acquisition denied");
    const token = (await response.json() as {value?: string}).value;
    if (!token) throw new Error("OIDC token absent");
    return token;
  }, async options => {
    assert.equal(options.username, "q_p0_p4_skeleton_runtime");
    // Native PostgreSQL connection smoke test, not a Supabase REST or SQL-management substitute.
    // Only the child environment carries the password. Child diagnostics are never printed.
    assert.ok(process.env.RUNNER_TEMP, "runner trust material location required");
    const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("PG")));
    const env = { ...cleanEnv, PGHOST: options.host, PGPORT: String(options.port), PGDATABASE: options.database,
      PGUSER: options.loginUsername, PGPASSWORD: options.password, PGSSLMODE: "verify-full",
      PGSSLROOTCERT: `${process.env.RUNNER_TEMP}/supabase-prod-ca-2021.crt`, PGCONNECT_TIMEOUT: "12" };
    const sql = "select current_database(),current_user,has_schema_privilege(current_user,'q_p0_p4_skeleton','USAGE'),(select ssl from pg_stat_ssl where pid=pg_backend_pid())";
    const child = spawnSync("psql", ["-X", "-w", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-c", "\\conninfo", "-c", sql], { env, encoding: "utf8", timeout: 25000 });
    if (child.status !== 0) {
      // Only fixed diagnostic categories are emitted, never driver output, URLs or credentials.
      const stderr = child.stderr ?? "";
      const category = child.error
        ? ((child.error as NodeJS.ErrnoException).code === "ENOENT" ? "PSQL_NOT_INSTALLED" : "CLIENT_PROCESS_ERROR")
        : /Network is unreachable|No route to host/i.test(stderr) ? "NETWORK_UNREACHABLE"
        : /could not translate host name|Name or service not known/i.test(stderr) ? "DNS_FAILURE"
        : /certificate|SSL error|SSL connection|TLS/i.test(stderr) ? "TLS_FAILURE"
        : /password authentication failed|role .* does not exist|no pg_hba/i.test(stderr) ? "AUTHENTICATION_DENIED"
        : /timeout expired|timed out/i.test(stderr) ? "CONNECT_TIMEOUT"
        : /Connection refused/i.test(stderr) ? "CONNECTION_REFUSED" : "OTHER_NATIVE_CLIENT_FAILURE";
      throw new Error("Native PostgreSQL connection failed: " + category);
    }
    // \\conninfo observes the client-to-pooler TLS connection; pg_stat_ssl observes
    // the separate pooler-to-database backend. Do not conflate the two.
    const lines = child.stdout.trim().split(/\r?\n/);
    const row = lines.pop();
    assert.ok(lines.some(line => /SSL connection \(protocol: TLSv1\.[23],/.test(line)), "client TLS connection not verified");
    assert.ok(row === `${options.database}|${options.username}|t|t` || row === `${options.database}|${options.username}|t|f`, "database/role/schema mismatch");
    console.log("PASS: authenticated Q.Secret delivery, verified client TLS and native PostgreSQL login, exact database/role/owner schema.");
    console.log("Backend pg_stat_ssl (separate pooler leg): " + row?.split("|").at(-1));
  });
}
