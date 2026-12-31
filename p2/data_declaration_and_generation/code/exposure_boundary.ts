import { blocked, is_record, reject, require_explicit_inputs } from '../../shared/code/boundary.ts';
import type { DataCategory } from '../../shared/code/categories.ts';
import { categoryBindings } from '../../shared/code/bindings.ts';
import { ensure, type Material } from '../../shared/code/technical.ts';
import type { BindingView } from '../../mount_slot_binding/code/resolution.ts';
import { content_hash, exact_refs, read_exact_fragment } from '../../../p1/runtime/code/stage_extension_contract.ts';
/** Local external source-reader calling convention, not DataExposureDependencies schema. */
export interface ExposurePort { read(request: unknown, binding: BindingView): Material }
export interface ExposureResponse { runtime_result: { result_kind: 'DATA_EXPOSURE'; data_category: DataCategory; material_envelope: Material } }
export function expose_category(category: DataCategory, request: unknown, dependencies: unknown, category_mount_bindings: unknown): ExposureResponse {
  const context = { module: 'data_declaration_and_generation', operation: `expose_${category.toLowerCase()}_data` } as const;
  require_explicit_inputs(context, { request, dependencies, category_mount_bindings });
  if (!is_record(dependencies) || typeof dependencies.read !== 'function') return blocked(context, 'External DataExposureDependencies source reader adapter required');
  const selected = categoryBindings(category_mount_bindings, 'expose_bindings', category);
  ensure(is_record(request), 'EXPOSURE_REQUEST', 'Explicit binding and declared selection required', context);
  const b = selected.bindings.find(b => b.id === request.binding);
  ensure(b && request.selection === b.selection, 'EXPOSURE_BINDING', 'Request must select an exact declared binding/selection', context);
  const binding = request.binding, selection = request.selection;
  const material = (dependencies as unknown as ExposurePort).read(request, b);
  ensure(material && material.binding === b.id && material.category === category && material.source_slot_ref === b.source_slot_ref && material.selection === b.selection,
    'MATERIAL_MISMATCH', 'Source, binding, selection and returned category must all match', context);
  ensure(request.binding === binding && request.selection === selection, 'EXPOSURE_REQUEST_CHANGED', 'Source reader must not change the validated request binding/selection', context);
  return { runtime_result: { result_kind: 'DATA_EXPOSURE', data_category: category, material_envelope: material } };
}

/** Internal composition readback, not a new Q schema, Operation or authority.
 * The trusted registration/archival composition owns these records. The
 * production connection to that authority is not installed by this primitive.
 * Neither the caller of the returned reader nor a material carrier supplies
 * a digest, declaration bytes, or a read callback. A matching digest proves
 * integrity only; the later Owner-authorization verifier must prove authority.
 */
export type RegisteredDataDeclarationBinding = Readonly<{
  declaration_ref: string;
  capability_contract_ref: string;
  artifact_hash: string;
  owner_ref: string;
}>;

export function bind_registered_data_declaration_reader(
  registeredBindings: readonly RegisteredDataDeclarationBinding[],
  sourceArchive: ReadonlyMap<string, string>,
): (declaration_ref: string) => Readonly<{ binding: RegisteredDataDeclarationBinding; declaration: Record<string, unknown> }> {
  // Keep the expected hash and anchor pinned to the registration readback.
  // Archive bytes are fetched on each read and never used to derive that hash.
  const registrations = registeredBindings.map(binding => Object.freeze({ ...binding }));
  const context = { module: 'data_declaration_and_generation', operation: 'realize_data_triad' } as const;
  return function read_registered_data_declaration(declaration_ref) {
    try {
      exact_refs([declaration_ref]);
      const fragment = declaration_ref.indexOf('#/');
      if (fragment < 1 || fragment + 2 === declaration_ref.length) throw Error('exact declaration node required');
      const matches = registrations.filter(binding => binding.declaration_ref === declaration_ref);
      if (matches.length !== 1) throw Error('missing or ambiguous registered declaration binding');
      const binding = matches[0]!;
      exact_refs([binding.capability_contract_ref]);
      exact_refs([binding.owner_ref]);
      if (!/^sha256:[0-9a-f]{64}$/.test(binding.artifact_hash)) throw Error('missing approved declaration hash');
      const artifact_ref = declaration_ref.slice(0, fragment);
      const bytes = sourceArchive.get(artifact_ref);
      if (typeof bytes !== 'string' || content_hash(bytes) !== binding.artifact_hash) throw Error('registered declaration archive hash mismatch');
      const declaration = read_exact_fragment(bytes, artifact_ref, declaration_ref);
      if (!is_record(declaration)) throw Error('declaration node must be a structured original');
      return Object.freeze({ binding, declaration });
    } catch {
      return reject(context, 'GDM_ACCESS_DENIED', 'Exact registered declaration original unavailable, ambiguous or mismatched');
    }
  };
}

/** Internal registration readback for the anchor original, distinct from the
 * runtime declaration archive. These are composition inputs, not Q fields or
 * materialization request members. The production authority must authenticate
 * the Owner at registration; a matching hash alone does not do so.
 */
