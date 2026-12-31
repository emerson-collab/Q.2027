import { readFileSync } from "node:fs";
import { checkServerIdentity } from "node:tls";
import postgres from "postgres";
import type { OwnerStoreConnectionOptions } from "./owner_store.ts";
import { withPhysicalPostgresCredentials } from "./physical_connection_runtime.ts";

export type RecordingOptions = Pick<OwnerStoreConnectionOptions,
  "scope" | "acquire_machine_token" | "database_role" | "ca_certificate_path">;
export type ExecuteRecording = (statement: string, parameters: string[]) => Promise<unknown>;

export function postgresRecorder<T>(
  options: RecordingOptions,
  kind: "mount" | "publication",
  record: (execute: ExecuteRecording, event: T) => Promise<void>,
): (event: T) => Promise<void> {
  return event => withPhysicalPostgresCredentials(options.scope, options.acquire_machine_token, async credentials => {
    if (credentials.username !== options.database_role) throw new Error(`Unexpected ${kind} recording role`);
    const sql = postgres({
      host: credentials.host, port: credentials.port, database: credentials.database,
      username: credentials.loginUsername, password: credentials.password,
      ssl: { ca: readFileSync(options.ca_certificate_path, "utf8"), rejectUnauthorized: true,
        servername: credentials.host, checkServerIdentity },
      max: 1, prepare: false,
    });
    try {
      await record((statement, args) => sql.unsafe(statement, args), event);
    } finally {
      await sql.end();
    }
  });
}
