import assert from "node:assert/strict";
import test from "node:test";
import { BLOCKED_CODE, P2BoundaryError } from "../../shared/code/boundary.ts";
import { handler as resolve } from "../../mount_slot_binding/resolve_mount_slots/code/handler.ts";
import { handler as exposeStatic } from "../../data_declaration_and_generation/expose_static_data/code/handler.ts";
import { handler as exposeDynamic } from "../../data_declaration_and_generation/expose_dynamic_data/code/handler.ts";
import { handler as exposeRuntime } from "../../data_declaration_and_generation/expose_runtime_data/code/handler.ts";
import { handler as realize } from "../../data_declaration_and_generation/realize_data_triad/code/handler.ts";
import { handler as exchange } from "../../unified_bidirectional_exchange/exchange_data/code/handler.ts";
import { open_duplex_connection, notify_committed_set, fetch_current_set } from "../../unified_bidirectional_exchange/code/functions.ts";
import { handler as consumeStatic } from "../../data_reception_and_access/consume_static_data/code/handler.ts";
import { handler as consumeDynamic } from "../../data_reception_and_access/consume_dynamic_data/code/handler.ts";
import { handler as consumeRuntime } from "../../data_reception_and_access/consume_runtime_data/code/handler.ts";
import { handler as receive } from "../../data_reception_and_access/receive_data_set/code/handler.ts";
import { verify_complete_set, activate_verified_set, consume_verified_set } from "../../data_reception_and_access/code/functions.ts";

function boundary(fn: () => unknown, status: "REJECTED" | "BLOCKED", code?: string): P2BoundaryError {
  let failure: unknown;
  try { fn(); } catch (error) { failure = error; }
  assert.ok(failure instanceof P2BoundaryError, "must throw; no successful output is allowed");
  assert.equal(failure.status, status);
  if (code) assert.equal(failure.code, code);
  if (status === "BLOCKED") {
    assert.equal(failure.code, BLOCKED_CODE);
    assert.ok(failure.details.length > 0);
  }
  for (const success of ["mount_bindings", "material_envelope", "realization_result", "connection", "received_triad", "active_set_ref", "data_bindings", "runtime_result"]) {
    assert.equal(success in failure, false);
  }
  return failure;
}

// Opaque untrusted objects, deliberately NOT accepted catalog/store/evidence fixtures.
const opaque = Object.freeze({});

test("M01 complete presence remains BLOCKED; caller evidence is not a resolved binding", () => {
  const failure = boundary(() => resolve(opaque, opaque, opaque, opaque, opaque), "BLOCKED");
  assert.equal(failure.context.operation, "resolve_mount_slots");
  assert.match(failure.details.join(" "), /ExactP1SpecMountValidationEvidence/);
});
for (let index = 0; index < 5; index++) {
  test(`M01 rejects missing explicit input ${index + 1}`, () => {
    for (const absent of [null, undefined]) {
      const inputs: unknown[] = [opaque, opaque, opaque, opaque, opaque];
      inputs[index] = absent;
      boundary(() => resolve(inputs[0], inputs[1], inputs[2], inputs[3], inputs[4]), "REJECTED", "MISSING_EXPLICIT_INPUT");
    }
  });
}

for (const [name, handler] of [
  ["expose_static_data", exposeStatic], ["expose_dynamic_data", exposeDynamic], ["expose_runtime_data", exposeRuntime],
  ["consume_static_data", consumeStatic], ["consume_dynamic_data", consumeDynamic], ["consume_runtime_data", consumeRuntime],
] as const) {
  test(`${name}: opaque dependencies cannot fabricate material or consumption`, () => {
    const failure = boundary(() => handler(opaque, opaque, opaque), "BLOCKED");
    assert.equal(failure.context.operation, name);
  });
  test(`${name}: all three inputs must be explicit`, () => {
    boundary(() => handler(undefined, opaque, opaque), "REJECTED", "MISSING_EXPLICIT_INPUT");
    boundary(() => handler(opaque, undefined, opaque), "REJECTED", "MISSING_EXPLICIT_INPUT");
    boundary(() => handler(opaque, opaque, undefined), "REJECTED", "MISSING_EXPLICIT_INPUT");
  });
}

test("M02 realize requires all inputs and cannot invent JSON/tuple/store rules", () => {
  const failure = boundary(() => realize(opaque, opaque, opaque), "BLOCKED");
  assert.match(failure.details.join(" "), /canonical three-file JSON byte serialization/);
  assert.match(failure.details.join(" "), /tuple ordering\/byte encoding/);
  for (let index = 0; index < 3; index++) {
    const inputs: unknown[] = [opaque, opaque, opaque]; inputs[index] = undefined;
    boundary(() => realize(inputs[0], inputs[1], inputs[2]), "REJECTED", "MISSING_EXPLICIT_INPUT");
  }
});

test("M02 blocked realization never reads or invokes an opaque store", () => {
  let accesses = 0;
  const store = new Proxy({}, { get() { accesses++; throw new Error("store must not execute"); } });
  boundary(() => realize(opaque, store, opaque), "BLOCKED");
  assert.equal(accesses, 0);
});

