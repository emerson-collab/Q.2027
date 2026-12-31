import {skeletonPaths} from "../mount/tests/p2_v0140_fixture.ts";
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';import {createHash} from 'node:crypto';import {parse} from 'yaml';
test('V0141 rule and path traceability inventory (projection; not full rule acceptance)',()=>{
 const b=readFileSync('p2/mount/spec/P2.CONTRACT.总纲.yaml');
 assert.equal(createHash('sha256').update(b).digest('hex'),'e5f923dc964068ffa1d42bb2c22a729f284c98678bbb478125fe1b86f5213dbf');
 const c=parse(b.toString('utf8'));const rules=c.contract_invariants.rules;
 assert.equal(Object.keys(rules).length,c.contract_invariants.rule_count);
 for(const [id,rule] of Object.entries(rules) as [string,{rule_id:string;rule_version:string;evidence_required:string[]}][]){assert.equal(id,rule.rule_id);assert.match(rule.rule_version,/^V\d{4}$/);assert.ok(rule.evidence_required.length>0);}
 assert.equal(c.physical_model.exact_paths.length,53);
 for(const path of skeletonPaths(c.physical_model.exact_paths))assert.ok(existsSync(path),path);
});
