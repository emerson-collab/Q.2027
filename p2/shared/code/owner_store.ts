import { createHash } from "node:crypto";
import { verifyPublication } from "./publication_wire.ts";
import { readFileSync } from "node:fs";
import { checkServerIdentity } from "node:tls";
import postgres from "postgres";
import { withPhysicalPostgresCredentials } from "./physical_connection_runtime.ts";
import type { PhysicalConnectionScope } from "./physical_connection_input.ts";
import type { P2ConsumerRealizationPersistence } from "./consumer_persistence.ts";

import {
  readAndVerifyInstalledImplementationMaterial,
} from "../../data_reception_and_access/code/implementation_material_runtime.ts";
import type {
  LocalImplementationMaterialReadPort,
  ResolvedImplementationBinding,
} from "../../data_reception_and_access/code/implementation_material_runtime.ts";

export type JsonObject = Readonly<Record<string, unknown>>;

export interface PostgresQueryPort {
  query<Row extends JsonObject = JsonObject>(
    statement: string,
    parameters?: readonly unknown[],
  ): Promise<readonly Row[]>;
}

export interface OwnerLocalP2PostgresTables {
  readonly consumer_mount: string;
  readonly consumer_mount_set: string;
  readonly consumer_active_mount_set_pointer: string;
  readonly consumer_dependency_binding: string;
}

export interface OwnerLocalP2PostgresOptions {
  readonly database: PostgresQueryPort;
  readonly receiving_domain_ref: string;
  readonly tables: OwnerLocalP2PostgresTables;
  readonly material_read_port: LocalImplementationMaterialReadPort;
}

export class OwnerLocalP2PostgresError extends Error {
  readonly code: string;

  constructor(code: string, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "OwnerLocalP2PostgresError";
    this.code = code;
  }
}

const SHA256_PATTERN = /^sha256:[0-9a-f]{64}$/;
const QUALIFIED_IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*\.[A-Za-z_][A-Za-z0-9_]*$/;

function nonEmptyString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new OwnerLocalP2PostgresError(
      "P2_DATABASE_IDENTITY_INVALID",
      `${field} must be a non-empty string`,
    );
  }
  return value;
}

function sha256Value(value: unknown, field: string): string {
  const text = nonEmptyString(value, field);
  if (!SHA256_PATTERN.test(text)) {
    throw new OwnerLocalP2PostgresError(
      "P2_DATABASE_IDENTITY_INVALID",
      `${field} must be an exact sha256 binding`,
    );
  }
  return text;
}

function objectValue(value: unknown, field: string): JsonObject {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new OwnerLocalP2PostgresError(
      "P2_DATABASE_RECORD_INVALID",
      `${field} must be an object`,
    );
  }
  return value as JsonObject;
}

// P2 V0140 M02 canonical_profile: explicit UTF-16 key ordering (including
// integer-like keys), array order, finite ECMAScript JSON values.
function canonical(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) {
    if (Object.keys(value).length !== value.length || Array.from({length:value.length}, (_, i) => i).some(i => !Object.hasOwn(value, i))) {
      throw new OwnerLocalP2PostgresError("P2_DATABASE_RECORD_INVALID", "non-JSON array");
    }
    return "[" + value.map(canonical).join(",") + "]";
  }
  if (typeof value === "object" && value !== null &&
      (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)) {
    const source = value as Record<string, unknown>;
    if (Reflect.ownKeys(source).length !== Object.keys(source).length) throw new OwnerLocalP2PostgresError("P2_DATABASE_RECORD_INVALID", "non-JSON object members");
    return "{" + Object.keys(source).sort().map(key => JSON.stringify(key) + ":" + canonical(source[key])).join(",") + "}";
  }
  throw new OwnerLocalP2PostgresError("P2_DATABASE_RECORD_INVALID", "database runtime facts must be exact finite JSON values");
}

function exactFields(value: JsonObject, fields: readonly string[], field: string): void {
  if (canonical(Object.keys(value).sort()) !== canonical([...fields].sort())) {
    throw new OwnerLocalP2PostgresError("P2_DATABASE_RECORD_INVALID", field + " must match the exact V0140 fields");
  }
}

function sha256Json(value: unknown): string {
  return `sha256:${createHash("sha256").update(canonical(value), "utf8").digest("hex")}`;
}

function parseCanonicalRecord(recordText: unknown, field: string): JsonObject {
  const text = nonEmptyString(recordText, field);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new OwnerLocalP2PostgresError(
      "P2_DATABASE_RECORD_INVALID",
      `${field} is not valid JSON`,
      { cause: error },
    );
  }
  const record = objectValue(parsed, field);
  if (canonical(record) !== text) {
    throw new OwnerLocalP2PostgresError(
      "P2_DATABASE_EXACT_READBACK_MISMATCH",
      `${field} is not exact canonical JSON text`,
    );
  }
  return record;
}

function tableIdentifier(value: string, field: string): string {
  const exact = nonEmptyString(value, field);
  if (!QUALIFIED_IDENTIFIER_PATTERN.test(exact)) {
    throw new OwnerLocalP2PostgresError(
      "P2_DATABASE_TABLE_BINDING_INVALID",
      `${field} must be an exact schema.table identifier`,
    );
  }
  return exact
    .split(".")
    .map((part) => `"${part}"`)
    .join(".");
}

