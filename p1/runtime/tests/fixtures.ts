import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { P0_CONTRACT_REF } from "#q/p0/runtime_contract";
import type { HookBinding, HookEnvelope, RuntimeContext } from "#q/p0/runtime_contract";
import { BusinessOperationRegistry } from "../code/business_operation_registry.ts";
import type { BusinessOperationAuthorization, P1StaticPhaseFieldProjection } from "../code/business_operation_registry.ts";
import { load_p1_source } from "../code/stage_extension_contract.ts";
import type { BusinessOperationHandler, P1PreDispatchSemanticEvidence, SourceView, SourceOperation } from "../code/stage_extension_contract.ts";
import { project_p1_capability_general_slots } from "../code/stage_extension_contract.ts";
import type { ExtractionDeclaration } from "../code/stage_extension_contract.ts";
import { expected } from "./v0197_expectations.ts";
export const C = "Q.TEST.CONTRACT.CAPABILITY.SOURCE@V0001";
export const O = `${C}#/operations/run`;
export const I = `${C}#/interfaces/run`;
export const sha = (bytes: string) => `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
export const allow: BusinessOperationAuthorization = () => ({ authorized: true, authorization_receipt: `${C}#/receipts/authorization` });
export function stable_failure(action: () => unknown, code?: string) {
  assert.throws(action, (error: unknown) => error instanceof Error && typeof (error as {code?: unknown}).code === "string" && (!code || (error as unknown as {code: string}).code === code));
}
export function obligations(view: SourceView, index = 0) {
  const iface = view.interfaces[index]!;
  const op = view.operations.find(o => o.operation_identity.operation_ref === iface.interface_identity.operation_ref)!;
  const result: {source_subject_ref: string; source_slot_ref: string; source_fact_or_semantic_member_ref: string; value: string}[] = [];
  const subjects = [
    [view.capability_identity.capability_ref, view.capability_identity, expected.groups.capability_identity, view.semantic_members],
    [op.operation_identity.operation_ref, op.operation_identity, expected.groups.operation_identity, op.semantic_members],
    [iface.interface_identity.interface_ref, iface.interface_identity, [...expected.groups.interface_identity, "operation_ref"], iface.semantic_members],
  ] as const;
  for (const [ref, identity, fields, members] of subjects) {
    for (const name of fields) {
      const slot = expected.slots[name as keyof typeof expected.slots].slot_ref;
      result.push({source_subject_ref: ref, source_slot_ref: slot, source_fact_or_semantic_member_ref: slot, value: (identity as Record<string,string>)[name]!});
    }
    for (const member of members) result.push({source_subject_ref: ref,source_slot_ref: member,source_fact_or_semantic_member_ref: member,value: member});
  }
  return result;
}
export function source_view(kind: keyof typeof expected.kinds = "CALL_INVOKE", hooks: readonly HookBinding[] = []): SourceView {
  const entry = expected.kinds[kind];
  const view: SourceView = {
    implementation_ref: C,
    capability_identity: {capability_ref: "Q.TEST.CAPABILITY.SOURCE@V0001",capability_id: "source",capability_version: "V0001",capability_contract_ref: C,stage_contract_ref: expected.contract_ref,runtime_contract_ref: P0_CONTRACT_REF},
    semantic_members: [`${C}#/schemas/input`,`${C}#/schemas/output`,`${C}#/errors/invalid`],
    operations: [{operation_identity: {operation_id:"run",operation_ref:O},semantic_members:[`${C}#/rules/positive`,`${C}#/permissions/run`,`${C}#/state/ready`,`${C}#/dependencies/local`],policy_refs:[`${C}#/permissions/run`],hook_consumer_refs:hooks.map(h=>h.consumer_ref),hook_binding_refs:hooks.map(h=>h.binding_ref),port_refs:[],static_fields:{manifest:{capability_id:"source"},qreg:{operation_refs:[O]},qconfig:{policy_refs:[`${C}#/permissions/run`]}}}],
    interfaces:[{interface_identity:{interface_ref:I,operation_ref:O,surface:entry.surface,kind,method_ref:entry.surface === "EVENT" ? entry.framework_entry_method_ref : "owner_run"},semantic_members:[`${I}/layers`],path:["owner_route"],static_mount:["owner_contract"],dynamic_mount:["owner_payload"]}],
  };
  // Source-owner code links identify EACH member; a generic function pointer is insufficient.
  const bindings = obligations(view).map((ob,index)=>({source_subject_ref:ob.source_subject_ref,source_fact_or_semantic_member_ref:ob.source_fact_or_semantic_member_ref,enforcement_ref:`${O}/enforcement/member_${index}`,verified_binding_evidence_ref:`${C}#/bindings/member_${index}`}));
  return {...view, operations: [Object.assign({}, view.operations[0]!, {enforcement_bindings: bindings})]};
}
export function project(view = source_view(), owner_original?: Record<string, unknown>) {
  // Test-only explicit Owner declarations; do not construct authority from
  // an Instance request or from the public Surface being tested.
  const original={...view,
    operations:Object.fromEntries(view.operations.map(o=>[o.operation_identity.operation_id,o])),
    interfaces:Object.fromEntries(view.interfaces.map(i=>[i.interface_identity.interface_ref.split("/").at(-1)!,i])),
    schemas:{input:{type:"object"},output:{type:"object"}},
    errors:{invalid:{code:"OWNER_INPUT_INVALID"}},
    instance_variability:{instance_variables:[{variable_id:"greeting",kind:"STRING",default:"REQUIRED"}]},
    ...owner_original,
  };
  // Fixture-only: extend actual keyed Operation nodes with explicit owner
  // dependency facts; never replace their identities or projected members.
  const declared=owner_original?.operations as Record<string,Record<string,unknown>>|undefined;
  original.operations=Object.fromEntries(view.operations.map(o=>[o.operation_identity.operation_id,{...o,...declared?.[o.operation_identity.operation_id]}]));
  const bytes=JSON.stringify(original);
  const source=load_p1_source(bytes,view.capability_identity.capability_contract_ref,sha(bytes),()=>JSON.parse(JSON.stringify(view)) as SourceView);
  const facts = {source,capability_identity: source.view.capability_identity,operation_identity:source.view.operations.map(o=>o.operation_identity),interface_identity:source.view.interfaces.map(i=>i.interface_identity)};
  return {source,source_bytes:bytes,facts,slots:project_p1_capability_general_slots(facts)};
}
export function fixture(options: {view?: SourceView; owner_original?: Record<string, unknown>; handler?: BusinessOperationHandler; authorization?: BusinessOperationAuthorization; hooks?: readonly HookBinding[]; interface_index?: number; registry?: BusinessOperationRegistry} = {}) {
  const hooks = options.hooks ?? [];
  const base = project(options.view ?? source_view("CALL_INVOKE",hooks), options.owner_original);
  const view=base.source.view, iface=view.interfaces[options.interface_index ?? 0]!;
  const op=view.operations.find(o=>o.operation_identity.operation_ref===iface.interface_identity.operation_ref)!;
  const events: string[]=[];
  const handler = options.handler ?? ((input,context)=>{
    events.push("operation");
    if (!input || typeof input !== "object" || typeof (input as {amount?:unknown}).amount !== "number" || (input as {amount:number}).amount <= 0 || context.operation_ref !== op.operation_identity.operation_ref) throw Object.assign(new Error("Owner input rejected"),{code:"OWNER_INPUT_INVALID"});
    return {amount:(input as {amount:number}).amount * 2};
  });
  const authorization = options.authorization ?? ((input,ctx,policies)=>{events.push("authorization");assert.deepEqual(policies,op.policy_refs);return allow(input,ctx,policies);});
  const values = {...op.static_fields,operation_contract:op.operation_identity.operation_ref,policy_refs:op.policy_refs,hook_binding_refs:op.hook_binding_refs};
  const fields = Object.fromEntries(Object.entries(values).map(([name,value])=>[name,{...expected.phase_fields[name as keyof typeof values],value}])) as P1StaticPhaseFieldProjection;
  const proof: P1PreDispatchSemanticEvidence = {
    capability_contract_ref:view.capability_identity.capability_contract_ref,capability_contract_content_hash:base.source.capability_contract_content_hash,operation_ref:op.operation_identity.operation_ref,interface_ref:iface.interface_identity.interface_ref,
    bindings:obligations(view,options.interface_index).map((ob,index)=>({...ob,selected_surface_anchor_ref:`${expected.contract_ref}#/interface_profile/active_surfaces/${Object.keys(expected.anchors).indexOf(iface.interface_identity.surface)}`,selected_kind_entry_ref:`${expected.contract_ref}#/concrete_interface_framework_anchor_crosswalk/anchors/${iface.interface_identity.kind}`,exact_p0_accepted_path_or_operation_enforcement_ref:`${op.operation_identity.operation_ref}/enforcement/member_${index}`,verified_binding_evidence_ref:`${view.capability_identity.capability_contract_ref}#/bindings/member_${index}`,path:"operation" as const,executable:handler})),
  };
  const registry=options.registry ?? new BusinessOperationRegistry();
  const register=(evidence=proof)=>registry.register_business_operation(base.slots,handler,fields,authorization,hooks,evidence);
  const path={route_key:op.operation_identity.operation_ref,capability_id:view.capability_identity.capability_id,operation_id:op.operation_identity.operation_id,trace_id:"trace",request_id:"request"};
  const context:RuntimeContext={stage_contract_ref:expected.contract_ref,operation_ref:op.operation_identity.operation_ref,trace_id:path.trace_id,request_id:path.request_id,invocation_id:"invocation",binding_set_ref:`${C}#/bindings/invocation`};
  return {...base,view,op,iface,events,handler,authorization,fields,proof,hooks,registry,register,path,context,input:{amount:3}};
}
export function hook(point: "before_process"|"after_process"|"on_error", evaluate: (envelope:HookEnvelope)=>{decision:"continue"|"deny"|"recompute"}|Promise<{decision:"continue"|"deny"|"recompute"}>, order=0):HookBinding {
  const consumer_ref=`${C}#/consumers/${point}_${order}`;
  const p0=P0_CONTRACT_REF;
  return {binding_ref:`${C}#/hooks/${point}_${order}`,canonical_name:point,hook_point_ref:point,consumer_ref,consumer_contract_ref:C,provider_bind_interface_ref:`${p0}#/interfaces/runtime_hook_bind`,provider_evaluate_interface_ref:`${p0}#/interfaces/runtime_hook_evaluate`,allowed_decision_subset:point==="before_process"?["continue","deny","recompute"]:point==="after_process"?["continue","recompute"]:["continue"],order,enabled_rule_ref:`${C}#/rules/hook`,enabled:true,status:"active",rule_version_ref:C,consumer:{consumer_ref,evaluate}};
}
export function extraction():ExtractionDeclaration {
  const handler="export function run(input: {amount:number}) { if (input.amount <= 0) throw new Error('invalid'); return input.amount * 2; }\n";
  const test="import assert from 'node:assert/strict'; import {run} from './handler.ts'; assert.equal(run({amount:2}),4);\n";
  return {public_entry_ref:null,metadata_ref:null,public_contract_refs:[],public_type_refs:[],stable_error_refs:[],outcome_contracts:null,public_operation_refs:[],public_interface_refs:[],dependency_categories:["OWNER_LOCAL","EXACT_IMPORT"],declared_dependencies:[],declared_operation_roles:{[O]:["handler","test"]},source_leaves:[{path:"src/p1/source/run/handler.ts",bytes:handler,content_hash:sha(handler),operation_ref:O,role:"handler",target_slot_refs:[]},{path:"tests/p1/source/run/handler.test.ts",bytes:test,content_hash:sha(test),operation_ref:O,role:"test",target_slot_refs:[]}],compatibility_policy:{mode:"exact"},public_boundary_policy:{}};
}
export function publication() {
  const declaration:ExtractionDeclaration={...extraction(),public_entry_ref:"src/p1/export/source/entry.ts#entry",
    metadata_ref:"src/p1/export/source/metadata.ts#capability_extraction_metadata",public_operation_refs:[O],public_interface_refs:[I],
    public_contract_refs:[C],public_type_refs:[C+"#/schemas/input",C+"#/schemas/output"],stable_error_refs:[C+"#/errors/invalid"],
    outcome_contracts:{response:C+"#/schemas/output",stable_error:C+"#/errors/invalid"}};
  return {declaration};
}
export function with_operation(view:SourceView, change:Partial<SourceOperation>):SourceView {return {...view,operations:[{...view.operations[0]!,...change}]};}
