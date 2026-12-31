import assert from 'node:assert/strict';
import test from 'node:test';
import { canonical_content_hash_v1 } from '../../../p1/runtime/code/stage_extension_contract.ts';
import { commit_whole_set, write_and_readback } from '../../data_declaration_and_generation/code/triad_boundary.ts';
import { digest_text } from '../../data_declaration_and_generation/code/data_wire_format.ts';
import { handler as realize } from '../../data_declaration_and_generation/realize_data_triad/code/handler.ts';
import { handler as exchange } from '../../unified_bidirectional_exchange/exchange_data/code/handler.ts';
import { handler as receive } from '../../data_reception_and_access/receive_data_set/code/handler.ts';
import type { BindingView } from '../../mount_slot_binding/code/resolution.ts';
import { P2BoundaryError, type ModuleId } from '../../shared/code/boundary.ts';
import { categories, checkFiles, orderedFileHashes, orderedHash, type Material, type SetValue } from '../../shared/code/technical.ts';
import { consumptionInputs, exposureInput, InStore, mountFixture, OutStore, setup, testEncoding } from './fixture.ts';

function rejects(run: () => unknown, module: ModuleId, code: string) {
  assert.throws(run, (error: unknown) => error instanceof P2BoundaryError
    && error.context.module === module && error.code === code);
}

function generations() {
  const f = setup();
  const next = exposureInput(f.mounts, f.input.source, 'g2').input;
  for (const execution of next.binding_executions) {
    execution.dependencies = { read(_request: unknown, binding: BindingView): Material {
      return { binding: binding.id, category: binding.category as Material['category'],
        source_slot_ref: binding.source_slot_ref, selection: binding.selection, value: { generation: 'g2' } };
    } };
  }
  const g2 = realize(next, f.out, f.mounts);
  const mixed = structuredClone(g2.value);
  mixed.files = [structuredClone(f.commit.value.files[0]!), ...mixed.files.slice(1)];
  assert.equal(mixed.files[0]!.source_ref, mixed.source);
  assert.deepEqual(mixed.files.map(file => file.generation_ref), ['g1', 'g2', 'g2']);
  assert.notDeepEqual(mixed.files[0]!.hash, g2.value.files[0]!.hash);
  checkFiles(mixed.files);
  rehash(mixed);
  return { ...f, g2, mixed };
}

// Model a self-consistent claim. Its hashes still cannot establish Store authority.
function rehash(set: SetValue) {
  set.hash = orderedHash(set.files);
  const { commit_ref: _, ...evidence } = set.committed_set_evidence;
  const record = { ...evidence, ordered_file_hashes: orderedFileHashes(set.files), triad_set_hash: digest_text(set.hash) };
  const commit_ref = canonical_content_hash_v1(record);
  set.committed_set_evidence = { ...record, commit_ref };
  set.current_pointer = { ...set.current_pointer, commit_ref };
}

test('V0140 DATA announces, fetches across a value boundary and consumes in both A→B and B→A directions', () => {
  const mounts = mountFixture().run();
  const a = new OutStore(testEncoding, 'A'), b = new OutStore(testEncoding, 'B');
  const stores = new Map([['A', a], ['B', b]]);
  const commits = new Map([...stores].map(([domain, store]) =>
    [domain, realize(exposureInput(mounts, domain + ':snapshot', 'g1').input, store, mounts)]));
  const notices: SetValue[] = [];
  const port = {
    endpointKey: (endpoint: unknown) => endpoint,
    open(local: string, peer: string) {
      return { local, peer,
        send(value: SetValue) { notices.push(structuredClone(value)); return 'sent'; },
        fetch() { return structuredClone(commits.get(peer)); },
      };
    },
  };

  for (const [provider, receiver] of [['A', 'B'], ['B', 'A']] as const) {
    const commit = commits.get(provider)!;
    const connection = exchange({ branch: 'CONNECT', local_endpoint: receiver, peer_endpoint: provider,
      connection_port: port, peer_triad_store: stores.get(provider) });
    exchange({ branch: 'ANNOUNCE_COMMITTED_SET', connection, realization_result: commits.get(receiver) });
    const received = exchange({ branch: 'FETCH_CURRENT_SET', connection });
    const store = new InStore(), calls: string[] = [];
    const result = receive({ expected_peer: provider, store, consumption_inputs: consumptionInputs(mounts, calls) }, mounts, received);
    assert.deepEqual(calls, categories);
    assert.deepEqual(store.current(), commit.value);
    assert.equal(store.current()?.source, provider + ':snapshot');
    assert.equal(store.current()?.committed_set_evidence.provider_domain_ref, provider);
    assert.deepEqual(categories.map(category => result.data_bindings[category]?.length), [1, 1, 1]);
  }
  assert.deepEqual(notices, [commits.get('B')!.value, commits.get('A')!.value]);
});

