import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync,statSync,existsSync} from 'node:fs';
import {join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
const repo=fileURLToPath(new URL('..',import.meta.url));
const {noopServices,getPlatformServices,completeServices,SERVICE_METHODS}=await import('../desktop/steam/index.mjs');

test('no app id gives the no-op services and every method is safe',async()=>{
 const s=await getPlatformServices({});
 assert.equal(s,noopServices);assert.equal(s.kind,'none');assert.equal(s.available(),false);
 assert.equal(await s.unlockAchievement('X'),false);assert.equal(await s.hasAchievement('X'),false);
 assert.equal(s.setRichPresence('status','x'),false);await s.clearRichPresence();
 assert.equal(await s.writeCloudFile('a','b'),false);assert.equal(await s.readCloudFile('a'),null);
 assert.deepEqual(await s.listCloudFiles(),[]);assert.equal(s.playerName(),null);s.shutdown();
});
test('a Steam package that fails to load falls back to no-op instead of throwing',async()=>{
 const s=await getPlatformServices({appId:480,load:async()=>{throw new Error('Cannot find package');}});
 assert.equal(s,noopServices);
});
test('a partial adapter is completed with no-op methods',()=>{
 const s=completeServices({kind:'steam',available:()=>true},noopServices);
 for(const m of SERVICE_METHODS)assert.equal(typeof s[m],'function',m);
 assert.equal(s.available(),true);
});
test('the web build never imports desktop/',()=>{
 const hits=[];
 const walk=d=>{for(const n of readdirSync(d)){if(n==='node_modules'||n.startsWith('.'))continue;const p=join(d,n),st=statSync(p);if(st.isDirectory())walk(p);else if(/\.(ts|tsx|js|jsx|mjs|cjs|json)$/.test(n)&&!n.endsWith('.gen.ts')){
  const t=readFileSync(p,'utf8');if(/(from\s*|import\s*\(\s*|require\s*\(\s*|import\s+)['"][^'"]*(\.\.\/)*(\/|^)desktop\//.test(t)||/['"]@\/desktop|['"]desktop\//.test(t))hits.push(relative(repo,p));}}};
 for(const d of ['src','server'])if(existsSync(join(repo,d)))walk(join(repo,d));
 const vite=readFileSync(join(repo,'vite.config.ts'),'utf8');if(/desktop\//.test(vite))hits.push('vite.config.ts');
 assert.deepEqual(hits,[]);
});
test('tsconfig does not include desktop/',()=>{
 const t=readFileSync(join(repo,'tsconfig.json'),'utf8');assert.ok(!/desktop/.test(t));
});
