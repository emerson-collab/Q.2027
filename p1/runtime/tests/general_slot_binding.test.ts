import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { P1_CAPABILITY_GENERAL_SLOT_IDS,P1_SLOT_CATALOG,P1_SOURCE_GROUPS } from "../code/stage_extension_contract.ts";
import { project_p1_capability_general_slots,revalidate_general_slots,generate_p1_capability_instance } from "../code/stage_extension_contract.ts";
import { load_p1_source, canonical_content_hash_v1 } from "../code/stage_extension_contract.ts";
import { expected } from "./v0197_expectations.ts";
import { C,I,O,project,sha,source_view,stable_failure } from "./fixtures.ts";
test("02 exact source catalog: 6 Capability + 2 Operation + 4 Interface Slot types",()=>{
  assert.deepEqual(P1_SLOT_CATALOG,expected.slots);assert.deepEqual(P1_SOURCE_GROUPS,expected.groups);
  assert.deepEqual(P1_CAPABILITY_GENERAL_SLOT_IDS,Object.keys(expected.slots));assert.equal(P1_CAPABILITY_GENERAL_SLOT_IDS.length,12);
});
test("02 content hash is independent; Interface reuses exact existing Operation Slot",()=>{
  const f=project();assert.equal(f.slots.capability_contract_content_hash,sha(f.source_bytes));
  assert.deepEqual(f.slots.subjects[1]!.bindings.operation_ref,f.slots.subjects[2]!.bindings.operation_ref);
  assert.ok(!Object.hasOwn(P1_SLOT_CATALOG,"capability_contract_content_hash"));
});
test("02 multiple source Operations and Interfaces bind once per subject",()=>{
  const view=source_view();const secondOp={...view.operations[0]!,operation_identity:{operation_id:"next",operation_ref:`${C}#/operations/next`}};
  const secondIface={...view.interfaces[0]!,interface_identity:{...view.interfaces[0]!.interface_identity,interface_ref:`${C}#/interfaces/next`,operation_ref:secondOp.operation_identity.operation_ref}};
  const f=project({...view,operations:[...view.operations,secondOp],interfaces:[...view.interfaces,secondIface]});
  assert.equal(f.slots.subjects.length,5);assert.deepEqual(revalidate_general_slots(f.slots).subjects,f.slots.subjects);
});
for(const value of ["Q.TEST@CURRENT","Q.TEST",`${C}#/operations/wrong`]) test(`02 reject malformed/mismatched source Operation ${value}`,()=>{
  const view=source_view();stable_failure(()=>project({...view,operations:[{...view.operations[0]!,operation_identity:{operation_id:"run",operation_ref:value}}]}));
});
test("02 rejects runtime fields promoted to GENERAL input",()=>{
  const f=project();stable_failure(()=>project_p1_capability_general_slots(Object.assign({},f.facts,{runtime_result:"fake"})));
  stable_failure(()=>project_p1_capability_general_slots({...f.facts,capability_identity:Object.assign({},f.facts.capability_identity,{capability_contract_content_hash:f.source.capability_contract_content_hash})}));
});
test("02 verifies exact source bytes; caller cannot forge a frozen source snapshot",()=>{
  const view=source_view(),bytes=JSON.stringify(view);
  stable_failure(()=>load_p1_source(bytes,C,sha(bytes+"changed"),JSON.parse));
  stable_failure(()=>load_p1_source(bytes,"Q.OTHER@V0001",sha(bytes),JSON.parse));
  const f=project();stable_failure(()=>project_p1_capability_general_slots({...f.facts,source:structuredClone(f.source)}));
});
test("02 duplicate source identities cannot hide a missing declared Interface",()=>{
  const view=source_view();const f=project({...view,interfaces:[...view.interfaces,{...view.interfaces[0]!,interface_identity:{...view.interfaces[0]!.interface_identity,interface_ref:`${C}#/interfaces/second`}}]});
  stable_failure(()=>project_p1_capability_general_slots({...f.facts,interface_identity:[f.facts.interface_identity[0]!,f.facts.interface_identity[0]!]}));
});
test("02 repeated binding records, altered group/cardinality and extra Slot targets rejected",()=>{
  const f=project();
  stable_failure(()=>revalidate_general_slots({...f.slots,subjects:[...f.slots.subjects,f.slots.subjects[0]!]}));
  const subjects=[...structuredClone(f.slots.subjects)];subjects[0]={...subjects[0]!,source_export_group:"operation_identity"};
  stable_failure(()=>revalidate_general_slots({...f.slots,subjects}));
});

