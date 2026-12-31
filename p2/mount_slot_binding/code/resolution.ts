import { blocked, require_explicit_inputs } from '../../shared/code/boundary.ts';
import { ensure, categories } from '../../shared/code/technical.ts';
import type { DataCategory } from '../../shared/code/categories.ts';
import { check_exact_two_hops, type SlotEdge, type BindingDirection } from './edge_checks.ts';
import { category_slot_refs } from '../../shared/code/connections.ts';
import { project_capability_endpoints } from './capability_endpoints.ts';
import { read_exact_fragment, content_hash, canonical_json_v1, assert_m06_pair, type ExactP1SpecMountValidationEvidence, type P1SpecP2MountSourceSlotCatalog } from '../../../p1/runtime/code/stage_extension_contract.ts';
import { assert_provider_handoff, type ProviderStaticHandoff } from '../../../p1/runtime/code/stage_extension_contract.ts';
import { assert_receiving_owner, type ReceivingOwner } from '../../../p1/runtime/code/stage_extension_contract.ts';
export type MountCategory = DataCategory | 'CAPABILITY';
/** Normalized technical view, supplied by the external authority adapter, not a local MOUNT catalog. */
export interface SlotView { ref: string; value_type: string; direction: 'INPUT' | 'OUTPUT' }
export interface BindingView {
  id: string; category: MountCategory; direction: BindingDirection;
  source_slot_ref: string; mount_slot_ref: string; target_slot_ref: string; edges: readonly SlotEdge[];
  selection: string;
}
export interface AuthorityView {
  declarations: readonly BindingView[];
  mounts: ReadonlyMap<MountCategory, { ref: string; expose: string; consume: string }>;
  sources: readonly SlotView[]; targets: readonly SlotView[];
  /** Exact lineage facts resolved from source authority, not caller booleans. */
  origins: ReadonlyMap<string, { category: MountCategory; selection: string; kind: 'DECLARED_STATIC' | 'SELECTED_DYNAMIC' | 'PRODUCED_OUTPUT' | 'CAPABILITY' }>;
}
export interface MountAuthority {
  /** Must authenticate the five external inputs before normalizing them.
   * No implementation or authoritative schema is inferred from other contracts. */
  resolve(declarations: unknown, source: unknown, target: unknown, m06_source: unknown, m06_validation: unknown): AuthorityView;
  /** Internal independent authenticated Owner readback. The adapter's view is
   * not proof that any endpoint exists. No extra M01 Interface is declared. */
  readOwnerOriginal?(catalog:unknown,exactSlotRef:string):Readonly<{artifact_ref:string;content_hash:string;original_bytes:string}>;
}
const context = { module: 'mount_slot_binding', operation: 'resolve_mount_slots' } as const;
const proven = new WeakSet<object>();
export interface ResolvedBindings { readonly expose_bindings: readonly BindingView[]; readonly consume_bindings: readonly BindingView[] }
export function requireResolved(value: unknown): asserts value is ResolvedBindings {
  ensure(typeof value === 'object' && value !== null && proven.has(value), 'UNRESOLVED_BINDINGS', 'Use only M01-produced binding values', context);
}
export function validate_declarations(v: AuthorityView): void {
  ensure(v.mounts.size === 4 && [...categories, 'CAPABILITY'].every(c => v.mounts.has(c as MountCategory)), 'MOUNT_TYPES', 'Exactly four external MOUNT identities required', context);
  ensure([...v.mounts.values()].every(m => typeof m.ref === 'string' && m.ref.length > 0 && typeof m.expose === 'string' && m.expose.length > 0 && typeof m.consume === 'string' && m.consume.length > 0), 'MOUNT_TYPES', 'External identity and both direction types must be explicit nonempty strings', context);
  ensure(new Set([...v.mounts.values()].map(m => m.ref)).size === 4, 'MOUNT_IDENTITY', 'MOUNT identities must be distinct', context);
  const ids = new Set<string>();
  for (const b of v.declarations) {
    const m = v.mounts.get(b.category);
    ensure(m && m.ref === b.mount_slot_ref && (b.direction === 'expose_bindings' || b.direction === 'consume_bindings'), 'MOUNT_DECLARATION', 'Declared category, identity and direction must match authority', context);
    ensure(typeof b.selection === 'string' && b.selection.length > 0, 'BINDING_SELECTION', 'Exact declared selection identity required', context);
    ensure(typeof b.id === 'string' && b.id.length && !ids.has(b.id), 'BINDING_ID', 'Binding identity must be unique', context); ids.add(b.id);
  }
}
export function match_exact_edges(v: AuthorityView): readonly BindingView[] {
  return v.declarations.map(b => {
    const source = v.sources.filter(s => s.ref === b.source_slot_ref);
    const target = v.targets.filter(s => s.ref === b.target_slot_ref);
    ensure(source.length === 1 && target.length === 1, 'ENDPOINT_RESOLUTION', 'Missing or ambiguous exact source/target Slot ref', context);
    check_exact_two_hops(b.direction, b.edges, b.source_slot_ref, b.mount_slot_ref, b.target_slot_ref);
    return b;
  });
}
export function validate_edges(v: AuthorityView, matched: readonly BindingView[]): readonly BindingView[] {
  ensure(matched.length === v.declarations.length && matched.every((b, i) => b === v.declarations[i]), 'EDGE_LOSS', 'Every matched edge must be validated', context);
  const capability_endpoints = matched.some(b => b.category === 'CAPABILITY') ? project_capability_endpoints() : undefined;
  return matched.map(b => {
    const s = v.sources.find(s => s.ref === b.source_slot_ref)!;
    const t = v.targets.find(t => t.ref === b.target_slot_ref)!;
    const m = v.mounts.get(b.category)!;
    const expose = b.direction === 'expose_bindings';
    const expected = expose ? m.expose : m.consume;
    ensure(s.direction === 'OUTPUT' && t.direction === 'INPUT' && s.value_type === expected && t.value_type === expected,
      'SLOT_TYPE_DIRECTION', 'Both hops must match external MOUNT value type and direction', context);
    const endpoint = declared_p2_endpoint(b.category, expose, capability_endpoints);
    ensure(endpoint && typeof endpoint.ref === 'string' && endpoint.ref.trim().length > 0
      && endpoint.ref === (expose ? t.ref : s.ref),
      'P2_ENDPOINT', 'Exact declared P2 category endpoint required', context);
    ensure(expected === endpoint.value_type, 'P2_SLOT_TYPE', 'P2 endpoint value type must match the type explicitly declared in M02/M04', context);
    if (expose) {
      const origin = v.origins.get(s.ref);
      const kinds = { STATIC: 'DECLARED_STATIC', DYNAMIC: 'SELECTED_DYNAMIC', RUNTIME: 'PRODUCED_OUTPUT', CAPABILITY: 'CAPABILITY' } as const;
      ensure(origin && origin.category === b.category && origin.kind === kinds[b.category] && origin.selection === b.selection,
        'SOURCE_CATEGORY', 'Exact authoritative source/category/selection required; a general fact or fresh runtime execution is insufficient', context);
    }
    return b;
  });
}
export function project_bindings(v: AuthorityView, validated: readonly BindingView[]): ResolvedBindings {
  ensure(validated.length === v.declarations.length && validated.every((b, i) => b === v.declarations[i]), 'PROJECTION_LOSS', 'Project all and only validated declared bindings', context);
  const freeze = (b: BindingView): BindingView => Object.freeze({ ...b, edges: Object.freeze(b.edges.map(e => Object.freeze({ ...e }))) });
  const result = Object.freeze({ expose_bindings: Object.freeze(validated.filter(b => b.direction === 'expose_bindings').map(freeze)), consume_bindings: Object.freeze(validated.filter(b => b.direction === 'consume_bindings').map(freeze)) });
  return result;
}
const capability_proven = new WeakMap<ResolvedBindings, { provider: unknown; receiver: unknown }>();

