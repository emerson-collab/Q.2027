import { createHash } from "node:crypto";

// P2 V0140 M02: data_wire_format/canonical_profile and publication_wire_format.
// These functions verify the wire projection and integrity, not Owner authority.
export type JsonObject = Readonly<Record<string, unknown>>;
export function canonical(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) {
    if (Object.keys(value).length !== value.length || Array.from({length:value.length}, (_, i) => i).some(i => !Object.hasOwn(value,i))) throw new TypeError("P2 non-JSON array");
    return "[" + value.map(canonical).join(",") + "]";
  }
  if (typeof value === "object" && value !== null && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)) {
    const record = value as JsonObject;
    if (Reflect.ownKeys(record).length !== Object.keys(record).length) throw new TypeError("P2 non-JSON object members");
    return "{" + Object.keys(record).sort().map(k => JSON.stringify(k) + ":" + canonical(record[k])).join(",") + "}";
  }
  throw new TypeError("P2 value is outside the canonical JSON profile");
}
export const sha256Json = (value: unknown): string => "sha256:" + createHash("sha256").update(canonical(value),"utf8").digest("hex");
export const sha256Bytes = (value: Uint8Array): string => "sha256:" + createHash("sha256").update(value).digest("hex");
export function object(value: unknown, field: string): JsonObject {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new TypeError(field + " must be an object");
  return value as JsonObject;
}
export function exactFields(value: JsonObject, fields: readonly string[], field: string): void {
  if (canonical(Object.keys(value).sort()) !== canonical([...fields].sort())) throw new TypeError(field + " must have the exact V0140 fields");
}
export function text(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length === 0) throw new TypeError(field + " must be a nonempty string");
  return value;
}
export function digest(value: unknown, field: string): string {
  const s = text(value,field);
  if (!/^sha256:[0-9a-f]{64}$/.test(s)) throw new TypeError(field + " must be an exact SHA-256 digest");
  return s;
}
export function exactRef(value: unknown, field: string): string {
  const s = text(value,field);
  if (!/@V[0-9]{4}(?:#\/[^\s]+)?$/.test(s)) throw new TypeError(field + " must be an exact versioned ref");
  return s;
}
const interfaceFields = ["interface_ref","operation_ref","request_contract_ref","response_contract_ref","stable_error_contract_ref","outcome_contract_ref"] as const;
export function interfaceBindings(value: unknown, capability: string, requireOrder = true): readonly JsonObject[] {
  if (!Array.isArray(value) || !value.length) throw new TypeError("q_interface_bindings must be nonempty");
  const records = value.map(item => {
    const record = object(item,"q_interface_binding");
    exactFields(record,interfaceFields,"q_interface_binding");
    const projected = Object.fromEntries(interfaceFields.map(k => [k,exactRef(record[k],k)]));
    if (!projected.interface_ref?.startsWith(capability + "#/interfaces/") || !projected.operation_ref?.startsWith(capability + "#/operations/")) throw new TypeError("Interface or Operation outside exact Capability");
    return Object.freeze(projected);
  });
  const ordered = [...records].sort((a,b) => String(a.interface_ref) < String(b.interface_ref) ? -1 : String(a.interface_ref) > String(b.interface_ref) ? 1 : 0);
  if (new Set(ordered.map(v=>v.interface_ref)).size !== ordered.length) throw new TypeError("duplicate Interface ref");
  if (requireOrder && canonical(records) !== canonical(ordered)) throw new TypeError("noncanonical Interface order");
  return Object.freeze(ordered);
}
export function endpointProjection(value: unknown, requireOrder = true): readonly JsonObject[] {
  if (!Array.isArray(value) || !value.length) throw new TypeError("provider_endpoint_projection must be nonempty");
  const records = value.map(item => {
    const r = object(item,"provider endpoint");
    exactFields(r,["slot_ref","direction","value_type"],"provider endpoint");
    if (r.direction !== "OUTPUT" || r.value_type !== "CapabilityPublicationBinding") throw new TypeError("invalid Provider endpoint direction/type");
    return Object.freeze({slot_ref:exactRef(r.slot_ref,"slot_ref"),direction:r.direction,value_type:r.value_type});
  });
  const ordered = [...records].sort((a,b)=>a.slot_ref < b.slot_ref ? -1 : a.slot_ref > b.slot_ref ? 1 : 0);
  if (new Set(ordered.map(v=>v.slot_ref)).size !== ordered.length) throw new TypeError("duplicate endpoint slot");
  if (requireOrder && canonical(records) !== canonical(ordered)) throw new TypeError("noncanonical endpoint order");
  return Object.freeze(ordered);
}
export function authorityBinding(value: unknown): JsonObject {
  const r = object(value,"authorized_surface_binding");
  exactFields(r,["owner_ref","static_extraction_authority_ref","source_integrity_ref"],"authorized_surface_binding");
  for (const k of ["owner_ref","static_extraction_authority_ref","source_integrity_ref"]) exactRef(r[k],k);
  return Object.freeze({...r});
}
export function artifactBinding(value: unknown): JsonObject {
  const r = object(value,"publication_artifact_binding");
  exactFields(r,["artifact_ref","content_hash","provider_neutral_locator_binding","entry_symbol_ref"],"publication_artifact_binding");
  exactRef(r.artifact_ref,"artifact_ref");
  digest(r.content_hash,"content_hash");
  text(r.provider_neutral_locator_binding,"provider_neutral_locator_binding");
  text(r.entry_symbol_ref,"entry_symbol_ref");
  return Object.freeze({...r});
}
const sourceFields = ["provider_domain_ref","capability_contract_ref","capability_contract_content_hash","q_interface_bindings","provider_endpoint_projection","authorized_surface_binding"] as const;
// A source resolver is an internal implementation dependency, not a Q Interface.
// It must obtain and verify original P1 Owner authority, source and closure independently.
// Never implement this by echoing request/publication values or accepting a caller boolean.
export type VerifyProviderSource = (authority: unknown, capabilityBinding: unknown) => Promise<JsonObject>;
export function sourceProjection(value: unknown, requireOrder = true): JsonObject {
  const r = object(value,"verified source projection");
  exactFields(r,sourceFields,"verified source projection");
  const capability = exactRef(r.capability_contract_ref,"capability_contract_ref");
  return Object.freeze({
    provider_domain_ref:exactRef(r.provider_domain_ref,"provider_domain_ref"),
    capability_contract_ref:capability,
    capability_contract_content_hash:digest(r.capability_contract_content_hash,"capability_contract_content_hash"),
    q_interface_bindings:interfaceBindings(r.q_interface_bindings,capability,requireOrder),
    provider_endpoint_projection:endpointProjection(r.provider_endpoint_projection,requireOrder),
    authorized_surface_binding:authorityBinding(r.authorized_surface_binding),
  });
}
export function publicationPreimage(value: unknown): JsonObject {
  const r = object(value,"publication");
  exactFields(r,[...sourceFields,"publication_ref","publication_artifact_binding"],"publication preimage");
  const source = sourceProjection(Object.fromEntries(sourceFields.map(k=>[k,r[k]])));
  return Object.freeze({...source,publication_ref:exactRef(r.publication_ref,"publication_ref"),publication_artifact_binding:artifactBinding(r.publication_artifact_binding)});
}
export function buildPublication(value: unknown): JsonObject {
  const preimage = publicationPreimage(value);
  return Object.freeze({...preimage,publication_hash:sha256Json(preimage)});
}
export function verifyPublication(value: unknown): JsonObject {
  const r = object(value,"publication");
  exactFields(r,[...sourceFields,"publication_ref","publication_artifact_binding","publication_hash"],"publication");
  const {publication_hash,...body} = r;
  const expected = buildPublication(body);
  if (digest(publication_hash,"publication_hash") !== expected.publication_hash || canonical(r) !== canonical(expected)) throw new TypeError("publication exact hash or canonical projection mismatch");
  return expected;
}
export function assertPublicationSource(publication: JsonObject, verifiedSource: unknown): void {
  const actual = sourceProjection(Object.fromEntries(sourceFields.map(k=>[k,publication[k]])));
  if (canonical(actual) !== canonical(sourceProjection(verifiedSource,false))) throw new TypeError("publication differs from independently verified P1 Owner source");
}
