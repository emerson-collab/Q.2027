import { blocked, is_record, require_explicit_inputs } from '../../shared/code/boundary.ts';
import type { DataCategory } from '../../shared/code/categories.ts';
import { categoryBindings, categoryActiveRef } from '../../shared/code/bindings.ts';
import { ensure, type Material } from '../../shared/code/technical.ts';
import { activeValue } from './functions.ts';
import type { BindingView } from '../../mount_slot_binding/code/resolution.ts';
/** Capability exposes only consumption; RUNTIME receives no P0 execution hook. */
export interface ConsumptionPort { consume(request: unknown, material: Material, binding: BindingView): unknown }
export interface ConsumptionBinding { category: DataCategory; binding: string; material_binding: string; active_set_ref: unknown; result: unknown }
export function consume_category(category: DataCategory, request: unknown, dependencies: unknown, consume_mount_bindings: unknown) {
  const context = { module: 'data_reception_and_access', operation: `consume_${category.toLowerCase()}_data` } as const;
  require_explicit_inputs(context, { request, dependencies, consume_mount_bindings });
  if (!is_record(dependencies) || typeof dependencies.consume !== 'function') return blocked(context, 'DataConsumptionDependencies external consumer adapter required');
  const selected = categoryBindings(consume_mount_bindings, 'consume_bindings', category);
  ensure(is_record(request), 'CONSUMPTION_REQUEST', 'Explicit active set and exact binding required', context);
  const active_set_ref = categoryActiveRef(selected) ?? request.active_set_ref;
  ensure(!('active_set_ref' in request) || request.active_set_ref === active_set_ref, 'CONSUMPTION_INPUTS', 'Caller cannot substitute the dispatched active set', context);
  const { value, encoding } = activeValue(active_set_ref);
  const b = selected.bindings.find(b => b.id === request.binding);
  ensure(b && request.selection === b.selection, 'CONSUMPTION_BINDING', 'Request must match exact consume MOUNT binding', context);
  const file = value.files.find(f => f.category === category)!;
  const materials = encoding.decode(category, file.bytes);
  const matches = materials.filter(m => m.binding === request.material_binding && m.category === category && m.selection === b.selection);
  ensure(matches.length === 1, 'CONSUMPTION_MATERIAL', 'Select exactly one existing category material from active set', context);
  const material = matches[0]!;
  const binding_id = request.binding, selection = request.selection, material_binding = request.material_binding;
  const result = (dependencies as unknown as ConsumptionPort).consume(request, material, b);
  ensure(result !== undefined && result !== null && result !== false, 'CONSUMPTION_FAILED', 'Consumer failure cannot return a successful binding', context);
  ensure(request.binding === binding_id && request.selection === selection && request.material_binding === material_binding && (!('active_set_ref' in request) || request.active_set_ref === active_set_ref), 'CONSUMPTION_REQUEST_CHANGED', 'Consumer must not change validated request selection', context);
  activeValue(active_set_ref);
  const binding: ConsumptionBinding = { category, binding: b.id, material_binding: material.binding, active_set_ref, result };
  return { runtime_result: { result_kind: 'DATA_CONSUMPTION_BINDING' as const, data_consumption_binding: binding } };
}