function resolverBinding(resolverState: JsonObject): ResolvedImplementationBinding {
  if (resolverState.verified !== true) {
    throw new OwnerLocalP2PostgresError(
      "P2_RESOLVER_STATE_NOT_VERIFIED",
      "verified resolver state required",
    );
  }
  exactFields(resolverState, ["publication_hash","implementation_artifact_ref","implementation_artifact_hash","entry_symbol_ref","local_material_binding_ref","binding_hash","verified"], "resolver_state");
  const result = Object.freeze({
    publication_hash: sha256Value(
      resolverState.publication_hash,
      "resolver_state.publication_hash",
    ),
    implementation_artifact_ref: nonEmptyString(
      resolverState.implementation_artifact_ref,
      "resolver_state.implementation_artifact_ref",
    ),
    implementation_artifact_hash: sha256Value(
      resolverState.implementation_artifact_hash,
      "resolver_state.implementation_artifact_hash",
    ),
    entry_symbol_ref: nonEmptyString(
      resolverState.entry_symbol_ref,
      "resolver_state.entry_symbol_ref",
    ),
    local_material_binding_ref: nonEmptyString(
      resolverState.local_material_binding_ref,
      "resolver_state.local_material_binding_ref",
    ),
    binding_hash: sha256Value(
      resolverState.binding_hash,
      "resolver_state.binding_hash",
    ),
    verified: true as const,
  });
  const { binding_hash, verified: _verified, ...preimage } = result;
  if (sha256Json(preimage) !== binding_hash) throw new OwnerLocalP2PostgresError("P2_RESOLVER_BINDING_HASH_MISMATCH", "V0140 resolver binding_hash mismatch");
  return result;
}

// M04 durable_identity_hashes. Never upgrade or reinterpret retained V0128 records.
function assertMountIdentity(mount: JsonObject, domain: string, mountHash: string): void {
  if (mount.receiving_domain_ref !== domain || mount.mount_hash !== mountHash || mount.status !== "INACTIVE") {
    throw new OwnerLocalP2PostgresError("P2_DATABASE_MOUNT_IDENTITY_MISMATCH", "mount identity mismatch");
  }
  const resolver = objectValue(mount.resolver_state, "resolver_state");
  const state = resolverBinding(resolver);
  const publication = objectValue(mount.verified_publication, "verified_publication");
  const publicationHash = sha256Value(mount.publication_hash, "publication_hash");
  const implementationHash = sha256Value(mount.implementation_binding_hash, "implementation_binding_hash");
  // The Mount Hash binds publication_hash, not an arbitrary retained copy of
  // the publication projection. Revalidate the entire V0140 wire record and
  // exact projection before recovery or activation can use it.
  const wire = verifyPublication(publication.publication);
  const artifact = objectValue(wire.publication_artifact_binding,"publication_artifact_binding");
  if (publication.verified !== true || wire.publication_hash !== publicationHash ||
      publication.capability_contract_ref !== wire.capability_contract_ref ||
      publication.capability_contract_hash !== wire.capability_contract_content_hash ||
      canonical(publication.q_interface_bindings) !== canonical(wire.q_interface_bindings) ||
      canonical(publication.resolver_state) !== canonical(resolver) ||
      state.implementation_artifact_ref !== artifact.artifact_ref ||
      state.implementation_artifact_hash !== artifact.content_hash ||
      state.entry_symbol_ref !== artifact.entry_symbol_ref ||
      publication.publication_hash !== publicationHash || state.publication_hash !== publicationHash ||
      sha256Json(resolver) !== implementationHash ||
      sha256Json({receiving_domain_ref:domain, publication_hash:publicationHash,
        resolver_state_binding_hash:state.binding_hash, implementation_binding_hash:implementationHash,
        mount_policy:objectValue(mount.mount_policy,"mount_policy")}) !== mountHash) {
    throw new OwnerLocalP2PostgresError("P2_V0140_MOUNT_HASH_MISMATCH", "V0140 mount hash mismatch; legacy mount records are not activation authority");
  }
  nonEmptyString(publication.capability_contract_ref,"verified_publication.capability_contract_ref");
}

function assertMountSetIdentity(set: JsonObject, domain: string, hash: string): void {
  if (set.receiving_domain_ref !== domain || set.mount_set_hash !== hash || set.status !== "INACTIVE" || !Array.isArray(set.members) || !set.members.length) {
    throw new OwnerLocalP2PostgresError("P2_DATABASE_MOUNT_SET_IDENTITY_MISMATCH", "mount-set identity mismatch");
  }
  let previous: string | undefined;
  for (const item of set.members) {
    const member = objectValue(item,"mount_set.members");
    exactFields(member,["provider_capability_contract_ref","mount_hash"],"mount_set.member");
    const capability = nonEmptyString(member.provider_capability_contract_ref,"provider_capability_contract_ref");
    sha256Value(member.mount_hash,"member.mount_hash");
    if (previous !== undefined && previous >= capability) throw new OwnerLocalP2PostgresError("P2_DATABASE_MOUNT_SET_IDENTITY_MISMATCH","members must be unique and canonically ordered");
    previous = capability;
  }
  if (sha256Json({receiving_domain_ref:domain,members:set.members}) !== hash) throw new OwnerLocalP2PostgresError("P2_DATABASE_MOUNT_SET_IDENTITY_MISMATCH","V0140 mount-set hash mismatch");
}

