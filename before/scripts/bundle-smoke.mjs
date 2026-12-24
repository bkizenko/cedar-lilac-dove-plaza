#!/usr/bin/env node
// Release gate: evaluate the BUILT client bundle the way a browser would and
// fail on any exception thrown while the modules are evaluated.
//
// Why: the 2026-12-03 incident shipped a bundle that crashed at page load
// ("Vgt is not a function"). A module-top-level register*() call ran before
// the Rollup-merged chunk had initialised the declarations it needed. Unit
// tests load src modules in a different order, so they passed. Only the real
// built chunks, evaluated in real chunk order, reproduce that class of bug.
//
// Usage:  node scripts/bundle-smoke.mjs [buildDir]
//   buildDir defaults to .vercel/output (the dir `play publish` copies). A
//   release dir (.play/releases/<stamp>) has the same layout.
//   Layout used: <dir>/static/assets/*.js and
//                <dir>/functions/__server.func/_tanstack-start-manifest_v-*.mjs
// Exit 0 = clean, 1 = a chunk threw (or the layout is unreadable), 2 = usage.
//
// What is evaluated (each group in its own child process, like a browser
// realm): (1) every script/preload in the TanStack manifest plus every lazy
// chunk they import (engine, saveStore, ...), as ES modules in browser order;
// (2) every *.worker-*.js chunk they reference, with worker-scope stubs.
import {spawnSync} from 'node:child_process';
import {existsSync,readdirSync,readFileSync} from 'node:fs';
import {basename,dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const self=fileURLToPath(import.meta.url);
const DYNAMIC=/import\(\s*[`'"]\.\/([\w.@~-]+\.js)[`'"]\s*\)/g;
const WORKER=/\/assets\/([\w.@~-]*\.worker-[\w.@~-]+\.js)/g;

if(process.argv[2]==='--child')await child(process.argv[3],process.argv[4],process.argv.slice(5));
else parent(process.argv.slice(2));

/* ----------------------------------------------------------------- parent */
function parent(args){
 const root=resolve(dirname(self),'..');
 const dir=resolve(args[0]||join(root,'.vercel/output'));
 const assets=join(dir,'static/assets'),fnDir=join(dir,'functions/__server.func');
 const fail=(m)=>{console.error(`bundle-smoke FAILED: ${m}`);process.exit(1);};
 if(!existsSync(assets))fail(`no static/assets under ${dir} (build first, or pass the build/release dir)`);
 const manifests=existsSync(fnDir)?readdirSync(fnDir).filter(f=>/^_tanstack-start-manifest_v-.*\.mjs$/.test(f)):[];
 const localHtml=join(dir,'static/index.html');
 if(!manifests.length&&!existsSync(localHtml))fail(`no client manifest or local HTML in ${dir}; cannot tell which chunks the page loads`);
 const entries=[];
 if(!manifests.length){
  const html=readFileSync(localHtml,'utf8');
  for(const hit of html.matchAll(/<script\b[^>]*\bsrc="\/assets\/([\w.@~-]+\.js)"[^>]*>/g))if(!entries.includes(hit[1]))entries.push(hit[1]);
 }
 for(const m of manifests){
  const text=readFileSync(join(fnDir,m),'utf8');
  for(const hit of text.matchAll(/\/assets\/([\w.@~-]+\.js)/g))if(!hit[1].startsWith('_tanstack-start-manifest')&&!entries.includes(hit[1]))entries.push(hit[1]);
 }
 if(!entries.length)fail('manifest lists no client scripts');
 const run=(mode,files)=>{
  const r=spawnSync(process.execPath,['--experimental-vm-modules','--no-warnings',self,'--child',mode,assets,...files],{encoding:'utf8',timeout:180000,maxBuffer:64*1024*1024,env:{...process.env,NODE_NO_WARNINGS:'1'}});
  const line=(r.stdout||'').trim().split('\n').pop();
  try{return JSON.parse(line);}catch{return {failures:[{chunk:files.join(','),error:`child produced no result (status ${r.status}${r.signal?`, ${r.signal}`:''}): ${(r.stderr||'').slice(-800)}`}],loaded:[],workers:[]};}
 };
 const failures=[];let evaluated=0;
 console.log(`bundle-smoke: ${dir}\n  entries: ${entries.join(', ')}`);
 const main=run('main',entries);
 failures.push(...main.failures);evaluated+=main.loaded.length;
 console.log(`  main realm: ${main.loaded.length} chunk(s) evaluated, ${main.failures.length} failure(s)`);
 for(const w of main.workers){
  const r=run('worker',[w]);
  failures.push(...r.failures);evaluated+=r.loaded.length;
  console.log(`  worker ${w}: ${r.failures.length?'FAILED':'ok'}`);
 }
 if(failures.length){
  console.error(`\nbundle-smoke FAILED: ${failures.length} chunk(s) threw during module evaluation:`);
  for(const f of failures)console.error(`  - ${f.chunk}: ${f.error}`);
  console.error('\nTypical cause: a module-top-level call (e.g. register*()) that needs a declaration the bundler evaluates later. Move the registry into a leaf module with no imports from the game (see practiceBuilderRegistry.ts).');
  process.exit(1);
 }
 console.log(`bundle-smoke OK: ${evaluated} chunk(s) evaluated without a load-time exception.`);
}

/* ------------------------------------------------------------------ child */
async function child(mode,assets,files){
 const {SourceTextModule}=await import('node:vm');
 if(!SourceTextModule){console.log(JSON.stringify({failures:[{chunk:'(harness)',error:'node:vm SourceTextModule missing: run with --experimental-vm-modules'}],loaded:[],workers:[]}));return;}
 installStubs(mode);
 const late=[];
 process.on('uncaughtException',e=>late.push(`uncaught: ${describe(e)}`));
 process.on('unhandledRejection',e=>late.push(`unhandled rejection: ${describe(e)}`));
 const cache=new Map(),sources=new Map(),failures=[],loaded=[];
 const load=(file)=>{
  const path=join(assets,file);
  if(cache.has(path))return cache.get(path);
  if(!existsSync(path))throw new Error(`referenced chunk ${file} is missing from ${assets}`);
  const text=readFileSync(path,'utf8');sources.set(file,text);
  const url=pathToFileURL(path).href;
  const mod=new SourceTextModule(text,{identifier:url,
   initializeImportMeta(meta){meta.url=url;meta.resolve=s=>new URL(s,url).href;},
   importModuleDynamically:async(spec,ref)=>{const m=await resolveSpec(spec,ref.identifier);await link(m);await m.evaluate();return m.namespace;}});
  cache.set(path,mod);return mod;
 };
 const resolveSpec=async(spec,from)=>{
  if(typeof from!=='string')from=from.identifier;
  if(!/^\.\.?\//.test(spec))throw new Error(`unexpected non-relative import "${spec}" in ${basename(from)}: client chunks must be self-contained`);
  return load(basename(new URL(spec,from).pathname));
 };
 const link=async(m)=>{if(m.status==='unlinked')await m.link(resolveSpec);};
 const run=async(file)=>{
  try{const m=load(file);await link(m);await m.evaluate();if(!loaded.includes(file))loaded.push(file);}
  catch(e){failures.push({chunk:file,error:describe(e)});}
 };
 for(const f of files)await run(f);
 // Lazy chunks the entry/route chunks import on demand (engine, saveStore...)
 // run at game start; a crash there is just as fatal, so evaluate them too.
 const done=new Set(files),workers=new Set();
 for(let progress=true;progress;){
  progress=false;
  for(const [file,text] of [...sources]){
   for(const hit of text.matchAll(DYNAMIC))if(!done.has(hit[1])){done.add(hit[1]);progress=true;await run(hit[1]);}
   if(mode==='main')for(const hit of text.matchAll(WORKER))workers.add(hit[1]);
  }
 }
 // Let microtasks/timers queued by module bodies surface late exceptions.
 await new Promise(r=>setTimeout(r,400));
 // hydrateRoot() runs at entry load and cannot hydrate stub DOM: harness noise,
 // not a bundle-order bug.
 for(const l of late.filter(l=>!/hydrateRoot/.test(l)))failures.push({chunk:'(after evaluation)',error:l});
 console.log(JSON.stringify({failures,loaded,workers:[...workers]}));
 process.exit(0);
}
function describe(e){return e&&e.stack?String(e.stack).split('\n').slice(0,4).join(' | '):String(e);}

/* ------------------------------------------------- browser/worker stubs */
// A callable, constructible, endlessly-chainable inert object. Used for DOM
// pieces the game touches at module scope (document.createElement, canvas 2d
// contexts...). It never throws, so only genuine bundle-order bugs fail.
function inert(){
 const f=function(){};
 const p=new Proxy(f,{
  get(_,k){if(k===Symbol.toPrimitive)return()=>'';if(k==='then')return undefined;if(k===Symbol.iterator)return function*(){};if(k==='length')return 0;return p;},
  set(){return true;},apply(){return p;},construct(){return p;},has(){return true;},
 });
 return p;
}
function installStubs(mode){
 const g=globalThis,define=(k,v)=>{if(!(k in g)||g[k]===undefined)Object.defineProperty(g,k,{value:v,writable:true,configurable:true});};
 const store=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>void m.set(k,String(v)),removeItem:k=>void m.delete(k),clear:()=>m.clear(),key:i=>[...m.keys()][i]??null,get length(){return m.size;}};};
 const listener={addEventListener(){},removeEventListener(){},dispatchEvent(){return true;}};
 class Observer{observe(){}unobserve(){}disconnect(){}takeRecords(){return[];}}
 class StubWorker{constructor(){}postMessage(){}terminate(){}addEventListener(){}removeEventListener(){}}
 for(const k of ['ResizeObserver','IntersectionObserver','MutationObserver','PerformanceObserver'])define(k,Observer);
 define('requestAnimationFrame',()=>0);define('cancelAnimationFrame',()=>{});
 define('requestIdleCallback',()=>0);define('cancelIdleCallback',()=>{});
 define('Worker',StubWorker);define('SharedWorker',StubWorker);
 define('postMessage',()=>{});define('importScripts',()=>{});
 define('self',g);define('window',g);define('globalThis',g);define('top',g);define('parent',g);
 if(mode==='main'){
  const doc=Object.assign(inert(),{});
  define('document',doc);
  define('localStorage',store());define('sessionStorage',store());
  define('matchMedia',()=>({matches:false,media:'',...listener,addListener(){},removeListener(){}}));
  define('getComputedStyle',()=>inert());
  define('devicePixelRatio',1);define('innerWidth',1280);define('innerHeight',800);define('screen',{width:1280,height:800});
  define('location',new URL('http://127.0.0.1:8086/'));
  define('history',{pushState(){},replaceState(){},back(){},forward(){},go(){},state:null,length:1,scrollRestoration:'manual'});
  define('scrollTo',()=>{});define('open',()=>null);define('alert',()=>{});define('confirm',()=>false);
  for(const k of ['addEventListener','removeEventListener','dispatchEvent'])Object.defineProperty(g,k,{value:listener[k],writable:true,configurable:true});
  for(const k of ['HTMLElement','HTMLCanvasElement','HTMLImageElement','HTMLVideoElement','HTMLAudioElement','Element','Node','Event','CustomEvent','KeyboardEvent','MouseEvent','PointerEvent','Image','Audio','AudioContext','webkitAudioContext','CanvasRenderingContext2D','WebGLRenderingContext','WebGL2RenderingContext','SVGElement','ShadowRoot','DocumentFragment','Touch','TouchEvent','WheelEvent'])define(k,class{constructor(){return inert();}static[Symbol.hasInstance](){return false;}});
  define('IDBKeyRange',class{});
 }
 // navigator exists in Node >=21 (read-only getters): add only what is absent.
 const nav=g.navigator||{};
 for(const [k,v] of Object.entries({userAgent:'bundle-smoke',language:'en-US',languages:['en-US'],platform:'linux',hardwareConcurrency:4,onLine:true,maxTouchPoints:0,serviceWorker:inert(),storage:{persist:async()=>true,estimate:async()=>({usage:0,quota:1e9})},locks:{request:async(_,f)=>f&&f()},clipboard:inert(),mediaDevices:inert(),getGamepads:()=>[]}))
  if(!(k in nav))try{Object.defineProperty(nav,k,{value:v,configurable:true});}catch{}
 if(!g.navigator)define('navigator',nav);
 define('indexedDB',inert());
 define('caches',inert());
 define('OffscreenCanvas',class{constructor(){return inert();}});
 define('createImageBitmap',async()=>inert());
}