function resolve_capability(declarations: readonly BindingView[], provider: ProviderStaticHandoff | null,
  receiver: ReceivingOwner | null, source: P1SpecP2MountSourceSlotCatalog,
  validation: ExactP1SpecMountValidationEvidence): ResolvedBindings {
  assert_m06_pair(source, validation);
  const local = project_capability_endpoints();
  const mount = validation.mount;
  const canonical = mount.canonical_mount_slot_catalog_ref;
  const mounts: AuthorityView['mounts'] = new Map([
    ['CAPABILITY', { ref: canonical + '/CAPABILITY', expose: local.expose.value_type, consume: local.consume.value_type }],
    ...categories.map(category => [category, { ref: canonical + '/' + category,
      expose: category_slot_refs(category).expose_value_type,
      consume: category_slot_refs(category).consume_value_type }] as const),
  ]);
  const sources = new Map<string, SlotView>();
  const targets = new Map<string, SlotView>();
  const origins = new Map<string, { category: 'CAPABILITY'; selection: string; kind: 'CAPABILITY' }>();
  for (const declaration of declarations) {
    ensure(declaration.direction === 'expose_bindings' || declaration.direction === 'consume_bindings',
      'MOUNT_DECLARATION', 'CAPABILITY binding direction required', context);
    if (declaration.direction === 'expose_bindings') {
      if (!provider) return blocked(context, 'CAPABILITY_PROVIDER_OWNER_STATIC_EXTRACTION_UNVERIFIED');
      assert_provider_handoff(provider);
      const source = provider.endpoints.find(item => item.slot_ref === declaration.source_slot_ref);
      ensure(source, 'CAPABILITY_OWNER_ENDPOINT', 'Provider Slot is absent from authenticated static extraction', context);
      sources.set(source.slot_ref, { ref: source.slot_ref, value_type: source.value_type, direction: source.direction });
      targets.set(local.expose.ref, { ...local.expose, direction: 'INPUT' });
      const prior = origins.get(source.slot_ref);
      ensure(!prior || prior.selection === declaration.selection, 'CAPABILITY_AMBIGUOUS_SOURCE', 'Provider endpoint selects conflicting publications', context);
      origins.set(source.slot_ref, { category: 'CAPABILITY', selection: declaration.selection, kind: 'CAPABILITY' });
    } else {
      if (!receiver) return blocked(context, 'CAPABILITY_RECEIVING_OWNER_DECLARATION_UNVERIFIED');
      assert_receiving_owner(receiver);
      const target = receiver.endpoints.find(item => item.slot_ref === declaration.target_slot_ref);
      ensure(target && receiver.dependencies.some(dep => dep.receiving_slot_ref === target.slot_ref
        && dep.exact_local_dependency_ref === declaration.selection),
      'CAPABILITY_OWNER_ENDPOINT', 'Receiving Slot and dependency must be declared by the exact receiving Owner', context);
      sources.set(local.consume.ref, { ...local.consume, direction: 'OUTPUT' });
      targets.set(target.slot_ref, { ref: target.slot_ref, value_type: target.value_type, direction: target.direction });
    }
  }
  const view = { declarations, mounts, sources: [...sources.values()], targets: [...targets.values()], origins };
  validate_declarations(view);
  const result = project_bindings(view, validate_edges(view, match_exact_edges(view)));
  capability_proven.set(result, { provider, receiver });
  proven.add(result);
  return result;
}