test('V0140 M02 rejects same-source mixed Generations despite valid file and tuple hashes, preserving Current', () => {
  const { out, mixed } = generations(), current = out.current();
  const stage = out.begin();
  const files = write_and_readback(mixed.files, stage);
  rejects(() => commit_whole_set(out, stage, { ...mixed, files }, testEncoding), 'data_declaration_and_generation', 'TRIAD_GENERATION');
  assert.deepEqual(out.current(), current);
});

test('V0140 M03 independently rejects same-source mixed Generations with valid file and tuple hashes', () => {
  const f = generations(), current = f.out.current();
  f.setCurrent({ value: f.mixed });
  rejects(() => exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection }), 'unified_bidirectional_exchange', 'TRIAD_GENERATION');
  assert.deepEqual(f.out.current(), current);
});

test('V0140 M04 independently rejects valid-hash mixed Generations at readback before the Active switch', () => {
  const f = generations(), store = new InStore(), calls: string[] = [];
  receive({ expected_peer: 'peer', store, consumption_inputs: {} }, f.mounts, f.received);
  const active = store.current();
  f.setCurrent(structuredClone(f.g2));
  const received = exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection });
  store.events = [];
  store.stageReadback = () => structuredClone(f.mixed);
  rejects(() => receive({ expected_peer: 'peer', store, consumption_inputs: consumptionInputs(f.mounts, calls) }, f.mounts, received),
    'data_reception_and_access', 'TRIAD_GENERATION');
  assert.deepEqual(store.current(), active);
  assert.deepEqual(store.events, ['begin', 'write', 'read', 'abort']);
  assert.deepEqual(calls, []);
});

test('V0140 M03 rejects a relabelled and rehashed mixed set on independent Store comparison', () => {
  const f = generations();
  f.mixed.files = f.mixed.files.map(file => ({ ...file, generation_ref: f.mixed.generation }));
  f.setCurrent({ value: f.mixed });
  rejects(() => exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection }), 'unified_bidirectional_exchange', 'SET_MISMATCH');
});

test('V0140 M02 refuses to commit relabelled file metadata from outside its serialization', () => {
  const f = generations(), current = f.out.current();
  f.mixed.files = f.mixed.files.map(file => ({ ...file, generation_ref: f.mixed.generation }));
  const stage = f.out.begin();
  const files = write_and_readback(f.mixed.files, stage);
  rejects(() => commit_whole_set(f.out, stage, { ...f.mixed, files }, testEncoding), 'data_declaration_and_generation', 'TRIAD_FILE_ORIGIN');
  assert.deepEqual(f.out.current(), current);
});

test('V0140 M03 rejects a complete value when independent peer Store authority is unavailable', () => {
  const f = setup();
  const connection = exchange({ branch: 'CONNECT', local_endpoint: 'local', peer_endpoint: 'peer', connection_port: f.port });
  f.setCurrent(structuredClone(f.commit));
  rejects(() => exchange({ branch: 'FETCH_CURRENT_SET', connection }), 'unified_bidirectional_exchange', 'TRIAD_PEER_AUTHORITY');
  const unreadable = { provider_domain_ref: 'peer', encoding: testEncoding, current() { throw Error('offline'); } };
  const otherConnection = exchange({ branch: 'CONNECT', local_endpoint: 'local', peer_endpoint: 'peer',
    connection_port: f.port, peer_triad_store: unreadable });
  assert.throws(() => exchange({ branch: 'FETCH_CURRENT_SET', connection: otherConnection }),
    (error: unknown) => error instanceof P2BoundaryError && error.context.module === 'unified_bidirectional_exchange'
      && error.details[0]?.startsWith('TRIAD_PEER_AUTHORITY_UNAVAILABLE:'));
});

