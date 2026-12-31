import assert from 'node:assert/strict';
import test from 'node:test';
import { P2BoundaryError } from '../../shared/code/boundary.ts';
import { match_exact_edges, validate_edges } from '../code/resolution.ts';
import { addCapabilityBinding, mountFixture } from '../../mount/tests/fixture.ts';

const rejects = (f: () => unknown, code: string) => assert.throws(f,
  (error: unknown) => error instanceof P2BoundaryError && error.status === 'REJECTED' && error.code === code);

for (const [direction, unavailable] of [
  ['expose_bindings', 'CAPABILITY_PROVIDER_OWNER_STATIC_EXTRACTION_UNVERIFIED'],
  ['consume_bindings', 'CAPABILITY_RECEIVING_OWNER_DECLARATION_UNVERIFIED'],
] as const) {
  test(`M01 CAPABILITY ${direction} rejects self-supplied endpoints`, () => {
    const f = mountFixture([]);
    const ref = 'fixture:#/self-supplied-capability';
    addCapabilityBinding(f, direction, { ref });
    Object.assign(f.view, { capability_endpoints: { ref } });
    rejects(f.run, 'P2_ENDPOINT');
  });

  test(`M01 CAPABILITY ${direction} rejects a missing endpoint in the input catalog`, () => {
    const f = mountFixture([]);
    addCapabilityBinding(f, direction);
    f.targets.pop();
    rejects(f.run, 'ENDPOINT_RESOLUTION');
  });

  test(`M01 CAPABILITY ${direction} structurally accepts the exact V0140 endpoint and type`, () => {
    const f = mountFixture([]);
    const binding = addCapabilityBinding(f, direction);
    assert.deepEqual(validate_edges(f.view, match_exact_edges(f.view)), [binding]);
  });

  test(`M01 CAPABILITY ${direction} fails closed without independent P1 Owner evidence`, () => {
    const f = mountFixture([]);
    addCapabilityBinding(f, direction);
    Object.assign(f.view, { owner_verified: true, committed_publication: { verified: true } });
    assert.throws(f.run, (error: unknown) => error instanceof P2BoundaryError
      && error.status === 'BLOCKED' && error.details.some(detail => detail.startsWith(unavailable)));
  });

  test(`M01 CAPABILITY ${direction} rejects a ref outside the declaration`, () => {
    const f = mountFixture([]);
    addCapabilityBinding(f, direction, { ref: 'fixture:#/wrong-p2-endpoint' });
    rejects(f.run, 'P2_ENDPOINT');
  });

  test(`M01 CAPABILITY ${direction} rejects a self-consistent but undeclared type`, () => {
    const f = mountFixture([]);
    addCapabilityBinding(f, direction, { value_type: 'fixture:wrong-capability-type' });
    // The current M06 Slot check rejects the substituted type before endpoint resolution.
    rejects(f.run, 'MOUNT_TYPES');
  });
}