test("M03 invalid selectors cannot select a successful branch", () => {
  for (const request of [[], "CONNECT", {}, { branch: "OTHER" }, { branch: ["CONNECT", "FETCH_CURRENT_SET"] }]) {
    boundary(() => exchange(request), "REJECTED", "INVALID_BRANCH");
  }
  boundary(() => exchange(undefined), "REJECTED", "MISSING_EXPLICIT_INPUT");
});

test("M03 publication branches fail closed on the existing connection without authoritative commit evidence", async () => {
  const connection = open_duplex_connection('local', 'peer', { endpointKey: (endpoint: unknown) => endpoint,
    open: () => ({ local: 'local', peer: 'peer', send() {}, fetch() {} }) });
  for (const [branch, message] of [
    ["ANNOUNCE_CAPABILITY_PUBLICATION", /PUBLICATION_SEND_UNAVAILABLE/],
    ["FETCH_CAPABILITY_PUBLICATION", /PUBLICATION_PEER_SOURCE_UNVERIFIED/],
  ] as const) {
    await assert.rejects(async()=>exchange({ branch, connection, publication: { verified: true } }), (e:unknown)=>e instanceof P2BoundaryError && e.status==="BLOCKED" && message.test(e.message));
  }
});

test("M03 CONNECT requires explicit members and rejects identical endpoints", () => {
  boundary(() => exchange({ branch: "CONNECT" }), "REJECTED", "MISSING_EXPLICIT_INPUT");
  boundary(() => exchange({ branch: "CONNECT", local_endpoint: opaque, peer_endpoint: opaque, connection_port: opaque }), "REJECTED", "ENDPOINTS_NOT_DISTINCT");
});

test("M03 distinct-looking endpoints and a port object do not prove a duplex connection", () => {
  let opens = 0;
  const port = { open() { opens++; throw new Error("unvalidated port must not open"); } };
  boundary(() => exchange({ branch: "CONNECT", local_endpoint: {}, peer_endpoint: {}, connection_port: port }), "BLOCKED");
  assert.equal(opens, 0);
});
for (const branch of ["ANNOUNCE_COMMITTED_SET", "FETCH_CURRENT_SET"]) {
  test(`M03 ${branch} cannot use invented request members or infer transport success`, () => {
    boundary(() => exchange({ branch }), "REJECTED", "MISSING_EXPLICIT_INPUT");
  });
}

test("M03 internal functions refuse unverified connection or set claims", () => {
  boundary(() => open_duplex_connection({}, {}, opaque), "BLOCKED");
  boundary(() => notify_committed_set(opaque, opaque), "BLOCKED");
  boundary(() => fetch_current_set(opaque), "BLOCKED");
  boundary(() => notify_committed_set(undefined, opaque), "REJECTED", "MISSING_EXPLICIT_INPUT");
  boundary(() => notify_committed_set(opaque, undefined), "REJECTED", "MISSING_EXPLICIT_INPUT");
  boundary(() => fetch_current_set(undefined), "REJECTED", "MISSING_EXPLICIT_INPUT");
});

test("M04 receive requires explicit slot input and declared request members", () => {
  const request = { expected_peer: opaque, store: opaque, consumption_inputs: opaque };
  boundary(() => receive(request, opaque, undefined), "REJECTED", "MISSING_EXPLICIT_INPUT");
  boundary(() => receive(request, undefined, opaque), "REJECTED", "MISSING_EXPLICIT_INPUT");
  boundary(() => receive(undefined, opaque, opaque), "REJECTED", "MISSING_EXPLICIT_INPUT");
  for (const member of Object.keys(request)) {
    boundary(() => receive({ ...request, [member]: undefined }, opaque, opaque), "REJECTED", "MISSING_EXPLICIT_INPUT");
  }
});

test("M04 unverified reception cannot invoke storage/activation/consumers", () => {
  let accesses = 0;
  const unexecutable = new Proxy({}, { get() { accesses++; throw new Error("unverified input must not execute"); } });
  const failure = boundary(() => receive({ expected_peer: opaque, store: unexecutable, consumption_inputs: unexecutable }, opaque, opaque), "REJECTED", "RECEIVED_SLOT");
  assert.match(failure.details.join(" "), /RECEIVED_TRIAD/);
  assert.equal(accesses, 0);
});

test("M04 internal barriers reject caller claims of verification, activation or consumption", () => {
  boundary(() => verify_complete_set(opaque, opaque), "REJECTED", "RECEIVED_SLOT");
  boundary(() => activate_verified_set(opaque, opaque), "BLOCKED");
  boundary(() => consume_verified_set(opaque, opaque, opaque), "REJECTED", "NOT_ACTIVE");
  boundary(() => verify_complete_set(undefined, opaque), "REJECTED", "MISSING_EXPLICIT_INPUT");
  boundary(() => activate_verified_set(opaque, undefined), "REJECTED", "MISSING_EXPLICIT_INPUT");
  boundary(() => consume_verified_set(undefined, opaque, opaque), "REJECTED", "MISSING_EXPLICIT_INPUT");
});
