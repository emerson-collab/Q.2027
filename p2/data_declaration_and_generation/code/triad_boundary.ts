import { isDeepStrictEqual } from 'node:util';
import { canonical_content_hash_v1 } from '../../../p1/runtime/code/stage_extension_contract.ts';
import { blocked, is_record, require_explicit_inputs, type OperationContext } from '../../shared/code/boundary.ts';
import { categories, ctx, ensure, need, checkFiles, checkSet, exactSet, copySet, orderedHash, orderedFileHashes, sameBytes,
  type CommitEvidence, type CurrentPointer, type EncodingPort, type FileValue, type Material, type SetValue, type TriadValue } from '../../shared/code/technical.ts';
import { DATA_FILES, type DataCategory } from '../../shared/code/categories.ts';
import { sha256_bytes, check_exact_readback } from '../../shared/code/byte_integrity.ts';
import { requireResolved, type ResolvedBindings, type BindingView } from '../../mount_slot_binding/code/resolution.ts';
import { selectBindings } from '../../shared/code/bindings.ts';
import { digest_text, verify_file_wire, verify_set_wire } from './data_wire_format.ts';
import { handler as staticHandler } from '../expose_static_data/code/handler.ts';
import { handler as dynamicHandler } from '../expose_dynamic_data/code/handler.ts';
import { handler as runtimeHandler } from '../expose_runtime_data/code/handler.ts';
const handlers = { STATIC: staticHandler, DYNAMIC: dynamicHandler, RUNTIME: runtimeHandler };
export interface TriadInput { source: string; generation: string; bindings: readonly string[]; binding_executions: readonly { binding: string; request: unknown; dependencies: unknown }[] }
/** Commit writes the staged files, immutable record and pointer as one atomic
 * unit. verify_current reads the new selection inside that unit, before it is
 * published. Any failure rolls the unit back to its previous current. */