test("02 revalidation refuses undeclared top-level projection members",()=>{
  const f=project();stable_failure(()=>revalidate_general_slots(Object.assign({},f.slots,{runtime_result:"not a Slot projection member"})));
});

test("02 Instance coordination revalidates GENERAL before inspecting external inputs", () => {
  const f = project();
  stable_failure(() => generate_p1_capability_instance({...f.slots, subjects: []}, undefined, undefined), "P1_BINDING_INVALID");
});
for (const [declaration, repository] of [[undefined, {}], [null, {}], [{}, undefined], [{}, null]]) {
  test("02 Instance coordination requires both explicit external inputs", () => {
    stable_failure(() => generate_p1_capability_instance(project().slots, declaration, repository), "P1_INSTANCE_INPUT_MISSING");
  });
}
test("02 Instance coordination cannot invent a Plan, write files or return an unverified success", () => {
  // Premise change (materialization mechanism landed per the Projection
  // requirements): the coordination now reads the explicit inputs in
  // order to validate them, so the former zero-access assertion no
  // longer applies. What must still hold: inputs that cannot be read
  // cannot be verified, so the call fails closed as BLOCKED, names the
  // four steps, establishes no verification_report and writes nothing.
  const opaque = new Proxy({}, {get() { throw Error("undeclared external API access"); }});
  assert.throws(() => generate_p1_capability_instance(project().slots, opaque, opaque), (error: unknown) => {
    const failure = error as Error & {code: string};
    return failure.code === "P1_INSTANCE_GENERATION_BLOCKED"
      && ["VALIDATE_INPUTS", "BUILD_INSTANCE_PLAN", "MATERIALIZE_INSTANCE", "VERIFY_INSTANCE", "verification_report"].every(step => failure.message.includes(step));
  });
});

function instance_declaration(slots = project().slots) {
  const view = source_view();
  return {
    instance_id: "self-check",
    instance_version: "V0001",
    capability_id: view.capability_identity.capability_id,
    capability_ref: view.capability_identity.capability_ref,
    capability_version: view.capability_identity.capability_version,
    capability_contract_ref: C,
    capability_contract_content_hash: slots.capability_contract_content_hash,
    instance_variables: [{ variable_id: "greeting", kind: "STRING", default: "REQUIRED" }],
    variables: { greeting: "hello" },
    bindings: { operation_refs: [O], interface_refs: [I] },
  };
}

