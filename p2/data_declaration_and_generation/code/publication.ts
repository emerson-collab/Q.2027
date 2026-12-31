import { postgresPublicationRecorder, PublicationRecordingError, type PublicationRecorder } from '../../shared/code/publication_recording.ts';
import type { RecordingOptions } from '../../shared/code/recording_connection.ts';
import { createHash, sign, verify, type KeyObject } from 'node:crypto';
import { deep_freeze, exact_ref } from '#q/p0/runtime_contract';
import { canonical_content_hash_v1, canonical_json_v1 } from '../../../p1/runtime/code/stage_extension_contract.ts';
import { assert_provider_handoff, assert_source, type P1SourceSnapshot, type ProviderStaticHandoff } from '../../../p1/runtime/code/stage_extension_contract.ts';
import type { OwnerArtifactBinding, OwnerInterfaceBinding } from '../../../p1/runtime/code/stage_extension_contract.ts';
import { needCapabilityBinding, type ResolvedBindings } from '../../mount_slot_binding/code/resolution.ts';
import type { OwnerLocalPublicationPersistencePort, VerifyPublishedArtifact } from '../publish_capability/code/handler.ts';
import { persist_published_capability_with_owner } from '../publish_capability/code/handler.ts';
import { verifyPublication, buildPublication, canonical } from '../../shared/code/publication_wire.ts';
import { ensure } from '../../shared/code/technical.ts';
import { is_record, reject, type OperationContext } from '../../shared/code/boundary.ts';
import ts from 'typescript';
import {readAndVerifyInstalledImplementationMaterial,type LocalImplementationMaterialReadPort} from '../../data_reception_and_access/code/implementation_material_runtime.ts';
import {sha256Json} from '../../shared/code/publication_wire.ts';

