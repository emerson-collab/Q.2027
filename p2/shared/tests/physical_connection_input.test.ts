import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { readPhysicalConnectionInputs, resolvePhysicalConnectionInputs, requirePhysicalCredentialAuthorization } from "../code/physical_connection_input.ts";

const config = readFileSync(new URL("../spec/connection_parameters.qconfig", import.meta.url), "utf8");
const binding = readFileSync(new URL("../spec/connection_bindings.qreg", import.meta.url), "utf8");
const expected = { owner: "emerson-collab/Q.P0-P4", purpose: "owner_local_p2_persistence", target: { project_ref: "pltxopywcljsfsfnsfbq", database_name: "postgres", schema_name: "q_p0_p4_skeleton" } };
const encode = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
const alter = (text: string, change: (value: any) => void) => { const value = JSON.parse(text); change(value); return encode(value); };

test("actual non-secret connection materials resolve to the same authorized scope", () => {
  const inputs = readPhysicalConnectionInputs(expected);
  assert.equal(inputs.parameters.dialect, "postgresql");
  assert.equal(inputs.path.host, "aws-0-us-east-1.pooler.supabase.com");
  assert.equal(inputs.path.port, 5432);
  assert.equal(inputs.credential_source.authority, "Q.Secret");
  assert.deepEqual(inputs.scope, expected);
});

test("a path change for the same target is consumed without changing code", () => {
  const inputs = resolvePhysicalConnectionInputs(config, alter(binding, (v) => { v.path.host = "new-endpoint.example"; }), expected);
  assert.equal(inputs.path.host, "new-endpoint.example");
  assert.deepEqual(inputs.scope, expected);
});

test("Owner labels do not gate physical connection inputs", () => {
  const inputs = resolvePhysicalConnectionInputs(
    alter(config, (v) => { v.owner = "config-owner-label"; }),
    alter(binding, (v) => { v.owner = "binding-owner-label"; }),
    { ...expected, owner: "caller-owner-label" },
  );
  assert.equal(inputs.path.host, "aws-0-us-east-1.pooler.supabase.com");
  assert.deepEqual(inputs.scope.target, expected.target);
  assert.deepEqual(inputs.credential_authorization, readPhysicalConnectionInputs(expected).credential_authorization);
});

test("mismatched purpose, target and parameter reference fail closed", () => {
  for (const change of [
    (v: any) => { v.purpose = "other-purpose"; },
    (v: any) => { v.target.project_ref = "other-project"; },
    (v: any) => { v.target.schema_name = "other-schema"; },
    (v: any) => { v.parameter_ref = "another.qconfig#/parameters"; },
  ]) assert.throws(() => resolvePhysicalConnectionInputs(config, alter(binding, change), expected), /REJECTED/);
});

test("missing, duplicate or undeclared fields fail closed", () => {
  assert.throws(() => resolvePhysicalConnectionInputs(config, alter(binding, (v) => { delete v.path; }), expected), /REJECTED/);
  assert.throws(() => resolvePhysicalConnectionInputs(config.replace('  "owner":', '  "owner": "wrong",\n  "owner":'), binding, expected), /REJECTED/);
  assert.throws(() => resolvePhysicalConnectionInputs(config, alter(binding, (v) => { v.password = "not-a-binding"; }), expected), /REJECTED/);
});

test("Q.Secret reference absence rejects connection readiness", () => {
  assert.throws(() => requirePhysicalCredentialAuthorization(resolvePhysicalConnectionInputs(config, alter(binding, (v) => { delete v.credential_authorization; }), expected)), /Q.Secret credential authorization is absent/);
});

test("credential source cannot be replaced by an environment variable or plaintext", () => {
  assert.throws(() => resolvePhysicalConnectionInputs(config, alter(binding, (v) => { v.credential_source.resource_kind = "ENVIRONMENT_VARIABLE"; }), expected), /REJECTED/);
  assert.throws(() => resolvePhysicalConnectionInputs(config, alter(binding, (v) => { v.credential_authorization = { resource_ref: "plaintext", machine_principal_ref: "test" }; }), expected), /REJECTED/);
});