export interface SetStage {
  write(file: FileValue): void;
  read(name: string): Uint8Array;
  commit(set: SetValue, verify_current: () => void): void;
  abort(): void;
}
export interface TriadStore {
  readonly provider_domain_ref: string;
  /** Resolve the authoritative pointer and the record and files it selects in one Store read. */
  current(): SetValue | undefined;
  begin(): SetStage;
  encoding?: EncodingPort;
}
const committed = new WeakMap<object, SetValue>();
type FileOrigin = Readonly<{ source_ref: string; generation_ref: string }>;
const serialized = new WeakMap<FileValue, { origin: FileOrigin; digest: string }>();
const stage_readbacks = new WeakMap<SetStage, { files: readonly FileValue[]; from_one_serialization: boolean }>();
export interface CommitResult { readonly value: SetValue }
export function committedValue(value: unknown): CommitResult {
  const found = typeof value === 'object' && value !== null ? committed.get(value) : undefined;
  ensure(found, 'UNCOMMITTED_SET', 'Only a successful complete M02 commit may populate COMMITTED_TRIAD');
  return { value: copySet(found) };
}
export function match_declared_bindings(input: TriadInput, mounts: unknown): readonly BindingView[] {
  requireResolved(mounts);
  const bindings = mounts.expose_bindings.filter(b => b.category !== 'CAPABILITY');
  ensure(input && Array.isArray(input.bindings) && Array.isArray(input.binding_executions), 'EXECUTION_INPUT', 'Bindings and binding_executions required');
  const exact = (ids: readonly string[]) => ids.length === bindings.length && new Set(ids).size === ids.length && bindings.every(b => ids.includes(b.id));
  ensure(exact(input.bindings) && exact(input.binding_executions.map(e => e.binding)), 'BINDING_EXECUTION_MISMATCH', 'Exactly one execution per declared data binding; no undeclared binding');
  ensure(typeof input.source === 'string' && input.source.length && typeof input.generation === 'string' && input.generation.length, 'SET_IDENTITY', 'Source and generation required');
  for (const e of input.binding_executions) {
    const b = bindings.find(b => b.id === e.binding)!;
    ensure(is_record(e.request) && e.request.binding === b.id && e.request.selection === b.selection && e.dependencies != null,
      'EXECUTION_MEMBERS', 'Execution request/dependencies must exactly select its binding before any handler executes');
  }
  return bindings;
}
export function execute_category_handlers(input: TriadInput, mounts: ResolvedBindings, index: readonly BindingView[]): readonly Material[] {
  // Capture all execution members before the first external reader can change the caller's list.
  const executions = input.binding_executions.map(e => Object.freeze({ binding: e.binding, request: e.request, dependencies: e.dependencies }));
  return index.map(b => {
    const e = executions.find(e => e.binding === b.id)!;
    // Earlier external readers may mutate later request objects. A still-valid
    // request for another binding must not replace this index entry's source.
    ensure(is_record(e.request) && e.request.binding === b.id && e.request.selection === b.selection,
      'EXECUTION_MEMBERS', 'Execution request must retain its indexed M01 binding/selection before dispatch');
    const c = b.category as DataCategory;
    return structuredClone(handlers[c](e.request, e.dependencies, selectBindings(mounts, 'expose_bindings', c)).runtime_result.material_envelope);
  });
}
export function serialize_files(materials: readonly Material[], encoding?: EncodingPort,
  identity?: Pick<TriadValue, 'source' | 'generation'>): readonly FileValue[] {
  const codec = need(encoding && typeof encoding.serialize === 'function' && typeof encoding.decode === 'function' ? encoding : undefined, 'M02 step 3: authenticated source material projection for the V0140 file record is required');
  const origin = identity && { source_ref: identity.source, generation_ref: identity.generation };
  return categories.map(category => {
    const selected = structuredClone(materials.filter(m => m.category === category));
    selected.sort((a, b) => a.binding < b.binding ? -1 : Number(a.binding > b.binding));
    const encoded = codec.serialize(category, structuredClone(selected));
    ensure(encoded instanceof Uint8Array, 'SERIALIZATION_BYTES', 'Serializer must return bytes');
    const bytes = Uint8Array.from(encoded);
    const { binding_refs } = verify_file_wire(bytes, category);
    ensure(isDeepStrictEqual(binding_refs, selected.map(material => material.binding)), 'SERIALIZATION_CONTENT',
      'The canonical file must contain all and only the selected binding identities');
    const decoded = codec.decode(category, Uint8Array.from(bytes));
    // Check preservation of the independently validated caller-side material view.
    ensure(isDeepStrictEqual(decoded, selected), 'SERIALIZATION_CONTENT', 'Serialized file must contain all and only selected binding materials');
    const file = { category, name: DATA_FILES[category], bytes, hash: sha256_bytes(bytes), ...origin };
    if (origin) serialized.set(file, { origin, digest: digest_text(file.hash) });
    return file;
  });
}
export function write_and_readback(files: readonly FileValue[], stage: SetStage): readonly FileValue[] {
  stage_readbacks.delete(stage);
  checkFiles(files);
  const origin = serialized.get(files[0]!)?.origin;
  const from_one_serialization = !!origin && files.every(file => {
    const stamped = serialized.get(file);
    return stamped?.origin === origin && stamped.digest === digest_text(file.hash)
      && file.source_ref === origin.source_ref && file.generation_ref === origin.generation_ref;
  });
  const written = structuredClone(files);
  for (const f of written) stage.write(structuredClone(f));
  const readback = written.map(f => {
    const bytes = stage.read(f.name);
    check_exact_readback(f.bytes, bytes);
    return { ...f, bytes: Uint8Array.from(bytes), hash: sha256_bytes(bytes) };
  });
  stage_readbacks.set(stage, { files: structuredClone(readback), from_one_serialization });
  return readback;
}
function commitEvidence(set: TriadValue, provider_domain_ref: string, context: OperationContext,
  encoding?: EncodingPort): CommitEvidence {
  checkSet(set, context);
  for (const file of set.files) {
    ensure(file.source_ref === set.source, 'TRIAD_SOURCE', 'Every file must belong to the exact source snapshot', context);
    ensure(file.generation_ref === set.generation, 'TRIAD_GENERATION', 'Every file must belong to the same committed Generation', context);
  }
  const contracts = verify_set_wire(set.files, context);
  ensure(sameBytes(orderedHash(set.files, encoding, context), set.hash), 'SET_HASH', 'Set must match the recomputed ordered tuple hash', context);
  const record = { provider_domain_ref, source_ref: set.source, generation_ref: set.generation, ...contracts,
    ordered_file_hashes: orderedFileHashes(set.files), triad_set_hash: digest_text(set.hash) };
  return { ...record, commit_ref: canonical_content_hash_v1(record) };
}

