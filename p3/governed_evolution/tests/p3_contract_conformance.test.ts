import test from "node:test";import assert from "node:assert/strict";import { existsSync,readFileSync,readdirSync,statSync } from "node:fs";import { join } from "node:path";import { P3_OPERATIONS,P3_CONTRACT_HASH,P3_CONTRACT_REF,assertP3Envelope,P3Fault,type P3Call } from "../code/stage_extension_contract.ts";
function files(root:string):string[]{if(!existsSync(root))return[];const out:string[]=[];for(const e of readdirSync(root)){const p=join(root,e);if(statSync(p).isDirectory())out.push(...files(p));else out.push(p.replaceAll("\\","/"));}return out;}
test("P3 repository projection externalizes Contract authority bytes",()=>{assert.equal(P3_OPERATIONS.length,8);assert.match(P3_CONTRACT_HASH,/^sha256:[0-9a-f]{64}$/);assert.equal(P3_CONTRACT_REF,"Q.SS.STD.P3.CONTRACT.EVOLUTION@V0146");const drt=readFileSync("p3/standards/P3.DRT.V0146.txt","utf8").replace(/\r\n?/g,"\n");const marker="exact_paths:\n",start=drt.lastIndexOf(marker);assert.ok(start>=0);const declared=drt.slice(start+marker.length).split("\n").map(x=>x.trimStart()).filter(x=>x.startsWith("- ")).map(x=>x.slice(2)).filter(p=>!p.startsWith("standards/authority/stages/p3/contract/"));const actual=[...files("p3")].sort();assert.deepEqual(actual,[...declared].sort());assert.equal(existsSync("p3/standards/P3.CONTRACT.V0145.yaml"),false);assert.equal(actual.some(p=>p.includes(".github/workflows")||p.includes("module/")),false);});

for (const operationId of P3_OPERATIONS) {
  test("P3 exact envelope accepts current identity and rejects stale or wrong refs: "+operationId,()=>{
    const call:P3Call={route_key:`p3.${operationId}`,operation_id:operationId,trace_id:"trace",request_id:"request",operation_contract:`${P3_CONTRACT_REF}#/interface_contract/operations/${operationId}`,receipt_contract_ref:`${P3_CONTRACT_REF}#/persistence_and_receipts/receipt`,policy_refs:[],input:{},context:{}};
    assert.doesNotThrow(()=>assertP3Envelope(call,operationId));
    const other=P3_OPERATIONS.find(id=>id!==operationId)!;
    const reject=(bad:P3Call)=>assert.throws(()=>assertP3Envelope(bad,operationId),(error:unknown)=>error instanceof P3Fault&&error.code==="P3_REQUEST_INVALID");
    for(const ref of [call.operation_contract.replace("@V0146","@V0145"),`${P3_CONTRACT_REF}#/interface_contract/operations/${other}`,`${P3_CONTRACT_REF}#/interface_contract/coordination_port/methods/request_candidate`,"wrong-operation-ref",""]){reject({...call,operation_contract:ref});}
    for(const ref of [call.receipt_contract_ref.replace("@V0146","@V0145"),`${P3_CONTRACT_REF}#/persistence_and_receipts`,"wrong-receipt-ref",""]){reject({...call,receipt_contract_ref:ref});}
    reject({...call,operation_id:other});
  });
}