test("02 Instance coordination materializes the three static files and returns a verified report", () => {
  const root = mkdtempSync(join(tmpdir(), "p1-instance-"));
  try {
    const report = generate_p1_capability_instance(project().slots, instance_declaration(), { repository_root: root });
    assert.equal(report.verified, true);
    assert.equal(report.instance_path, "instances/source/self-check/V0001");
    assert.deepEqual(report.files.map(f => f.file_name), ["instance_profile.qcon.yaml", "instance_parameters.qconfig", "instance_bindings.qreg"]);
    const dir = join(root, report.instance_path);
    for (const file of report.files) {
      const bytes = readFileSync(join(dir, file.file_name), "utf8");
      assert.equal(sha(bytes), file.sha256);
    }
    const parameters = JSON.parse(readFileSync(join(dir, "instance_parameters.qconfig"), "utf8"));
    assert.deepEqual(parameters.parameters, { greeting: "hello" });
    const bindings = JSON.parse(readFileSync(join(dir, "instance_bindings.qreg"), "utf8"));
    assert.deepEqual(bindings.general_slots.subjects, JSON.parse(JSON.stringify(project().slots.subjects)));
    assert.ok(Object.values(report.checks).every(v => v === true));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function standard_facts() {
  return {
    profile_schema_ref: "Q.SS.STD.META.CONTRACT.CAPABILITY_INSTANCE@V0123#/instance_profile",
    naming_rule_ref: "Q.SS.STD.META.CONTRACT.SYSTEM_OBJECT_NAMING.MIN@V0112",
    capability_profile_ref: `${C}#/capability_profile`,
    acceptance_rule_refs: ["Q.SS.STD.META.CONTRACT.CAPABILITY_INSTANCE@V0123#/gate/checks/identity_path_and_naming_valid"],
    domain_ref: "q.p1.domain.source",
    extraction_profile_ref: `${C}#/extraction/profile`,
    binding_contract_ref: "Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197#/overlay_slot_catalog",
  };
}

/** The GEN-006 declaration source: the Capability Profile Spec file in
 * the target repository, carrying instance_binding_declarations whose
 * parameter slot for `greeting` the standard form must consume. */
function write_spec_profile(root: string, slots = project().slots, parameter_slots: unknown[] = [{
  parameter_id: "greeting",
  instance_variable_ref: `${C}#/instance_variability/instance_variables/greeting`,
  parameter_contract_ref: `${C}#/instance_binding_declarations/parameter_slots/greeting`,
  value_type: "STRING",
  required: true,
  validation_rule_refs: [`${C}#/fixed_rules/BID-001`],
  secret_allowed: false,
}]) {
  const dir = join(root, "spec", "p1", "source");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "capability_profile.qcon.yaml"), `${JSON.stringify({
    contract_ref: C,
    capability_id: "source",
    general_slot_projection: { capability_contract_content_hash: slots.capability_contract_content_hash, subjects: [] },
    instance_binding_declarations: {
      parameter_slots,
      policy_refs: [],
      provider_refs: [],
      port_refs: [],
      instance_variable_bindings: [{
        instance_variable_ref: `${C}#/instance_variability/instance_variables/greeting`,
        variable_kind: "VALUE_PARAMETER",
        projection_group: "parameter_slots",
        required: true,
        parameter_id: "greeting",
        allowed_selection_refs: [],
      }],
    },
  }, null, 2)}\n`, "utf8");
}

test("02 Instance coordination materializes the V0123 standard form when standard_facts are supplied", () => {
  const root = mkdtempSync(join(tmpdir(), "p1-instance-std-"));
  try {
    write_spec_profile(root);
    const declaration = { ...instance_declaration(), instance_id: "self_check", standard_facts: standard_facts(), requested_override_modes: { greeting: "FIXED" } };
    const report = generate_p1_capability_instance(project().slots, declaration, { repository_root: root });
    assert.equal(report.form, "V0123_STANDARD");
    const dir = join(root, report.instance_path);
    const profile = JSON.parse(readFileSync(join(dir, "instance_profile.qcon.yaml"), "utf8"));
    const required_profile = ["instance_id", "canonical_name", "stable_code", "instance_version", "instance_ref", "instance_status", "capability_id", "capability_ref", "capability_contract_ref", "capability_contract_content_hash", "capability_profile_ref", "stage_contract_ref", "profile_schema_ref", "parameter_set_ref", "binding_set_ref", "extension_refs", "acceptance_rule_refs", "profile_content_hash", "parameter_set_content_hash", "binding_set_content_hash", "instance_content_hash", "naming_rule_ref"];
    for (const field of required_profile) assert.ok(field in profile, `profile carries ${field}`);
    for (const field of ["domain_ref", "runtime_contract_ref", "extraction_profile_ref"]) assert.ok(field in profile.p1_alignment, `p1_alignment carries ${field}`);
    assert.equal(profile.instance_ref, "Q.CAPABILITY_INSTANCE.SOURCE.SELF_CHECK@V0001");
    assert.equal(profile.canonical_name, "self_check");
    assert.equal(profile.stable_code, "SELF_CHECK");
    assert.equal(profile.instance_status, "draft");
    assert.equal(profile.parameter_set_ref, "Q.CAPABILITY_INSTANCE.SOURCE.SELF_CHECK@V0001#parameter_set");
    const parameters = JSON.parse(readFileSync(join(dir, "instance_parameters.qconfig"), "utf8"));
    for (const field of ["parameter_set_id", "parameter_set_version", "owner_instance_ref", "schema_ref", "parameter_entries", "parameter_set_content_hash"]) assert.ok(field in parameters, `parameter set carries ${field}`);
    assert.deepEqual(parameters.parameter_entries, [{
      parameter_id: "greeting",
      instance_variable_ref: `${C}#/instance_variability/instance_variables/greeting`,
      parameter_contract_ref: `${C}#/instance_binding_declarations/parameter_slots/greeting`,
      value_type: "STRING",
      value_or_secret_ref: "hello",
      override_mode: "FIXED",
      validation_rule_refs: [`${C}#/fixed_rules/BID-001`],
    }]);
    const bindings = JSON.parse(readFileSync(join(dir, "instance_bindings.qreg"), "utf8"));
    for (const field of ["binding_set_id", "binding_set_version", "owner_instance_ref", "schema_ref", "binding_entries", "binding_set_content_hash"]) assert.ok(field in bindings, `binding set carries ${field}`);
    assert.deepEqual(bindings.binding_entries.map((e: any) => `${e.binding_kind}:${e.target_ref}`), [
      `capability_instance:${C}`,
      `operation:${O}`,
      `interface:${I}`,
    ]);
    const omit = (body: any, fields: string[]) => Object.fromEntries(Object.entries(body).filter(([k]) => !fields.includes(k)));
    assert.equal(canonical_content_hash_v1(omit(parameters, ["parameter_set_content_hash"])), parameters.parameter_set_content_hash);
    assert.equal(canonical_content_hash_v1(omit(bindings, ["binding_set_content_hash"])), bindings.binding_set_content_hash);
    assert.equal(canonical_content_hash_v1(omit(profile, ["profile_content_hash", "instance_content_hash"])), profile.profile_content_hash);
    assert.equal(canonical_content_hash_v1([
      { canonical_relative_path: "instance_bindings.qreg", verified_file_hash: bindings.binding_set_content_hash },
      { canonical_relative_path: "instance_parameters.qconfig", verified_file_hash: parameters.parameter_set_content_hash },
      { canonical_relative_path: "instance_profile.qcon.yaml", verified_file_hash: profile.profile_content_hash },
    ]), profile.instance_content_hash);
    // The descriptor form remains the default and is reported as such.
    const descriptor_report = generate_p1_capability_instance(project().slots, instance_declaration(), { repository_root: root });
    assert.equal(descriptor_report.form, "SKELETON_DESCRIPTOR");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("02 Instance coordination fails closed on incomplete or invalid standard_facts", () => {
  const root = mkdtempSync(join(tmpdir(), "p1-instance-std-bad-"));
  try {
    const repository = { repository_root: root };
    const base = { ...instance_declaration(), instance_id: "self_check", requested_override_modes: { greeting: "FIXED" } };
    // Caller-supplied parameter slots are no longer a lawful channel:
    // standard_facts carrying parameter_slots is rejected outright.
    const slots_in_facts = { ...standard_facts(), parameter_slots: { greeting: { parameter_contract_ref: `${C}#/instance_binding_declarations/parameter_slots/greeting`, value_type: "STRING", override_mode: "FIXED", validation_rule_refs: [] } } };
    stable_failure(() => generate_p1_capability_instance(project().slots, { ...base, standard_facts: slots_in_facts }, repository), "P1_BINDING_INVALID");
    const bad_ref = { ...standard_facts(), capability_profile_ref: "Q.TEST@CURRENT" };
    stable_failure(() => generate_p1_capability_instance(project().slots, { ...base, standard_facts: bad_ref }, repository), "P1_BINDING_INVALID");
    // GEN-006: without the Capability Profile in the target repository
    // the declaration source is unavailable — fail closed.
    stable_failure(() => generate_p1_capability_instance(project().slots, { ...base, standard_facts: standard_facts() }, repository), "P1_BINDING_INVALID");
    // A profile whose declaration section lacks the catalog slot fails.
    write_spec_profile(root, project().slots, []);
    stable_failure(() => generate_p1_capability_instance(project().slots, { ...base, standard_facts: standard_facts() }, repository), "P1_BINDING_INVALID");
    // A requested override mode outside the declared modes fails.
    write_spec_profile(root);
    stable_failure(() => generate_p1_capability_instance(project().slots, { ...base, standard_facts: standard_facts(), requested_override_modes: { greeting: "WHENEVER" } }, repository), "P1_BINDING_INVALID");
    // A missing requested override mode fails.
    stable_failure(() => generate_p1_capability_instance(project().slots, { ...instance_declaration(), instance_id: "self_check", standard_facts: standard_facts() }, repository), "P1_BINDING_INVALID");
    assert.equal(existsSync(join(root, "instances")), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("02 Instance coordination rejects declarations that differ from the projection or the catalog", () => {
  const root = mkdtempSync(join(tmpdir(), "p1-instance-neg-"));
  try {
    const repository = { repository_root: root };
    const base = instance_declaration();
    stable_failure(() => generate_p1_capability_instance(project().slots, { ...base, variables: {} }, repository), "P1_BINDING_INVALID");
    stable_failure(() => generate_p1_capability_instance(project().slots, { ...base, variables: { greeting: "hello", extra: "x" } }, repository), "P1_BINDING_INVALID");
    stable_failure(() => generate_p1_capability_instance(project().slots, { ...base, capability_contract_ref: "Q.OTHER@V0001" }, repository), "P1_BINDING_INVALID");
    stable_failure(() => generate_p1_capability_instance(project().slots, { ...base, capability_contract_content_hash: sha("changed") }, repository), "P1_BINDING_INVALID");
    stable_failure(() => generate_p1_capability_instance(project().slots, { ...base, bindings: { operation_refs: [], interface_refs: [I] } }, repository), "P1_BINDING_INVALID");
    assert.equal(existsSync(join(root, "instances")), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("02 Instance coordination rejects an unauthorized or mismatched target repository", () => {
  const base = instance_declaration();
  stable_failure(() => generate_p1_capability_instance(project().slots, base, { repository_root: join(tmpdir(), "p1-instance-definitely-missing-root") }), "P1_BINDING_INVALID");
  const root = mkdtempSync(join(tmpdir(), "p1-instance-repo-"));
  try {
    stable_failure(() => generate_p1_capability_instance(project().slots, base, { repository_root: root, instance_root: join(root, "instances", "elsewhere") }), "P1_BINDING_INVALID");
    assert.equal(existsSync(join(root, "instances")), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("G01 exact original hash cannot authorize a Decoder-substituted Operation or Interface",()=>{
 const view=source_view(),bytes=JSON.stringify(view);
 const altered={...view,operations:[{...view.operations[0]!,policy_refs:[]}]};
 stable_failure(()=>load_p1_source(bytes,C,sha(bytes),()=>altered));
 const iface={...view,interfaces:[{...view.interfaces[0]!,dynamic_mount:["invented"]}]};
 stable_failure(()=>load_p1_source(bytes,C,sha(bytes),()=>iface));
});
test("G02 self-supplied variable catalog fails before creating Instance files",()=>{
 const root=mkdtempSync(join(tmpdir(),"p1-instance-reject-"));
 try{
  const f=project();const d=instance_declaration(f.slots);
  const bad={...d,instance_variables:[{variable_id:"invented",kind:"STRING",default:"REQUIRED"}],variables:{invented:"value"}};
  stable_failure(()=>generate_p1_capability_instance(f.slots,bad,{repository_root:root}));
  assert.equal(existsSync(join(root,"instances")),false);
 }finally{rmSync(root,{recursive:true,force:true});}
});
