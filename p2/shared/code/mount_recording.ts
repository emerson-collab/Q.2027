export type MountSource = Readonly<{
  capability_id: string;
  provider_domain_ref: string;
  consumer_domain_ref: string;
  contract_source_ref: string;
}>;

export type MountIdentity = MountSource & Readonly<{ projection_ref: string }>;
export type CompletedMount = MountIdentity & Readonly<{ mounted_at: string }>;

// The acquisition boundary knows the actual locator and registry names. The
// versioned wire domains and projection alone cannot reconstruct them.
export type ResolveMountSource = (key: Readonly<{
  mount_hash: string;
  publication_hash: string;
  projection_ref: string;
  provider_domain_ref: string;
  receiving_domain_ref: string;
}>) => MountSource;

export class MountRecordingError extends Error {
  constructor(readonly mount: CompletedMount, cause: unknown) {
    super(`Activation committed but recording ${mount.projection_ref} at ${mount.mounted_at} failed`, { cause });
    this.name = "MountRecordingError";
  }
}

export async function recordCapabilityMount(
  execute: (statement: string, parameters: string[]) => Promise<unknown>,
  mount: CompletedMount,
): Promise<void> {
  try {
    await execute(
      "select q_intake.record_capability_mount($1, $2, $3, $4, $5, $6::timestamptz)",
      [mount.capability_id, mount.projection_ref, mount.provider_domain_ref,
       mount.consumer_domain_ref, mount.contract_source_ref, mount.mounted_at],
    );
  } catch (cause) {
    throw new MountRecordingError(mount, cause);
  }
}

export async function recordActivatedMounts(
  members: readonly MountIdentity[],
  record: (mount: CompletedMount) => Promise<void>,
): Promise<void> {
  const mounted_at = new Date().toISOString();
  const errors: unknown[] = [];
  for (const member of members) {
    const mount = Object.freeze({ ...member, mounted_at });
    try { await record(mount); }
    catch (cause) {
      errors.push(cause instanceof MountRecordingError ? cause : new MountRecordingError(mount, cause));
    }
  }
  if (errors.length === 1) throw errors[0];
  if (errors.length) throw new AggregateError(errors, "Failed to record activated mounts");
}