function dependencyBindingIdentity(binding: JsonObject, domain: string, mountSetHash: string): Readonly<{
  exact_owner_capability_ref: string;
  exact_receiving_operation_ref: string;
  exact_local_dependency_ref: string;
  active_mount_set_hash: string;
  binding_hash: string;
}> {
  // M04's durable key supplies receiving_domain_ref and active_mount_set_hash.
  // Its persisted binding fields must use verified_provider_binding, not V0128's
  // verified_provider_binding_or_governed_data_binding.
  if (binding.verified_provider_binding === undefined || binding.verified_provider_binding_or_governed_data_binding !== undefined ||
      (binding.receiving_domain_ref !== undefined && binding.receiving_domain_ref !== domain) ||
      (binding.active_mount_set_hash !== undefined && binding.active_mount_set_hash !== mountSetHash)) {
    throw new OwnerLocalP2PostgresError("P2_V0140_DEPENDENCY_BINDING_REQUIRED", "exact V0140 verified_provider_binding required; legacy dependency projection rejected");
  }
  const verified = objectValue(binding.verified_provider_binding, "verified_provider_binding");
  exactFields(verified,["publication_hash","mount_hash","exact_interface_ref","interface_binding_hash","implementation_binding_hash"],"verified_provider_binding");
  sha256Value(verified.publication_hash,"verified_provider_binding.publication_hash");
  sha256Value(verified.mount_hash,"verified_provider_binding.mount_hash");
  nonEmptyString(verified.exact_interface_ref,"verified_provider_binding.exact_interface_ref");
  sha256Value(verified.interface_binding_hash,"verified_provider_binding.interface_binding_hash");
  sha256Value(verified.implementation_binding_hash,"verified_provider_binding.implementation_binding_hash");
  const exactOwnerCapabilityRef = nonEmptyString(binding.exact_owner_capability_ref,"exact_owner_capability_ref");
  const exactReceivingOperationRef = nonEmptyString(binding.exact_receiving_operation_ref,"exact_receiving_operation_ref");
  const exactLocalDependencyRef = nonEmptyString(binding.exact_local_dependency_ref,"exact_local_dependency_ref");
  const p1DependencyInterfaceRef = nonEmptyString(binding.p1_dependency_interface_ref,"p1_dependency_interface_ref");
  const bindingHash = sha256Value(binding.binding_hash,"binding_hash");
  if (sha256Json({receiving_domain_ref:domain,exact_owner_capability_ref:exactOwnerCapabilityRef,
      exact_receiving_operation_ref:exactReceivingOperationRef,exact_local_dependency_ref:exactLocalDependencyRef,
      active_mount_set_hash:mountSetHash,verified_provider_binding:verified,p1_dependency_interface_ref:p1DependencyInterfaceRef}) !== bindingHash) {
    throw new OwnerLocalP2PostgresError("P2_DATABASE_DEPENDENCY_BINDING_HASH_MISMATCH","V0140 dependency realization binding_hash mismatch");
  }
  return Object.freeze({exact_owner_capability_ref:exactOwnerCapabilityRef,exact_receiving_operation_ref:exactReceivingOperationRef,
    exact_local_dependency_ref:exactLocalDependencyRef,active_mount_set_hash:mountSetHash,binding_hash:bindingHash});
}

interface TransactionStore {
  persist_mount_record(input: Readonly<{
    receiving_domain_ref: string;
    mount_hash: string;
    mount: JsonObject;
  }>): Promise<void>;
  read_mount_record(input: Readonly<{
    receiving_domain_ref: string;
    mount_hash: string;
  }>): Promise<JsonObject | undefined>;
  persist_mount_set_record(input: Readonly<{
    receiving_domain_ref: string;
    mount_set_hash: string;
    mount_set: JsonObject;
  }>): Promise<void>;
  read_mount_set_record(input: Readonly<{
    receiving_domain_ref: string;
    mount_set_hash: string;
  }>): Promise<JsonObject | undefined>;
  read_active_mount_set_pointer(input: Readonly<{
    receiving_domain_ref: string;
  }>): Promise<JsonObject | undefined>;
  switch_active_mount_set_pointer(input: Readonly<{
    receiving_domain_ref: string;
    mount_set_hash: string;
    previous_active_pointer?: JsonObject;
  }>): Promise<void>;
  reverify_implementation_material(input: Readonly<{
    receiving_domain_ref: string;
    mount_hash: string;
    implementation_binding_hash: string;
    resolver_state: JsonObject;
  }>): Promise<void>;

  persist_dependency_binding_record(input: Readonly<{
    receiving_domain_ref: string;
    exact_owner_capability_ref: string;
    exact_receiving_operation_ref: string;
    exact_local_dependency_ref: string;
    active_mount_set_hash: string;
    binding_hash: string;
    binding: JsonObject;
  }>): Promise<void>;
  read_dependency_binding_record(input: Readonly<{
    receiving_domain_ref: string;
    exact_owner_capability_ref: string;
    exact_receiving_operation_ref: string;
    exact_local_dependency_ref: string;
    active_mount_set_hash: string;
  }>): Promise<JsonObject | undefined>;
}


