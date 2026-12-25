// What one picture costs the main thread, part by part, in the real page: the drawing commands are counted and thrown away, so what is left is our own code, the page's layout and its painting.
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createPlayServer} from './play-server.mjs';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
const say=o=>console.log('pass '+(typeof o==='string'?o:JSON.stringify(o)));
export async function pictures(cases,{size=1040,seconds=8}={}){
 const root=resolve('.play/speed');
 if(!existsSync(root+'/static/index.html')){execFileSync(process.execPath,['scripts/with-app-env.mjs','./node_modules/.bin/vite','build','--config','vite.local.config.mjs','--minify','false'],{env:{...process.env,HW_LOCAL_RELEASE:'speed',HW_LOCAL_STATIC:'.play/speed/static'},stdio:'pipe',maxBuffer:1<<26});copyFileSync(root+'/static/local-play.html',root+'/static/index.html');}
 const html=readFileSync(root+'/static/index.html','utf8'),server=createPlayServer(root,{fetch:async()=>new Response(html,{headers:{'content-type':'text/html'}})});server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port,exe=process.env.SPEED_CHROME;
 const browser=await chromium.launch({...(exe?{executablePath:exe}:{channel:'chrome'}),args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio','--no-sandbox']});
 try{for(const people of [...new Set(cases.map(c=>c[0]))]){
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});page.setDefaultTimeout(600000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message.slice(0,200)));await page.route('**/__hearthwild_*',r=>r.fulfill({status:204}));
  await page.addInitScript(()=>{const P=WebGL2RenderingContext.prototype,w=window;w.__gl={off:false,draws:0,big:{},up:0};
   const area=gl=>{const v=gl.__vp;return v?v[2]*v[3]:0;},vp=P.viewport;P.viewport=function(x,y,a,b){this.__vp=[x,y,a,b];return vp.call(this,x,y,a,b);};
   for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const f=P[k];P[k]=function(...a){w.__gl.draws++;const n=k.startsWith('drawE')?a[1]:a[2];if(n<=6){const s=area(this);w.__gl.big[s]=(w.__gl.big[s]||0)+1;}if(!w.__gl.off)return f.apply(this,a);};}
   for(const k of Object.getOwnPropertyNames(P)){if(!/^(uniform[1-4M]|uniformMatrix|clear$|clearBuffer|blitFramebuffer|bufferSubData|texSubImage|generateMipmap)/.test(k))continue;const f=P[k];if(typeof f!=='function')continue;P[k]=function(...a){if(!w.__gl.off)return f.apply(this,a);};}
   {const f=P.linkProgram;P.linkProgram=function(p){w.__gl.links=(w.__gl.links||0)+1;(w.__gl.when??=[]).push(Math.round(performance.now()));return f.call(this,p);};const t=P.texSubImage2D;P.texSubImage2D=function(...a){const x=a[8],k=(a[4]|0)+'x'+(a[5]|0);w.__gl.tex??={};const e=w.__gl.tex[k]??=[0,0];e[0]++;e[1]+=x?.byteLength??0;return t.apply(this,a);};}
   const b=P.bufferSubData,d=P.bufferData;P.bufferSubData=function(t,o,x,s,l){w.__gl.up+=l?l*(x.BYTES_PER_ELEMENT??1):(x?.byteLength??0);return l===undefined?(s===undefined?b.call(this,t,o,x):b.call(this,t,o,x,s)):b.call(this,t,o,x,s,l);};P.bufferData=function(t,x,...r){w.__gl.up+=typeof x==='number'?0:(x?.byteLength??0);return d.call(this,t,x,...r);};});
  await page.goto(base+'/?start=1'+(process.env.AWAY?'&world=away':''),{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__engine?.running,null,{timeout:600000});
  const {request}=newWorldArgs(coreStartOptions({...defaultStartOptions('new'),size,seed:42}));
  const made=await page.evaluate(async({request,people})=>{const e=window.__engine;e.setTitleVisible(false);const ok=await e.configureNewWorld(request,false,true,42,true);const g=e.game,home=g.world.camps.find(c=>c.team===0);g.checkVictory=()=>{};
   for(let i=g.popNow(0);i<people;i++){const a=i*2.399963,r=6+Math.sqrt(i)*2.2,u=g.spawnUnit('worker',home.x+Math.cos(a)*r,home.z+Math.sin(a)*r,0);u.y=g.height(u.x,u.z);}
   g.tribe(0).food=people*40;g.tribe(0).foodLots={provisions:people*40};g.setAutoWork(true);
   let n=0;for(let i=0;i<Math.min(60,people/2)&&n<Math.ceil(people/5);i++){const a=i*2.4,r=10+i*1.6,p=g.findPlaceSpot('hut',home.x+Math.cos(a)*r,home.z+Math.sin(a)*r,0);if(!p)continue;const b=g.makeBld('hut',p.x,p.z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);n++;}g.rebuildWalk();
   e.view.dist=55;e.away?.world.touch();return{ok,huts:n,palette:document.documentElement.dataset?.palette??document.body.className.slice(0,80)};},{request,people});
  say({people,made,errors});const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
  await page.evaluate(()=>{const e=window.__engine;e.game.state.paused=false;e.game.state.speed=16;e.view.renderer.setAnimationLoop(t=>e.frame(t));});await page.waitForTimeout(9000);
  for(const [,speed,pan] of cases.filter(c=>c[0]===people)){
   await page.evaluate(speed=>{const e=window.__engine;window.__gl.off=true;e.game.state.paused=!speed;e.game.state.speed=speed||1;},speed);await page.waitForTimeout(3000);
   await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:200});await cdp.send('Profiler.start');
   const r=await page.evaluate(async({frames,pan})=>{const e=window.__engine,v=e.view,rows=[],turn=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=r;c.port2.postMessage(0);});
    v.renderer.setAnimationLoop(null);window.__gl.draws=0;window.__gl.big={};window.__gl.up=0;window.__gl.links=0;window.__gl.tex={};e.profile.reset();const t0=e.game.state.time,home={x:v.look.x,z:v.look.z};let next=performance.now();const from=next;
    for(let i=0;i<frames;i++){while(performance.now()<next)await turn();const a=performance.now();next=Math.max(next+1000/60,a);if(pan){v.look.x=home.x+Math.sin(i/90)*40;v.look.z=home.z+Math.sin(i/140)*30;v.yaw+=.004;}
     e.frame(a);const b=performance.now();rows.push([a,b]);await turn();}
    const wall=performance.now()-from,p=e.profile.report(),n=frames;v.look.x=home.x;v.look.z=home.z;
    return{rows,world:+((e.game.state.time-t0)/wall*1000).toFixed(2),wall,links:window.__gl.links,programs:e.view.renderer.info.programs?.length,tex:Object.fromEntries(Object.entries(window.__gl.tex).map(([k,[c,b]])=>[k,[c,Math.round(b/1024)]]).sort((a,b)=>b[1][1]-a[1][1]).slice(0,6)),draws:Math.round(window.__gl.draws/n),full:Object.fromEntries(Object.entries(window.__gl.big).filter(([k])=>+k>2e5).map(([k,x])=>[k,+(x/n).toFixed(2)])),upKb:Math.round(window.__gl.up/n/1024),stages:Object.fromEntries(Object.entries(p.stages).map(([k,x])=>[k,[+(x.meanMs*x.samples/n).toFixed(2),+x.p95Ms.toFixed(1)]])),pacer:[e.pacer?.stepMs,e.pacer?.restMs].map(x=>x&&+x.toFixed(1)),away:e.awayReport,errorsInWorld:e.game.simulationErrors.slice(0,3),orders:Object.entries(e.game.state.units.reduce((m,u)=>(u.team===0&&(m[u.order]=(m[u.order]||0)+1),m),{})),food:Math.round(e.game.tribe(0).food),units:e.game.state.units.length,blds:e.game.state.buildings.length};},{frames:+(process.env.FRAMES??300),pan:!!pan});
   const {profile:pr}=await cdp.send('Profiler.stop'),origin=(await cdp.send('Performance.getMetrics')).metrics.find(m=>m.name==='NavigationStart').value*1e6,{rows,...rest}=r;
   const cost=rows.map(([a,b])=>b-a),sorted=[...cost].sort((a,b)=>a-b),q=f=>+sorted[Math.floor((sorted.length-1)*f)].toFixed(1);
   say({people,speed,pan:!!pan,frame:{mean:+(cost.reduce((a,b)=>a+b,0)/cost.length).toFixed(1),half:q(.5),p90:q(.9),p99:q(.99),worst:q(1),late:cost.filter(x=>x>14.5).length},between:+((r.wall-cost.reduce((a,b)=>a+b,0))/cost.length).toFixed(1),...rest});
   const nodes=new Map(pr.nodes.map(n=>[n.id,n])),par=new Map();for(const n of pr.nodes)for(const c of n.children||[])par.set(c,n.id);const name=n=>(n.callFrame.functionName||'anon')+':'+n.callFrame.lineNumber,chains=new Map(),chain=id=>{let c=chains.get(id);if(!c){c=[];for(let k=id;k!==undefined;k=par.get(k))c.push(name(nodes.get(k)));chains.set(id,c);}return c;};
   const T=[];let t=pr.startTime;pr.samples.forEach((id,i)=>{t+=pr.timeDeltas[i];T.push([(t-origin)/1000,id,pr.timeDeltas[i]/1000]);});
   const table=(windows,n,self)=>{const m=new Map();let w=0;for(const [t,id,d] of T){while(w<windows.length&&windows[w][1]<t)w++;if(w>=windows.length)break;if(t<windows[w][0])continue;const c=chain(id);for(const k of self?[c[0]]:new Set(c))m.set(k,(m.get(k)||0)+d);}return [...m].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>(v/windows.length).toFixed(2)+' '+k).join(' | ');};
   say('all self '+table(rows,40,true));say('all incl '+table(rows,100));
   const late=rows.filter(([a,b])=>b-a>Math.max(14.5,q(.9)));if(late.length){say('late '+late.length+' self '+table(late,30,true));say('late incl '+table(late,90));}
   await page.evaluate(()=>{const e=window.__engine;e.view.renderer.setAnimationLoop(t=>e.frame(t));});
   await page.evaluate(()=>{window.__gl.off=false;});
  }
  say({people,errors});await page.close();
 }}finally{await browser.close();server.closeAllConnections();server.close();}
}
