import { requireResolved, type ResolvedBindings, type BindingView } from '../../mount_slot_binding/code/resolution.ts';
import type { BindingDirection } from '../../mount_slot_binding/code/edge_checks.ts';
import type { DataCategory } from './categories.ts';
import { ensure } from './technical.ts';
export interface CategoryBindings { readonly category: DataCategory; readonly bindings: readonly BindingView[] }
const tokens = new WeakMap<object, { direction: BindingDirection; resolved: ResolvedBindings; active_set_ref?: unknown }>();
export function selectBindings(resolved: unknown, direction: BindingDirection, category: DataCategory, active_set_ref?: unknown): CategoryBindings {
  requireResolved(resolved);
  ensure(direction === 'expose_bindings' || direction === 'consume_bindings', 'BINDING_DIRECTION', 'Declared binding direction required');
  const selected = Object.freeze({ category, bindings: Object.freeze(resolved[direction].filter(b => b.category === category)) });
  tokens.set(selected, { direction, resolved, active_set_ref }); return selected;
}
export function categoryBindings(value: unknown, direction: BindingDirection, category: DataCategory): CategoryBindings {
  ensure(typeof value === 'object' && value !== null && tokens.get(value)?.direction === direction, 'UNRESOLVED_BINDINGS', 'Category bindings must come from resolved M01 projection');
  const selected = value as CategoryBindings;
  ensure(selected.category === category, 'CATEGORY_MISMATCH', 'Operation category and binding category must match');
  return selected;
}

/** Internal dispatch context carried by the existing category binding adapter, not request fields or Q schema. */
export function categoryActiveRef(value: CategoryBindings): unknown {
  return tokens.get(value)?.active_set_ref;
}
