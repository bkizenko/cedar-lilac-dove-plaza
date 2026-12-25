// Run with a built play release in an isolated checkout, e.g.
// node bench.mjs .play/current ./measurements human:50 rig:50 human:200 rig:200
import {chromium} from 'playwright';
import {realpathSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const [release,out,...cases]=process.argv.slice(2);
const root=realpathSync(release);
const {createPlayServer}=await import(pathToFileURL(join(process.cwd(),'scripts/play-server.mjs')));
const server=createPlayServer(root,(await import(pathToFileURL(join(root,'functions/__server.func/index.mjs')))).default);
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const origin='http://127.0.0.1:'+server.address().port;
mkdirSync(out,{recursive:true});
async function measure(page,phase,seconds){
 return page.evaluate(async ({phase,seconds})=>{
  const e=window.__engine,v=e.view,gl=v.renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info');
  const raw=e.frame,render=v.render,frames=[],gpu=[],pending=[],draws=[];
  let disjoint=0,active=true;
  function poll(){
   if(!ext)return;
   if(gl.getParameter(ext.GPU_DISJOINT_EXT)){disjoint++;for(const q of pending)gl.deleteQuery(q);pending.length=0;return;}
   while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
    const q=pending.shift();gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);
   }
  }
  v.render=function(...args){
   if(!active)return render.apply(this,args);
   const q=ext?gl.createQuery():null;
   if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
   const t=performance.now();
   try{return render.apply(this,args);}
   finally{
    draws.push(performance.now()-t);
    if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(q);}
   }
  };
  const camera=()=>[v.look.x,v.look.y,v.look.z,v.dist,v.pitch,v.yaw];
  const initial=camera(),begin=e.game.state.time,t0=performance.now();
  e.frame=function(...args){
   poll();const t=performance.now();raw.apply(this,args);
   frames.push({at:t,ms:performance.now()-t});
  };
  const summary=a=>{
   if(!a.length)return null;
   const sorted=a.slice().sort((a,b)=>a-b);
   return {n:a.length,mean:a.reduce((a,b)=>a+b,0)/a.length,median:sorted[Math.floor(a.length/2)],p95:sorted[Math.ceil(.95*a.length)-1]};
  };
  try{
   await new Promise(ok=>setTimeout(ok,seconds*1000));
   active=false;e.frame=raw;v.render=render;
   const elapsed=(performance.now()-t0)/1000;
   const result={phase,elapsed,drawnFps:draws.length/elapsed,mainMs:summary(frames.map(f=>f.ms)),submitMs:summary(draws),
    gapsMs:summary(frames.slice(1).map((f,i)=>f.at-frames[i].at)),initial,final:camera(),simSeconds:e.game.state.time-begin,
    renderer:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'unknown',timer:!!ext,
    graphics:v.quality,report:v.renderReport(),people:v.people?.set,stats:v.people?.layer?.stats,
    alive:[0,1].map(t=>e.game.state.units.filter(u=>u.hp>0&&u.team===t).length),simErrors:e.game.simulationErrors.length};
   for(let i=0;i<50&&pending.length;i++){await new Promise(ok=>requestAnimationFrame(ok));poll();}
   return {...result,gpuMs:summary(gpu),disjoint};
  }finally{e.frame=raw;v.render=render;for(const q of pending)gl.deleteQuery(q);}
 },{phase,seconds});
}
async function check(mode,n){
 const tag=mode+'-'+n;
 const browser=await chromium.launch({channel:'chrome',args:['--disable-sync','--disable-background-networking','--mute-audio','--enable-webgl-developer-extensions']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'}),errors=[],warnings=[];
  page.setDefaultTimeout(45000);
  page.on('requestfailed',r=>console.log('failed',r.resourceType(),new URL(r.url()).origin===origin?'local':'external'));
  page.on('pageerror',e=>errors.push(e.message.slice(0,150)));
  page.on('console',m=>{if(m.type()==='error')warnings.push(m.text().slice(0,165));});
  await page.route('**/*',r=>new URL(r.request().url()).origin!==origin?r.abort():r.request().method()==='GET'?r.continue():r.fulfill({status:204}));
  await page.goto(origin+'/?sandbox=battle'+(mode==='rig'?'&people=rig&animals=rig':''),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__engine?.game.fieldOnly&&window.__engine.running&&document.querySelector('.hw-battle-open'));
  await page.locator('.hw-battle-open').click();
  for(const side of ['own','foe']){
   const inputs=page.locator('fieldset.'+side+' input[type=number]');
   const values=await inputs.evaluateAll(list=>list.map(i=>+i.value));
   for(const [old,count] of [[24,26],[14,14],[10,10]]){
    const i=values.indexOf(old);assert.ok(i>=0);
    if(old!==count*n/50)await inputs.nth(i).fill(String(count*n/50));
   }
  }
  await page.getByRole('button',{name:'Start again',exact:true}).click();
  if(await page.locator('.hw-battle-open').getAttribute('aria-expanded')==='true')await page.locator('.hw-battle-open').click();
  const setup=await page.evaluate(()=>{
   const e=window.__engine,v=e.view,g=e.game;
   v.look.set(-75,g.height(-75,48)+.5,48);v.dist=138;v.pitch=.86;v.yaw=0;
   return {teams:[0,1].map(team=>g.state.units.filter(u=>u.team===team).length),speed:g.state.speed,mode:v.people.set};
  });
  console.log(tag,setup);
  assert.deepEqual(setup.teams,[n,n]);assert.equal(setup.speed,1);
  await page.mouse.move(650,295);await page.waitForTimeout(5500);
  const result={mode,n,setup,version:browser.version(),errors,warnings};
  for(const phase of ['ready','fight']){
   if(phase==='fight'){
    const dialog=page.locator('.hw-critical-sheet');
    result.notice=await dialog.isVisible()?await dialog.getAttribute('data-critical-kind'):null;
    if(result.notice){
     console.log('dismiss',result.notice);
     await dialog.getByRole('button',{name:'Dismiss',exact:true}).click();
     await dialog.waitFor({state:'hidden'});
    }
    await page.getByRole('button',{name:'Attack',exact:true}).click();
    await page.waitForFunction(()=>window.__engine.game.state.units.some(u=>u.hp<u.maxHp),null,{timeout:60000});
   }
   const data=result[phase]=await measure(page,phase,phase==='fight'?10:6);
   console.log(tag,phase,data.drawnFps,data.mainMs?.mean,data.gpuMs?.mean,data.people,data.stats?.people,data.graphics,data.report.renderScale,errors,warnings.slice(0,2));
   writeFileSync(join(out,tag+'.json'),JSON.stringify(result,null,2)+'\n');
   assert.ok(data.drawnFps>0&&data.mainMs&&data.simSeconds>0&&!data.simErrors);
   assert.deepEqual(data.initial,data.final);
  }
  if(n===50&&mode==='human'){
   await page.evaluate(()=>{
    const e=window.__engine,v=e.view,g=e.game;
    const fighters=g.state.units.filter(u=>u.hp>0&&u.range<8);
    const density=u=>fighters.filter(b=>u.team!==b.team&&Math.hypot(u.x-b.x,u.z-b.z)<5).length;
    const u=fighters.sort((a,b)=>density(b)-density(a))[0];
    v.look.set(u.x,g.height(u.x,u.z)+1.15,u.z);v.dist=12;v.pitch=.37;v.yaw=.58;
   });
   await page.waitForTimeout(600);await page.screenshot({path:join(out,'close.png')});
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}
try{
 for(const spec of cases){
  const [mode,count]=spec.split(':');
  try{await check(mode,Number(count));}catch(e){console.error(spec,e);process.exitCode=1;}
 }
}finally{server.closeAllConnections();server.close();}