const context = { module: 'data_declaration_and_generation', operation: 'publish_capability' } as const;
export interface PublicationIdentity {
  readonly provider_domain_ref: string;
  readonly publication_ref: string;
  readonly publication_hash: string;
}
export interface PublicationRecord extends PublicationIdentity {
  readonly capability_contract_ref: string;
  readonly capability_contract_content_hash: string;
  readonly q_interface_bindings: readonly OwnerInterfaceBinding[];
  readonly publication_artifact_binding: OwnerArtifactBinding;
  readonly provider_endpoint_projection: readonly { slot_ref: string; direction: 'OUTPUT'; value_type: string }[];
  readonly authorized_surface_binding: ProviderStaticHandoff['authority_binding'];
}
export interface PublicationDelivery {
  readonly bytes: Uint8Array;
  readonly commit_signature: Uint8Array;
}
export interface ProviderPublicationAuthority {
  readonly publication_ref: string;
  readonly handoff: ProviderStaticHandoff;
  readonly contract_source: P1SourceSnapshot;
  readonly contract_source_ref: string;
  readonly publicationRecording: RecordingOptions | PublicationRecorder;
  readonly store: OwnerLocalPublicationPersistencePort;
  readonly verifyArtifact: VerifyPublishedArtifact;
  readonly implementation_bytes: Uint8Array;
  /** Existing runtime material reader for package representation, not a Q Interface. */
  readonly material_read_port?: LocalImplementationMaterialReadPort;
  readonly local_material_binding_ref?: string;
}
const commits = new WeakMap<PublicationIdentity, {store: OwnerLocalPublicationPersistencePort; record: PublicationRecord; verifyArtifact: VerifyPublishedArtifact}>();
const digest = (value: unknown) => typeof value === 'string' && /^sha256:[0-9a-f]{64}$/.test(value);
export function raw_hash(bytes: Uint8Array): string {
  return 'sha256:' + createHash('sha256').update(bytes).digest('hex');
}
export function canonical_bytes(value: unknown): Buffer {
  return Buffer.from(canonical_json_v1(value), 'utf8');
}
export function decode_canonical(bytes: Uint8Array, ctx: OperationContext): unknown {
  try {
    const parsed: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (Buffer.from(bytes).equals(canonical_bytes(parsed))) return parsed;
  } catch {
    // Invalid UTF-8, number or JSON has the same wire-rejection boundary.
  }
  return reject(ctx, 'PUBLICATION_CANONICAL_BYTES', 'Expected the exact canonical UTF-8 JSON bytes');
}
function closed(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return is_record(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}
function ordered<T>(items: readonly T[], key: (item: T) => string): boolean {
  return items.every((item,index) => index === 0 || key(items[index-1]!) < key(item));
}
export function validate_identity(value: unknown, ctx: OperationContext): asserts value is PublicationIdentity {
  ensure(closed(value, ['provider_domain_ref', 'publication_ref', 'publication_hash'])
    && exact_ref(value.provider_domain_ref) && exact_ref(value.publication_ref) && digest(value.publication_hash),
  'PUBLICATION_IDENTITY', 'Expected an exact Provider, Publication and hash selection', ctx);
}
export function publication_identity(r: PublicationRecord): PublicationIdentity {
  return { provider_domain_ref: r.provider_domain_ref, publication_ref: r.publication_ref, publication_hash: r.publication_hash };
}
export function decode_publication(bytes: Uint8Array, ctx: OperationContext): PublicationRecord {
  const record = decode_canonical(bytes, ctx);
  ensure(closed(record, ['provider_domain_ref', 'publication_ref', 'publication_hash', 'capability_contract_ref',
    'capability_contract_content_hash', 'q_interface_bindings', 'publication_artifact_binding',
    'provider_endpoint_projection', 'authorized_surface_binding']), 'PUBLICATION_SHAPE', 'Expected the closed Publication record', ctx);
  const { publication_hash, ...preimage } = record;
  ensure(exact_ref(record.provider_domain_ref) && exact_ref(record.publication_ref) && exact_ref(record.capability_contract_ref)
    && digest(record.capability_contract_content_hash) && digest(publication_hash)
    && publication_hash === canonical_content_hash_v1(preimage), 'PUBLICATION_HASH', 'Exact identity and canonical Publication hash required', ctx);
  const artifact = record.publication_artifact_binding;
  ensure(closed(artifact, ['artifact_ref', 'content_hash', 'provider_neutral_locator_binding', 'entry_symbol_ref'])
    && exact_ref(artifact.artifact_ref) && typeof artifact.entry_symbol_ref === 'string' && artifact.entry_symbol_ref.length > 0
    && exact_ref(artifact.provider_neutral_locator_binding) && digest(artifact.content_hash), 'PUBLICATION_ARTIFACT', 'Invalid executable binding', ctx);
  const authority = record.authorized_surface_binding;
  ensure(closed(authority, ['owner_ref', 'static_extraction_authority_ref', 'source_integrity_ref'])
    && exact_ref(authority.owner_ref) && exact_ref(authority.static_extraction_authority_ref)
    && exact_ref(authority.source_integrity_ref), 'PUBLICATION_OWNER', 'Invalid Provider P1 authority binding', ctx);
  const interfaces = record.q_interface_bindings;
  ensure(Array.isArray(interfaces) && interfaces.length > 0 && interfaces.every(item => closed(item,
    ['interface_ref','operation_ref','request_contract_ref','response_contract_ref','stable_error_contract_ref','outcome_contract_ref'])
    && Object.values(item).every(exact_ref)) && ordered(interfaces, item => item.interface_ref), 'PUBLICATION_INTERFACES', 'Invalid public Interface closure', ctx);
  const endpoints = record.provider_endpoint_projection;
  ensure(Array.isArray(endpoints) && endpoints.length > 0 && endpoints.every(item => closed(item, ['slot_ref','direction','value_type'])
    && exact_ref(item.slot_ref) && item.direction === 'OUTPUT' && item.value_type === 'CapabilityPublicationBinding')
    && ordered(endpoints, item => item.slot_ref), 'PUBLICATION_ENDPOINTS', 'Invalid public endpoint projection', ctx);
  return deep_freeze(record as unknown as PublicationRecord);
}
export function expected_source(handoff: ProviderStaticHandoff) {
  assert_provider_handoff(handoff);
  const endpoints = handoff.endpoints.map(endpoint => ({ ...endpoint, direction: 'OUTPUT' as const }));
  return {
    provider_domain_ref: handoff.provider_domain_ref,
    capability_contract_ref: handoff.capability_contract_ref,
    capability_contract_content_hash: handoff.capability_contract_content_hash,
    q_interface_bindings: handoff.q_interface_bindings,
    publication_artifact_binding: handoff.artifact_binding,
    provider_endpoint_projection: endpoints,
    authorized_surface_binding: handoff.authority_binding,
  };
}

/** Validate the declared V0190 public entry against the exact source module without loading or invoking it. */
export function verify_implementation(bytes: Uint8Array, artifact: OwnerArtifactBinding, ctx: OperationContext): void {
  ensure(bytes instanceof Uint8Array && raw_hash(bytes) === artifact.content_hash,
    'IMPLEMENTATION_HASH', 'Executable original bytes disagree with declared hash', ctx);
  const name = artifact.entry_symbol_ref.includes('#') && !artifact.entry_symbol_ref.includes('#/') ? artifact.entry_symbol_ref.split('#').at(-1) : artifact.entry_symbol_ref.split('/').at(-1);
  const source = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const file = ts.createSourceFile('entry.mts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const diagnostics = ts.transpileModule(source, { fileName: 'entry.mts', reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext } }).diagnostics;
  const callable = file.statements.some(stmt => {
    if (!ts.isFunctionDeclaration(stmt) && !ts.isVariableStatement(stmt)) return false;
    if (!stmt.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)
        || stmt.modifiers.some(modifier => modifier.kind === ts.SyntaxKind.DefaultKeyword)) return false;
    if (ts.isFunctionDeclaration(stmt)) return stmt.name?.text === name && !!stmt.body;
    return !!(stmt.declarationList.flags & ts.NodeFlags.Const) && stmt.declarationList.declarations.some(decl => ts.isIdentifier(decl.name) && decl.name.text === name
      && decl.initializer && (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer)));
  });
  ensure(!!name && callable && !diagnostics?.some(d => d.category === ts.DiagnosticCategory.Error),
    'IMPLEMENTATION_ENTRY', 'The exact executable must declare the callable named Provider export', ctx);
}

