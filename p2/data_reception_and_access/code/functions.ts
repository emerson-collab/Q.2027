import { blocked, is_record, require_explicit_inputs } from '../../shared/code/boundary.ts';
import { receivedValue } from '../../unified_bidirectional_exchange/code/functions.ts';
import { ensure, copySet, exactSet, categories, type SetValue, type EncodingPort } from '../../shared/code/technical.ts';
import { requireResolved } from '../../mount_slot_binding/code/resolution.ts';
import { selectBindings } from '../../shared/code/bindings.ts';
import type { DataCategory } from '../../shared/code/categories.ts';
import type { ReceivingStore, ActiveRef } from './active.ts';
import { handler as staticHandler } from '../consume_static_data/code/handler.ts';
import { handler as dynamicHandler } from '../consume_dynamic_data/code/handler.ts';
import { handler as runtimeHandler } from '../consume_runtime_data/code/handler.ts';
import type { ConsumptionBinding } from './consumption_boundary.ts';
import { verify_commit_evidence } from '../../data_declaration_and_generation/code/triad_boundary.ts';
const handlers = { STATIC: staticHandler, DYNAMIC: dynamicHandler, RUNTIME: runtimeHandler };
const context = { module: 'data_reception_and_access', operation: 'receive_data_set' } as const;
export interface Verified { readonly value: SetValue }
const verified = new WeakMap<object, { value: SetValue; encoding: EncodingPort }>();
const active = new WeakMap<object, { value: SetValue; encoding: EncodingPort; store: ReceivingStore }>();
function registerActive(value: SetValue, encoding: EncodingPort, store: ReceivingStore): ActiveRef {
  const token = Object.freeze({ value: copySet(value) }); active.set(token, { value: copySet(value), encoding, store }); return token;
}
export function activeValue(ref: unknown) {
  const found = typeof ref === 'object' && ref !== null ? active.get(ref) : undefined;
  ensure(found, 'NOT_ACTIVE', 'Only activated complete sets may be consumed');
  const current = found.store.current(); ensure(current, 'NOT_ACTIVE', 'No active set', context); exactSet(found.value, current, context);
  return { value: copySet(found.value), encoding: found.encoding };
}
export function verify_complete_set(received_triad: unknown, expected_peer: unknown): Verified {
  require_explicit_inputs(context, { received_triad, expected_peer });
  const { value, selected, peer, encoding } = receivedValue(received_triad, context);
  ensure(peer === expected_peer, 'SOURCE_MISMATCH', 'Provider must match expected peer identity', context);
  verify_commit_evidence(value, peer, context, encoding);
  verify_commit_evidence(selected, peer, context);
  exactSet(value, selected, context);
  const token = Object.freeze({ value: copySet(value) }); verified.set(token, { value: copySet(value), encoding }); return token;
}
export function activate_verified_set(verified_set: unknown, store: unknown): ActiveRef {
  require_explicit_inputs(context, { verified_set, store });
  const found = typeof verified_set === 'object' && verified_set !== null ? verified.get(verified_set) : undefined;
  if (!found) return blocked(context, 'VerifiedTriadSet provenance required before storage or activation');
  const s = store as ReceivingStore;
  const prior = s.current();
  const previous = prior && copySet(prior);
  const stage = s.begin();
  try {
    stage.write(copySet(found.value));
    const retained = stage.read();
    verify_commit_evidence(retained, found.value.committed_set_evidence.provider_domain_ref, context);
    exactSet(found.value, retained, context);
    let readback_verified = false;
    stage.activate(copySet(retained), () => {
      const current = s.current();
      ensure(current, 'NO_ACTIVE_SET', 'Store must read back the exact Active selection', context);
      exactSet(found.value, current, context);
      readback_verified = true;
    });
    ensure(readback_verified, 'NO_ACTIVE_SET', 'Store must verify the selection inside atomic activation', context);
    return registerActive(found.value, found.encoding, s);
  } catch (e) {
    stage.abort();
    const after = s.current();
    ensure((!previous && !after) || (previous && after), 'ACTIVATION_PRESERVATION', 'Failure must preserve previous active set', context);
    if (previous && after) exactSet(previous, after, context);
    throw e;
  }
}
export type ConsumptionInputs = Partial<Record<DataCategory, readonly { request: unknown; dependencies: unknown }[]>>;
export function consume_verified_set(active_set_ref: unknown, consumption_inputs: unknown, consume_mount_bindings: unknown): Partial<Record<DataCategory, readonly ConsumptionBinding[]>> {
  require_explicit_inputs(context, { active_set_ref, consumption_inputs, consume_mount_bindings });
  const { value, encoding } = activeValue(active_set_ref);
  requireResolved(consume_mount_bindings);
  const inputs = consumption_inputs as ConsumptionInputs;
  ensure(is_record(inputs) && Reflect.ownKeys(inputs).every(k => typeof k === 'string' && categories.includes(k as DataCategory)), 'CONSUMPTION_CATEGORIES', 'Only declared category consumers allowed', context);
  const data_bindings: Partial<Record<DataCategory, readonly ConsumptionBinding[]>> = {};
  // Snapshot own execution members before any decoder/consumer callback. Never dispatch inherited entries.
  const plans = categories.map(category => {
    const entries = Object.hasOwn(inputs, category) ? inputs[category] : [];
    ensure(Array.isArray(entries), 'CONSUMPTION_INPUTS', 'Category execution inputs must be a list', context);
    return { category, entries: entries.map(e => {
      ensure(is_record(e) && is_record(e.request) && e.dependencies != null, 'CONSUMPTION_INPUTS', 'Explicit request and dependencies required', context);
      const request = e.request;
      const selection = Object.freeze({ binding: request.binding, selection: request.selection, material_binding: request.material_binding, active_set_ref: request.active_set_ref });
      return Object.freeze({ request, dependencies: e.dependencies, selection });
    }), mounts: selectBindings(consume_mount_bindings, 'consume_bindings', category, active_set_ref) };
  });
  // Preflight every category before executing any consumer.
  for (const { category, entries, mounts } of plans) {
    const materials = encoding.decode(category, value.files.find(f => f.category === category)!.bytes);
    if (materials.length === 0) ensure(entries.length === 0, 'EMPTY_CATEGORY', 'Empty categories cannot manufacture materials or execute consumers', context);
    for (const e of entries) {
      ensure(is_record(e.dependencies) && typeof e.dependencies.consume === 'function', 'CONSUMPTION_INPUTS', 'Callable consumer dependencies required before dispatch', context);
      const request = e.request as Record<string, unknown>;
      ensure(request && (!('active_set_ref' in request) || request.active_set_ref === active_set_ref) && e.dependencies != null && mounts.bindings.some(b => b.id === request.binding && b.selection === request.selection), 'CONSUMPTION_INPUTS', 'Exact active set, request, dependencies and mount binding required', context);
      ensure(materials.some(m => m.binding === request.material_binding && m.category === category && m.selection === request.selection), 'CONSUMPTION_MATERIAL', 'Request must select an existing active category material', context);
    }
  }
  for (const { category, entries, mounts } of plans) {
    if (!entries.length) continue;
    data_bindings[category] = entries.map(e => {
      ensure(e.request.binding === e.selection.binding && e.request.selection === e.selection.selection
        && e.request.material_binding === e.selection.material_binding && e.request.active_set_ref === e.selection.active_set_ref,
        'CONSUMPTION_REQUEST_CHANGED', 'Earlier consumer must not replace a validated request selection', context);
      return handlers[category](e.request, e.dependencies, mounts).runtime_result.data_consumption_binding;
    });
  }
  return data_bindings;
}
