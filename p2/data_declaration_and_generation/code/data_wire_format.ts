import { exact_ref } from '#q/p0/runtime_contract';
import { canonical_json_v1 } from '../../../p1/runtime/code/stage_extension_contract.ts';
import { is_record, reject, type OperationContext } from '../../shared/code/boundary.ts';
import type { DataCategory } from '../../shared/code/categories.ts';

type RecordValue = Record<string, unknown>;
const provider = { module: 'data_declaration_and_generation', operation: 'realize_data_triad' } as const;
const materialRequired = ['material_ref', 'subject_ref', 'owner_ref', 'source_ref', 'representation_mode',
  'content_hash', 'integrity_profile_ref'] as const;
const materialOptional = ['snapshot_ref', 'manifest_ref', 'continuation_token', 'lineage_ref', 'metadata'] as const;

export function digest_text(digest: Uint8Array): string {
  if (digest.byteLength !== 32) throw new TypeError('Sha256Digest needs exactly 32 digest bytes');
  return 'sha256:' + Buffer.from(digest).toString('hex');
}

function digest(value: unknown): value is string {
  return typeof value === 'string' && /^sha256:[0-9a-f]{64}$/.test(value);
}

function exact_keys(value: unknown, required: readonly string[], optional: readonly string[] = []): value is RecordValue {
  return is_record(value) && required.every(key => Object.hasOwn(value, key))
    && Object.keys(value).every(key => required.includes(key) || optional.includes(key));
}

function ref(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.trim() === value;
}

function array(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

interface TriadFileIdentity {
  readonly capability_contract_ref: string;
  readonly capability_contract_content_hash: string;
  readonly p2_contract_ref: string;
  readonly binding_refs: readonly string[];
}

/** Wire validation establishes bytes and local structure. Source authorization
 * and MaterialEnvelope integrity remain checks against the owning authority. */
export function verify_file_wire(bytes: Uint8Array, category: DataCategory, context: OperationContext = provider): TriadFileIdentity {
  const invalid = (detail: string): never => reject(context, 'TRIAD_FILE_WIRE', detail);
  let value: unknown;
  let canonical: Uint8Array;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    canonical = Buffer.from(canonical_json_v1(value), 'utf8');
  } catch {
    return invalid('Expected a canonical UTF-8 JSON object');
  }
  // JSON.parse collapses duplicate keys. Their original bytes cannot equal this re-encoding.
  if (!Buffer.from(bytes).equals(canonical)) return invalid('File bytes differ from canonical JSON encoding');
  if (!exact_keys(value, ['capability_contract_ref', 'capability_contract_content_hash', 'p2_contract_ref',
    'data_category', 'bindings', 'material_envelopes'])
      || value.data_category !== category || !exact_ref(value.capability_contract_ref)
      || !digest(value.capability_contract_content_hash)
      || value.p2_contract_ref !== 'Q.SS.STD.P2.CONTRACT.CROSS_DOMAIN_REALIZATION@V0140'
      || !array(value.bindings) || !array(value.material_envelopes)) {
    return invalid('Expected the closed V0140 category file record');
  }

  const members = new Map<string, Set<string>>();
  let priorBinding: string | undefined;
  for (const binding of value.bindings) {
    if (!exact_keys(binding, ['binding_ref', 'data_category', 'source_ref', 'source_revision_ref', 'selection_hash', 'members'])
        || !ref(binding.binding_ref) || binding.data_category !== category || !ref(binding.source_ref)
        || !ref(binding.source_revision_ref) || !digest(binding.selection_hash) || !array(binding.members)
        || (priorBinding !== undefined && priorBinding >= binding.binding_ref)) {
      return invalid('Expected unique binding records in declared UTF-16 order');
    }
    priorBinding = binding.binding_ref;
    const declared = new Set<string>();
    let priorMember: string | undefined;
    for (const member of binding.members) {
      if (!exact_keys(member, ['member_ref', 'source_member_ref']) || !ref(member.member_ref)
          || !ref(member.source_member_ref) || (priorMember !== undefined && priorMember >= member.member_ref)) {
        return invalid('Expected unique member records in declared UTF-16 order');
      }
      priorMember = member.member_ref;
      declared.add(member.member_ref);
    }
    members.set(binding.binding_ref, declared);
  }

  let prior: { binding_ref: string; member_ref: string } | undefined;
  for (const entry of value.material_envelopes) {
    if (!exact_keys(entry, ['binding_ref', 'member_ref', 'material_envelope'], ['inline_fact_set'])
        || !ref(entry.binding_ref) || !ref(entry.member_ref)
        || !members.get(entry.binding_ref)?.delete(entry.member_ref)
        || (prior && (prior.binding_ref > entry.binding_ref
          || (prior.binding_ref === entry.binding_ref && prior.member_ref >= entry.member_ref)))) {
      return invalid('Expected exactly one ordered envelope entry per binding/member');
    }

    const envelope = entry.material_envelope;
    if (!exact_keys(envelope, materialRequired, materialOptional)
        || !materialRequired.every(key => ref(envelope[key]))
        || !['INLINE_FACT_SET', 'ARTIFACT_SNAPSHOT', 'ARTIFACT_CHUNKED_SNAPSHOT'].includes(String(envelope.representation_mode))
        || Object.hasOwn(entry, 'inline_fact_set') !== (envelope.representation_mode === 'INLINE_FACT_SET')) {
      return invalid('Expected the V0104 MaterialEnvelope with its declared V0140 body carrier');
    }
    prior = { binding_ref: entry.binding_ref, member_ref: entry.member_ref };
  }
  if ([...members.values()].some(missing => missing.size > 0)) return invalid('A declared member is missing its envelope');
  return { capability_contract_ref: value.capability_contract_ref,
    capability_contract_content_hash: value.capability_contract_content_hash, p2_contract_ref: value.p2_contract_ref,
    binding_refs: [...members.keys()] };
}

export function verify_set_wire(files: readonly { bytes: Uint8Array; category: DataCategory }[],
  context: OperationContext = provider): Omit<TriadFileIdentity, 'binding_refs'> {
  const identities = files.map(f => verify_file_wire(f.bytes, f.category, context));
  const [first, ...rest] = identities;
  if (!first || rest.some(identity => identity.capability_contract_ref !== first.capability_contract_ref
      || identity.capability_contract_content_hash !== first.capability_contract_content_hash
      || identity.p2_contract_ref !== first.p2_contract_ref)) {
    reject(context, 'TRIAD_FILE_IDENTITY', 'All category files must bind the same Capability original and P2 Contract');
  }
  const bindings = identities.flatMap(identity => identity.binding_refs);
  if (new Set(bindings).size !== bindings.length) {
    reject(context, 'TRIAD_FILE_WIRE', 'A declared binding may appear in only one category file');
  }
  return { capability_contract_ref: first.capability_contract_ref,
    capability_contract_content_hash: first.capability_contract_content_hash, p2_contract_ref: first.p2_contract_ref };
}