function pointerFor({ provider_domain_ref, source_ref, generation_ref, commit_ref }: CommitEvidence): CurrentPointer {
  return { provider_domain_ref, source_ref, generation_ref, commit_ref };
}

/** Check all value relations. Callers establish authority separately against the owning Store's selection. */
export function verify_commit_evidence(value: unknown, provider: string, context: OperationContext,
  encoding?: EncodingPort): asserts value is SetValue {
  ensure(is_record(value) && is_record(value.committed_set_evidence), 'UNCOMMITTED_SET', 'Provider commit record is required', context);
  ensure(value.committed_set_evidence.provider_domain_ref === provider, 'PEER_SOURCE', 'Commit must belong to the selected Provider domain', context);
  const set = value as unknown as SetValue;
  const expected = commitEvidence(set, provider, context, encoding);
  ensure(isDeepStrictEqual(set.committed_set_evidence, expected), 'TRIAD_COMMIT_EVIDENCE', 'Closed Provider commit record must match the exact source, Generation, files and tuple', context);
  ensure(isDeepStrictEqual(set.current_pointer, pointerFor(expected)), 'TRIAD_CURRENT_POINTER', 'Current Pointer must select this exact Provider commit and Generation', context);
}

export function commit_whole_set(store: TriadStore, stage: SetStage, set: TriadValue, encoding: EncodingPort): CommitResult {
  const provider = store.provider_domain_ref;
  ensure(typeof provider === 'string' && provider.length && provider.trim() === provider,
    'TRIAD_PROVIDER_STORE', 'Exact owning Provider Store identity is required');
  const evidence = commitEvidence(set, provider, ctx, encoding);
  const candidate = copySet({ ...set, committed_set_evidence: evidence, current_pointer: pointerFor(evidence) });
  const staged = stage_readbacks.get(stage);
  ensure(staged, 'TRIAD_STAGE_READBACK', 'Commit requires exact readback from this stage');
  ensure(staged.from_one_serialization, 'TRIAD_FILE_ORIGIN', 'Commit requires all files from one local serialization');
  exactSet(candidate, { ...candidate, files: staged.files });
  stage_readbacks.delete(stage);
  const prior = store.current();
  const previous = prior && copySet(prior);
  let readback: SetValue | undefined;
  try {
    stage.commit(copySet(candidate), () => {
      const current = store.current();
      ensure(current, 'COMMIT_RESULT', 'Store must read back the exact commit selected by Current');
      verify_commit_evidence(current, provider, ctx);
      exactSet(candidate, current);
      readback = copySet(current);
    });
    ensure(readback, 'COMMIT_RESULT', 'Store must verify the selection inside the atomic commit');
  } catch (error) {
    const after = store.current();
    ensure((!previous && !after) || (previous && after), 'COMMIT_PRESERVATION', 'Failed atomic commit changed current');
    if (previous && after) exactSet(previous, after);
    throw error;
  }
  const result = Object.freeze({ value: copySet(readback) });
  committed.set(result, readback);
  return result;
}
export function realize_data_triad(input: unknown, store: unknown, mount_bindings: unknown): CommitResult {
  const context = { module: 'data_declaration_and_generation', operation: 'realize_data_triad' } as const;
  require_explicit_inputs(context, { input, store, mount_bindings });
  if (!is_record(input) || !('bindings' in input)) return blocked(context, 'DataTriadRealizationInput adapter required; canonical three-file JSON byte serialization and tuple ordering/byte encoding remain separately gated');
  const typed = input as unknown as TriadInput;
  const index = match_declared_bindings(typed, mount_bindings);
  const source = typed.source, generation = typed.generation;
  const exposure_results = execute_category_handlers(typed, mount_bindings as ResolvedBindings, index);
  const s = store as TriadStore;
  const file_results = serialize_files(exposure_results, s.encoding, { source, generation });
  const stage = s.begin();
  try {
    const readback_hashes = write_and_readback(file_results, stage);
    const triad_set_hash = orderedHash(readback_hashes, s.encoding);
    return commit_whole_set(s, stage, { source, generation, files: readback_hashes, hash: triad_set_hash }, need(s.encoding, 'Exact encoding dependency required'));
  } catch (e) { stage.abort(); throw e; }
}
