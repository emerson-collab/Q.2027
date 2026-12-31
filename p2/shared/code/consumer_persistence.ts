import type { MountIdentity } from "./mount_recording.ts";
import type { OwnerLocalMountRecordPersistencePort } from "../../data_reception_and_access/code/capability_mounts.ts";
import type { OwnerLocalMountSetPersistencePort } from "../../data_reception_and_access/create_mount_set/code/handler.ts";
import type { OwnerLocalActiveMountSetPersistencePort } from "../../data_reception_and_access/activate_mount_set/code/handler.ts";
import type { OwnerLocalDependencyBindingPersistencePort } from "../../data_reception_and_access/realize_dependency/code/handler.ts";
import type { OwnerStoreTransaction } from "./owner_store.ts";

export type P2ConsumerMountPersistence =
  & OwnerLocalMountRecordPersistencePort
  & OwnerLocalMountSetPersistencePort
  & OwnerLocalActiveMountSetPersistencePort
  & {
    readonly runOwnerTransaction?: OwnerStoreTransaction;
    readonly onMountActivated?: (members: readonly MountIdentity[]) => Promise<void>;
  };

export type P2ConsumerDependencyPersistence =
  OwnerLocalDependencyBindingPersistencePort;

export type P2ConsumerRealizationPersistence =
  & P2ConsumerMountPersistence
  & P2ConsumerDependencyPersistence;
