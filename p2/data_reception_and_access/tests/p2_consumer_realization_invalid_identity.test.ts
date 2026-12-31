import assert from "node:assert/strict";
import test from "node:test";

import {handler as realizeRegistered} from "../realize_dependency/code/handler.ts";
import {registeredConsumeFixture} from "./p2_registered_consume_fixture.ts";
import type {
  P2ConsumerRealizationPersistence,
} from "../../shared/code/consumer_persistence.ts";

const unreachable = async (): Promise<never> => {
  throw new Error("persistence must not be reached for invalid receiving-P1 identity");
};

const persistence: P2ConsumerRealizationPersistence = Object.freeze({
  persist_mount_record: unreachable,
  read_mount_record: unreachable,
  persist_mount_set_record: unreachable,
  read_mount_set_record: unreachable,
  reverify_implementation_material: unreachable,
  read_active_mount_set_pointer: unreachable,
  switch_active_mount_set_pointer: unreachable,
  persist_dependency_binding_record: unreachable,
  read_dependency_binding_record: unreachable,
});

test("receiving-P1 dependency realization fails closed on an empty dependency identity before mount materialization",async()=>{
 const source=await registeredConsumeFixture("Q.RECEIVER@V0100",persistence,true);
 assert.ok(source.dependency);assert.ok(source.consumeEdges);
 const invalid={...source.dependency,exact_local_dependency_ref:""};
 await assert.rejects(()=>realizeRegistered(invalid,{},source.consumeEdges!,source.governance),/exact verified receiving Owner dependency required/);
 assert.equal(source.materialRechecks.length,0);
});
