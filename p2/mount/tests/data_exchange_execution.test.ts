import assert from 'node:assert/strict';
import test from 'node:test';
import { addCapabilityBinding, mountFixture, OutStore, InStore, testEncoding, exposureInput, setup, consumptionInputs } from './fixture.ts';
import { P2BoundaryError } from '../../shared/code/boundary.ts';
import { categories, orderedHash } from '../../shared/code/technical.ts';
import { selectBindings } from '../../shared/code/bindings.ts';
import { handler as resolve } from '../../mount_slot_binding/resolve_mount_slots/code/handler.ts';
import { handler as realize } from '../../data_declaration_and_generation/realize_data_triad/code/handler.ts';
import { serialize_files, write_and_readback, commit_whole_set, committedValue } from '../../data_declaration_and_generation/code/triad_boundary.ts';
import { handler as exposeStatic } from '../../data_declaration_and_generation/expose_static_data/code/handler.ts';
import { handler as exposeDynamic } from '../../data_declaration_and_generation/expose_dynamic_data/code/handler.ts';
import { handler as exposeRuntime } from '../../data_declaration_and_generation/expose_runtime_data/code/handler.ts';
import { handler as exchange } from '../../unified_bidirectional_exchange/exchange_data/code/handler.ts';
import { handler as receive } from '../../data_reception_and_access/receive_data_set/code/handler.ts';
import { verify_complete_set, activate_verified_set, consume_verified_set, activeValue } from '../../data_reception_and_access/code/functions.ts';
import { handler as consumeStatic } from '../../data_reception_and_access/consume_static_data/code/handler.ts';
import { handler as consumeDynamic } from '../../data_reception_and_access/consume_dynamic_data/code/handler.ts';
import { handler as consumeRuntime } from '../../data_reception_and_access/consume_runtime_data/code/handler.ts';
const rejects = (f: () => unknown, code: string) => assert.throws(f, (e: unknown) => e instanceof P2BoundaryError && e.code === code);

test('M01 projection: all declared two-hop edges and both directions survive actual handler', () => {
  const f = mountFixture(), r = f.run();
  assert.deepEqual([...r.expose_bindings, ...r.consume_bindings].sort((a,b) => a.id.localeCompare(b.id)), [...f.declarations].sort((a,b) => a.id.localeCompare(b.id)));
  assert.equal(r.expose_bindings.length, 3); assert.equal(r.consume_bindings.length, 3);
  assert.ok(Object.isFrozen(r.expose_bindings[0]!.edges[0]));
  rejects(() => selectBindings({ ...r }, 'expose_bindings', 'STATIC'), 'UNRESOLVED_BINDINGS');
  assert.throws(() => resolve(f.declarations, f.sources, f.targets, {}, f.validation, f.authority));
});
for (const [name, mutate, code] of [
  ['four identities', (f: ReturnType<typeof mountFixture>) => (f.view.mounts as Map<string, unknown>).delete('CAPABILITY'), 'MOUNT_TYPES'],
  ['wrong MOUNT', (f: ReturnType<typeof mountFixture>) => f.declarations[0]!.mount_slot_ref = 'different', 'MOUNT_DECLARATION'],
  ['missing endpoint', (f: ReturnType<typeof mountFixture>) => f.targets.pop(), 'ENDPOINT_RESOLUTION'],
  ['ambiguous endpoint', (f: ReturnType<typeof mountFixture>) => f.sources.push({ ...f.sources[0]! }), 'ENDPOINT_RESOLUTION'],
  ['wrong type', (f: ReturnType<typeof mountFixture>) => f.sources[0]!.value_type = 'wrong', 'ENDPOINT_RESOLUTION'],
  ['wrong direction', (f: ReturnType<typeof mountFixture>) => f.targets[0]!.direction = 'OUTPUT', 'SLOT_TYPE_DIRECTION'],
  ['second MOUNT', (f: ReturnType<typeof mountFixture>) => f.declarations[0]!.edges = [f.declarations[0]!.edges[0]!, { from_slot_ref: 'other', to_slot_ref: f.declarations[0]!.target_slot_ref }], 'TWO_HOP_EDGE_MISMATCH'],
  ['extra edge', (f: ReturnType<typeof mountFixture>) => f.declarations[0]!.edges = [...f.declarations[0]!.edges, f.declarations[0]!.edges[0]!], 'NOT_EXACTLY_TWO_HOPS'],
  ['general fact static', (f: ReturnType<typeof mountFixture>) => (f.view.origins as Map<string, unknown>).delete(f.sources[0]!.ref), 'SOURCE_CATEGORY'],
  ['runtime not preproduced', (f: ReturnType<typeof mountFixture>) => (f.view.origins as Map<string, unknown>).set('Q.TEST.SLOT.OWNER@V0001#/owner/RUNTIME', { category: 'RUNTIME', selection: 'RUNTIME:selected', kind: 'GENERAL_FACT' }), 'SOURCE_CATEGORY'],
  ['dynamic revision', (f: ReturnType<typeof mountFixture>) => (f.view.origins as Map<string, unknown>).set('Q.TEST.SLOT.OWNER@V0001#/owner/DYNAMIC', { category: 'DYNAMIC', selection: 'other', kind: 'SELECTED_DYNAMIC' }), 'SOURCE_CATEGORY'],
] as const) test(`M01 handler rejects ${name}`, () => { const f = mountFixture(); mutate(f); rejects(f.run, code); });

