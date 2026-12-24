// What the renderer submits on explored and unexplored land, from the real page in headless Chrome (software GL: counts are exact, milliseconds are not a Mac's).
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createPlayServer} from './play-server.mjs';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
const say=o=>console.log('pass '+(typeof o==='string'?o:JSON.stringify(o)));
export async function sceneMeasure(sizes,{people=90,profile=true,frames=6}={}){
 const root=resolve('.play/speed');
 if(!existsSync(root+'/static/index.html')){execFileSync(process.execPath,['scripts/with-app-env.mjs','./node_modules/.bin/vite','build','--config','vite.local.config.mjs','--minify','false'],{env:{...process.env,HW_LOCAL_RELEASE:'speed',HW_LOCAL_STATIC:'.play/speed/static'},stdio:'pipe',maxBuffer:1<<26});copyFileSync(root+'/static/local-play.html',root+'/static/index.html');}
 const html=readFileSync(root+'/static/index.html','utf8'),server=createPlayServer(root,{fetch:async()=>new Response(html,{headers:{'content-type':'text/html'}})});server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port,exe=process.env.SPEED_CHROME;
 const browser=await chromium.launch({...(exe?{executablePath:exe}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio','--js-flags=--expose-gc','--enable-precise-memory-info','--no-sandbox']});
 try{for(const size of sizes){
  const page=await browser.newPage({viewport:{width:800,height:450}});page.setDefaultTimeout(600000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message.slice(0,200)));
  await page.route('**/__hearthwild_live_report',r=>r.fulfill({status:204}));
  // every byte handed to the graphics card, by target
  await page.addInitScript(()=>{window.__up={array:0,element:0,tex:0};const P=WebGL2RenderingContext.prototype,b=P.bufferData,s=P.bufferSubData,t=P.texSubImage2D,ti=P.texImage2D;
   const size=(a)=>typeof a==='number'?a:(a?.byteLength??0);
   P.bufferData=function(target,d,...r){window.__up[target===this.ELEMENT_ARRAY_BUFFER?'element':'array']+=size(d);return b.call(this,target,d,...r);};
   P.bufferSubData=function(target,o,d,so,len){window.__up[target===this.ELEMENT_ARRAY_BUFFER?'element':'array']+=len?len*(d.BYTES_PER_ELEMENT??1):size(d);return len===undefined?(so===undefined?s.call(this,target,o,d):s.call(this,target,o,d,so)):s.call(this,target,o,d,so,len);};
   P.texSubImage2D=function(...a){const d=a[8];window.__up.tex+=d?.byteLength??0;return t.apply(this,a);};P.texImage2D=function(...a){const d=a[8];window.__up.tex+=d?.byteLength??0;return ti.apply(this,a);};});
  await page.goto(base+'/?start=1',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__engine?.running,null,{timeout:600000});
  const {request}=newWorldArgs(coreStartOptions({...defaultStartOptions('new'),size,seed:42}));
  const made=await page.evaluate(async({request,people})=>{const e=window.__engine;e.setTitleVisible(false);window.__up={array:0,element:0,tex:0};const t=performance.now();
   const ok=await e.configureNewWorld(request,false,true,42,true);const g=e.game,home=g.world.camps.find(c=>c.team===0);g.checkVictory=()=>{};
   for(let i=g.popNow(0);i<people;i++){const a=i*2.399963,r=6+Math.sqrt(i)*2.2,u=g.spawnUnit('worker',home.x+Math.cos(a)*r,home.z+Math.sin(a)*r,0);u.y=g.height(u.x,u.z);}
   g.tribe(0).food=people*40;g.tribe(0).foodLots={provisions:people*40};g.setAutoWork(true);e.gfx?.hold?.();return {ok,issue:e.newWorldIssue,ms:Math.round(performance.now()-t),size:g.world.size};},{request,people});
  const cdp=await page.context().newCDPSession(page);
  // the frame loop is driven by hand, so every case draws the same number of frames of the same moment
  const still=async(label,setup)=>{const r=await page.evaluate(async({frames,setup})=>{const e=window.__engine,v=e.view,g=e.game;v.renderer.setAnimationLoop(null);g.state.paused=true;
    if(setup.reveal!==undefined&&!!g.revealMap!==setup.reveal){g.revealMap=setup.reveal;g.updateVision(0);}
    v.dist=setup.dist;if(setup.pitch!==undefined)v.pitch=setup.pitch;const home=g.campOf(0);v.look.set(home.x,g.height(home.x,home.z)+.55,home.z);v.updateCamera(0);
    const go=()=>{v.updateCamera(0);v.sync(g,1/30);v.render(false);};for(let i=0;i<5;i++){go();await new Promise(r=>setTimeout(r,220));}
    let sync=0,draw=0;const calls=[];for(let i=0;i<frames;i++){const a=performance.now();v.updateCamera(0);v.sync(g,1/30);const b=performance.now();v.render(false);v.renderer.getContext().getError();const c=performance.now();sync+=b-a;draw+=c-b;await new Promise(r=>setTimeout(r,0));}
    const m=v.latestRenderMetrics,rep=v.renderReport();let geo=0,shadow=0;const seen=new Set();v.scene.traverse(o=>{if(!o.geometry)return;for(const a of [...Object.values(o.geometry.attributes),o.geometry.index,o.instanceMatrix,o.instanceColor])if(a?.array&&!seen.has(a.array)){seen.add(a.array);geo+=a.array.byteLength;}if(o.castShadow&&o.visible)shadow++;});
    const mist=v.fowMesh,tri=x=>{if(!x)return 0;const c=x.geometry.drawRange.count;return Math.round((Number.isFinite(c)?c:(x.geometry.index?.count??0))/3);};
    return {calls:m.calls,tris:m.triangles,ground:rep.groundDrawn,groundOf:rep.groundTotal,mistTris:tri(mist)+mist.children.filter(c=>c.visible).reduce((s,c)=>s+tri(c),0),syncMs:+(sync/frames).toFixed(2),drawMs:+(draw/frames).toFixed(1),geoMb:+(geo/1048576).toFixed(1),uploadMb:Object.fromEntries(Object.entries(window.__up).map(([k,x])=>[k,+(x/1048576).toFixed(1)])),geometries:m.geometries,textures:m.textures,heapMb:Math.round((performance.memory?.usedJSHeapSize??0)/1048576),seen:+(g.vision.reduce((s,x)=>s+(x>0),0)/g.vision.length).toFixed(3),trees:g.state.trees.length};},{frames,setup});
   say({size,case:label,...r});};
  say({size,made,errors});
  for(const [label,setup] of [['new near',{dist:45,reveal:false}],['new far',{dist:220,reveal:false}],['all seen near',{dist:45,reveal:true}],['all seen far',{dist:220,reveal:true}]])await still(label,setup);
  if(profile){ // scene work only, 16x, nothing drawn: what the main thread pays beside the simulation
   await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:300});
   await page.evaluate(()=>{const e=window.__engine;e.view.renderer.setAnimationLoop(null);e.game.revealMap=false;e.game.updateVision(0);e.game.state.paused=false;e.game.state.speed=16;e.view.dist=60;for(let i=0;i<40;i++){e.game.step(1/30);}});
   await cdp.send('Profiler.start');
   const sy=await page.evaluate(async()=>{const e=window.__engine,v=e.view,g=e.game;let sync=0,worst=0,up=0,n=240,sim=0,hud=0;v.render(false);const before={...window.__up};
    for(let i=0;i<n;i++){const s0=performance.now();if(i%2===0)g.step(1/30);const a=performance.now();v.updateCamera(0);v.sync(g,1/60);const b=performance.now();sync+=b-a;sim+=a-s0;worst=Math.max(worst,b-a);if(i%12===0){const h=performance.now();e.pushHud();hud+=performance.now()-h;}while(performance.now()-s0<16)await new Promise(r=>setTimeout(r,1));}
    return {frames:n,syncMs:+(sync/n).toFixed(2),worstSyncMs:+worst.toFixed(1),simMsPerStep:+(sim/n*2).toFixed(1),hudMsPerPush:+(hud/(n/12)).toFixed(2)};});
   const {profile:sp}=await cdp.send('Profiler.stop');say({size,case:'scene work',...sy});
   {const nodes=new Map(sp.nodes.map(n=>[n.id,n])),name=n=>(n.callFrame.functionName||'anon')+':'+n.callFrame.lineNumber,self=new Map(),incl=new Map();
   const walk=(n,seen,on)=>{const k=name(n),inside=on||n.callFrame.functionName==='sync'&&seen.size<9,own=inside?n.hitCount||0:0;self.set(k,(self.get(k)||0)+own);const nx=new Set(seen).add(k);let t=own;for(const c of n.children||[])t+=walk(nodes.get(c),nx,inside);if(!seen.has(k)&&t)incl.set(k,(incl.get(k)||0)+t);return t;};
   const total=walk(sp.nodes[0],new Set(),false)||1,top=(m,n)=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>(sy.syncMs*v/total).toFixed(3)+' '+k).join(' | ');say('self '+top(self,45));say('incl '+top(incl,70));}
   // the live loop at 16x
   await page.evaluate(()=>{const e=window.__engine;e.game.revealMap=false;e.game.updateVision(0);e.view.dist=60;e.game.state.paused=false;e.game.state.speed=16;e.last=performance.now();e.view.renderer.setAnimationLoop(t=>e.frame(t));});
   await page.waitForTimeout(6000);await page.evaluate(()=>window.__engine.profile.reset());await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:400});await cdp.send('Profiler.start');
   await page.waitForTimeout(15000);const {profile:pr}=await cdp.send('Profiler.stop');const rep=await page.evaluate(()=>{const r=window.__engine.profile.report();return {drawn:r.drawn,stages:Object.fromEntries(Object.entries(r.stages).map(([k,v])=>[k,[v.samples,+v.meanMs.toFixed(2),+v.p95Ms.toFixed(1)]])),fps:+r.frames.fps.toFixed(1),steps:r.scheduling,heap:r.heap};});
   say({size,case:'live 16x',...rep});
   const nodes=new Map(pr.nodes.map(n=>[n.id,n])),name=n=>(n.callFrame.functionName||'anon')+':'+(n.callFrame.url.split('/').at(-1)||'rt').slice(0,14)+':'+n.callFrame.lineNumber+':'+n.callFrame.columnNumber,self=new Map(),incl=new Map();
   const walk=(n,seen)=>{const k=name(n),own=n.hitCount||0;self.set(k,(self.get(k)||0)+own);const nx=new Set(seen).add(k);let t=own;for(const c of n.children||[])t+=walk(nodes.get(c),nx);if(!seen.has(k))incl.set(k,(incl.get(k)||0)+t);return t;};
   const total=walk(pr.nodes[0],new Set()),top=(m,n)=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>(100*v/total).toFixed(1)+'% '+k).join(' | ');say('self '+top(self,40));say('incl '+top(incl,70));
  }
  say({size,errors});await page.close();
 }}finally{await browser.close();server.closeAllConnections();server.close();}
}
