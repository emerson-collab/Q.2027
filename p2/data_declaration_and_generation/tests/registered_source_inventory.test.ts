import { bind_registered_data_declaration_reader, bind_registered_data_authority_verifier } from "../code/exposure_boundary.ts";
import { P2BoundaryError } from "../../shared/code/boundary.ts";
import { registeredDataDeclarationFixture } from "../../mount/tests/fixture.ts";
import assert from "node:assert/strict";import test from "node:test";import {createHash} from "node:crypto";import {readFileSync} from "node:fs";import {parse} from "yaml";
import {exactM06,m06Input} from "../../mount/tests/fixture.ts";
import {generate_p2_mount_spec_source_slots} from "../../../p1/runtime/code/stage_extension_contract.ts";
import {SET_CONNECTIONS} from "../../shared/code/connections.ts";
test("M06 accepts exact registered SPEC archive readback and V0140 reciprocal module sources",()=>{assert.equal(exactM06.source_catalog.contract_ref,"Q.SS.STD.P1.CONTRACT.BUSINESS_RUNTIME@V0197");assert.equal(exactM06.validation.spec.exact_spec_file_count,7);assert.equal(exactM06.validation.spec.exact_framework_interface_count,10);assert.equal(exactM06.validation.mount.p2_mount_binding_resolved,false);assert.equal(exactM06.validation.mount.p2_source.archive_sha256,"8f946fd8902e72397c80e85c61b2b2d58d6d6ccb6aff2645c3c8f5f733fc757f");assert.throws(()=>generate_p2_mount_spec_source_slots({...m06Input,registered_source_binding:{...m06Input.registered_source_binding}}));assert.throws(()=>generate_p2_mount_spec_source_slots({...m06Input,module_contract:m06Input.module_contract+" "}));assert.throws(()=>generate_p2_mount_spec_source_slots({...m06Input,p2_module_contracts:{...m06Input.p2_module_contracts,m02:m06Input.p2_module_contracts.m02+" "}}));});
test("five exact V0140 registered members preserve every byte",()=>{const s=JSON.parse(readFileSync("p2/mount/spec/source-snapshot.json","utf8"));assert.equal(s.files.length,5);for(const f of s.files){const b=readFileSync("p2/mount/spec/"+f.path.replace(/^CONTRACT\//,""));assert.equal(b.length,f.byte_length);assert.equal(createHash("sha256").update(b).digest("hex"),f.sha256);}});
test("declared module connection endpoints are reciprocal",()=>{const slot=(ref:string)=>{const [file,path]=ref.split("#");const doc=parse(readFileSync("p2/mount/spec/"+file,"utf8"));let node=doc;for(const k of path!.slice(1).split("/"))node=node[k];return node;};for(const edge of SET_CONNECTIONS){const a=slot(edge.from_slot_ref),b=slot(edge.to_slot_ref);assert.equal(a.to_slot_ref,edge.to_slot_ref);assert.equal(b.from_slot_ref,edge.from_slot_ref);assert.equal(a.value_type,edge.value_type);assert.equal(b.value_type,edge.value_type);}});

test("registered runtime declaration reader returns the exact six facts from the independent archive",()=>{
  const f=registeredDataDeclarationFixture();
  const read=bind_registered_data_declaration_reader([f.registration],f.sourceArchive);
  const result=read(f.declaration_ref);
  assert.deepEqual(result.binding,f.registration);
  assert.equal(result.binding.artifact_hash,"sha256:"+createHash("sha256").update(f.sourceArchive.get(f.artifact_ref)!).digest("hex"));
  assert.deepEqual(result.declaration,f.declaration);
  assert.deepEqual(Object.keys(result.declaration).sort(),["binding_ref","category","source_ref","source_revision_ref","selection","member_refs"].sort());
  assert.equal(f.sourceArchive.has(f.contract.artifact_ref),false);
});
test("registered runtime declaration reader rejects altered bytes and unbound or ambiguous exact refs",()=>{
  const f=registeredDataDeclarationFixture();
  const read=bind_registered_data_declaration_reader([f.registration],f.sourceArchive);
  const denied=(error:unknown)=>error instanceof P2BoundaryError&&error.code==="GDM_ACCESS_DENIED";
  assert.throws(()=>read("Q.TEST.DATA.AUTHORIZATION@V0002#/declaration"),denied);
  assert.throws(()=>bind_registered_data_declaration_reader([f.registration,f.registration],f.sourceArchive)(f.declaration_ref),denied);
  f.sourceArchive.set(f.artifact_ref,JSON.stringify({declaration:{...f.declaration,selection:"substituted"}}));
  assert.throws(()=>read(f.declaration_ref),denied);
});

const dataDenied = (error: unknown) => error instanceof P2BoundaryError && error.code === "GDM_ACCESS_DENIED";
function authorityVerifier(f: ReturnType<typeof registeredDataDeclarationFixture>) {
  return bind_registered_data_authority_verifier([f.registration], f.sourceArchive, [f.anchorRegistration], f.contractArchive);
}
function materialization(f: ReturnType<typeof registeredDataDeclarationFixture>) {
  return { binding_ref: f.declaration.binding_ref, category: "STATIC" as const, selection: f.declaration.selection };
}
test("M02 registered data authority verifies six exact facts against the anchor M01 and materialization",()=>{
  const f=registeredDataDeclarationFixture(), verify=authorityVerifier(f), expected=materialization(f);
  const result=verify(f.declaration_ref,expected);
  assert.deepEqual(result,f.declaration);
  assert.ok(Object.isFrozen(result));assert.ok(Object.isFrozen(result.member_refs));
  for(const changed of [{...expected,binding_ref:"Q.OTHER@V0001#/bindings/data"},{...expected,category:"DYNAMIC" as const},{...expected,selection:"other"}]) {
    assert.throws(()=>verify(f.declaration_ref,changed),dataDenied);
  }
});
test("M02 registered data authority rejects each missing fact and ambiguous members even with approved bytes",()=>{
  const base=registeredDataDeclarationFixture();
  for(const key of Object.keys(base.declaration)){
    const declaration: Record<string,unknown>={...base.declaration};delete declaration[key];
    const f=registeredDataDeclarationFixture({declaration});
    assert.throws(()=>authorityVerifier(f)(f.declaration_ref,materialization(f)),dataDenied);
  }
  const f=registeredDataDeclarationFixture({declaration:{...base.declaration,member_refs:[...base.declaration.member_refs,...base.declaration.member_refs]}});
  assert.throws(()=>authorityVerifier(f)(f.declaration_ref,materialization(f)),dataDenied);
});
test("M02 registered data authority rejects the registered issuer outside the anchor Owner identity",()=>{
  const f=registeredDataDeclarationFixture({registeredOwner:"Q.OTHER.DOMAIN@V0001#/owner"});
  assert.throws(()=>authorityVerifier(f)(f.declaration_ref,materialization(f)),dataDenied);
});
test("M02 registered data authority rejects an approved declaration outside the M01 source scope",()=>{
  const base=registeredDataDeclarationFixture();
  const f=registeredDataDeclarationFixture({declaration:{...base.declaration,source_ref:"Q.OTHER.DATA.SOURCE@V0001"}});
  assert.throws(()=>authorityVerifier(f)(f.declaration_ref,materialization(f)),dataDenied);
});
test("M02 registered data authority refuses unregistered Ref, substituted bytes, anchor bytes and caller declaration",()=>{
  const f=registeredDataDeclarationFixture(),verify=authorityVerifier(f),expected=materialization(f);
  const foreign="Q.TEST.DATA.AUTHORIZATION@V0002";
  f.sourceArchive.set(foreign,JSON.stringify({declaration:f.declaration}));
  assert.throws(()=>verify(foreign+"#/declaration",expected),dataDenied);
  assert.throws(()=>verify(f.declaration_ref,{...expected,declaration:f.declaration} as typeof expected),dataDenied);
  const original=f.sourceArchive.get(f.artifact_ref)!;
  f.sourceArchive.set(f.artifact_ref,JSON.stringify({declaration:{...f.declaration,selection:"other"}}));
  assert.throws(()=>verify(f.declaration_ref,expected),dataDenied);
  f.sourceArchive.set(f.artifact_ref,original);
  f.contractArchive.set(f.contract.artifact_ref,f.contract.original_bytes+" ");
  assert.throws(()=>verify(f.declaration_ref,expected),dataDenied);
});
