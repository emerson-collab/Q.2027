import test from "node:test";import assert from "node:assert/strict";import { existsSync,readFileSync,readdirSync,statSync } from "node:fs";import { join } from "node:path";import { P4_CONTRACT_HASH,P4_CONTRACT_REF,P3_CONTRACT_HASH,P3_CONTRACT_REF,P4_OPERATIONS,assertP4Envelope,P4Fault,type P4Call } from "../code/stage_extension_contract.ts";
function files(root:string):string[]{if(!existsSync(root))return[];const out:string[]=[];for(const e of readdirSync(root)){const p=join(root,e);if(statSync(p).isDirectory())out.push(...files(p));else out.push(p.replaceAll("\\","/"));}return out;}
test("P4 repository projection externalizes Contract authority bytes",()=>{assert.equal(P4_CONTRACT_REF,"Q.SS.STD.P4.CONTRACT.COORDINATION@V0141");assert.match(P4_CONTRACT_HASH,/^sha256:[0-9a-f]{64}$/);assert.equal(existsSync("p4/standards/P4.CONTRACT.V0141.yaml"),false);assert.equal(existsSync("p4/standards/P4.DESC.V0141.txt"),true);assert.equal(existsSync("p4/standards/P4.DRT.V0141.txt"),true);const actual=[...files("p4")];assert.equal(actual.some(p=>p.includes("/contract/")||p.includes(".github/workflows")||p.includes("module/")),false);});

test("P4 provider receipt schema matches the verifier P3 authority binding",()=>{
  const schema=JSON.parse(readFileSync("p4/governed_coordination/schema/provider_receipt.schema.json","utf8"));
  assert.equal(schema.properties.provider_contract_ref.const,P3_CONTRACT_REF);
  assert.equal(schema.properties.provider_contract_hash.const,P3_CONTRACT_HASH);
});

for(const operationId of P4_OPERATIONS){
  test("P4 exact envelope accepts current identity and rejects stale or wrong refs: "+operationId,()=>{
    const call:P4Call={route_key:`p4.${operationId}`,operation_id:operationId,trace_id:"trace",request_id:"request",operation_contract:`${P4_CONTRACT_REF}#/management_operations/${operationId}`,receipt_contract_ref:`${P4_CONTRACT_REF}#/persistence_and_receipts/coordination_receipt`,policy_refs:[],input:{},context:{}};
    assert.doesNotThrow(()=>assertP4Envelope(call,operationId));
    const other=P4_OPERATIONS.find(id=>id!==operationId)!;
    const reject=(bad:P4Call)=>assert.throws(()=>assertP4Envelope(bad,operationId),(e:unknown)=>e instanceof P4Fault&&e.code==="P4_REQUEST_INVALID");
    for(const ref of [call.operation_contract.replace("@V0141","@V0140"),`${P4_CONTRACT_REF}#/management_operations/${other}`,"wrong-operation-ref",""]){reject({...call,operation_contract:ref});}
    for(const ref of [call.receipt_contract_ref.replace("@V0141","@V0140"),`${P4_CONTRACT_REF}#/persistence_and_receipts/provider_receipt`,"wrong-receipt-ref",""]){reject({...call,receipt_contract_ref:ref});}
    reject({...call,operation_id:other});
  });
}
