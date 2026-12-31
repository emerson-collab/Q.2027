/** Regression evidence for the 18-rule review. Fixtures prove local execution only. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { mountFixture, exposureInput, OutStore, InStore, setup, consumptionInputs, testEncoding } from './fixture.ts';
import { P2BoundaryError } from '../../shared/code/boundary.ts';
import { categories, type Material } from '../../shared/code/technical.ts';
import { handler as realize } from '../../data_declaration_and_generation/realize_data_triad/code/handler.ts';
import { handler as exchange } from '../../unified_bidirectional_exchange/exchange_data/code/handler.ts';
import { handler as receive } from '../../data_reception_and_access/receive_data_set/code/handler.ts';
import { consume_verified_set, activeValue } from '../../data_reception_and_access/code/functions.ts';
import type { BindingView } from '../../mount_slot_binding/code/resolution.ts';
const rejects = (fn: () => unknown, code: string) => assert.throws(fn, (e: unknown) => e instanceof P2BoundaryError && e.code === code);

for (const direction of ['expose_bindings', 'consume_bindings'] as const) {
  test(`remaining M01 ${direction}: colluding catalog types cannot override declared P2 endpoint type`, () => {
    const f = mountFixture(['STATIC']);
    assert.doesNotThrow(f.run);
    const b = f.declarations.find(b => b.direction === direction)!;
    const m = f.view.mounts.get('STATIC')!;
    m[direction === 'expose_bindings' ? 'expose' : 'consume'] = 'unrelated-type';
    f.sources.find(s => s.ref === b.source_slot_ref)!.value_type = 'unrelated-type';
    f.targets.find(s => s.ref === b.target_slot_ref)!.value_type = 'unrelated-type';
    // The current M06 Slot check rejects the substituted type before endpoint resolution.
    rejects(f.run, 'MOUNT_TYPES');
  });
}
test('remaining M02 dispatch preserves exact request/dependencies despite replacement of later execution entries', () => {
  const mounts = mountFixture().run(), { input } = exposureInput(mounts), store = new OutStore();
  const original = [...input.binding_executions]; let replacedCalls = 0; const seen: string[] = [];
  for (const e of original) {
    e.dependencies = { read(request: unknown, b: BindingView): Material {
      assert.equal(request, e.request); seen.push(b.id);
      if (b.category === 'STATIC') (input.binding_executions as unknown[])[1] = { binding: original[1]!.binding, request: original[1]!.request, dependencies: { read(_r: unknown, other: BindingView) { replacedCalls++; return { binding: other.id, category: other.category, source_slot_ref: other.source_slot_ref, selection: other.selection, value: 'replaced' }; } } };
      return { binding: b.id, category: b.category as Material['category'], source_slot_ref: b.source_slot_ref, selection: b.selection, value: b.id };
    } };
  }
  const result = realize(input, store, mounts);
  assert.deepEqual(seen, input.bindings); assert.equal(replacedCalls, 0); assert.equal(result.value.files.length, 3);
});
test('remaining M02 source callback changing a validated request cannot return success', () => {
  const mounts = mountFixture(['DYNAMIC']).run(), { input } = exposureInput(mounts), store = new OutStore();
  input.binding_executions[0]!.dependencies = { read(request: { selection: string }, b: BindingView) {
    request.selection = 'changed';
    return { binding: b.id, category: b.category, source_slot_ref: b.source_slot_ref, selection: b.selection, value: 'fact' };
  } };
  rejects(() => realize(input, store, mounts), 'EXPOSURE_REQUEST_CHANGED'); assert.deepEqual(store.events, []);
});
test('remaining M02 serializer cannot insert undeclared material by mutating its expected input', () => {
  const mounts = mountFixture(['STATIC']).run(), { input } = exposureInput(mounts), store = new OutStore();
  store.encoding = { ...testEncoding, serialize(c, materials) {
    const mutable = materials as Material[];
    mutable.push({ binding: 'undeclared', category: c, source_slot_ref: 'undeclared', selection: 'undeclared', value: 1 });
    return testEncoding.serialize(c, mutable);
  } };
  rejects(() => realize(input, store, mounts), 'SERIALIZATION_CONTENT'); assert.deepEqual(store.events, []);
});
test('remaining M02 decoder receives isolated bytes and cannot change files after JSON validation', () => {
  const mounts = mountFixture().run(), { input } = exposureInput(mounts), store = new OutStore();
  store.encoding = { ...testEncoding, decode(c, bytes) { const result = testEncoding.decode(c, bytes); bytes.fill(0); return result; } };
  const result = realize(input, store, mounts);
  for (const f of result.value.files) {
    const materials = testEncoding.decode(f.category, f.bytes);
    assert.equal(materials.length, 1); assert.equal(materials[0]!.category, f.category);
  }
});
test('remaining M02 lossy stringify equality cannot prove exact file contents', () => {
  const mounts = mountFixture(['STATIC']).run(), { input } = exposureInput(mounts), store = new OutStore();
  input.binding_executions[0]!.dependencies = { read(_r: unknown, b: BindingView) { return { binding: b.id, category: b.category, source_slot_ref: b.source_slot_ref, selection: b.selection, value: { lost: undefined } }; } };
  rejects(() => realize(input, store, mounts), 'SERIALIZATION_CONTENT'); assert.equal(store.current(), undefined);
});
test('remaining M02 retains one source/generation and earlier material across later callbacks', () => {
  const mounts = mountFixture().run(), { input } = exposureInput(mounts), store = new OutStore();
  let first: Material;
  for (const e of input.binding_executions) e.dependencies = { read(_r: unknown, b: BindingView): Material {
    const m = { binding: b.id, category: b.category as Material['category'], source_slot_ref: b.source_slot_ref, selection: b.selection, value: 'original' };
    if (b.category === 'STATIC') first = m;
    else { first.binding = 'undeclared'; input.source = 'changed'; input.generation = 'changed'; }
    return m;
  } };
  const result = realize(input, store, mounts);
  assert.equal(result.value.source, 'peer'); assert.equal(result.value.generation, 'g1');
  assert.equal(testEncoding.decode('STATIC', result.value.files[0]!.bytes)[0]!.binding, 'STATIC:expose_bindings');
});
test('remaining M03 changed session directions or peer cannot produce transport success', () => {
  const f = setup(), own = realize({ ...f.input, source: 'local' }, new OutStore(testEncoding, 'local'), f.mounts); let sends = 0;
  const live = { local: 'local', peer: 'peer', send() { sends++; return 'sent'; }, fetch() { return f.commit; } };
  const port = { endpointKey: (e: unknown) => e, open: () => live };
  const connection = exchange({ branch: 'CONNECT', local_endpoint: 'local', peer_endpoint: 'peer', connection_port: port });
  live.peer = 'changed';
  rejects(() => exchange({ branch: 'ANNOUNCE_COMMITTED_SET', connection, realization_result: own }), 'CONNECTION_CHANGED'); assert.equal(sends, 0);
  live.peer = 'peer'; live.fetch = () => ({ ...f.commit });
  rejects(() => exchange({ branch: 'FETCH_CURRENT_SET', connection }), 'CONNECTION_CHANGED');
});
test('remaining M03 transport mutation during send fails without claiming remote success', () => {
  const f = setup(), own = realize({ ...f.input, source: 'local' }, new OutStore(testEncoding, 'local'), f.mounts);
  const live = { local: 'local', peer: 'peer', send() { this.peer = 'other'; return 'sent'; }, fetch() { return f.commit; } };
  const connection = exchange({ branch: 'CONNECT', local_endpoint: 'local', peer_endpoint: 'peer', connection_port: { endpointKey: (e: unknown) => e, open: () => live } });
  rejects(() => exchange({ branch: 'ANNOUNCE_COMMITTED_SET', connection, realization_result: own }), 'CONNECTION_CHANGED');
});
test('remaining M03 stale same-process commit token is rejected instead of proving current', () => {
  const f = setup();
  realize({ ...f.input, generation: 'g2' }, f.out, f.mounts); // port deliberately continues returning the old valid token
  rejects(() => exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection }), 'SET_MISMATCH');
  f.out.value = undefined;
  rejects(() => exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection }), 'NO_CURRENT_COMMIT');
});
test('remaining M04 receive forwards exact frozen requests/dependencies and projects actual results', () => {
  const f = setup(), store = new InStore(), inputs = consumptionInputs(f.mounts); const seen: string[] = [];
  const results = new Map<string, object>();
  for (const c of categories) {
    const entry = inputs[c]![0]!; Object.freeze(entry.request);
    const result = Object.freeze({ consumed: c }); results.set(c, result);
    entry.dependencies = { consume(request: unknown, material: Material, binding: BindingView) {
      assert.equal(request, entry.request); assert.equal(this, entry.dependencies); assert.equal(material.category, c); assert.equal(binding.id, entry.request.binding);
      assert.ok(store.current()); seen.push(c); return result as unknown as { accepted: string };
    } };
  }
  const r = receive({ expected_peer: 'peer', store, consumption_inputs: inputs }, f.mounts, f.received);
  assert.deepEqual(seen, categories);
  for (const c of categories) {
    assert.ok(!('active_set_ref' in inputs[c]![0]!.request));
    assert.equal(r.data_bindings[c]![0]!.result, results.get(c)); assert.equal(r.data_bindings[c]![0]!.active_set_ref, r.active_set_ref);
  }
});
test('remaining M04 inherited category inputs never execute consumers', () => {
  const f = setup(['STATIC']), store = new InStore(), calls: string[] = [];
  const { active_set_ref } = receive({ expected_peer: 'peer', store, consumption_inputs: {} }, f.mounts, f.received);
  const entries = consumptionInputs(f.mounts, calls).STATIC!;
  for (const e of entries) Object.assign(e.request, { active_set_ref });
  const inherited = Object.create({ STATIC: entries });
  assert.deepEqual(consume_verified_set(active_set_ref, inherited, f.mounts), {}); assert.deepEqual(calls, []);
});
test('remaining M04 hidden undeclared category is rejected by real receive after activation', () => {
  const f = setup(), store = new InStore(), calls: string[] = []; const inputs = consumptionInputs(f.mounts, calls);
  Object.defineProperty(inputs, 'CAPABILITY', { value: [], enumerable: false });
  rejects(() => receive({ expected_peer: 'peer', store, consumption_inputs: inputs }, f.mounts, f.received), 'CONSUMPTION_CATEGORIES');
  assert.deepEqual(calls, []); assert.equal(store.events.at(-1), 'activate'); assert.equal(store.current()!.generation, 'g1');
});
test('remaining M04 all consumer inputs are checked before the first handler executes', () => {
  const f = setup(), store = new InStore(), calls: string[] = []; const inputs = consumptionInputs(f.mounts, calls);
  const runtime = inputs.RUNTIME![0]!; runtime.dependencies = {} as typeof runtime.dependencies;
  rejects(() => receive({ expected_peer: 'peer', store, consumption_inputs: inputs }, f.mounts, f.received), 'CONSUMPTION_INPUTS');
  assert.deepEqual(calls, []); assert.equal(store.current()!.generation, 'g1');
});
test('remaining M04 changed validated request returns no binding and retains activation', () => {
  const f = setup(['STATIC']), store = new InStore(), inputs = consumptionInputs(f.mounts);
  inputs.STATIC![0]!.dependencies = { consume(request) { (request as { selection: string }).selection = 'changed'; return { accepted: 'invalid' }; } };
  rejects(() => receive({ expected_peer: 'peer', store, consumption_inputs: inputs }, f.mounts, f.received), 'CONSUMPTION_REQUEST_CHANGED');
  assert.equal(store.current()!.generation, 'g1'); assert.equal(store.events.at(-1), 'activate');
});
test('remaining M04 independent dispatch snapshots execution members before consumer callbacks', () => {
  const f = setup(), store = new InStore(), { active_set_ref } = receive({ expected_peer: 'peer', store, consumption_inputs: {} }, f.mounts, f.received);
  const inputs = consumptionInputs(f.mounts), seen: string[] = []; let replaced = false;
  for (const c of categories) {
    const entry = inputs[c]![0]!;
    Object.assign(entry.request, { active_set_ref });
    entry.dependencies = { consume(request) {
      assert.equal(request, entry.request); seen.push(c);
      if (c === 'STATIC') inputs.DYNAMIC![0] = { ...inputs.DYNAMIC![0]!, dependencies: { consume() { replaced = true; return { accepted: 'replaced' }; } } };
      return { accepted: c };
    } };
  }
  const r = consume_verified_set(active_set_ref, inputs, f.mounts);
  assert.deepEqual(seen, categories); assert.equal(replaced, false); assert.equal(r.DYNAMIC![0]!.result && (r.DYNAMIC![0]!.result as { accepted: string }).accepted, 'DYNAMIC');
  assert.deepEqual(activeValue(active_set_ref).value, store.current());
});

test('remaining M04 consumer switching the active generation cannot return a stale successful binding', () => {
  const f = setup(['STATIC']), store = new InStore(), inputs = consumptionInputs(f.mounts);
  const next = realize({ ...f.input, generation: 'g2' }, f.out, f.mounts); f.setCurrent(next);
  const nextReceived = exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection });
  inputs.STATIC![0]!.dependencies = { consume() {
    receive({ expected_peer: 'peer', store, consumption_inputs: {} }, f.mounts, nextReceived);
    return { accepted: 'stale' };
  } };
  rejects(() => receive({ expected_peer: 'peer', store, consumption_inputs: inputs }, f.mounts, f.received), 'SET_MISMATCH');
  assert.equal(store.current()!.generation, 'g2'); assert.equal(store.events.at(-1), 'activate');
});

test('remaining M04 earlier consumer cannot replace a later validated request with another existing material', () => {
  const fixture = mountFixture();
  const dynamic = fixture.declarations.find(b => b.id === 'DYNAMIC:expose_bindings')!;
  fixture.declarations.push({ ...dynamic, id: 'DYNAMIC:additional' });
  const mounts = fixture.run(), { input } = exposureInput(mounts), out = new OutStore();
  const commit = realize(input, out, mounts);
  const connection = exchange({ branch: 'CONNECT', local_endpoint: 'local', peer_endpoint: 'peer', peer_triad_store: out, connection_port: { endpointKey: (e: unknown) => e, open: () => ({ local: 'local', peer: 'peer', send() { return 'sent'; }, fetch() { return commit; } }) } });
  const received = exchange({ branch: 'FETCH_CURRENT_SET', connection });
  const store = new InStore(), inputs = consumptionInputs(mounts); let dynamicCalls = 0;
  inputs.STATIC![0]!.dependencies = { consume() {
    inputs.DYNAMIC![0]!.request.material_binding = 'DYNAMIC:additional';
    return { accepted: 'static' };
  } };
  inputs.DYNAMIC![0]!.dependencies = { consume() { dynamicCalls++; return { accepted: 'dynamic' }; } };
  rejects(() => receive({ expected_peer: 'peer', store, consumption_inputs: inputs }, mounts, received), 'CONSUMPTION_REQUEST_CHANGED');
  assert.equal(dynamicCalls, 0); assert.equal(store.current()!.generation, 'g1');
});

test('M02 binding index rejects a later request retargeted to another valid same-category binding', () => {
  const f = mountFixture(['STATIC', 'DYNAMIC']);
  const dynamic = f.declarations.find(b => b.id === 'DYNAMIC:expose_bindings')!;
  f.declarations.push({ ...dynamic, id: 'DYNAMIC:additional' });
  const mounts = f.run(), { input, calls } = exposureInput(mounts), store = new OutStore();
  const previous = realize(input, store, mounts).value;
  store.events = []; calls.length = 0;
  const later = input.binding_executions.find(e => e.binding === dynamic.id)!;
  input.binding_executions[0]!.dependencies = { read(_request: unknown, binding: BindingView): Material {
    // Both identities and selections exist in M01. The dispatch index must still
    // deliver this execution to its original binding, exactly once.
    (later.request as {binding: string}).binding = 'DYNAMIC:additional';
    calls.push(binding.id);
    return { binding: binding.id, category: 'STATIC', source_slot_ref: binding.source_slot_ref,
      selection: binding.selection, value: 'already-produced-static' };
  } };
  rejects(() => realize({ ...input, generation: 'g2' }, store, mounts), 'EXECUTION_MEMBERS');
  assert.deepEqual(calls, ['STATIC:expose_bindings']);
  assert.deepEqual(store.events, []); assert.deepEqual(store.current(), previous);
});

test('M02 binding index preserves multiple declared bindings in one category through existing Handlers', () => {
  const f = mountFixture(['DYNAMIC']);
  const dynamic = f.declarations.find(b => b.direction === 'expose_bindings')!;
  f.declarations.push({ ...dynamic, id: 'DYNAMIC:additional' });
  const mounts = f.run(), { input, calls } = exposureInput(mounts), store = new OutStore();
  const result = realize(input, store, mounts);
  assert.deepEqual(calls, input.bindings);
  const materials = testEncoding.decode('DYNAMIC', result.value.files.find(f => f.category === 'DYNAMIC')!.bytes);
  assert.deepEqual(materials.map(m => m.binding), [...input.bindings].sort());
  assert.equal(result.value.files.length, 3); assert.equal(store.events.at(-1), 'commit');
});
