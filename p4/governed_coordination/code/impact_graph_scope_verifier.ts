import {P4Fault,asObject,asStringArray,sha256Jcs,type JsonObject} from "./stage_extension_contract.ts";
/** Read the actual governed dependency fact from its owning source, not from
 * the graph under verification. The adapter resolves exact source nodes. */
export type ImpactFactReader=(ref:string)=>Readonly<{source_ref:string;fact:JsonObject;source_node:JsonObject;target_node:JsonObject}>|null;
export function verifyImpactGraph(changeSet:JsonObject,graph:JsonObject,readFact?:ImpactFactReader):void{
 const targets=asStringArray(changeSet.target_domain_refs,"target_domain_refs"),graphTargets=asStringArray(graph.target_domain_refs,"target_domain_refs");
 if(new Set(targets).size!==targets.length||new Set(graphTargets).size!==graphTargets.length||targets.length!==graphTargets.length||targets.some(t=>!graphTargets.includes(t)))throw new P4Fault("P4_PLAN_INVALID","verified impact graph scope differs from change set");
 const edges=graph.edges;if(!Array.isArray(edges))throw new P4Fault("P4_PLAN_INVALID","impact graph edges required");
 for(const e of edges){
  const edge=asObject(e,"edge");
  if(edge.resolved!==true||typeof edge.source_ref!=="string"||typeof edge.source_hash!=="string"||!/^sha256:[0-9a-f]{64}$/.test(edge.source_hash)||typeof edge.source_domain_ref!=="string"||typeof edge.target_domain_ref!=="string"||!targets.includes(edge.source_domain_ref)||!targets.includes(edge.target_domain_ref))throw new P4Fault("P4_PLAN_INVALID","unresolved or out-of-scope impact edge blocks plan approval");
  const actual=readFact?.(edge.source_ref);
  if(!actual||actual.source_ref!==edge.source_ref||sha256Jcs(actual.fact)!==edge.source_hash||actual.fact.source_domain_ref!==edge.source_domain_ref||actual.fact.target_domain_ref!==edge.target_domain_ref||actual.source_node.domain_ref!==edge.source_domain_ref||actual.target_node.domain_ref!==edge.target_domain_ref)throw new P4Fault("P4_PLAN_INVALID","exact impact fact or actual endpoint node missing or mismatched");
 }
}
