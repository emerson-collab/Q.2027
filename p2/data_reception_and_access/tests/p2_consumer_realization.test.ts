import { withMountRecording } from "../../shared/code/mount_recording_store.ts";
import { MountRecordingError, recordCapabilityMount, type CompletedMount } from "../../shared/code/mount_recording.ts";

import {handler as realizeRegistered,recover_dependency_with_owner,joinDurableDependency} from "../realize_dependency/code/handler.ts";
import {registeredConsumeFixture,registeredReceivingOwner} from "./p2_registered_consume_fixture.ts";
import {handler as consumeRegistered} from "../consume_publication/code/handler.ts";
import {handler as createSetRegistered} from "../create_mount_set/code/handler.ts";
import {handler as activateRegistered,recover_active_mount_set_with_owner} from "../activate_mount_set/code/handler.ts";
import {handler as executeMountedCapability} from "../code/execution_receipt.ts";
import assert from "node:assert/strict";
import test from "node:test";

import type {
  JsonObject,
} from "../../shared/code/publication_wire.ts";
import type {
  P2ConsumerRealizationPersistence,
} from "../../shared/code/consumer_persistence.ts";

function inMemoryPersistence(): Readonly<{
  persistence: P2ConsumerRealizationPersistence;
  activePointer(): JsonObject | undefined;
  dependencyCount(): number;
}> {
  const mounts = new Map<string, JsonObject>();
  const mountSets = new Map<string, JsonObject>();
  const dependencies = new Map<string, JsonObject>();
  let pointer: JsonObject | undefined;
  const dependencyKey = (
    domain: string,
    ownerCapabilityRef: string,
    receivingOperationRef: string,
    dependencyRef: string,
    activeHash: string,
  ) => `${domain}\u0000${ownerCapabilityRef}\u0000${receivingOperationRef}\u0000${dependencyRef}\u0000${activeHash}`;

  const persistence: P2ConsumerRealizationPersistence = {
    async persist_mount_record({ receiving_domain_ref, mount_hash, mount }) {
      mounts.set(`${receiving_domain_ref}\u0000${mount_hash}`, mount);
    },
    async read_mount_record({ receiving_domain_ref, mount_hash }) {
      return mounts.get(`${receiving_domain_ref}\u0000${mount_hash}`);
    },
    async persist_mount_set_record({ receiving_domain_ref, mount_set_hash, mount_set }) {
      mountSets.set(`${receiving_domain_ref}\u0000${mount_set_hash}`, mount_set);
    },
    async read_mount_set_record({ receiving_domain_ref, mount_set_hash }) {
      return mountSets.get(`${receiving_domain_ref}\u0000${mount_set_hash}`);
    },
    async reverify_implementation_material() {
      return;
    },
    async read_active_mount_set_pointer({ receiving_domain_ref }) {
      return pointer?.receiving_domain_ref === receiving_domain_ref ? pointer : undefined;
    },
    async switch_active_mount_set_pointer({ receiving_domain_ref, mount_set_hash }) {
      pointer = Object.freeze({ receiving_domain_ref, mount_set_hash, status: "ACTIVE" });
    },
    async persist_dependency_binding_record({
      receiving_domain_ref,
      exact_owner_capability_ref,
      exact_receiving_operation_ref,
      exact_local_dependency_ref,
      active_mount_set_hash,
      binding,
    }) {
      dependencies.set(
        dependencyKey(
          receiving_domain_ref,
          exact_owner_capability_ref,
          exact_receiving_operation_ref,
          exact_local_dependency_ref,
          active_mount_set_hash,
        ),
        structuredClone(binding) as JsonObject,
      );
    },
    async read_dependency_binding_record({
      receiving_domain_ref,
      exact_owner_capability_ref,
      exact_receiving_operation_ref,
      exact_local_dependency_ref,
      active_mount_set_hash,
    }) {
      return dependencies.get(
        dependencyKey(
          receiving_domain_ref,
          exact_owner_capability_ref,
          exact_receiving_operation_ref,
          exact_local_dependency_ref,
          active_mount_set_hash,
        ),
      );
    },
  };

  return Object.freeze({
    persistence: Object.freeze(persistence),
    activePointer: () => pointer,
    dependencyCount: () => dependencies.size,
  });
}

