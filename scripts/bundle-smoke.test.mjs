import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

const smoke=new URL('./bundle-smoke.mjs',import.meta.url).pathname;
function build(chunks,{manifest=true}={}){
 const dir=mkdtempSync(join(tmpdir(),'hearthwild-smoke-'));
 mkdirSync(join(dir,'static/assets'),{recursive:true});mkdirSync(join(dir,'functions/__server.func'),{recursive:true});
 if(manifest)writeFileSync(join(dir,'functions/__server.func/_tanstack-start-manifest_v-t.mjs'),'export const m={preloads:["/assets/entry.js"],other:"/assets/_tanstack-start-manifest_v-t.js"}');
 for(const [name,text] of Object.entries(chunks))writeFileSync(join(dir,'static/assets',name),text);
 return dir;
}
const run=dir=>spawnSync(process.execPath,[smoke,dir],{encoding:'utf8'});
// Reproduces the 2026-12-03 incident shape: a top-level call into a binding the
// bundle declares later in the same chunk ("Vgt is not a function"/TDZ).
const BROKEN_ORDER='register(()=>1);var register=(f)=>f;export{register};';
const TDZ='registerPicker(1);const registerPicker=(x)=>x;';

test('a clean entry + lazy chunk evaluates and exits 0',()=>{
 const dir=build({'entry.js':'import{a}from"./lazy-1.js";globalThis.__ok=a;','lazy-1.js':'export const a=1;'});
 try{const r=run(dir);assert.equal(r.status,0,r.stdout+r.stderr);}finally{rmSync(dir,{recursive:true,force:true});}
});
test('a top-level call into a not-yet-initialised declaration fails the gate',()=>{
 const dir=build({'entry.js':TDZ});
 try{const r=run(dir);assert.equal(r.status,1);assert.match(r.stderr,/before initialization/);}finally{rmSync(dir,{recursive:true,force:true});}
});
test('a "x is not a function" load crash (var hoisted, assigned later) fails the gate',()=>{
 const dir=build({'entry.js':BROKEN_ORDER});
 try{const r=run(dir);assert.equal(r.status,1);assert.match(r.stderr,/is not a function/);}finally{rmSync(dir,{recursive:true,force:true});}
});
test('a crash only in a lazily imported chunk or a worker chunk is still caught',()=>{
 for(const files of [
  {'entry.js':'const m=()=>import(`./late-1.js`);','late-1.js':TDZ},
  {'entry.js':'new Worker(new URL(`/assets/sim.worker-ab.js`,import.meta.url));','sim.worker-ab.js':TDZ},
 ]){const dir=build(files);try{const r=run(dir);assert.equal(r.status,1,r.stdout);}finally{rmSync(dir,{recursive:true,force:true});}}
});
test('a missing manifest or missing chunk fails closed',()=>{
 let dir=build({'entry.js':''},{manifest:false});
 try{assert.equal(run(dir).status,1);}finally{rmSync(dir,{recursive:true,force:true});}
 dir=build({});
 try{assert.equal(run(dir).status,1);}finally{rmSync(dir,{recursive:true,force:true});}
});
test('play publish is blocked by a failing smoke',()=>{
 const root=mkdtempSync(join(tmpdir(),'hearthwild-gate-'));
 try{
  mkdirSync(join(root,'scripts'),{recursive:true});
  for(const f of ['play.mjs','retain-release-assets.mjs','bundle-smoke.mjs'])writeFileSync(join(root,'scripts',f),spawnSync('cat',[new URL('./'+f,import.meta.url).pathname],{encoding:'utf8'}).stdout);
  const out=join(root,'.vercel/output');mkdirSync(join(out,'functions/__server.func'),{recursive:true});mkdirSync(join(out,'static/assets'),{recursive:true});
  writeFileSync(join(out,'functions/__server.func/index.mjs'),'export default {}');
  writeFileSync(join(out,'functions/__server.func/_tanstack-start-manifest_v-t.mjs'),'"/assets/entry.js"');
  writeFileSync(join(out,'static/assets/entry.js'),TDZ);
  const r=spawnSync(process.execPath,[join(root,'scripts/play.mjs'),'publish'],{encoding:'utf8'});
  assert.notEqual(r.status,0);assert.match(r.stderr,/bundle-smoke failed/);
  assert.equal(spawnSync('ls',[join(root,'.play')],{encoding:'utf8'}).stdout.includes('current'),false);
 }finally{rmSync(root,{recursive:true,force:true});}
});