/** Exact M01 Provider Owner handoff and existing asynchronous Owner-local
 * durability boundary; no donor SQLite implementation. */
export async function publish_capability(capability_binding: ResolvedBindings, authority: ProviderPublicationAuthority): Promise<PublicationIdentity> {
  ensure(authority && authority.store && typeof authority.verifyArtifact==="function" && exact_ref(authority.publication_ref),
    'PUBLICATION_AUTHORITY','Exact Provider identity, durable readback and material verifier required',context);
  const source=expected_source(authority.handoff);
  needCapabilityBinding(capability_binding,'expose_bindings',authority.handoff,authority.publication_ref);
  const artifact=source.publication_artifact_binding;
  const bytes=Buffer.from(authority.implementation_bytes);
  ensure(raw_hash(bytes)===artifact.content_hash,'IMPLEMENTATION_HASH','Exact executable representation hash required',context);
  const record=buildPublication({...source,publication_ref:authority.publication_ref});
  if(bytes.subarray(0,7).toString('utf8')==='QCPIM1\n'){
    // Reuse the already accepted QCPIM1 reader, manifest and leaf hashes.
    // The callable entry is checked without execution before publication.
    ensure(authority.material_read_port && typeof authority.local_material_binding_ref==='string' && authority.local_material_binding_ref.length>0,'IMPLEMENTATION_READBACK','Exact Owner-local material reader required for package representation',context);
    const preimage={publication_hash:String(record.publication_hash),implementation_artifact_ref:artifact.artifact_ref,implementation_artifact_hash:artifact.content_hash,entry_symbol_ref:artifact.entry_symbol_ref,local_material_binding_ref:authority.local_material_binding_ref};
    const verified=await readAndVerifyInstalledImplementationMaterial({...preimage,binding_hash:sha256Json(preimage),verified:true},authority.material_read_port);
    const entry=verified.files.find(file=>file.relative_path===verified.public_entry_ref.split('#')[0]);
    ensure(entry,'IMPLEMENTATION_ENTRY','Declared callable entry leaf must exist in exact package',context);
    verify_implementation(entry.bytes,{...artifact,content_hash:entry.content_hash},context);
  }else verify_implementation(bytes,artifact,context);
  await authority.verifyArtifact(source.publication_artifact_binding as unknown as import('../../shared/code/publication_wire.ts').JsonObject,record);
  const verified=decode_publication(Buffer.from(canonical(record)),context);
  // The closed wire record binds the original contract by ref and hash.
  // Its projection name need not be the capability ID.
  const { contract_source, contract_source_ref, publicationRecording } = authority;
  assert_source(contract_source);
  const { capability_id, capability_contract_ref } = contract_source.view.capability_identity;
  ensure(capability_contract_ref === verified.capability_contract_ref &&
    contract_source.capability_contract_content_hash === verified.capability_contract_content_hash &&
    typeof capability_id === 'string' && capability_id.trim() &&
    typeof contract_source_ref === 'string' && contract_source_ref.trim() && publicationRecording,
    'PUBLICATION_AUTHORITY', 'Matching contract source, locator and publication recorder required', context);
  const recordPublication = typeof publicationRecording === 'function'
    ? publicationRecording : postgresPublicationRecorder(publicationRecording);

  await persist_published_capability_with_owner(record,authority.store);
  const completed = Object.freeze({
    capability_id,
    projection_ref: verified.capability_contract_ref,
    provider_domain_ref: verified.provider_domain_ref,
    contract_source_ref,
    publication_hash: verified.publication_hash,
    published_at: new Date().toISOString(),
  });
  try {
    await recordPublication(completed);
  } catch (cause) {
    throw new PublicationRecordingError(completed, cause);
  }
  const result=Object.freeze(publication_identity(verified));
  commits.set(result,{store:authority.store,record:verified,verifyArtifact:authority.verifyArtifact});
  return result;
}
export async function local_publication_notice(result: PublicationIdentity, local: string, ctx: OperationContext): Promise<PublicationIdentity> {
  const proof=commits.get(result);
  ensure(proof && local===proof.record.provider_domain_ref,'PUBLICATION_COMMIT','Notice requires exact local Provider commit',ctx);
  await read_committed_publication(proof.store,proof.record,result,proof.verifyArtifact,ctx);
  return {...result};
}
async function read_committed_publication(store:OwnerLocalPublicationPersistencePort,expected:PublicationRecord,selection:PublicationIdentity,verifyArtifact:VerifyPublishedArtifact,ctx:OperationContext):Promise<Buffer>{
  validate_identity(selection,ctx);
  const read=await store.read_publication_record({capability_contract_ref:expected.capability_contract_ref,publication_hash:selection.publication_hash});
  ensure(read,'PUBLICATION_COMMIT','Missing Provider durable readback',ctx);
  const bytes=Buffer.from(canonical(verifyPublication(read)));
  const record=decode_publication(bytes,ctx);
  ensure(canonical_json_v1(publication_identity(record))===canonical_json_v1(selection)&&canonical_json_v1(expected)===canonical_json_v1(record),'PUBLICATION_COMMIT','Provider readback differs from exact committed record',ctx);
  await verifyArtifact(record.publication_artifact_binding as unknown as import('../../shared/code/publication_wire.ts').JsonObject,record as unknown as import('../../shared/code/publication_wire.ts').JsonObject);
  return bytes;
}
// Opaque same-session evidence over the exact Store readback. No field is added to Publication bytes.
function commit_preimage(bytes: Uint8Array): Buffer {
  return Buffer.concat([Buffer.from('Q.P2.PUBLICATION.COMMITTED.\0', 'utf8'), Buffer.from(bytes)]);
}
export async function serve_committed_publication(store: OwnerLocalPublicationPersistencePort, expected: PublicationRecord, selection: PublicationIdentity,
  owner_store_key: KeyObject, verifyArtifact: VerifyPublishedArtifact): Promise<PublicationDelivery> {
  ensure(owner_store_key.type === 'private' && owner_store_key.asymmetricKeyType === 'ed25519',
    'PUBLICATION_PEER_KEY', 'Provider Store signing key required', context);
  const bytes = await read_committed_publication(store, expected, selection, verifyArtifact, context);
  return { bytes, commit_signature: sign(null, commit_preimage(bytes), owner_store_key) };
}
export function verify_peer_delivery(delivery: unknown, selection: PublicationIdentity, peer_store_key: KeyObject,
  ctx: OperationContext): PublicationRecord {
  ensure(closed(delivery, ['bytes','commit_signature']) && delivery.bytes instanceof Uint8Array
    && delivery.commit_signature instanceof Uint8Array && peer_store_key.type === 'public'
    && peer_store_key.asymmetricKeyType === 'ed25519'
    && verify(null, commit_preimage(delivery.bytes), peer_store_key, delivery.commit_signature),
  'PUBLICATION_PEER_PROOF', 'Exact readback evidence must verify against independently configured Provider Store key', ctx);
  const record = decode_publication(delivery.bytes, ctx);
  ensure(canonical_json_v1(publication_identity(record)) === canonical_json_v1(selection),
    'PUBLICATION_PEER', 'Publication bytes must match the selected peer ref and hash', ctx);
  return record;
}
