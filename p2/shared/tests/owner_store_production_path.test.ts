import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root=new URL("../../../",import.meta.url);
const cwd=decodeURIComponent(root.pathname);

function walk(path:string):string[]{
  return readdirSync(path,{withFileTypes:true}).flatMap(entry=>{
    const next=join(path,entry.name);
    return entry.isDirectory()?walk(next):[next];
  });
}

test("production P2 persistence excludes legacy local and SQLite-backed paths",()=>{
  for(const name of ["owner_local_p2_persistence.ts","owner_local_p2_postgres_persistence.ts"]){
    assert.equal(existsSync(join(cwd,"p2/shared/code",name)),false);
    assert.equal(existsSync(join(cwd,"p2/shared/tests",name)),true);
  }
  for(const file of ["p0","p1","p2","p3","p4"].flatMap(root=>walk(join(cwd,root))).filter(f=>!f.includes("/tests/")).filter(f=>/\.(ts|js|mjs|cjs)$/.test(f))){
    const body=readFileSync(file,"utf8");
    assert.doesNotMatch(body,/["'](?:node:sqlite|[^"']*owner_local_p2_(?:postgres_)?persistence\.ts|[^"']*p2\/shared\/tests\/[^"']*)["']/,"legacy production import: "+file);
  }
  const store=readFileSync(join(cwd,"p2/shared/code/owner_store.ts"),"utf8");
  assert.match(store,/withPhysicalPostgresCredentials/);
  assert.match(store,/sql\.begin\(/);
});