test('M01 CAPABILITY requires exact next endpoints and produces no fourth data binding', () => {
  const f = mountFixture();
  addCapabilityBinding(f, 'expose_bindings');
  assert.throws(f.run, /CAPABILITY_PROVIDER_OWNER_STATIC_EXTRACTION_UNVERIFIED/);
  const dataMounts = mountFixture().run();
  const { input } = exposureInput(dataMounts), store = new OutStore();
  const { files } = realize(input, store, dataMounts).value;
  assert.equal(files.length, 3);
});
for (const [c, handler] of [['STATIC', exposeStatic], ['DYNAMIC', exposeDynamic], ['RUNTIME', exposeRuntime]] as const) {
  test(`M02 ${c} actual Operation validates request, source, category and envelope`, () => {
    const mounts = mountFixture().run(), { input, calls } = exposureInput(mounts);
    const e = input.binding_executions.find(e => e.binding.startsWith(c))!;
    const selected = selectBindings(mounts, 'expose_bindings', c);
    const r = handler(e.request, e.dependencies, selected);
    assert.equal(r.runtime_result.data_category, c); assert.equal(r.runtime_result.material_envelope.binding, e.binding); assert.deepEqual(calls, [e.binding]);
    rejects(() => handler({ binding: e.binding, selection: 'wrong' }, e.dependencies, selected), 'EXPOSURE_BINDING');
    for (const field of ['category', 'source_slot_ref', 'selection', 'binding']) {
      rejects(() => handler(e.request, { read() { return { ...r.runtime_result.material_envelope, [field]: 'wrong' }; } }, selected), 'MATERIAL_MISMATCH');
    }
    rejects(() => handler(e.request, e.dependencies, selectBindings(mounts, 'expose_bindings', c === 'STATIC' ? 'DYNAMIC' : 'STATIC')), 'CATEGORY_MISMATCH');
  });
}
test('M02 actual realization dispatches once, writes all before readback, hashes then commits last', () => {
  const mounts = mountFixture().run(), { input, calls } = exposureInput(mounts), store = new OutStore();
  let tupleCalls = 0; store.encoding = { ...testEncoding, orderedTuple(hashes) { tupleCalls++; assert.equal(store.events.filter(e => e.startsWith('read:')).length, 3); assert.ok(!store.events.includes('commit')); return testEncoding.orderedTuple!(hashes); } };
  store.onCommit = () => assert.ok(tupleCalls >= 1);
  const result = realize(input, store, mounts);
  assert.deepEqual(calls, input.bindings); assert.equal(new Set(calls).size, 3);
  assert.deepEqual(store.events, ['begin', 'write:static.json', 'write:dynamic.json', 'write:runtime.json', 'read:static.json', 'read:dynamic.json', 'read:runtime.json', 'commit']);
  assert.deepEqual(result.value, store.current()); assert.deepEqual(committedValue(result).value, result.value);
  // Visible projection cannot mutate internal evidence.
  result.value.files[0]!.bytes[0] = 0; assert.notDeepEqual(committedValue(result).value, result.value);
});
test('M02 exact execution preflight rejects extra/missing/duplicate bindings before source reader', () => {
  for (const change of ['missing', 'extra', 'duplicate', 'request', 'dependencies', 'mount']) {
    const mounts = mountFixture().run(), { input, calls } = exposureInput(mounts), store = new OutStore();
    const bad = { ...input, bindings: [...input.bindings], binding_executions: [...input.binding_executions] };
    if (change === 'missing') bad.binding_executions.pop();
    if (change === 'extra') bad.bindings.push('undeclared');
    if (change === 'duplicate') bad.binding_executions[1] = bad.binding_executions[0]!;
    if (change === 'request') bad.binding_executions[2] = { ...bad.binding_executions[2]!, request: { binding: 'wrong' } };
    if (change === 'dependencies') bad.binding_executions[2] = { ...bad.binding_executions[2]!, dependencies: undefined };
    assert.throws(() => realize(bad, store, change === 'mount' ? { ...mounts } : mounts));
    assert.deepEqual(calls, []); assert.deepEqual(store.events, []);
  }
});
test('M02 empty categories generate all three files, absent canonical codec blocks at serialization only', () => {
  const mounts = mountFixture(['STATIC']).run(), { input, calls } = exposureInput(mounts);
  const store = new OutStore(); const result = realize(input, store, mounts);
  assert.equal(result.value.files.length, 3); assert.deepEqual(result.value.files.slice(1).map(f => testEncoding.decode(f.category, f.bytes)), [[], []]);
  const noCodec = new OutStore(); delete noCodec.encoding;
  assert.throws(() => realize(input, noCodec, mounts), (e: unknown) => e instanceof P2BoundaryError && e.status === 'BLOCKED' && /step 3/.test(e.message));
  assert.equal(calls.length, 2); assert.deepEqual(noCodec.events, []);
  assert.deepEqual(Uint8Array.from(orderedHash(result.value.files)), result.value.hash);
});
for (const fail of ['write', 'read', 'commit', 'corrupt']) test(`M02 ${fail} refuses success and preserves previous committed set`, () => {
  const f = setup(), previous = f.out.current(); if (fail === 'corrupt') f.out.corrupt = true; else f.out.fail = fail;
  assert.throws(() => realize({ ...f.input, generation: 'g2' }, f.out, f.mounts)); assert.deepEqual(f.out.current(), previous); assert.equal(f.out.events.at(-1), 'abort');
});
test('M02 later functions execute independently after precise serialization gap', () => {
  const files = serialize_files([], testEncoding, { source: 'peer', generation: 'isolated' }), store = new OutStore(), stage = store.begin();
  const read = write_and_readback(files, stage), hash = orderedHash(read, testEncoding);
  const result = commit_whole_set(store, stage, { source: 'peer', generation: 'isolated', files: read, hash }, testEncoding);
  assert.equal(committedValue(result).value.generation, 'isolated');
  rejects(() => committedValue({ ...result }), 'UNCOMMITTED_SET');
  assert.throws(() => serialize_files([], { ...testEncoding, serialize() { return Buffer.from('[1]'); } }), /TRIAD_FILE_WIRE/);
});