function createTransactionStore(options: OwnerLocalP2PostgresOptions): TransactionStore {
  // The existing P2 handlers remain the semantic authority; these SQL ports
  // add transaction-local scope, exact readback, and physical CAS protection.
  const mountTable = tableIdentifier(
    options.tables.consumer_mount,
    "tables.consumer_mount",
  );
  const mountSetTable = tableIdentifier(
    options.tables.consumer_mount_set,
    "tables.consumer_mount_set",
  );
  const pointerTable = tableIdentifier(
    options.tables.consumer_active_mount_set_pointer,
    "tables.consumer_active_mount_set_pointer",
  );
  const dependencyTable = tableIdentifier(options.tables.consumer_dependency_binding, "tables.consumer_dependency_binding");
  const dependencyTableRequired = () => dependencyTable;
  const exactDomain = (value: unknown) => {
    const domain = nonEmptyString(value, "receiving_domain_ref");
    if (domain !== options.receiving_domain_ref) throw new OwnerLocalP2PostgresError("P2_DATABASE_OWNER_SCOPE_MISMATCH", "connection transaction belongs to another receiving owner");
    return domain;
  };
  let pointerObserved: { readonly text: string; readonly version: string } | null | undefined;
  let pointerMutationDone = false;
  const verifiedMounts = new Set<string>();
  const writable = () => {
    if (pointerMutationDone) throw new OwnerLocalP2PostgresError("P2_DATABASE_POINTER_LAST_REQUIRED", "pointer mutation must be the last write in its transaction");
  };
  const store: TransactionStore = {
    async persist_mount_record({ receiving_domain_ref, mount_hash, mount }) {
      writable();
      const domain = exactDomain(receiving_domain_ref);
      const mountHash = sha256Value(mount_hash, "mount_hash");
      if (
        mount.receiving_domain_ref !== domain
        || mount.mount_hash !== mountHash
        || mount.status !== "INACTIVE"
      ) {
        throw new OwnerLocalP2PostgresError(
          "P2_DATABASE_MOUNT_IDENTITY_MISMATCH",
          "mount key must match exact retained INACTIVE mount identity",
        );
      }
      assertMountIdentity(mount, domain, mountHash);
      const recordText = canonical(mount);
      await options.database.query(
        `insert into ${mountTable} (receiving_domain_ref, mount_hash, record_text) values ($1,$2,$3) on conflict (receiving_domain_ref, mount_hash) do nothing`,
        [domain, mountHash, recordText],
      );
      const readback = await store.read_mount_record({
        receiving_domain_ref: domain,
        mount_hash: mountHash,
      });
      if (readback === undefined || canonical(readback) !== recordText) {
        throw new OwnerLocalP2PostgresError(
          "P2_DATABASE_EXACT_READBACK_MISMATCH",
          "mount exact database readback failed",
        );
      }
    },

    async read_mount_record({ receiving_domain_ref, mount_hash }) {
      const domain = exactDomain(receiving_domain_ref);
      const mountHash = sha256Value(mount_hash, "mount_hash");
      const rows = await options.database.query<{ readonly record_text: string }>(
        `select record_text from ${mountTable} where receiving_domain_ref=$1 and mount_hash=$2`,
        [domain, mountHash],
      );
      if (rows.length === 0) return undefined;
      if (rows.length !== 1) throw new OwnerLocalP2PostgresError("P2_DATABASE_RECORD_INVALID", "mount lookup returned duplicate rows");
      const record = parseCanonicalRecord(rows[0]?.record_text, "mount.record_text");
      if (record.receiving_domain_ref !== domain || record.mount_hash !== mountHash || record.status !== "INACTIVE") {
        throw new OwnerLocalP2PostgresError("P2_DATABASE_MOUNT_IDENTITY_MISMATCH", "mount readback identity mismatch");
      }
      assertMountIdentity(record, domain, mountHash);
      return record;
    },

    async persist_mount_set_record({ receiving_domain_ref, mount_set_hash, mount_set }) {
      writable();
      const domain = exactDomain(receiving_domain_ref);
      const mountSetHash = sha256Value(mount_set_hash, "mount_set_hash");
      if (
        mount_set.receiving_domain_ref !== domain
        || mount_set.mount_set_hash !== mountSetHash
        || mount_set.status !== "INACTIVE"
      ) {
        throw new OwnerLocalP2PostgresError("P2_DATABASE_MOUNT_SET_IDENTITY_MISMATCH", "mount-set key must match exact retained INACTIVE mount-set identity");
      }
      assertMountSetIdentity(mount_set, domain, mountSetHash);
      await readExactMembers(domain, mount_set);
      const recordText = canonical(mount_set);
      await options.database.query(
        `insert into ${mountSetTable} (receiving_domain_ref, mount_set_hash, record_text) values ($1,$2,$3) on conflict (receiving_domain_ref, mount_set_hash) do nothing`,
        [domain, mountSetHash, recordText],
      );
      const readback = await store.read_mount_set_record({ receiving_domain_ref: domain, mount_set_hash: mountSetHash });
      if (readback === undefined || canonical(readback) !== recordText) {
        throw new OwnerLocalP2PostgresError("P2_DATABASE_EXACT_READBACK_MISMATCH", "mount-set exact database readback failed");
      }
    },

    async read_mount_set_record({ receiving_domain_ref, mount_set_hash }) {
      const domain = exactDomain(receiving_domain_ref);
      const mountSetHash = sha256Value(mount_set_hash, "mount_set_hash");
      const rows = await options.database.query<{ readonly record_text: string }>(
        `select record_text from ${mountSetTable} where receiving_domain_ref=$1 and mount_set_hash=$2`,
        [domain, mountSetHash],
      );
      if (rows.length === 0) return undefined;
      if (rows.length !== 1) throw new OwnerLocalP2PostgresError("P2_DATABASE_RECORD_INVALID", "mount-set lookup returned duplicate rows");
      const record = parseCanonicalRecord(rows[0]?.record_text, "mount_set.record_text");
      if (record.receiving_domain_ref !== domain || record.mount_set_hash !== mountSetHash || record.status !== "INACTIVE") {
        throw new OwnerLocalP2PostgresError("P2_DATABASE_MOUNT_SET_IDENTITY_MISMATCH", "mount-set readback identity mismatch");
      }
      assertMountSetIdentity(record, domain, mountSetHash);
      return record;
    },

    async read_active_mount_set_pointer({ receiving_domain_ref }) {
      const domain = exactDomain(receiving_domain_ref);
      const rows = await options.database.query<{ readonly record_text: string; readonly mount_set_hash: string; readonly physical_version: string }>(
        `select record_text, mount_set_hash, xmin::text as physical_version from ${pointerTable} where receiving_domain_ref=$1 for update`, [domain],
      );
      if (rows.length === 0) { pointerObserved = null; return undefined; }
      if (rows.length !== 1) throw new OwnerLocalP2PostgresError("P2_DATABASE_RECORD_INVALID", "duplicate active pointer");
      const row = rows[0]!;
      const record = parseCanonicalRecord(row.record_text, "active_pointer.record_text");
      if (record.receiving_domain_ref !== domain || record.status !== "ACTIVE" || sha256Value(record.mount_set_hash, "active_pointer.mount_set_hash") !== row.mount_set_hash) {
        throw new OwnerLocalP2PostgresError("P2_DATABASE_POINTER_IDENTITY_MISMATCH", "active pointer readback identity mismatch");
      }
      pointerObserved = { text: row.record_text, version: nonEmptyString(row.physical_version, "pointer physical version") };
      return record;
    },

    async switch_active_mount_set_pointer({ receiving_domain_ref, mount_set_hash, previous_active_pointer }) {
      writable();
      const domain = exactDomain(receiving_domain_ref);
      const mountSetHash = sha256Value(mount_set_hash, "mount_set_hash");
      const retained = await store.read_mount_set_record({receiving_domain_ref: domain, mount_set_hash: mountSetHash});
      if (!retained || !Array.isArray(retained.members) || retained.members.length === 0 ||
          retained.members.some(member => !verifiedMounts.has(String(objectValue(member, "member").mount_hash)))) {
        throw new OwnerLocalP2PostgresError("P2_DATABASE_UNVERIFIED_POINTER_TARGET", "every retained member must be reverified in the same transaction");
      }
      await readExactMembers(domain, retained);
      const observed = pointerObserved;
      if (observed === undefined || (observed === null ? previous_active_pointer !== undefined : previous_active_pointer === undefined || canonical(previous_active_pointer) !== observed.text)) {
        throw new OwnerLocalP2PostgresError("P2_DATABASE_POINTER_COMPARE_FAILED", "no matching transaction-local pointer observation");
      }
      const next = Object.freeze({ receiving_domain_ref: domain, mount_set_hash: mountSetHash, status: "ACTIVE" });
      const nextText = canonical(next);
      const rows = observed === null
        ? await options.database.query(`insert into ${pointerTable} (receiving_domain_ref, mount_set_hash, record_text) values ($1,$2,$3) on conflict (receiving_domain_ref) do nothing returning receiving_domain_ref`, [domain,mountSetHash,nextText])
        : await options.database.query(`update ${pointerTable} set mount_set_hash=$2, record_text=$3 where receiving_domain_ref=$1 and record_text=$4 and xmin::text=$5 returning receiving_domain_ref`, [domain,mountSetHash,nextText,observed.text,observed.version]);
      if (rows.length !== 1) throw new OwnerLocalP2PostgresError("P2_DATABASE_POINTER_COMPARE_FAILED", "pointer changed after transaction-local observation");
      pointerMutationDone = true;
      const readback = await store.read_active_mount_set_pointer({ receiving_domain_ref: domain });
      if (!readback || canonical(readback) !== nextText) throw new OwnerLocalP2PostgresError("P2_DATABASE_EXACT_READBACK_MISMATCH", "active pointer exact readback failed");
    },

    async reverify_implementation_material({ receiving_domain_ref, mount_hash, implementation_binding_hash, resolver_state }) {
      const domain = exactDomain(receiving_domain_ref);
      const mountHash = sha256Value(mount_hash, "mount_hash");
      const bindingHash = sha256Value(implementation_binding_hash, "implementation_binding_hash");
      if (sha256Json(resolver_state) !== bindingHash) {
        throw new OwnerLocalP2PostgresError("P2_IMPLEMENTATION_BINDING_HASH_MISMATCH", "resolver_state does not match mount implementation_binding_hash");
      }
      const retained = await store.read_mount_record({ receiving_domain_ref: domain, mount_hash: mountHash });
      if (!retained || retained.implementation_binding_hash !== bindingHash || canonical(retained.resolver_state) !== canonical(resolver_state)) {
        throw new OwnerLocalP2PostgresError("P2_DATABASE_MOUNT_IDENTITY_MISMATCH", "material reverify must use exact retained mount");
      }
      await readAndVerifyInstalledImplementationMaterial(
        resolverBinding(resolver_state),
        options.material_read_port,
      );
      verifiedMounts.add(mountHash);
    },

    async persist_dependency_binding_record({
      receiving_domain_ref,
      exact_owner_capability_ref,
      exact_receiving_operation_ref,
      exact_local_dependency_ref,
      active_mount_set_hash,
      binding_hash,
      binding,
    }) {
      writable();
      const domain = exactDomain(receiving_domain_ref);
      const ownerCapabilityRef = nonEmptyString(exact_owner_capability_ref, "exact_owner_capability_ref");
      const receivingOperationRef = nonEmptyString(exact_receiving_operation_ref, "exact_receiving_operation_ref");
      const localDependency = nonEmptyString(exact_local_dependency_ref, "exact_local_dependency_ref");
      const mountSetHash = sha256Value(active_mount_set_hash, "active_mount_set_hash");
      const bindingHash = sha256Value(binding_hash, "binding_hash");
      const identity = dependencyBindingIdentity(binding, domain, mountSetHash);
      if (
        identity.exact_owner_capability_ref !== ownerCapabilityRef
        || identity.exact_receiving_operation_ref !== receivingOperationRef
        || identity.exact_local_dependency_ref !== localDependency
        || identity.active_mount_set_hash !== mountSetHash
        || identity.binding_hash !== bindingHash
      ) {
        throw new OwnerLocalP2PostgresError(
          "P2_DATABASE_DEPENDENCY_BINDING_IDENTITY_MISMATCH",
          "dependency realization binding does not match the exact five-field durable key",
        );
      }
      // Separate durable dependency commit: current pointer, retained set and actual
      // installed bytes are checked again under this transaction's owner lock.
      await verifyCurrentProviderBinding(domain, mountSetHash, binding);
      const recordText = canonical(binding);
      await options.database.query(
        `insert into ${dependencyTableRequired()} (receiving_domain_ref, exact_owner_capability_ref, exact_receiving_operation_ref, exact_local_dependency_ref, active_mount_set_hash, binding_hash, record_text) values ($1,$2,$3,$4,$5,$6,$7) on conflict (receiving_domain_ref, exact_owner_capability_ref, exact_receiving_operation_ref, exact_local_dependency_ref, active_mount_set_hash) do nothing`,
        [domain, ownerCapabilityRef, receivingOperationRef, localDependency, mountSetHash, bindingHash, recordText],
      );
      const readback = await store.read_dependency_binding_record({
        receiving_domain_ref: domain,
        exact_owner_capability_ref: ownerCapabilityRef,
        exact_receiving_operation_ref: receivingOperationRef,
        exact_local_dependency_ref: localDependency,
        active_mount_set_hash: mountSetHash,
      });
      if (readback === undefined || canonical(readback) !== recordText) {
        throw new OwnerLocalP2PostgresError("P2_DATABASE_EXACT_READBACK_MISMATCH", "dependency realization binding exact database readback failed");
      }
      const readbackIdentity = dependencyBindingIdentity(readback, domain, mountSetHash);
      if (
        readbackIdentity.exact_owner_capability_ref !== ownerCapabilityRef
        || readbackIdentity.exact_receiving_operation_ref !== receivingOperationRef
        || readbackIdentity.exact_local_dependency_ref !== localDependency
        || readbackIdentity.active_mount_set_hash !== mountSetHash
        || readbackIdentity.binding_hash !== bindingHash
      ) {
        throw new OwnerLocalP2PostgresError(
          "P2_DATABASE_DEPENDENCY_BINDING_IDENTITY_MISMATCH",
          "dependency realization database readback identity mismatch",
        );
      }
    },

    async read_dependency_binding_record({
      receiving_domain_ref,
      exact_owner_capability_ref,
      exact_receiving_operation_ref,
      exact_local_dependency_ref,
      active_mount_set_hash,
    }) {
      const domain = exactDomain(receiving_domain_ref);
      const ownerCapabilityRef = nonEmptyString(exact_owner_capability_ref, "exact_owner_capability_ref");
      const receivingOperationRef = nonEmptyString(exact_receiving_operation_ref, "exact_receiving_operation_ref");
      const localDependency = nonEmptyString(exact_local_dependency_ref, "exact_local_dependency_ref");
      const mountSetHash = sha256Value(active_mount_set_hash, "active_mount_set_hash");
      const pointer = await store.read_active_mount_set_pointer({receiving_domain_ref: domain});
      if (!pointer || pointer.mount_set_hash !== mountSetHash) throw new OwnerLocalP2PostgresError("P2_DATABASE_DEPENDENCY_BINDING_IDENTITY_MISMATCH", "dependency lookup is not for current active mount set");
      const rows = await options.database.query<{ readonly record_text: string; readonly binding_hash: string }>(
        `select record_text, binding_hash from ${dependencyTableRequired()} where receiving_domain_ref=$1 and exact_owner_capability_ref=$2 and exact_receiving_operation_ref=$3 and exact_local_dependency_ref=$4 and active_mount_set_hash=$5`,
        [domain, ownerCapabilityRef, receivingOperationRef, localDependency, mountSetHash],
      );
      if (rows.length === 0) return undefined;
      if (rows.length !== 1) throw new OwnerLocalP2PostgresError("P2_DATABASE_RECORD_INVALID", "dependency binding lookup returned duplicate rows");
      const record = parseCanonicalRecord(rows[0]?.record_text, "dependency_binding.record_text");
      const identity = dependencyBindingIdentity(record, domain, mountSetHash);
      if (
        identity.exact_owner_capability_ref !== ownerCapabilityRef
        || identity.exact_receiving_operation_ref !== receivingOperationRef
        || identity.exact_local_dependency_ref !== localDependency
        || identity.active_mount_set_hash !== mountSetHash
        || identity.binding_hash !== rows[0]?.binding_hash
      ) {
        throw new OwnerLocalP2PostgresError(
          "P2_DATABASE_DEPENDENCY_BINDING_IDENTITY_MISMATCH",
          "dependency realization database record does not match the exact five-field key",
        );
      }
      await verifyCurrentProviderBinding(domain, mountSetHash, record);
      return record;
    },
  };

  // Storage-side rejoin: semantic verification/authority is still the caller's
  // responsibility. Never use a V0128 recovery handler as a V0140 hash verifier.
  async function readExactMembers(domain: string, retained: JsonObject): Promise<readonly JsonObject[]> {
    if (!Array.isArray(retained.members) || !retained.members.length) throw new OwnerLocalP2PostgresError("P2_DATABASE_MOUNT_SET_IDENTITY_MISMATCH","empty retained set");
    const records: JsonObject[] = [];
    for (const value of retained.members) {
      const member = objectValue(value,"member");
      const mount = await store.read_mount_record({receiving_domain_ref:domain,mount_hash:sha256Value(member.mount_hash,"member.mount_hash")});
      if (!mount || objectValue(mount.verified_publication,"verified_publication").capability_contract_ref !== member.provider_capability_contract_ref) {
        throw new OwnerLocalP2PostgresError("P2_DATABASE_MOUNT_SET_IDENTITY_MISMATCH","member must resolve exact retained same-owner mount");
      }
      records.push(mount);
    }
    return records;
  }
  async function verifyCurrentProviderBinding(domain: string, hash: string, binding: JsonObject): Promise<void> {
    const pointer = await store.read_active_mount_set_pointer({receiving_domain_ref:domain});
    if (!pointer || pointer.mount_set_hash !== hash) throw new OwnerLocalP2PostgresError("P2_DATABASE_DEPENDENCY_BINDING_IDENTITY_MISMATCH","current pointer mismatch");
    const retained = await store.read_mount_set_record({receiving_domain_ref:domain,mount_set_hash:hash});
    if (!retained) throw new OwnerLocalP2PostgresError("P2_DATABASE_MOUNT_SET_IDENTITY_MISMATCH","retained set missing");
    const mounts = await readExactMembers(domain,retained);
    for (const mount of mounts) {
      await store.reverify_implementation_material({receiving_domain_ref:domain,mount_hash:sha256Value(mount.mount_hash,"mount_hash"),
        implementation_binding_hash:sha256Value(mount.implementation_binding_hash,"implementation_binding_hash"),
        resolver_state:objectValue(mount.resolver_state,"resolver_state")});
    }
    const provider = objectValue(binding.verified_provider_binding,"verified_provider_binding");
    const selected = mounts.filter(m => m.mount_hash === provider.mount_hash);
    if (selected.length !== 1 || selected[0]!.publication_hash !== provider.publication_hash ||
        selected[0]!.implementation_binding_hash !== provider.implementation_binding_hash) {
      throw new OwnerLocalP2PostgresError("P2_DATABASE_DEPENDENCY_BINDING_IDENTITY_MISMATCH","provider binding not in current exact active set");
    }
    const publication = objectValue(selected[0]!.verified_publication,"verified_publication");
    if (!Array.isArray(publication.q_interface_bindings)) throw new OwnerLocalP2PostgresError("P2_V0140_DEPENDENCY_BINDING_REQUIRED","verified V0140 publication q_interface_bindings required");
    const interfaces = publication.q_interface_bindings.map(v=>objectValue(v,"q_interface_binding")).filter(v=>v.interface_ref===provider.exact_interface_ref);
    if (interfaces.length !== 1) throw new OwnerLocalP2PostgresError("P2_DATABASE_DEPENDENCY_BINDING_IDENTITY_MISMATCH","exact Interface not in selected publication");
    exactFields(interfaces[0]!,["interface_ref","operation_ref","request_contract_ref","response_contract_ref","stable_error_contract_ref","outcome_contract_ref"],"q_interface_binding");
    for (const value of Object.values(interfaces[0]!)) nonEmptyString(value,"q_interface_binding field");
    if (sha256Json(interfaces[0]) !== provider.interface_binding_hash) throw new OwnerLocalP2PostgresError("P2_DATABASE_DEPENDENCY_BINDING_HASH_MISMATCH","exact Interface binding hash mismatch");
  }

  return Object.freeze(store);
}

