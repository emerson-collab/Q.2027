import assert from "node:assert/strict";
import test from "node:test";
import { check_exact_two_hops, check_slot_edge, type BindingDirection } from "../code/edge_checks.ts";
import { DATA_FILES, check_complete_file_names, data_filename } from "../../shared/code/categories.ts";
import { check_exact_readback, sha256_bytes } from "../../shared/code/byte_integrity.ts";
import { P2BoundaryError } from "../../shared/code/boundary.ts";
import { SET_CONNECTIONS, category_slot_refs, check_set_connection } from "../../shared/code/connections.ts";

const rejects = (fn: () => unknown, code: string) => assert.throws(fn, (e: unknown) =>
  e instanceof P2BoundaryError && e.status === "REJECTED" && e.code === code);

for (const direction of ["expose_bindings", "consume_bindings"] as const) {
  // Technical refs only. No catalog or source authority is fabricated.
  const source = direction === "expose_bindings" ? "test:#/owner/output" : "test:#/p2/output";
  const target = direction === "expose_bindings" ? "test:#/p2/input" : "test:#/local/target";
  const mount = "test:#/mount";
  const first = { from_slot_ref: source, to_slot_ref: mount };
  const second = { from_slot_ref: mount, to_slot_ref: target };
  test(`${direction}: exact ordered pair passes structural check only`, () => {
    assert.equal(check_exact_two_hops(direction, [first, second], source, mount, target), undefined);
  });
  test(`${direction}: reversed hops and reversed endpoints fail`, () => {
    rejects(() => check_exact_two_hops(direction, [second, first], source, mount, target), "TWO_HOP_EDGE_MISMATCH");
    rejects(() => check_exact_two_hops(direction, [first, second], target, mount, source), "TWO_HOP_EDGE_MISMATCH");
  });
  test(`${direction}: a second MOUNT identity cannot replace the first`, () => {
    rejects(() => check_exact_two_hops(direction, [first, { ...second, from_slot_ref: "test:#/other" }], source, mount, target), "TWO_HOP_EDGE_MISMATCH");
  });
  test(`${direction}: missing or extra hops fail`, () => {
    for (const edges of [[], [first], [first, second, second]]) {
      rejects(() => check_exact_two_hops(direction, edges, source, mount, target), "NOT_EXACTLY_TWO_HOPS");
    }
  });
  test(`${direction}: source field names do not substitute for Slot refs`, () => {
    rejects(() => check_exact_two_hops(direction, [{ source_field: source, to_slot_ref: mount }, second], source, mount, target), "MISSING_SLOT_REF");
  });
}

test("unrecognized direction and absent Slot refs fail", () => {
  rejects(() => check_exact_two_hops("OUTBOUND" as BindingDirection, [], "", "", ""), "WRONG_BINDING_DIRECTION");
  for (const edge of [null, {}, { from_slot_ref: "", to_slot_ref: "x" }, { from_slot_ref: "x" }]) {
    rejects(() => check_slot_edge(edge), "MISSING_SLOT_REF");
  }
});

test("data filenames are exact and CAPABILITY never becomes a fourth JSON", () => {
  assert.deepEqual(DATA_FILES, { STATIC: "static.json", DYNAMIC: "dynamic.json", RUNTIME: "runtime.json" });
  for (const [category, filename] of Object.entries(DATA_FILES)) assert.equal(data_filename(category), filename);
  for (const category of ["CAPABILITY", "static", "OTHER", null, "toString"]) {
    rejects(() => data_filename(category), "NOT_A_DATA_CATEGORY");
  }
});

test("all three file names required, independent of listing order", () => {
  assert.doesNotThrow(() => check_complete_file_names(["runtime.json", "static.json", "dynamic.json"]));
  for (const names of [[], ["static.json"], ["static.json", "dynamic.json"],
    ["static.json", "static.json", "runtime.json"], ["static.json", "dynamic.json", "capability.json"],
    ["static.json", "dynamic.json", "runtime.json", "capability.json"]]) {
    rejects(() => check_complete_file_names(names), "INCOMPLETE_THREE_FILE_SET");
  }
});

test("raw SHA-256 matches a known byte vector without prescribing external digest encoding", () => {
  const bytes = new Uint8Array([97, 98, 99]);
  assert.equal(Buffer.from(sha256_bytes(bytes)).toString("hex"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(Buffer.from(sha256_bytes(new Uint8Array())).toString("hex"),
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
});

test("byte-identical readback passes, empty files included", () => {
  assert.doesNotThrow(() => check_exact_readback(new Uint8Array([0, 128, 255]), new Uint8Array([0, 128, 255])));
  assert.doesNotThrow(() => check_exact_readback(new Uint8Array(), new Uint8Array()));
});

test("readback corruption, truncation, extension or byte reordering fails", () => {
  const written = new Uint8Array([0, 128, 255]);
  for (const bytes of [[0, 129, 255], [0, 128], [0, 128, 255, 0], [255, 128, 0]]) {
    rejects(() => check_exact_readback(written, new Uint8Array(bytes)), "READBACK_BYTES_MISMATCH");
  }
});

test("declared set edges preserve exact source, target, type and direction", () => {
  for (const edge of SET_CONNECTIONS) {
    assert.doesNotThrow(() => check_set_connection(edge.from_slot_ref, edge.to_slot_ref, edge.value_type));
    rejects(() => check_set_connection(edge.to_slot_ref, edge.from_slot_ref, edge.value_type), "UNDECLARED_SET_CONNECTION");
    rejects(() => check_set_connection(edge.from_slot_ref, edge.to_slot_ref, "MaterialEnvelope"), "UNDECLARED_SET_CONNECTION");
  }
  const [outbound, inbound] = SET_CONNECTIONS;
  assert.ok(outbound && inbound);
  rejects(() => check_set_connection(outbound.from_slot_ref, inbound.to_slot_ref, outbound.value_type), "UNDECLARED_SET_CONNECTION");
});

test("category Slot projections preserve data category and declared value types", () => {
  for (const category of ["STATIC", "DYNAMIC", "RUNTIME"] as const) {
    const refs = category_slot_refs(category);
    assert.equal(refs.expose_input, `02.DATA_DECLARATION_AND_GENERATION.yaml#/mount_input_slots/${category}`);
    assert.equal(refs.consume_output, `04.DATA_RECEPTION_AND_ACCESS.yaml#/mount_output_slots/${category}`);
    assert.equal(refs.expose_value_type, "ResolvedCategoryExposeBindings");
    assert.equal(refs.consume_value_type, "DataConsumptionBinding");
  }
});

import { verifyOwnerSlotNode } from "../code/resolution.ts";
import { content_hash } from "../../../p1/runtime/code/stage_extension_contract.ts";
test("G03-A rejects nonexistent exact Owner node even with a self-consistent normalized view",()=>{
 const root="Q.TEST.OWNER@V0001",ref=root+"#/slots/existing";
 const view={ref,value_type:"ResolvedCategoryExposeBindings",direction:"OUTPUT" as const};
 const bytes=JSON.stringify({slots:{existing:{slot_ref:ref,value_type:view.value_type,direction:view.direction}}});
 const original={artifact_ref:root,original_bytes:bytes,content_hash:content_hash(bytes)};
 assert.doesNotThrow(()=>verifyOwnerSlotNode(original,view));
 assert.throws(()=>verifyOwnerSlotNode(original,{...view,ref:root+"#/slots/nonexistent"}));
 assert.throws(()=>verifyOwnerSlotNode(original,{...view,value_type:"WRONG"}));
 assert.throws(()=>verifyOwnerSlotNode({...original,original_bytes:bytes+" "},view));
});