test('M03 actual branches open duplex, send a transport receipt, fetch current complete set on same slot', () => {
  const f = setup(); assert.equal(f.opens, 1);
  const own = realize({ ...f.input, source: 'local' }, new OutStore(testEncoding, 'local'), f.mounts);
  const sent = exchange({ branch: 'ANNOUNCE_COMMITTED_SET', connection: f.connection, realization_result: own });
  assert.deepEqual(Object.keys(sent), ['transport_receipt']); assert.equal(f.notices, 1);
  const next = realize({ ...f.input, generation: 'g2' }, f.out, f.mounts); f.setCurrent(next);
  const received = exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection });
  const verified = verify_complete_set(received, 'peer'); assert.equal(verified.value.generation, 'g2'); assert.equal(verified.value.files.length, 3);
});
test('M03 endpoint aliases, invalid endpoints, one-way and mismatched connections cannot succeed', () => {
  const base = { branch: 'CONNECT', local_endpoint: { id: 'same' }, peer_endpoint: { id: 'same' } };
  rejects(() => exchange({ ...base, connection_port: { endpointKey: () => 'same', open() { throw Error('must not open'); } } }), 'ENDPOINTS_NOT_DISTINCT');
  rejects(() => exchange({ ...base, connection_port: { endpointKey: () => '', open() { throw Error('must not open'); } } }), 'ENDPOINTS_NOT_DISTINCT');
  rejects(() => exchange({ branch: 'CONNECT', local_endpoint: 'a', peer_endpoint: 'b', connection_port: { endpointKey: (e: unknown) => e, open() { return { local: 'a', peer: 'b', send() {} }; } } }), 'NOT_DUPLEX');
  rejects(() => exchange({ branch: 'CONNECT', local_endpoint: 'a', peer_endpoint: 'b', connection_port: { endpointKey: (e: unknown) => e, open() { return { local: 'wrong', peer: 'b', send() {}, fetch() {} }; } } }), 'NOT_DUPLEX');
});
test('M03 no caller claims of commit/connection or failed transport produce success', () => {
  const f = setup();
  assert.throws(() => exchange({ branch: 'FETCH_CURRENT_SET', connection: { ...f.connection as object } }), /CONNECTION/);
  rejects(() => exchange({ branch: 'ANNOUNCE_COMMITTED_SET', connection: f.connection, realization_result: { value: f.commit.value } }), 'UNCOMMITTED_SET');
  rejects(() => exchange({ branch: 'ANNOUNCE_COMMITTED_SET', connection: f.connection, realization_result: f.commit }), 'NOTICE_SOURCE');
  f.setCurrent({ ...f.commit, value: { ...f.commit.value, committed_set_evidence: undefined } });
  rejects(() => exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection }), 'UNCOMMITTED_SET');
  f.setCurrent(realize({ ...f.input, source: 'local' }, new OutStore(testEncoding, 'local'), f.mounts)); rejects(() => exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection }), 'PEER_SOURCE');
  f.failFetch(); assert.throws(() => exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection }), /fetch/);
  f.failSend(); const own = realize({ ...f.input, source: 'local' }, new OutStore(testEncoding, 'local'), f.mounts); assert.throws(() => exchange({ branch: 'ANNOUNCE_COMMITTED_SET', connection: f.connection, realization_result: own }), /send/);
});