const receivingDomainRef = "Q.RECEIVER@V0100";
// Test setup only: invoke the registered operations, not a parallel runtime.
async function registeredMount(store:ReturnType<typeof inMemoryPersistence>,withDependency=false){
  const source=await registeredConsumeFixture(receivingDomainRef,store.persistence,withDependency);
  const mount=await consumeRegistered(source.received,source.governance);
  const set=await createSetRegistered([String(mount.mount_hash)],source.governance);
  const pointer=await activateRegistered({mount_set_hash:String(set.mount_set_hash)},source.governance);
  const current=await store.persistence.read_active_mount_set_pointer({receiving_domain_ref:receivingDomainRef});
  assert.ok(current);assert.deepEqual(current,pointer);
  return {source,mount,set,pointer:current};
}
async function registeredDependency(store:ReturnType<typeof inMemoryPersistence>){
  const mounted=await registeredMount(store,true);
  assert.ok(mounted.source.dependency);assert.ok(mounted.source.consumeEdges);
  const created=await realizeRegistered(mounted.source.dependency,mounted.pointer,mounted.source.consumeEdges,mounted.source.governance);
  // Re-resolve the same test Owner original for read-only recovery.
  const owner=registeredReceivingOwner(receivingDomainRef,true);
  const declaration=owner.dependencies.find(d=>d.exact_local_dependency_ref===mounted.source.dependency!.exact_local_dependency_ref&&d.exact_receiving_operation_ref===mounted.source.dependency!.exact_receiving_operation_ref);
  assert.ok(declaration);
  return {...mounted,created:created.execution_handoff,owner,declaration};
}

test("mount-only realization reaches ACTIVE without creating a P1 dependency binding", async () => {
  const store = inMemoryPersistence();
  const source = await registeredConsumeFixture(receivingDomainRef,store.persistence);
  const mount = await consumeRegistered(source.received,source.governance);
  assert.equal(mount.status,"INACTIVE");
  assert.equal(store.activePointer(),undefined);
  assert.deepEqual(await store.persistence.read_mount_record({receiving_domain_ref:receivingDomainRef,mount_hash:String(mount.mount_hash)}),mount);
  const set=await createSetRegistered([String(mount.mount_hash)],source.governance);
  assert.equal(set.status,"INACTIVE");
  assert.deepEqual(set.members,[{provider_capability_contract_ref:source.publication.capability_contract_ref,mount_hash:mount.mount_hash}]);
  assert.deepEqual(await store.persistence.read_mount_set_record({receiving_domain_ref:receivingDomainRef,mount_set_hash:String(set.mount_set_hash)}),set);
  assert.equal(store.activePointer(),undefined);
  const active=await activateRegistered({mount_set_hash:String(set.mount_set_hash)},source.governance);
  assert.equal(active.status,"ACTIVE");
  assert.equal(active.mount_set_hash,set.mount_set_hash);
  assert.equal(store.activePointer()?.mount_set_hash,active.mount_set_hash);
  assert.deepEqual(await store.persistence.read_active_mount_set_pointer({receiving_domain_ref:receivingDomainRef}),active);
  assert.deepEqual(source.materialRechecks,[mount.mount_hash,mount.mount_hash,mount.mount_hash,mount.mount_hash]);
  assert.equal(store.dependencyCount(),0);
});

test("mount-only restart recovery succeeds without any dependency binding", async () => {
  const store=inMemoryPersistence();
  const mounted=await registeredMount(store);
  const recovered=await recover_active_mount_set_with_owner(receivingDomainRef,mounted.source.governance.store);
  assert.equal(recovered.mount_set_hash,mounted.pointer.mount_set_hash);
  assert.equal(recovered.status,"ACTIVE");
  assert.equal(store.dependencyCount(),0);
});

test("declared P1 dependency is realized only after an ACTIVE mount already exists", async () => {
  const store=inMemoryPersistence();
  const source=await registeredConsumeFixture(receivingDomainRef,store.persistence,true);
  assert.ok(source.dependency);assert.ok(source.consumeEdges);
  const mount=await consumeRegistered(source.received,source.governance);
  const set=await createSetRegistered([String(mount.mount_hash)],source.governance);
  const pointer=await activateRegistered({mount_set_hash:String(set.mount_set_hash)},source.governance);
  assert.equal(store.dependencyCount(),0);
  const current=await store.persistence.read_active_mount_set_pointer({receiving_domain_ref:receivingDomainRef});
  assert.deepEqual(current,pointer);assert.ok(current);
  const bound=await realizeRegistered(source.dependency,current,source.consumeEdges,source.governance);
  assert.equal(store.dependencyCount(),1);
  assert.equal(bound.execution_handoff.verified_operation_use_binding.exact_receiving_operation_ref,source.dependency.exact_receiving_operation_ref);
  assert.equal(bound.execution_handoff.verified_operation_use_binding.exact_local_dependency_ref,source.dependency.exact_local_dependency_ref);
});