export type RegisteredDataAuthorityAnchor = Readonly<{ artifact_ref: string; source_hash: string }>;
export type MaterializationSelection = Readonly<{ binding_ref: string; category: DataCategory; selection: string }>;
export type VerifiedDataDeclaration = Readonly<{
  binding_ref: string; category: DataCategory; source_ref: string;
  source_revision_ref: string; selection: string; member_refs: readonly string[];
}>;
const dataAuthorityContext = { module: 'data_declaration_and_generation', operation: 'realize_data_triad' } as const;
function exactAuthorityFields(value: unknown, fields: readonly string[]): asserts value is Record<string, unknown> {
  if (!is_record(value) || Object.keys(value).length !== fields.length || !fields.every(key => Object.hasOwn(value, key))) {
    throw Error('missing, additional or ambiguous authority facts');
  }
}
function authorityText(value: unknown): string {
  if (typeof value !== 'string' || !value.length || value.trim() !== value) throw Error('nonempty exact authority fact required');
  return value;
}
function authorityRef(value: unknown): string {
  const ref = authorityText(value); exact_refs([ref]); return ref;
}

/** M02 internal verifier, composed once from the trusted registration and
 * archive readbacks. The returned function accepts only an exact declaration
 * Ref and the independently selected materialization identity. No request
 * supplies original bytes, hashes, Owner claims or a replacement reader.
 * Production registration/Owner authentication is still an external composition
 * prerequisite; this function does not mint that authority from matching bytes.
 */
export function bind_registered_data_authority_verifier(
  registeredBindings: readonly RegisteredDataDeclarationBinding[],
  declarationArchive: ReadonlyMap<string, string>,
  registeredAnchors: readonly RegisteredDataAuthorityAnchor[],
  contractArchive: ReadonlyMap<string, string>,
): (declaration_ref: string, materialization: MaterializationSelection) => VerifiedDataDeclaration {
  const read = bind_registered_data_declaration_reader(registeredBindings, declarationArchive);
  const anchors = registeredAnchors.map(anchor => Object.freeze({ ...anchor }));
  return function verify_registered_data_authority(declaration_ref, materialization) {
    try {
      exactAuthorityFields(materialization, ['binding_ref', 'category', 'selection']);
      const expectedBinding = authorityRef(materialization.binding_ref);
      const expectedCategory = materialization.category;
      const expectedSelection = authorityText(materialization.selection);
      const { binding, declaration } = read(declaration_ref);
      const candidates = anchors.filter(anchor => anchor.artifact_ref === binding.capability_contract_ref);
      if (candidates.length !== 1) throw Error('missing or ambiguous registered anchor');
      const anchor = candidates[0]!;
      const bytes = contractArchive.get(anchor.artifact_ref);
      if (typeof bytes !== 'string' || !/^sha256:[0-9a-f]{64}$/.test(anchor.source_hash)
          || content_hash(bytes) !== anchor.source_hash) throw Error('registered anchor original hash mismatch');
      const m01 = read_exact_fragment(bytes, anchor.artifact_ref, anchor.artifact_ref + '#/01.IDENTITY_INSTANCE.yaml');
      if (!is_record(m01) || !is_record(m01.identity)
          || m01.identity.capability_contract_ref !== anchor.artifact_ref) throw Error('anchor original identity mismatch');
      const authority = read_exact_fragment(bytes, anchor.artifact_ref,
        anchor.artifact_ref + '#/01.IDENTITY_INSTANCE.yaml/data_owner_authority');
      exactAuthorityFields(authority, ['owner_ref', 'authorized_data_sources']);
      const owner = authorityRef(authority.owner_ref);
      // The declaration issuer is the Owner in the authenticated registration
      // binding, not a self-asserted field in the six-fact declaration body.
      if (binding.owner_ref !== owner) throw Error('registered declaration Owner differs from anchor Owner');
      if (!Array.isArray(authority.authorized_data_sources)) throw Error('explicit authorized source scope required');
      const authorized = authority.authorized_data_sources.map((entry: unknown) => {
        exactAuthorityFields(entry, ['source_ref']); return authorityRef(entry.source_ref);
      });
      if (new Set(authorized).size !== authorized.length) throw Error('ambiguous authorized source scope');
      exactAuthorityFields(declaration, ['binding_ref', 'category', 'source_ref', 'source_revision_ref', 'selection', 'member_refs']);
      const binding_ref = authorityRef(declaration.binding_ref);
      const category = declaration.category;
      if (category !== 'STATIC' && category !== 'DYNAMIC' && category !== 'RUNTIME') throw Error('invalid declaration category');
      const source_ref = authorityRef(declaration.source_ref);
      const source_revision_ref = authorityRef(declaration.source_revision_ref);
      const selection = authorityText(declaration.selection);
      if (!Array.isArray(declaration.member_refs)) throw Error('explicit declared members required');
      const member_refs = declaration.member_refs.map(authorityRef);
      if (new Set(member_refs).size !== member_refs.length) throw Error('ambiguous declared members');
      if (!authorized.includes(source_ref)) throw Error('declaration source outside anchor Owner scope');
      if (binding_ref !== expectedBinding || category !== expectedCategory || selection !== expectedSelection) {
        throw Error('declaration differs from selected materialization binding/category/selection');
      }
      return Object.freeze({ binding_ref, category, source_ref, source_revision_ref, selection, member_refs: Object.freeze(member_refs) });
    } catch {
      return reject(dataAuthorityContext, 'GDM_ACCESS_DENIED', 'Exact registered data Owner authorization unavailable or mismatched');
    }
  };
}