export function needCapabilityBinding(bindings: ResolvedBindings, direction: BindingDirection,
  owner: ProviderStaticHandoff | ReceivingOwner, selection: string): BindingView {
  requireResolved(bindings);
  const proof = capability_proven.get(bindings);
  ensure(proof && (direction === 'expose_bindings' ? proof.provider : proof.receiver) === owner,
    'CAPABILITY_OWNER', 'M01 CAPABILITY result must belong to the exact verified Owner', context);
  const matching = bindings[direction].filter(binding => binding.category === 'CAPABILITY' && binding.selection === selection);
  ensure(matching.length === 1, 'CAPABILITY_SELECTION', 'One exact M01 CAPABILITY binding is required', context);
  return matching[0]!;
}

export function resolve(declarations: unknown, source: unknown, target: unknown, m06_source: unknown, m06_validation: unknown,
  authority?: MountAuthority): ResolvedBindings {
  if (!authority && Array.isArray(declarations) && declarations.length > 0
      && declarations.every(value => value?.category === 'CAPABILITY')) {
    require_explicit_inputs(context, { m06_source_catalog: m06_source, m06_validation });
    return resolve_capability(declarations, source as ProviderStaticHandoff | null, target as ReceivingOwner | null,
      m06_source as P1SpecP2MountSourceSlotCatalog, m06_validation as ExactP1SpecMountValidationEvidence);
  }
  require_explicit_inputs(context, { declarations, source_slot_catalog: source, target_slot_catalog: target, m06_source_catalog: m06_source, m06_validation });
  if (!authority) return blocked(context, 'M01 step 1: authenticated ExactP1SpecMountValidationEvidence and referenced MOUNT catalog/type/source authority required');
  assert_m06_pair(m06_source as P1SpecP2MountSourceSlotCatalog,m06_validation as ExactP1SpecMountValidationEvidence);
  const canonical=(m06_validation as ExactP1SpecMountValidationEvidence).mount.canonical_mount_slot_catalog_ref;
  const v=authority.resolve(declarations,source,target,m06_source,m06_validation);
  validate_declarations(v);
  ensure(Array.isArray(declarations)&&canonical_json_v1(declarations)===canonical_json_v1(v.declarations),'DECLARATION_SUBSTITUTION','normalized declarations differ from declared edges',context);
  const capability=project_capability_endpoints();
  for(const c of [...categories,"CAPABILITY"] as const){const m=v.mounts.get(c)!;const expose=c==="CAPABILITY"?capability.expose.value_type:category_slot_refs(c).expose_value_type;const consume=c==="CAPABILITY"?capability.consume.value_type:category_slot_refs(c).consume_value_type;ensure(m.ref===canonical+"/"+c&&m.expose===expose&&m.consume===consume,'MOUNT_TYPES','MOUNT must be the exact M06 Slot',context);}
  for(const b of v.declarations){
    if(b.category==="CAPABILITY")continue; // specialized independent Owner branch below
    const expose=b.direction==="expose_bindings",ref=expose?b.source_slot_ref:b.target_slot_ref;
    const candidates=(expose?v.sources:v.targets).filter(s=>s.ref===ref);
    ensure(candidates.length===1,'ENDPOINT_RESOLUTION','missing or ambiguous exact Owner endpoint',context);
    if(!authority.readOwnerOriginal)return blocked(context,'independent exact Owner original required for '+ref);
    verifyOwnerSlotNode(authority.readOwnerOriginal(expose?source:target,ref),candidates[0]!);
  }
  const matched = match_exact_edges(v);
  const validated = validate_edges(v, matched);
  // Matching the pinned local P2 endpoint and the generic view proves neither Owner.
  const missing: string[] = [];
  if (validated.some(b => b.category === 'CAPABILITY' && b.direction === 'expose_bindings')) {
    missing.push('CAPABILITY_PROVIDER_OWNER_STATIC_EXTRACTION_UNVERIFIED: exact P1 Owner, source integrity and authorized external surface required');
  }
  if (validated.some(b => b.category === 'CAPABILITY' && b.direction === 'consume_bindings')) {
    missing.push('CAPABILITY_RECEIVING_OWNER_DECLARATION_UNVERIFIED: exact receiving P1 Owner endpoint and predeclared dependency required');
  }
  if (missing.length) return blocked(context, ...missing);
  const result = project_bindings(v, validated);
  proven.add(result); return result;
}