/** Non-business transaction hook used only at the owner-local persistence boundary. */
export type OwnerStoreTransaction = <T>(receivingDomainRef: string, work: (store: P2ConsumerRealizationPersistence) => Promise<T>) => Promise<T>;

export interface OwnerStoreConnectionOptions {
  readonly scope: PhysicalConnectionScope;
  readonly receiving_domain_ref: string;
  readonly database_role: string;
  readonly ca_certificate_path: string;
  readonly acquire_machine_token: (audience: string) => Promise<string>;
  readonly material_read_port: LocalImplementationMaterialReadPort;
}
export type OwnerStore = P2ConsumerRealizationPersistence & { readonly runOwnerTransaction: OwnerStoreTransaction };

/** P2 V0140 M04: the physical owner, not P2 or a business Instance, owns the
 * native PostgreSQL connection. All four table writes use a real pinned session
 * transaction and exact same-owner key. No SQLite, local fact store, or provider tables. */
export async function withOwnerStore<T>(options: OwnerStoreConnectionOptions, work: (store: OwnerStore) => Promise<T>): Promise<T> {
  const domain = nonEmptyString(options.receiving_domain_ref, "receiving_domain_ref");
  return await withPhysicalPostgresCredentials(options.scope, options.acquire_machine_token, async credentials => {
    if (credentials.username !== options.database_role) throw new OwnerLocalP2PostgresError("P2_DATABASE_OWNER_SCOPE_MISMATCH", "unexpected database login role");
    const schema = credentials.schema;
    const tables: OwnerLocalP2PostgresTables = {
      consumer_mount: `${schema}.p2_mount_record_v0122_fact`,
      consumer_mount_set: `${schema}.p2_mount_set_record_fact`,
      consumer_active_mount_set_pointer: `${schema}.p2_active_mount_set_pointer_fact`,
      consumer_dependency_binding: `${schema}.p2_dependency_binding_fact`,
    };
    for (const value of Object.values(tables)) tableIdentifier(value, "owner table");
    const sql = postgres({
      host: credentials.host, port: credentials.port, database: credentials.database,
      username: credentials.loginUsername, password: credentials.password,
      ssl: { ca: readFileSync(options.ca_certificate_path, "utf8"), rejectUnauthorized: true,
        servername: credentials.host, checkServerIdentity },
      max: 1, prepare: false,
    });
    let open = true;
    try {
      const identity = await sql.unsafe("select current_database() as db,current_user as role,has_schema_privilege(current_user,$1,'USAGE') as allowed", [schema]);
      if (identity.length !== 1 || identity[0]?.db !== credentials.database || identity[0]?.role !== options.database_role || identity[0]?.allowed !== true) {
        throw new OwnerLocalP2PostgresError("P2_DATABASE_OWNER_SCOPE_MISMATCH", "database session identity or owner schema rejected");
      }
      for (const table of Object.values(tables)) {
        const permission = await sql.unsafe("select has_table_privilege(current_user,$1,'SELECT') as readable,has_table_privilege(current_user,$1,'INSERT') as insertable", [table]);
        if (permission[0]?.readable !== true || permission[0]?.insertable !== true) throw new OwnerLocalP2PostgresError("P2_DATABASE_OWNER_SCOPE_MISMATCH", "exact owner table access missing");
      }
      const runOwnerTransaction = async <U>(requestedDomain: string, action: (store: P2ConsumerRealizationPersistence) => Promise<U>): Promise<U> => {
        if (!open || requestedDomain !== domain) throw new OwnerLocalP2PostgresError("P2_DATABASE_OWNER_SCOPE_MISMATCH", "transaction outside authorized owner scope");
        return await sql.begin(async tx => {
          // Serialize even the first activation (where no pointer row yet exists).
          // This is a transaction-scoped physical lock, not a business revision.
          await tx.unsafe("select pg_advisory_xact_lock(hashtextextended($1,0))", [`P2_OWNER_STORE:${schema}:${domain}`]);
          let active = true;
          const database: PostgresQueryPort = {
            async query<Row extends JsonObject = JsonObject>(statement: string, parameters: readonly unknown[] = []): Promise<readonly Row[]> {
              if (!active) throw new OwnerLocalP2PostgresError("P2_DATABASE_TRANSACTION_CLOSED", "transaction port expired");
              const bound = parameters.map(value => {
                if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean" && value !== null) {
                  throw new OwnerLocalP2PostgresError("P2_DATABASE_RECORD_INVALID", "invalid bound SQL parameter");
                }
                return value;
              });
              return await tx.unsafe(statement, bound) as unknown as readonly Row[];
            },
          };
          try { return await action(createTransactionStore({ database, tables, receiving_domain_ref: domain, material_read_port: options.material_read_port })); }
          finally { active = false; }
        }) as U;
      };
      const root: OwnerStore = {
        runOwnerTransaction,
        persist_mount_record: input => runOwnerTransaction(input.receiving_domain_ref, tx => tx.persist_mount_record(input)),
        read_mount_record: input => runOwnerTransaction(input.receiving_domain_ref, tx => tx.read_mount_record(input)),
        persist_mount_set_record: input => runOwnerTransaction(input.receiving_domain_ref, tx => tx.persist_mount_set_record(input)),
        read_mount_set_record: input => runOwnerTransaction(input.receiving_domain_ref, tx => tx.read_mount_set_record(input)),
        read_active_mount_set_pointer: input => runOwnerTransaction(input.receiving_domain_ref, tx => tx.read_active_mount_set_pointer(input)),
        reverify_implementation_material: input => runOwnerTransaction(input.receiving_domain_ref, tx => tx.reverify_implementation_material(input)),
        persist_dependency_binding_record: input => runOwnerTransaction(input.receiving_domain_ref, tx => tx.persist_dependency_binding_record(input)),
        read_dependency_binding_record: input => runOwnerTransaction(input.receiving_domain_ref, tx => tx.read_dependency_binding_record(input)),
        async switch_active_mount_set_pointer() {
          throw new OwnerLocalP2PostgresError("P2_DATABASE_TRANSACTION_REQUIRED", "pointer switch requires verified transaction-local activation");
        },
      };
      return await work(Object.freeze(root));
    } finally { open = false; await sql.end({timeout: 5}); }
  });
}