test("V0140 ACTIVE mount without dependency cannot directly execute or issue Receipt",async()=>{
 const store=inMemoryPersistence();
 const mounted=await registeredMount(store);
 let calls=0;
 await assert.rejects(()=>executeMountedCapability({input:{receiving_domain_ref:receivingDomainRef,requested_provider_capability_contract_ref:mounted.source.publication.capability_contract_ref,exact_interface_binding:mounted.source.interfaceBinding,operation_input:{value:7}},runtime_context:{},trace_id:"trace-exec",request_id:"request-exec"},{async invoke_local_p0(){calls++;return {ok:true};}}),/receiving P1.*handoff|direct mounted execution/);
 assert.equal(calls,0);assert.equal(store.dependencyCount(),0);
});

test("registered dependency persists exact realization before operation-use closure",async()=>{
 const store=inMemoryPersistence();
 const source=await registeredConsumeFixture(receivingDomainRef,store.persistence,true);
 assert.ok(source.dependency);assert.ok(source.consumeEdges);
 const mount=await consumeRegistered(source.received,source.governance);
 const set=await createSetRegistered([String(mount.mount_hash)],source.governance);
 const pointer=await activateRegistered({mount_set_hash:String(set.mount_set_hash)},source.governance);
 const current=await store.persistence.read_active_mount_set_pointer({receiving_domain_ref:receivingDomainRef});
 assert.deepEqual(current,pointer);assert.ok(current);
 const declaration=source.dependency;
 const key={receiving_domain_ref:receivingDomainRef,exact_owner_capability_ref:source.governance.owner.exact_owner_capability_ref,exact_receiving_operation_ref:declaration.exact_receiving_operation_ref,exact_local_dependency_ref:declaration.exact_local_dependency_ref,active_mount_set_hash:String(pointer.mount_set_hash)};
 // Fail the second snapshot only after the immutable record exists.
 const failureStore={...source.governance.store,async read_active_mount_set_pointer(input:Parameters<typeof store.persistence.read_active_mount_set_pointer>[0]){
  if(store.dependencyCount()===1)throw new Error("second phase pointer read rejected");
  return store.persistence.read_active_mount_set_pointer(input);
 }};
 await assert.rejects(()=>realizeRegistered(declaration,current,source.consumeEdges!,{...source.governance,store:failureStore}),/second phase pointer read rejected/);
 assert.equal(store.dependencyCount(),1);
 const persisted=await store.persistence.read_dependency_binding_record(key);assert.ok(persisted);
 const result=await realizeRegistered(declaration,current,source.consumeEdges,source.governance);
 const dependency=result.execution_handoff.verified_dependency_realization_binding;
 assert.deepEqual(joinDurableDependency(persisted,receivingDomainRef,key.active_mount_set_hash),dependency);
 assert.equal(dependency.exact_local_dependency_ref,declaration.exact_local_dependency_ref);
 assert.equal(dependency.p1_dependency_interface_ref,"Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/interfaces/dependency_invoke");
 assert.equal(result.execution_handoff.verified_operation_use_binding.exact_receiving_operation_ref,declaration.exact_receiving_operation_ref);
 assert.equal(result.execution_handoff.verified_operation_use_binding.exact_local_dependency_ref,declaration.exact_local_dependency_ref);
 assert.equal(store.dependencyCount(),1);
 assert.equal(store.activePointer()?.mount_set_hash,pointer.mount_set_hash);
});

test("restart recovery resolves durable dependency by recovered current active mount set", async () => {
  const store=inMemoryPersistence();
  const mounted=await registeredDependency(store);
  const recovered=await recover_dependency_with_owner(mounted.declaration,{owner:mounted.owner,store:mounted.source.governance.store});
  assert.equal(recovered.active_mount_set.mount_set_hash,mounted.created.active_mount_set.mount_set_hash);
  assert.deepEqual(recovered.verified_dependency_realization_binding,mounted.created.verified_dependency_realization_binding);
  assert.equal(recovered.verified_operation_use_binding.exact_local_dependency_ref,mounted.declaration.exact_local_dependency_ref);
});

test("restart dependency recovery fails closed when durable binding is missing", async () => {
  const store=inMemoryPersistence();
  const mounted=await registeredDependency(store);
  const missingPersistence:P2ConsumerRealizationPersistence=Object.freeze({
    ...mounted.source.governance.store,
    async read_dependency_binding_record(){return undefined;},
  });
  assert.ok(mounted.created.active_mount_set.mount_set_hash);
  await assert.rejects(
    ()=>recover_dependency_with_owner(mounted.declaration,{owner:mounted.owner,store:missingPersistence}),
    /durable dependency readback required before operation use/,
  );
});