test('M04 actual receive Operation calls verify then store/readback/activate then three category Operations', () => {
  const f = setup(), store = new InStore(), calls: string[] = [];
  const inputs = consumptionInputs(f.mounts, calls);
  const r = receive({ expected_peer: 'peer', store, consumption_inputs: inputs }, f.mounts, f.received);
  assert.deepEqual(store.events, ['begin', 'write', 'read', 'activate']); assert.deepEqual(calls, categories);
  assert.deepEqual(r.active_set_ref.value, store.current());
  for (const c of categories) { assert.equal(r.data_bindings[c]!.length, 1); assert.equal(r.data_bindings[c]![0]!.category, c); assert.equal(r.data_bindings[c]![0]!.active_set_ref, r.active_set_ref); }
});
for (const fail of ['source', 'write', 'read', 'activate', 'corrupt']) test(`M04 ${fail} preserves old active set and does not consume`, () => {
  const f = setup(), store = new InStore();
  receive({ expected_peer: 'peer', store, consumption_inputs: {} }, f.mounts, f.received);
  const previous = store.current(), calls: string[] = []; store.events = [];
  if (fail === 'corrupt') store.corrupt = true; else store.fail = fail;
  assert.throws(() => receive({ expected_peer: fail === 'source' ? 'wrong' : 'peer', store, consumption_inputs: consumptionInputs(f.mounts, calls) }, f.mounts, f.received));
  assert.deepEqual(store.current(), previous); assert.deepEqual(calls, []); if (fail === 'source') assert.deepEqual(store.events, []);
});
test('M04 independent activation and consumption remain executable; consume failure retains new activation', () => {
  const f = setup(), store = new InStore();
  const verified = verify_complete_set(f.received, 'peer'); const active = activate_verified_set(verified, store);
  assert.deepEqual(consume_verified_set(active, {}, f.mounts), {});
  const next = realize({ ...f.input, generation: 'g2' }, f.out, f.mounts); f.setCurrent(next);
  const received = exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection });
  assert.throws(() => receive({ expected_peer: 'peer', store, consumption_inputs: consumptionInputs(f.mounts, [], true) }, f.mounts, received), /consume/);
  assert.equal(store.current()!.generation, 'g2'); assert.throws(() => activeValue(active), /SET_MISMATCH/);
});
for (const [c, handler] of [['STATIC', consumeStatic], ['DYNAMIC', consumeDynamic], ['RUNTIME', consumeRuntime]] as const) {
  test(`M04 ${c} actual Operation uses exact active category/MOUNT input and response`, () => {
    const f = setup(), store = new InStore(); const active = activate_verified_set(verify_complete_set(f.received, 'peer'), store);
    const entry = consumptionInputs(f.mounts)[c]![0]!;
    const request = { ...entry.request, active_set_ref: active };
    const selected = selectBindings(f.mounts, 'consume_bindings', c);
    const r = handler(request, entry.dependencies, selected);
    assert.equal(r.runtime_result.data_consumption_binding.category, c); assert.equal(r.runtime_result.data_consumption_binding.active_set_ref, active);
    rejects(() => handler({ ...request, active_set_ref: { ...active } }, entry.dependencies, selected), 'NOT_ACTIVE');
    rejects(() => handler({ ...request, material_binding: 'other' }, entry.dependencies, selected), 'CONSUMPTION_MATERIAL');
    rejects(() => handler({ ...request, selection: 'wrong' }, entry.dependencies, selected), 'CONSUMPTION_BINDING');
    rejects(() => handler(request, { consume: () => false }, selected), 'CONSUMPTION_FAILED');
    assert.deepEqual(activeValue(active).value, store.current());
  });
}
test('M04 empty categories, undeclared handlers and wrong active inputs cannot fabricate material', () => {
  const f = setup(['STATIC']), store = new InStore(), calls: string[] = [];
  const r = receive({ expected_peer: 'peer', store, consumption_inputs: consumptionInputs(f.mounts, calls) }, f.mounts, f.received);
  assert.deepEqual(Object.keys(r.data_bindings), ['STATIC']); assert.deepEqual(calls, ['STATIC']);
  rejects(() => consume_verified_set(r.active_set_ref, { CAPABILITY: [] }, f.mounts), 'CONSUMPTION_CATEGORIES');
  rejects(() => consume_verified_set(r.active_set_ref, { DYNAMIC: [{ request: {}, dependencies: {} }] }, f.mounts), 'EMPTY_CATEGORY');
  const wrongActive = consumptionInputs(f.mounts);
  (wrongActive.STATIC![0]!.request as Record<string, unknown>).active_set_ref = { verified: true };
  rejects(() => consume_verified_set(r.active_set_ref, wrongActive, f.mounts), 'CONSUMPTION_INPUTS');
  rejects(() => verify_complete_set({ ...f.received as object }, 'peer'), 'RECEIVED_SLOT');
});
test('M04 RUNTIME consumption invokes only consumer port and no P0 hook', () => {
  const f = setup(['RUNTIME']), store = new InStore(); let p0Calls = 0; let calls = 0;
  const inputs = consumptionInputs(f.mounts);
  const entry = inputs.RUNTIME![0]!;
  entry.dependencies = { consume() { calls++; return { accepted: 'consumed' }; }, get executeP0() { p0Calls++; throw Error('P0 forbidden'); } } as typeof entry.dependencies;
  receive({ expected_peer: 'peer', store, consumption_inputs: inputs }, f.mounts, f.received);
  assert.equal(calls, 1); assert.equal(p0Calls, 0);
});