function declared_p2_endpoint(category: MountCategory, expose: boolean,
  capability_endpoints?: ReturnType<typeof project_capability_endpoints>) {
  if (category === 'CAPABILITY') {
    return expose ? capability_endpoints?.expose : capability_endpoints?.consume;
  }
  const refs = category_slot_refs(category);
  return expose
    ? { ref: refs.expose_input, value_type: refs.expose_value_type }
    : { ref: refs.consume_output, value_type: refs.consume_value_type };
}

/** Prove the actual endpoint node exists in independently read exact Owner bytes. */
export function verifyOwnerSlotNode(original:Readonly<{artifact_ref:string;content_hash:string;original_bytes:string}>,view:SlotView):void{
 ensure(typeof original?.original_bytes==="string"&&content_hash(original.original_bytes)===original.content_hash,'ENDPOINT_SOURCE_HASH','Owner original bytes mismatch',context);
 let actual:unknown;try{actual=read_exact_fragment(original.original_bytes,original.artifact_ref,view.ref);}catch{return blocked(context,'Owner original node absent or unresolved: '+view.ref);}
 const node=actual as Record<string,unknown>|null;
 ensure(node!==null&&typeof node==="object"&&node.slot_ref===view.ref&&node.value_type===view.value_type&&node.direction===view.direction,'ENDPOINT_RESOLUTION','actual Owner Slot node differs from normalized view',context);
}
