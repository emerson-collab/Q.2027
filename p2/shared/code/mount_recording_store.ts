import type { P2ConsumerRealizationPersistence } from "./consumer_persistence.ts";
import type { OwnerStoreConnectionOptions } from "./owner_store.ts";
import { postgresRecorder, type RecordingOptions } from "./recording_connection.ts";
import { recordActivatedMounts, recordCapabilityMount, type CompletedMount, type MountIdentity } from "./mount_recording.ts";

type Recorder = (mount: CompletedMount) => Promise<void>;

// Resolve credentials only after activation. The same recorder accepts
// MountRecordingError.mount for a retry without reactivating the set.
export function postgresMountRecorder(options: RecordingOptions): Recorder {
  return postgresRecorder(options, "mount", recordCapabilityMount);
}

// Wrap the root store before entering any outer consume/create/activate transaction.
export function withMountRecording(store: P2ConsumerRealizationPersistence, destination: OwnerStoreConnectionOptions | Recorder): P2ConsumerRealizationPersistence {
  const record = typeof destination === "function" ? destination : postgresMountRecorder(destination);
  const onMountActivated = (members: readonly MountIdentity[]) => recordActivatedMounts(members, record);
  const transaction = store.runOwnerTransaction;
  if (!transaction) return { ...store, onMountActivated };
  return {
    ...store,
    onMountActivated,
    async runOwnerTransaction(domain, work) {
      const pending: MountIdentity[] = [];
      const result = await transaction(domain, tx => work({
        ...tx,
        async onMountActivated(members) { pending.push(...members); },
      }));
      if (pending.length) await onMountActivated(pending);
      return result;
    },
  };
}