test('M01 functions reject edge validation loss and projection loss without minting a binding token', async () => {
  const { validate_declarations, match_exact_edges, validate_edges, project_bindings } = await import('../../mount_slot_binding/code/resolution.ts');
  const f = mountFixture(); validate_declarations(f.view); const matched = match_exact_edges(f.view);
  rejects(() => validate_edges(f.view, matched.slice(1)), 'EDGE_LOSS');
  const validated = validate_edges(f.view, matched);
  rejects(() => project_bindings(f.view, validated.slice(1)), 'PROJECTION_LOSS');
  const projection = project_bindings(f.view, validated);
  rejects(() => selectBindings(projection, 'expose_bindings', 'STATIC'), 'UNRESOLVED_BINDINGS');
  f.declarations.push({ ...f.declarations[0]! }); rejects(f.run, 'BINDING_ID');
});
test('M01 exact P2 Slot refs reject field-name substitution and cross-category endpoint', () => {
  const f = mountFixture(); const b = f.declarations[0]!;
  b.target_slot_ref = 'fieldName'; f.targets[0]!.ref = 'fieldName'; b.edges = [b.edges[0]!, { from_slot_ref: b.mount_slot_ref, to_slot_ref: 'fieldName' }];
  rejects(f.run, 'P2_ENDPOINT');
});
test('M02 source reader failure has no store effects or successful result', () => {
  const mounts = mountFixture().run(), { input } = exposureInput(mounts), store = new OutStore();
  const bad = { ...input, binding_executions: input.binding_executions.map(e => ({ ...e, dependencies: { read() { throw Error('source unavailable'); } } })) };
  assert.throws(() => realize(bad, store, mounts), /source unavailable/); assert.deepEqual(store.events, []);
});
test('M02 invalid file cardinality and bytes cannot enter formal write/commit functions', () => {
  const files = serialize_files([], testEncoding, { source: 'peer', generation: 'g1' }), store = new OutStore();
  for (const bad of [files.slice(1), [...files, files[0]!], [files[0]!, files[0]!, files[2]!], files.map((f, i) => i === 0 ? { ...f, bytes: new Uint8Array([0]) } : f)]) {
    assert.throws(() => write_and_readback(bad, store.begin())); assert.ok(!store.events.some(e => e.startsWith('write:')));
  }
  const stage = store.begin(), written = write_and_readback(files, stage);
  rejects(() => commit_whole_set(store, stage, { source: 'peer', generation: 'g1', files: written, hash: new Uint8Array(32) }, testEncoding), 'SET_HASH');
  assert.equal(store.current(), undefined);
});
test('M03 send refusal and fetch of incomplete uncommitted data have no successful result', () => {
  const f = setup(); const own = realize({ ...f.input, source: 'local' }, new OutStore(testEncoding, 'local'), f.mounts);
  const port = { endpointKey: (e: unknown) => e, open: () => ({ local: 'local', peer: 'peer', send: () => false, fetch: () => ({ value: { source: f.input.source, generation: f.input.generation, files: [] } }) }) };
  const connection = exchange({ branch: 'CONNECT', local_endpoint: 'local', peer_endpoint: 'peer', connection_port: port });
  rejects(() => exchange({ branch: 'ANNOUNCE_COMMITTED_SET', connection, realization_result: own }), 'SEND_FAILED');
  rejects(() => exchange({ branch: 'FETCH_CURRENT_SET', connection }), 'UNCOMMITTED_SET');
});
test('M04 source commit hash recomputation failure preserves previous active set before storage', () => {
  const mounts = mountFixture().run(), { input } = exposureInput(mounts), out = new OutStore();
  let corruptTuple = false;
  out.encoding = { ...testEncoding, orderedTuple(hashes) { const b = testEncoding.orderedTuple!(hashes); if (corruptTuple) b[0] = b[0]! ^ 1; return b; } };
  const commit = realize(input, out, mounts);
  const connection = exchange({ branch: 'CONNECT', local_endpoint: 'local', peer_endpoint: 'peer', peer_triad_store: out, connection_port: { endpointKey: (e: unknown) => e, open: () => ({ local: 'local', peer: 'peer', send() { return 'sent'; }, fetch() { return commit; } }) } });
  const received = exchange({ branch: 'FETCH_CURRENT_SET', connection }), store = new InStore();
  receive({ expected_peer: 'peer', store, consumption_inputs: {} }, mounts, received);
  const previous = store.current(); store.events = []; corruptTuple = true;
  rejects(() => receive({ expected_peer: 'peer', store, consumption_inputs: {} }, mounts, received), 'TUPLE_ENCODING');
  assert.deepEqual(store.current(), previous); assert.deepEqual(store.events, []);
});
test('M04 exposed received/verified/active projections cannot replace internally verified bytes', () => {
  const f = setup(); const received = f.received as { value: typeof f.commit.value };
  received.value.files[0]!.bytes[0] = 0; received.value.source = 'forged';
  const verified = verify_complete_set(received, 'peer'); verified.value.generation = 'forged'; verified.value.hash[0] = 0;
  const store = new InStore(), active = activate_verified_set(verified, store);
  assert.equal(store.current()!.source, 'peer'); assert.equal(store.current()!.generation, 'g1');
  active.value.files[0]!.bytes[0] = 0; assert.notDeepEqual(active.value, activeValue(active).value);
  rejects(() => verify_complete_set({ value: f.commit.value, verified: true }, 'peer'), 'RECEIVED_SLOT');
  assert.throws(() => activate_verified_set({ value: f.commit.value, verified: true }, store), /provenance/);
});
test('M04 wrong material category or mount prevents consumer execution and preserves active set', () => {
  const f = setup(), store = new InStore(); const active = activate_verified_set(verify_complete_set(f.received, 'peer'), store);
  const inputs = consumptionInputs(f.mounts), entry = inputs.STATIC![0]!; let calls = 0;
  const dep = { consume() { calls++; return 'accepted'; } };
  const selected = selectBindings(f.mounts, 'consume_bindings', 'STATIC');
  rejects(() => consumeStatic({ ...entry.request, material_binding: 'DYNAMIC:expose_bindings', active_set_ref: active }, dep, selected), 'CONSUMPTION_MATERIAL');
  rejects(() => consumeStatic({ ...entry.request, active_set_ref: active }, dep, selectBindings(f.mounts, 'consume_bindings', 'DYNAMIC')), 'CATEGORY_MISMATCH');
  assert.equal(calls, 0); assert.deepEqual(activeValue(active).value, store.current());
});

