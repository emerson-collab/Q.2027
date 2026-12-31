/** Local calling conventions only. These interfaces are NOT Q schemas or authority. */
import { isDeepStrictEqual } from 'node:util';
import { blocked, is_record, reject, type OperationContext } from './boundary.ts';
import { DATA_FILES, type DataCategory } from './categories.ts';
import { sha256_bytes } from './byte_integrity.ts';
import { digest_text } from '../../data_declaration_and_generation/code/data_wire_format.ts';
export const categories = Object.freeze(Object.keys(DATA_FILES) as DataCategory[]);
export const ctx = { module: 'data_declaration_and_generation', operation: 'realize_data_triad' } as const;
export function ensure(value: unknown, code: string, detail: string, context: OperationContext = ctx): asserts value {
  if (!value) reject(context, code, detail);
}
export function need<T>(value: T | undefined, detail: string, context: OperationContext = ctx): T {
  if (!value) return blocked(context, detail);
  return value;
}
export function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}
export interface FileValue {
  category: DataCategory; name: string; bytes: Uint8Array; hash: Uint8Array;
  source_ref?: string; generation_ref?: string;
}
export interface TriadValue { source: string; generation: string; files: readonly FileValue[]; hash: Uint8Array }
export interface CommitEvidence {
  readonly provider_domain_ref: string;
  readonly source_ref: string;
  readonly generation_ref: string;
  readonly commit_ref: string;
  readonly capability_contract_ref: string;
  readonly capability_contract_content_hash: string;
  readonly p2_contract_ref: string;
  readonly ordered_file_hashes: readonly [string, string, string];
  readonly triad_set_hash: string;
}
export type CurrentPointer = Pick<CommitEvidence, 'provider_domain_ref' | 'source_ref' | 'generation_ref' | 'commit_ref'>;
export interface SetValue extends TriadValue {
  committed_set_evidence: CommitEvidence;
  current_pointer: CurrentPointer;
}
export function copySet(s: SetValue): SetValue {
  return structuredClone(s);
}
export function checkFiles(files: readonly FileValue[], context: OperationContext = ctx): void {
  ensure(Array.isArray(files) && files.length === 3 && files.every(is_record), 'INCOMPLETE_SET', 'Exactly three files required', context);
  for (const category of categories) {
    const fs = files.filter(f => f.category === category);
    ensure(fs.length === 1, 'FILE_CATEGORY', 'One file per category', context);
    const f = fs[0]!;
    ensure(f.name === DATA_FILES[category] && f.bytes instanceof Uint8Array && f.hash instanceof Uint8Array,
      'FILE_TYPE', 'Exact category filename and byte/hash values required', context);
    ensure(sameBytes(sha256_bytes(f.bytes), f.hash), 'FILE_HASH', 'File hash must match exact bytes', context);
  }
}
export function checkSet(s: TriadValue, context: OperationContext = ctx): void {
  ensure(s && typeof s.source === 'string' && s.source.length > 0 && typeof s.generation === 'string' && s.generation.length > 0,
    'SET_IDENTITY', 'Source and generation required', context);
  checkFiles(s.files, context);
  ensure(s.hash instanceof Uint8Array && s.hash.length === 32, 'SET_HASH', 'Raw SHA-256 required locally', context);
}
export function exactSet(a: SetValue, b: SetValue, context: OperationContext = ctx): void {
  checkSet(a, context); checkSet(b, context);
  ensure(a.source === b.source && a.generation === b.generation && sameBytes(a.hash, b.hash), 'SET_MISMATCH', 'Source/generation/hash must be preserved', context);
  ensure(isDeepStrictEqual(a.committed_set_evidence, b.committed_set_evidence), 'TRIAD_COMMIT_EVIDENCE', 'The Provider commit record must be preserved', context);
  ensure(isDeepStrictEqual(a.current_pointer, b.current_pointer), 'TRIAD_CURRENT_POINTER', 'The selected Provider Current Pointer must be preserved', context);
  for (const f of a.files) {
    const other = b.files.find(v => v.category === f.category)!;
    ensure(f.source_ref === other.source_ref && f.generation_ref === other.generation_ref,
      'SET_MISMATCH', 'File source and generation must be preserved', context);
    ensure(sameBytes(f.bytes, other.bytes), 'READBACK_BYTES_MISMATCH', 'File bytes must be preserved', context);
    ensure(sameBytes(f.hash, other.hash), 'FILE_HASH', 'File hashes must be preserved', context);
  }
}
/** A codec may project material for the declared representation. The M02/M04
 * wire checks enforce canonical bytes independently of the codec. */
export interface EncodingPort {
  serialize(category: DataCategory, materials: readonly Material[]): Uint8Array;
  decode(category: DataCategory, bytes: Uint8Array): readonly Material[];
  orderedTuple?(hashes: Readonly<Record<DataCategory, Uint8Array>>): Uint8Array;
}
export interface Material { binding: string; category: DataCategory; source_slot_ref: string; selection: string; value: unknown }
export function orderedFileHashes(files: readonly FileValue[]): [string, string, string] {
  return [digest_text(files.find(f => f.category === 'STATIC')!.hash),
    digest_text(files.find(f => f.category === 'DYNAMIC')!.hash),
    digest_text(files.find(f => f.category === 'RUNTIME')!.hash)];
}
export function orderedHash(files: readonly FileValue[], encoding?: EncodingPort, context: OperationContext = ctx): Uint8Array {
  checkFiles(files, context);
  const staticHash = files.find(f => f.category === 'STATIC')!.hash;
  const dynamicHash = files.find(f => f.category === 'DYNAMIC')!.hash;
  const runtimeHash = files.find(f => f.category === 'RUNTIME')!.hash;
  // The checked member digests are ASCII. JSON.stringify gives the exact
  // compact UTF-8 array for this fixed tuple under the V0140 canonical profile.
  const bytes = Buffer.from(JSON.stringify(orderedFileHashes(files)), 'utf8');
  if (encoding?.orderedTuple) {
    const hashes = {
      STATIC: Uint8Array.from(staticHash), DYNAMIC: Uint8Array.from(dynamicHash), RUNTIME: Uint8Array.from(runtimeHash),
    };
    const provided = encoding.orderedTuple(hashes);
    ensure(provided instanceof Uint8Array && sameBytes(bytes, provided), 'TUPLE_ENCODING',
      'EncodingPort must emit the exact V0140 ordered Sha256Digest array', context);
  }
  return sha256_bytes(bytes);
}
