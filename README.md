# Q.P0-P4 Skeleton

This repository is the reusable Q five-stage implementation skeleton.

## Authority boundary

Authoritative Contract bytes are resolved from Q Cloud Storage. Repository-side material preserves exact Contract refs and hashes without copying Contract authority bytes. The repository stable name is non-semantic and does not create a Domain Contract; concrete Capability Contract authority remains external.

## Current baseline

The registered P1 V0198 and P2 V0141 revisions use the texts from [d5f658eb](https://github.com/emerson-collab/Q.P0-P4/tree/d5f658eb0731d0b2d6ff72a41f228e7ee0557df7/repository/standard-revisions). Their internal references still use V0197 and V0140. The qcon retains its earlier source hash. M06 checks the revised contract and qcon bytes independently. The P2 archive digest below identifies the embedded M06 baseline. The snapshot records the revised member hashes. Tests map the 53 paths in the supplied text to the V0155 repository layout.

The Q.Standard registration database is the sole authority for the current versions of the Repository Skeleton and P1 Capability Materialization standards; this README does not pin their versions or hashes.

- Capability Package: `Q.SS.STD.META.CONTRACT.CAPABILITY_PACKAGE@V0115`
- P0 Runtime Core: `Q.SS.STD.P0.CONTRACT.RUNTIME_CORE@V0135`
- P1 Business Runtime: `Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0198`
- P1 Business Runtime SHA-256: `sha256:6c48718e98ebe242d437729850a383b2aff808390f28b723358533df57b5d515`
- P2 Cross-Domain Realization: `Q.SS.STD.P2.CONTRACT.CROSS_DOMAIN_REALIZATION@V0141`
- P2 Cross-Domain Realization M06 baseline ZIP SHA-256: `sha256:8f946fd8902e72397c80e85c61b2b2d58d6d6ccb6aff2645c3c8f5f733fc757f`
- Governed Data Material: `Q.SS.STD.META.CONTRACT.GOVERNED_DATA_MATERIAL@V0104`
- P3 Evolution: `Q.SS.STD.P3.CONTRACT.EVOLUTION@V0146`
- P4 Coordination: `Q.SS.STD.P4.CONTRACT.COORDINATION@V0141`

## P1 fixed framework

P1 concrete Capability implementations remain direct overlays over the fixed P1 Business Runtime files. P1 V0197 keeps CALL, HOOK, EVENT and REGISTRY catalogs unchanged and owns the native EVENT framework registry, exact Interface-to-existing-Operation binding, and the fixed `publish_business_event` / `consume_business_event` dispatch.

Every concrete EVENT Interface must be preverified against its exact Capability Contract and existing Operation before dispatch. Transport, caller, channel, source-code discovery and payload content cannot select or override the business Operation. `EVENT_CONSUME` forwards the event input without semantic transformation to the exact existing Operation selected only by the registered Interface binding. `EVENT_PUBLISH` delivers only after the owning Operation has produced its authoritative fact/finalized outcome and never re-executes that Operation.

## P1 dynamic-variable overlay

Repository Skeleton declares the physical dynamic-variable boundary. Skeleton/template variables resolve from exactly one allowed governed source: an exact Capability Contract GENERAL fact, an exact Capability Instance parameter, or an exact Capability Instance binding. Structural `capability_id` and `operation_id` values are Contract GENERAL facts and fill only predeclared Skeleton paths. V0197 makes the P1 overlay machine-exact: Capability GENERAL values bind only to the 12 exact predeclared `CAPABILITY_GENERAL_SLOT` identities, while `route_key` remains a P1 runtime slot derived as the exact `operation_ref` bytes. The canonical Skeleton adds no runtime binder, adapter, bridge, wrapper, or second Runtime.

Dynamic-variable resolution belongs to governed repository/template materialization. After materialization, concrete P1 Capability code connects directly to the fixed P1 framework through the existing StageExtension, Operation registry and Interface registry slots. The canonical Skeleton does not add a runtime dynamic-variable resolver, owner-local P1 binding resolver, adapter, bridge or Capability-specific connection helper between the concrete Capability and the fixed P1 framework.

Capability-specific runtime support is not part of the canonical P1 connection path. When an exact Capability Contract and DRT explicitly authorize such runtime support, it may use the optional repository `runtime/` root without becoming Skeleton semantic authority.

## Listener-neutral runtime root

Repository Skeleton owns only the generic repository/runtime-root topology and predeclared path boundaries. It owns no listener semantics, persistent listener connection, reconnect loop, provider/channel lifecycle or listener bootstrap. P1 V0197 also owns none of those lifecycle semantics.

Persistent listener transport lifecycle may exist only when an exact Capability Contract explicitly declares that ownership. Such Capability-owned lifecycle remains inside the sole existing P0 Runtime. A second Runtime, P0 EVENT Surface expansion, runtime adapter, bridge, wrapper, listener wrapper Operation, business-specific event wrapper, polling substitute, or transport-selected Operation is forbidden.

The canonical Skeleton therefore contains no P1 runtime dynamic-variable resolver, P1 Capability connection helper, Q.Secret-specific resolver or deployment-provider identity implementation. Concrete provider, Secret, listener and deployment bindings remain outside the fixed P1 Skeleton unless explicitly authorized by the owning exact Contract/DRT.

## Governed-data JSON triad execution

Repository Skeleton implements the non-Stage repository-support execution boundary for the P1 Capability Materialization frozen governed-data exposure Binding Projection and the explicitly P2-governed `governed_data_json_triad_obligation`. P1 does not create or require the physical JSON triad; actual exposure and physical triad materialization remain P2-owned.

For a DECLARED obligation, the canonical physical projection is exactly:

```text
STATIC  → static.json  → expose_static_data
DYNAMIC → dynamic.json → expose_dynamic_data
RUNTIME → runtime.json → expose_runtime_data
```

The revised V0141 contract projects M01 mount-slot binding, M02 data declaration and generation (including `realize_data_triad` and the category exposure operations), M03 unified bidirectional exchange and M04 data reception and access. Empty categories have no exposure invocation. The existing `runtime/governed_data_provider_realization.ts` still calls the historical V0128 exposure handlers; that repository-support execution path is not the current V0140 authority and remains to be migrated under CL02.

All three files must be durable and exact-hash read-back verified before the ordered triad-set hash is accepted and before any triad commit/current-pointer mutation. The exact implementing storage or persistence authority owns the `SHA256_CANONICAL_ORDERED_FILE_HASH_TUPLE` realization and mutable current-pointer semantics; a partial triad current pointer is forbidden and the pointer switch is atomic and last. Filenames remain physical projection identities, not semantic authority.

## P2 and verification boundaries

Capability Package V0115 preserves immutable implementation-material semantics. P2 V0140 owns the cross-Domain realization and receiving-owner-local durable mount/dependency facts; P1 and the repository Skeleton do not acquire P2 business semantics.

Receiving-side Capability realization calls the registered P2 V0140 M04 handlers directly: `consume_publication` retains the verified M03 received Publication as an inactive Mount, `create_mount_set` retains the immutable Set, and `activate_mount_set` verifies retained material before the atomic active-pointer switch. `realize_dependency` commits and exactly reads back the durable dependency before reconstructing the receiving P1 Operation-use and execution handoff. Mount-only restart recovery uses `recover_active_mount_set_with_owner`; dependency restart and subsequent handoff use `recover_dependency_with_owner` to recheck the current ACTIVE Set, exact receiving Owner declaration, retained material and durable binding, returning a detached recursively frozen handoff. Actual execution belongs to receiving P1 and local P0; direct mounted execution through P2 is rejected. The former `runtime/p2_consumer_mount_realization.ts` and `runtime/p2_consumer_p1_dependency_realization.ts` have been removed. Their three unchanged persistence type definitions now reside in `src/p2/shared/consumer_persistence.ts`, alongside the PostgreSQL Owner Store; the type module is not another execution path.

For M02 `publish_capability`, pass the verified P1 source snapshot as `contract_source`, its original locator as `contract_source_ref` and the Provider's `withOwnerStore` connection options as `publicationRecording` on the publication authority. The snapshot must match the published contract ref and content hash. After exact durable readback, M02 records the completion time and calls `q_intake.record_capability_publication`. If recording fails, retry `postgresPublicationRecorder(options)(error.publication)` from `p2/shared/code/publication_recording.ts` with the original `PublicationRecordingError` to preserve that time without republishing.

For M04 activation, wrap the receiving root store with `withMountRecording(store, options)` from `p2/shared/code/mount_recording_store.ts` before starting any owner transaction. Use the same connection options as `withOwnerStore`. Supply `resolveMountSource(key)` on activation governance. Look up the acquisition by mount hash, publication hash, exact projection and wire domains. Return the registered capability ID, provider and consumer domain names and the actual contract locator. Reject missing or mismatched acquisitions. The projection ID can differ from the capability ID.

After commit, recording uses the physical connection resolver. The login needs schema usage, function execution and any underlying privileges required by the function. On a recording failure, retry `postgresMountRecorder(options)(error.mount)` for each `MountRecordingError` (including individual errors in an `AggregateError`). This preserves completion time without switching the pointer again.

Q.Workflow remains the verification/workflow execution owner. Q.Gate remains the final Gate verdict authority. Workflow success, repository merge, standard registration, or activation state is not a substitute for Gate PASS.