test('M01 malformed adapter values cannot use undefined type or selection equality as proof', () => {
  const f = mountFixture();
  (f.view.mounts.get('STATIC') as { expose: unknown }).expose = undefined;
  f.sources[0]!.value_type = undefined as unknown as string; f.targets[0]!.value_type = undefined as unknown as string;
  rejects(f.run, 'MOUNT_TYPES');
  const g = mountFixture(); g.declarations[0]!.selection = undefined as unknown as string;
  rejects(g.run, 'BINDING_SELECTION');
});
test('M04 receive refuses caller active-ref substitution after actual activation without rollback', () => {
  const f = setup(), store = new InStore(), inputs = consumptionInputs(f.mounts);
  (inputs.STATIC![0]!.request as Record<string, unknown>).active_set_ref = { verified: true };
  rejects(() => receive({ expected_peer: 'peer', store, consumption_inputs: inputs }, f.mounts, f.received), 'CONSUMPTION_INPUTS');
  assert.equal(store.current()!.generation, 'g1'); assert.equal(store.events.at(-1), 'activate');
});

test('M02 canonical tuple needs no port and refuses a legacy tuple after all exact readbacks', () => {
  const f = setup();
  f.out.encoding = { serialize: testEncoding.serialize, decode: testEncoding.decode };
  const committed = realize({ ...f.input, generation: 'g2' }, f.out, f.mounts);
  assert.deepEqual(committed.value.hash, f.commit.value.hash);
  f.out.encoding = { ...testEncoding, orderedTuple: hashes => Buffer.concat(Object.values(hashes)) };
  f.out.events = [];
  rejects(() => realize({ ...f.input, generation: 'g3' }, f.out, f.mounts), 'TUPLE_ENCODING');
  assert.equal(f.out.events.filter(e => e.startsWith('write:')).length, 3); assert.equal(f.out.events.filter(e => e.startsWith('read:')).length, 3);
  assert.equal(f.out.events.includes('commit'), false); assert.equal(f.out.events.at(-1), 'abort'); assert.deepEqual(f.out.current(), committed.value);
});

test('registered M06 V0197 feeds exact V0140 M01, M02, M03 and M04', async () => {
   const { exactM06 }=await import('./fixture.ts');
   assert.equal(exactM06.validation.mount.p2_source.contract_ref,'Q.SS.STD.P2.CONTRACT.CROSS_DOMAIN_REALIZATION@V0140');
   const f=setup(), store=new InStore(), consumed:string[]=[];
   const result=receive({expected_peer:'peer',store,consumption_inputs:consumptionInputs(f.mounts,consumed)},f.mounts,f.received);
   assert.deepEqual(consumed,categories);assert.deepEqual(store.current(),f.commit.value);
   assert.equal(Object.keys(result.data_bindings).length,3);
});
