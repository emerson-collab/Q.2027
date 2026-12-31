import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { P2BoundaryError } from '../../shared/code/boundary.ts';
import { verify_file_wire, verify_set_wire } from '../code/data_wire_format.ts';
import { serialize_files } from '../code/triad_boundary.ts';
import { canonical_json_v1 } from '../../../p1/runtime/code/stage_extension_contract.ts';
import { orderedHash } from '../../shared/code/technical.ts';
import { testEncoding } from '../../mount/tests/fixture.ts';

const rejects = (f: () => unknown, code: string) => assert.throws(f,
  (error: unknown) => error instanceof P2BoundaryError && error.code === code);

test('V0140 OrderedFileHashes hashes an exact 223-byte canonical digest array in filename order', () => {
  const files = serialize_files([], testEncoding);
  const digests = files.map(file => 'sha256:' + createHash('sha256').update(file.bytes).digest('hex'));
  const preimage = Buffer.from(`["${digests[0]}","${digests[1]}","${digests[2]}"]`, 'utf8');
  assert.equal(preimage.byteLength, 223);
  assert.deepEqual(orderedHash([...files].reverse()), createHash('sha256').update(preimage).digest());
});

test('V0140 data files reject extra fields, duplicate JSON keys and noncanonical presentation bytes', () => {
  const canonical = testEncoding.serialize('STATIC', []);
  verify_file_wire(canonical, 'STATIC');
  const data = JSON.parse(Buffer.from(canonical).toString('utf8'));
  for (const bytes of [
    Buffer.concat([canonical, Buffer.from('\n')]),
    Buffer.from(Buffer.from(canonical).toString('utf8').replace('"bindings":[]', '"bindings":[],"bindings":[]')),
    Buffer.from(canonical_json_v1({ ...data, unexpected: true })),
    Buffer.from([0xff]),
  ]) {
    rejects(() => verify_file_wire(bytes, 'STATIC'), 'TRIAD_FILE_WIRE');
  }
  rejects(() => verify_file_wire(canonical, 'DYNAMIC'), 'TRIAD_FILE_WIRE');
});

test('V0140 rejects an orphan envelope, non-inline use of inline bytes and a mixed original in a triad', () => {
  const data = JSON.parse(Buffer.from(testEncoding.serialize('STATIC', [{
    binding: 'test-binding', category: 'STATIC', source_slot_ref: 'test-slot', selection: 'declared', value: ['material'],
  }])).toString('utf8'));
  verify_file_wire(Buffer.from(canonical_json_v1(data)), 'STATIC');
  rejects(() => verify_file_wire(Buffer.from(canonical_json_v1({ ...data, bindings: [] })), 'STATIC'), 'TRIAD_FILE_WIRE');
  data.material_envelopes[0].material_envelope.representation_mode = 'ARTIFACT_SNAPSHOT';
  rejects(() => verify_file_wire(Buffer.from(canonical_json_v1(data)), 'STATIC'), 'TRIAD_FILE_WIRE');

  const files = [...serialize_files([], testEncoding)];
  const dynamic = files[1]!;
  const changed = JSON.parse(Buffer.from(dynamic.bytes).toString('utf8'));
  changed.capability_contract_ref = 'Q.CONTRACT.CAPABILITY.OTHER@V0001';
  files[1] = { ...dynamic, bytes: Buffer.from(canonical_json_v1(changed)) };
  rejects(() => verify_set_wire(files), 'TRIAD_FILE_IDENTITY');
});
