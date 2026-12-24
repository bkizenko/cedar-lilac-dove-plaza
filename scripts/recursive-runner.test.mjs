import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,copyFileSync,chmodSync,readFileSync,mkdirSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// Never launch a real agent or modify a real repository.
const runner=fileURLToPath(new URL('../run_loop.sh',import.meta.url));
function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'hw-loop-test-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const repo=join(root,'repo'),bin=join(root,'bin'),calls=join(root,'calls'),probe=join(bin,'probe');
 mkdirSync(repo);mkdirSync(bin);
 const git=(...args)=>execFileSync('git',args,{cwd:repo,stdio:'pipe'});
 git('init','-b','main');git('config','user.name','Runner fixture');git('config','user.email','runner@example.invalid');
 copyFileSync(runner,join(repo,'run_loop.sh'));chmodSync(join(repo,'run_loop.sh'),0o755);
 writeFileSync(join(repo,'TASKS.md'),'- [ ] prove a feature\n');writeFileSync(join(repo,'PROMPT.md'),'Fixture only\n');
 git('add','TASKS.md','PROMPT.md','run_loop.sh');git('commit','-m','Fixture');
 writeFileSync(join(bin,'codex'),'#!/bin/sh\nprintf "%s\\n" "$*" >> "$HW_TEST_CALLS"\nexit "${HW_TEST_EXIT:-0}"\n',{mode:0o755});
 writeFileSync(probe,'#!/bin/sh\nprintf "%s\\n" "$HW_TEST_USAGE"\n',{mode:0o755});
 const run=(mode='--once',vars={})=>spawnSync('bash',['run_loop.sh',mode],{cwd:repo,encoding:'utf8',env:{...process.env,PATH:`${bin}:${process.env.PATH}`,HEARTHWILD_LOCAL_RUNNER_EXCLUSIVE:'1',HEARTHWILD_USAGE_PROBE:'',HW_TEST_CALLS:calls,...vars}});
 return {repo,git,calls,probe,run};
}
test('manual invocation refuses duplicate scheduling without exclusivity, and rejects dirty trees',t=>{
 const f=fixture(t);const no=f.run('--once',{HEARTHWILD_LOCAL_RUNNER_EXCLUSIVE:''});assert.equal(no.status,75);assert.equal(existsSync(f.calls),false);
 writeFileSync(join(f.repo,'unreviewed-save.json'),'untouched');const dirty=f.run();assert.equal(dirty.status,75);assert.equal(readFileSync(join(f.repo,'unreviewed-save.json'),'utf8'),'untouched');assert.equal(existsSync(f.calls),false);
});
test('unmetered once performs exactly one sandboxed invocation; continuous refuses no meter',t=>{
 const f=fixture(t);assert.equal(f.run('--continuous').status,75);assert.equal(existsSync(f.calls),false);
 const once=f.run();assert.equal(once.status,0,once.stderr);const lines=readFileSync(f.calls,'utf8').trim().split('\n');assert.equal(lines.length,1);assert.match(lines[0],/exec --sandbox workspace-write/);assert.doesNotMatch(lines[0],/--yolo/);assert.equal(existsSync(join(f.repo,'.git','hearthwild-run-loop.lock')),false);
});
test('continuous refuses invalid or low reserve, and stops after a no-progress invocation',t=>{
 const f=fixture(t);for(const usage of ['5','0','101','unknown'])assert.equal(f.run('--continuous',{HEARTHWILD_USAGE_PROBE:f.probe,HW_TEST_USAGE:usage}).status,75);
 assert.equal(existsSync(f.calls),false);const r=f.run('--continuous',{HEARTHWILD_USAGE_PROBE:f.probe,HW_TEST_USAGE:'80'});assert.equal(r.status,75);assert.match(r.stderr,/No new milestone/);assert.equal(readFileSync(f.calls,'utf8').trim().split('\n').length,1);
});
test('lock, failed CLI, and invalid completion marker cannot silently restart',t=>{
 const f=fixture(t);const lock=join(f.repo,'.git','hearthwild-run-loop.lock');mkdirSync(lock);assert.equal(f.run().status,75);assert.equal(existsSync(f.calls),false);rmSync(lock,{recursive:true});
 assert.equal(f.run('--once',{HW_TEST_EXIT:'7'}).status,7);assert.equal(existsSync(lock),false);
 writeFileSync(join(f.repo,'.codex_done'),'');const invalid=f.run();assert.equal(invalid.status,65);assert.equal(existsSync(join(f.repo,'.codex_done')),true);
});
