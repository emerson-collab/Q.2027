import assert from "node:assert/strict";
import test from "node:test";
import { handler as publish } from "../publish_capability/code/handler.ts";
import { registeredProviderFixture } from "../../data_reception_and_access/tests/p2_registered_consume_fixture.ts";
import { PublicationRecordingError, recordCapabilityPublication } from "../../shared/code/publication_recording.ts";

test("M02 records the exact publication once at durable readback completion", async t => {
  const { authority, exposed, readPublication } = registeredProviderFixture();
  const finished = Date.parse("2026-06-01T03:00:00.123Z");
  t.mock.timers.enable({ apis: ["Date"], now: finished - 5000 });
  let calls = 0;
  const result = await publish(exposed, {
    ...authority,
    store: {
      ...authority.store,
      async read_publication_record(key) {
        const record = await authority.store.read_publication_record(key);
        t.mock.timers.setTime(finished);
        return record;
      },
    },
    async publicationRecording(event) {
      const record = readPublication();
      await recordCapabilityPublication(async (sql, args) => {
        calls++;
        assert.equal(sql, "select q_intake.record_capability_publication($1, $2, $3, $4, $5, $6::timestamptz)");
        assert.deepEqual(args, ["example", record.capability_contract_ref, record.provider_domain_ref,
          authority.contract_source_ref, record.publication_hash, new Date(finished).toISOString()]);
      }, event);
    },
  });
  assert.equal(calls, 1);
  assert.equal(result.publication_hash, readPublication().publication_hash);
});

test("M02 skips recording when publication readback fails", async () => {
  const { authority, exposed } = registeredProviderFixture();
  let calls = 0;
  await assert.rejects(publish(exposed, {
    ...authority,
    store: { ...authority.store, async read_publication_record() { return undefined; } },
    async publicationRecording() { calls++; },
  }), { code: "P2_INTEGRITY_BINDING_INVALID" });
  assert.equal(calls, 0);
});

test("M02 retains the completed event for retry after recording failure", async () => {
  const { authority, exposed, readPublication } = registeredProviderFixture();
  const failure = new Error("database unavailable");
  await assert.rejects(publish(exposed, {
    ...authority,
    async publicationRecording() { throw failure; },
  }), error => {
    assert.ok(error instanceof PublicationRecordingError);
    assert.equal(error.cause, failure);
    assert.equal(error.publication.publication_hash, readPublication().publication_hash);
    assert.ok(Object.isFrozen(error.publication));
    return true;
  });
});