for (const [label, corrupt, code] of [
  ['missing commit evidence', (s: SetValue) => Reflect.deleteProperty(s, 'committed_set_evidence'), 'UNCOMMITTED_SET'],
  ['conflicting commit evidence', (s: SetValue) => s.committed_set_evidence = { ...s.committed_set_evidence, source_ref: 'another:snapshot' }, 'TRIAD_COMMIT_EVIDENCE'],
  ['Current Pointer disagreement', (s: SetValue) => s.current_pointer = { ...s.current_pointer, generation_ref: 'another-generation' }, 'TRIAD_CURRENT_POINTER'],
] as const) {
  test('V0140 M03 and M04 fail closed for ' + label, () => {
    const f = setup(), store = new InStore(), calls: string[] = [];
    receive({ expected_peer: 'peer', store, consumption_inputs: {} }, f.mounts, f.received);
    const previous = store.current(), bad = structuredClone(f.commit);
    corrupt(bad.value);
    f.setCurrent(bad);
    rejects(() => exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection }), 'unified_bidirectional_exchange', code);

    const next = realize({ ...f.input, generation: 'g2' }, f.out, f.mounts);
    f.setCurrent(next);
    const received = exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection });
    store.stageReadback = set => { corrupt(set); return set; };
    store.events = [];
    rejects(() => receive({ expected_peer: 'peer', store, consumption_inputs: consumptionInputs(f.mounts, calls) }, f.mounts, received),
      'data_reception_and_access', code);
    assert.deepEqual(store.current(), previous);
    assert.deepEqual(store.events, ['begin', 'write', 'read', 'abort']);
    assert.deepEqual(calls, []);
  });
}

test('V0140 M03 rejects disagreement in the authoritative Store Current Pointer itself', () => {
  const f = setup(), wrong = f.out.current()!;
  wrong.current_pointer = { ...wrong.current_pointer, commit_ref: 'other-commit' };
  f.out.value = wrong;
  rejects(() => exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection }), 'unified_bidirectional_exchange', 'TRIAD_CURRENT_POINTER');
});

test('V0140 M04 rechecks the commit selected by FETCH when Provider Current later advances', () => {
  const f = generations(), store = new InStore();
  const calls: string[] = [];
  receive({ expected_peer: 'peer', store, consumption_inputs: consumptionInputs(f.mounts, calls) }, f.mounts, f.received);
  assert.deepEqual(calls, categories);
  assert.deepEqual(store.current(), f.commit.value);
  assert.deepEqual(f.out.current(), f.g2.value);
});

test('V0140 M02 rolls back Current when commit readback selects the wrong record', () => {
  const f = setup(), previous = f.out.current();
  f.out.commitReadback = set => ({ ...set, current_pointer: previous!.current_pointer });
  rejects(() => realize({ ...f.input, generation: 'g2' }, f.out, f.mounts), 'data_declaration_and_generation', 'TRIAD_CURRENT_POINTER');
  assert.deepEqual(f.out.current(), previous);
  assert.equal(f.out.events.at(-1), 'abort');
});

test('V0140 M04 rolls back Active when activation readback selects the wrong record', () => {
  const f = generations(), store = new InStore(), calls: string[] = [];
  receive({ expected_peer: 'peer', store, consumption_inputs: {} }, f.mounts, f.received);
  const previous = store.current();
  f.setCurrent(f.g2);
  const received = exchange({ branch: 'FETCH_CURRENT_SET', connection: f.connection });
  store.activationReadback = set => ({ ...set, current_pointer: previous!.current_pointer });
  rejects(() => receive({ expected_peer: 'peer', store, consumption_inputs: consumptionInputs(f.mounts, calls) }, f.mounts, received),
    'data_reception_and_access', 'TRIAD_CURRENT_POINTER');
  assert.deepEqual(store.current(), previous);
  assert.deepEqual(calls, []);
});
