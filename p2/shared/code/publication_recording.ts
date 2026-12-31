import { postgresRecorder, type ExecuteRecording, type RecordingOptions } from "./recording_connection.ts";

export type CompletedPublication = Readonly<{
  capability_id: string;
  projection_ref: string;
  provider_domain_ref: string;
  contract_source_ref: string;
  publication_hash: string;
  published_at: string;
}>;

export type PublicationRecorder = (publication: CompletedPublication) => Promise<void>;

export class PublicationRecordingError extends Error {
  constructor(readonly publication: CompletedPublication, cause: unknown) {
    super(`Publication committed but recording ${publication.projection_ref} at ${publication.published_at} failed`, { cause });
    this.name = "PublicationRecordingError";
  }
}

export async function recordCapabilityPublication(execute: ExecuteRecording, publication: CompletedPublication): Promise<void> {
  const { capability_id, projection_ref, provider_domain_ref, contract_source_ref, publication_hash, published_at } = publication;
  await execute(
    "select q_intake.record_capability_publication($1, $2, $3, $4, $5, $6::timestamptz)",
    [capability_id, projection_ref, provider_domain_ref, contract_source_ref, publication_hash, published_at],
  );
}

export function postgresPublicationRecorder(options: RecordingOptions): PublicationRecorder {
  return postgresRecorder(options, "publication", recordCapabilityPublication);
}
