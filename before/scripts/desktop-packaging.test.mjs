import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,readdirSync,statSync,writeFileSync,mkdtempSync} from 'node:fs';
import {join,relative} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
const repo=fileURLToPath(new URL('..',import.meta.url));
const desk=join(repo,'desktop');
const require=createRequire(import.meta.url);
const product=JSON.parse(readFileSync(join(desk,'product.json'),'utf8'));
const builder=require('../desktop/electron-builder.config.cjs');
const read=f=>readFileSync(join(desk,f),'utf8');

test('product.json has every field the wrapper and builder need',()=>{
 for(const k of ['name','appId','version','copyright','executableName','dataFolder'])assert.ok(typeof product[k]==='string'&&product[k].length>0,k);
 assert.match(product.appId,/^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+$/i,'reverse-DNS appId');
 assert.match(product.version,/^\d+\.\d+\.\d+$/);
 assert.ok(Array.isArray(product.legacyDataFolders));
 assert.ok(Number.isInteger(product.local.port)&&product.local.port>1024&&product.local.port<65536);
 assert.equal(product.local.host,'127.0.0.1');
 assert.ok(product.steamAppId===null||Number.isInteger(product.steamAppId));
 assert.ok(product.game.autosaveEvent&&product.game.saveKey);
});
test('brand.mjs reads product.json instead of repeating it',async()=>{
 const b=await import('../desktop/brand.mjs');
 assert.equal(b.APP_NAME,product.name);assert.equal(b.DATA_FOLDER,product.dataFolder);
 assert.equal(b.LOCAL_PORT,product.local.port);assert.equal(b.STEAM_APP_ID,product.steamAppId);
 assert.match(read('brand.mjs'),/product\.json/);
});
test('the product name is not hardcoded anywhere in desktop/ except product.json',()=>{
 const hits=[];
 const walk=d=>{for(const n of readdirSync(d)){if(n==='node_modules'||n==='game'||n==='dist')continue;const p=join(d,n);if(statSync(p).isDirectory())walk(p);else if(n!=='product.json'&&/hearthwild/i.test(readFileSync(p,'utf8')))hits.push(relative(repo,p));}};
 walk(desk);assert.deepEqual(hits,[]);
});
test('electron-builder config takes name, appId, version and copyright from product.json',()=>{
 assert.equal(builder.appId,product.appId);assert.equal(builder.productName,product.name);
 assert.equal(builder.copyright,product.copyright);assert.equal(builder.extraMetadata.version,product.version);
 assert.equal(builder.executableName,product.executableName);
});
test('electron-builder targets: windows nsis+portable+dir, mac dir, linux dir',()=>{
 const names=(o)=>o.target.map(t=>typeof t==='string'?t:t.target);
 assert.deepEqual(names(builder.win).sort(),['dir','nsis','portable']);
 assert.deepEqual(names(builder.mac),['dir']);assert.deepEqual(names(builder.linux),['dir']);
 assert.ok(builder.mac.target[0].arch.includes('universal'));
});
test('electron-builder ships the files main needs and the staged game',()=>{
 for(const f of ['main.mjs','preload.cjs','brand.mjs','product.json','lib/**','steam/**'])assert.ok(builder.files.includes(f),f);
 assert.deepEqual(builder.extraResources.map(r=>[r.from,r.to]),[['game','game']]);
 assert.equal(builder.asar,true);
});
test('desktop/package.json keeps electron deps out of the root project',()=>{
 const d=JSON.parse(read('package.json')),root=JSON.parse(readFileSync(join(repo,'package.json'),'utf8'));
 assert.equal(d.main,'main.mjs');assert.ok(d.devDependencies.electron&&d.devDependencies['electron-builder']);
 for(const k of ['electron','electron-builder','steamworks.js'])for(const s of ['dependencies','devDependencies','optionalDependencies'])assert.ok(!(root[s]||{})[k],`root ${s}.${k}`);
 for(const v of Object.values({...d.devDependencies,...d.optionalDependencies}))assert.match(v,/^\d+\.\d+\.\d+$/,'pinned');
});
test('main process is locked down',()=>{
 const m=read('main.mjs');
 assert.ok(!/nodeIntegration\s*:\s*true/.test(m));assert.match(m,/nodeIntegration:\s*false/);
 assert.match(m,/contextIsolation:\s*true/);assert.match(m,/sandbox:\s*true/);
 assert.match(m,/requestSingleInstanceLock/);assert.match(m,/F11/);assert.match(m,/setApplicationMenu\(null\)/);
 assert.match(m,/preload\.cjs/);assert.ok(!/enableRemoteModule|webSecurity\s*:\s*false/.test(m));
 assert.match(read('preload.cjs'),/contextBridge\.exposeInMainWorld/);
});
test('steamworks.js is only ever loaded lazily inside try/catch',()=>{
 const hits=[];
 const walk=d=>{for(const n of readdirSync(d)){if(n==='node_modules'||n==='game'||n==='dist')continue;const p=join(d,n);if(statSync(p).isDirectory())walk(p);else if(/\.(mjs|cjs)$/.test(n)&&/^\s*(import[^('"]*from|import)\s*['"]steamworks\.js|^\s*(const|let|var)[^=]*=\s*require\(\s*['"]steamworks\.js/m.test(readFileSync(p,'utf8')))hits.push(relative(repo,p));}};
 walk(desk);assert.deepEqual(hits,[]);
 const a=read('steam/steamworks-adapter.mjs');assert.match(a,/load\('steamworks\.js'\)/);assert.match(a,/catch/);
});
test('starter achievements: ten, unique, and each tied to a token that exists in src/game',async()=>{
 const {ACHIEVEMENT_LIST,ACHIEVEMENTS}=await import('../desktop/steam/index.mjs');
 assert.equal(ACHIEVEMENT_LIST.length,10);
 for(const f of ['key','apiName'])assert.equal(new Set(ACHIEVEMENT_LIST.map(a=>a[f])).size,10,f);
 assert.equal(Object.keys(ACHIEVEMENTS).length,10);
 for(const a of ACHIEVEMENT_LIST){
  assert.match(a.apiName,/^ACH_[A-Z0-9_]+$/);assert.ok(a.title&&a.description,a.key);
  const src=readFileSync(join(repo,'src/game',a.fact.file),'utf8');
  assert.ok(src.includes(a.fact.token),`${a.key}: ${a.fact.token} missing from src/game/${a.fact.file}`);
 }
});
test('window state: corrupt file gives defaults, off-screen bounds are rejected, writes round-trip',async()=>{
 const {readWindowState,boundsVisible,writeWindowState}=await import('../desktop/lib/window-state.mjs');
 const dir=mkdtempSync(join(tmpdir(),'ws-')),f=join(dir,'s.json'),def={width:1600,height:900};
 assert.deepEqual(readWindowState(join(dir,'none.json'),def),def);
 writeFileSync(f,'{not json');assert.deepEqual(readWindowState(f,def),def);
 writeFileSync(f,JSON.stringify({width:10,height:10}));assert.deepEqual(readWindowState(f,def),def);
 writeWindowState(f,{x:5,y:6,width:1200,height:700,maximized:true});
 assert.deepEqual(readWindowState(f,def),{x:5,y:6,width:1200,height:700,maximized:true});
 const screens=[{x:0,y:0,width:1920,height:1080}];
 assert.equal(boundsVisible({x:100,y:100,width:800,height:600},screens),true);
 assert.equal(boundsVisible({x:3000,y:100,width:800,height:600},screens),false);
 assert.equal(boundsVisible({width:800,height:600},screens),true);
});