test("V0140 receiving P1 handoff is reconstructed from the current exact durable binding",async()=>{
 const store=inMemoryPersistence();
 const mounted=await registeredDependency(store);
 const h=await recover_dependency_with_owner(mounted.declaration,{owner:mounted.owner,store:mounted.source.governance.store});
 assert.equal(h.exact_receiving_p1_operation,mounted.declaration.exact_receiving_operation_ref);
 assert.deepEqual(h.verified_dependency_realization_binding,mounted.created.verified_dependency_realization_binding);
 assert.deepEqual(h.verified_operation_use_binding,mounted.created.verified_operation_use_binding);
 assert.deepEqual(h.exact_interface_binding,mounted.source.interfaceBinding);
 assert.deepEqual(h.exact_implementation_binding,mounted.mount.resolver_state);
 assert.equal(h.selected_active_mount.mount_hash,mounted.mount.mount_hash);
 assert.ok(Object.isFrozen(h));assert.ok(Object.isFrozen(h.exact_interface_binding));
 const missing={...mounted.source.governance.store,async read_dependency_binding_record(){return undefined;}};
 await assert.rejects(()=>recover_dependency_with_owner(mounted.declaration,{owner:mounted.owner,store:missing}),/durable dependency readback required before operation use/);
});


test("V0140 formal singleton activation shorthand equals ordinary retained Set activation",async()=>{
 const store=inMemoryPersistence(),source=await registeredConsumeFixture(receivingDomainRef,store.persistence);
 const mount=await consumeRegistered(source.received,source.governance);
 const shorthand=await activateRegistered({mode:"SINGLETON_MOUNT_SET_SHORTHAND",mount_hash:String(mount.mount_hash)},source.governance);
 const retained=await store.persistence.read_mount_set_record({receiving_domain_ref:receivingDomainRef,mount_set_hash:String(shorthand.mount_set_hash)});
 assert.ok(retained);assert.equal(retained.status,"INACTIVE");
 assert.deepEqual(retained.members,[{provider_capability_contract_ref:source.publication.capability_contract_ref,mount_hash:mount.mount_hash}]);
 const recovered=await recover_active_mount_set_with_owner(receivingDomainRef,source.governance.store);
 assert.equal(recovered.status,"ACTIVE");assert.deepEqual(recovered.member_mounts,[mount]);
 const set=await createSetRegistered([String(mount.mount_hash)],source.governance);
 assert.deepEqual(set,retained);
 const ordinary=await activateRegistered({mount_set_hash:String(set.mount_set_hash)},source.governance);
 assert.deepEqual(ordinary,shorthand);assert.deepEqual(store.activePointer(),ordinary);
});

test("M04 records only committed activation and preserves the original completion for retry", async () => {
  const { persistence } = inMemoryPersistence();
  let committed = false, abort = true;
  const calls: CompletedMount[] = [];
  const failure = new Error("database unavailable");
  const store = withMountRecording({
    ...persistence,
    async runOwnerTransaction(_domain, work) {
      const result = await work(persistence);
      if (abort) throw new Error("commit failed");
      committed = true;
      return result;
    },
  }, async mount => {
    assert.ok(committed);
    calls.push(mount);
    throw failure;
  });
  const source = await registeredConsumeFixture(receivingDomainRef, persistence);
  const mount = await consumeRegistered(source.received, source.governance);
  const target = { mode: "SINGLETON_MOUNT_SET_SHORTHAND" as const, mount_hash: String(mount.mount_hash) };
  const governance = { ...source.governance, store };
  const activate = () => activateRegistered(target, governance);
  await assert.rejects(activate, /commit failed/);
  await assert.rejects(() => store.runOwnerTransaction!(receivingDomainRef, tx =>
    activateRegistered(target, { ...governance, store: tx })), /commit failed/);
  assert.equal(calls.length, 0);
  abort = false;
  await assert.rejects(activate, asyncError => {
    assert.ok(asyncError instanceof MountRecordingError);
    assert.equal(asyncError.cause, failure);
    assert.equal(asyncError.mount, calls[0]);
    return true;
  });
  assert.equal(calls.length, 1);
  const completed = calls[0]!;
  assert.ok(Number.isFinite(Date.parse(completed.mounted_at)));
  await recordCapabilityMount(async (statement, parameters) => {
    assert.match(statement, /select q_intake\.record_capability_mount\(/);
    assert.deepEqual(parameters, ["example", source.publication.capability_contract_ref,
      source.publication.provider_domain_ref, receivingDomainRef,
      source.governance.resolveMountSource().contract_source_ref, completed.mounted_at]);
  }, completed);
});
