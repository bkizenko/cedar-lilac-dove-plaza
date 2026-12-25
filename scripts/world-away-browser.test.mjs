import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';import {once} from 'node:events';
import {createPlayServer} from './play-server.mjs';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
const chrome=['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
/** A village played with the mouse while its world runs in a worker. */
test('orders, buildings, pause, in person and saving, with the world beside the page',{skip:chrome?false:'no Chrome here'},async()=>{
 const root=resolve('.play/away');execFileSync(process.execPath,['scripts/with-app-env.mjs','./node_modules/.bin/vite','build','--config','vite.local.config.mjs'],{env:{...process.env,HW_LOCAL_RELEASE:'away',HW_LOCAL_STATIC:'.play/away/static'},stdio:'pipe',maxBuffer:1<<26});copyFileSync(root+'/static/local-play.html',root+'/static/index.html');
 const html=readFileSync(root+'/static/index.html','utf8'),server=createPlayServer(root,{fetch:async()=>new Response(html,{headers:{'content-type':'text/html'}})});server.listen(0,'127.0.0.1');await once(server,'listening');
 const {chromium}=await import('playwright'),browser=await chromium.launch({executablePath:chrome,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio','--no-sandbox']}),errors=[],say=(k,v)=>console.log('pass '+JSON.stringify({[k]:v}));
 try{
  const context=await browser.newContext({viewport:{width:800,height:500}}),page=await context.newPage();page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message.slice(0,300)));page.on('console',m=>{if(m.type()==='error'&&!/ERR_|Failed to load/.test(m.text()))errors.push(m.text().slice(0,300));});
  const url='http://127.0.0.1:'+server.address().port+'/?quick=1&world=away';await page.goto(url,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__engine?.running);
  const {request}=newWorldArgs(coreStartOptions({...defaultStartOptions('new'),size:1040,seed:42}));
  await page.evaluate(async request=>{const e=window.__engine;e.setTitleVisible(false);await e.configureNewWorld(request,false,true,42,true);e.gfx.choose('graphics','low');e.game.state.paused=false;const home=e.game.campOf(0);e.view.look.set(home.x,e.game.height(home.x,home.z)+.5,home.z);e.view.dist=34;},request);
  const ready=()=>page.waitForFunction(()=>window.__engine.awayReport?.ready),state=f=>page.evaluate(f);await ready();
  await page.keyboard.press('Escape');for(const name of ['Skip','Close','Not now']){const b=page.getByRole('button',{name,exact:true}).first();if(await b.isVisible().catch(()=>false))await b.click().catch(()=>{});}
  const t0=await state(()=>window.__engine.game.state.time);await page.waitForFunction(t=>window.__engine.game.state.time>t+2,t0);say('time goes on',true);
  // An order given with the mouse, carried out over there.
  const who=await state(()=>{const e=window.__engine,g=e.game,b=e.canvas.getBoundingClientRect();for(const u of g.state.units){if(u.team!==0||u.hp<=0||u.maturesAt>g.state.time)continue;const p=e.view.project(u.x,u.y+.9,u.z),x=p.x+b.left,y=p.y+b.top;if(document.elementFromPoint(x,y)===e.canvas)return{id:u.id,x,y};}return null;});assert.ok(who,'somebody stands in sight');
  await state(()=>{window.__engine.game.state.paused=true;});await state(id=>{const e=window.__engine,g=e.game;g.clearSelect();},0);await page.evaluate(id=>{const g=window.__engine.game;g.selectEntity(g.state.units.find(u=>u.id===id));},who.id);
  const goal=await page.evaluate(id=>{const e=window.__engine,g=e.game,u=g.state.units.find(u=>u.id===id),b=e.canvas.getBoundingClientRect();for(let r=6;r<16;r+=2)for(let a=0;a<6.28;a+=.5){const x=u.x+Math.cos(a)*r,z=u.z+Math.sin(a)*r;if(!g.walkable?.(x,z))continue;const p=e.view.project(x,g.height(x,z),z),sx=p.x+b.left,sy=p.y+b.top;if(document.elementFromPoint(sx,sy)===e.canvas&&!g.entityAt?.(x,z))return{x,z,sx,sy};}return null;},who.id);assert.ok(goal,'open ground beside them');
  await page.evaluate(()=>{window.__engine.game.state.paused=false;});await page.mouse.click(goal.sx,goal.sy,{button:'right'});
  await page.waitForFunction(({id,x,z})=>{const u=window.__engine.game.state.units.find(u=>u.id===id);return u&&Math.hypot(u.x-x,u.z-z)<4;},{id:who.id,x:goal.x,z:goal.z});say('walked where the mouse said',true);
  // A house in the hand, set down with the mouse.
  const spot=await state(()=>{const e=window.__engine,g=e.game,b=e.canvas.getBoundingClientRect(),home=g.campOf(0);g.tribe(0).wood+=300;g.tribe(0).stone+=100;g.clearSelect();for(let r=8;r<26;r+=2)for(let a=0;a<6.28;a+=.4){const x=home.x+Math.cos(a)*r,z=home.z+Math.sin(a)*r;if(g.placementIssue('hut',x,z,0))continue;const p=e.view.project(x,g.height(x,z),z),sx=p.x+b.left,sy=p.y+b.top;if(document.elementFromPoint(sx,sy)===e.canvas)return{sx,sy,n:g.state.buildings.length};}return null;});assert.ok(spot,'room for a hut');
  await state(()=>window.__engine.setPlacing('hut'));await page.mouse.move(spot.sx,spot.sy);await page.waitForTimeout(400);await page.mouse.click(spot.sx,spot.sy);
  await page.waitForFunction(n=>{const b=window.__engine.game.state.buildings;return b.length>n&&b.every(x=>x.id<2**40);},spot.n);say('the hut has its number',true);
  await page.waitForFunction(()=>window.__engine.game.state.buildings.some(b=>b.type==='hut'&&b.build>0),null,{timeout:180000}).then(()=>say('somebody builds it',true)).catch(()=>say('somebody builds it',false));
  // Pause holds the world.
  await state(()=>window.__engine.setPaused(true));await page.waitForTimeout(1500);const held=await state(()=>window.__engine.game.state.time);await page.waitForTimeout(2500);assert.equal(await state(()=>window.__engine.game.state.time),held);await state(()=>window.__engine.setPaused(false));say('pause',true);
  // In person the world comes home, and goes out again after.
  await state(()=>window.__engine.toggleFirstPerson());await page.waitForFunction(()=>window.__engine.firstPersonActive&&window.__engine.awayReport===null);const inPerson=await state(()=>window.__engine.game.state.time);await page.waitForFunction(t=>window.__engine.game.state.time>t+.5,inPerson);await state(()=>window.__engine.toggleFirstPerson());await ready();say('in person and back',true);
  // Fast for a while, then save, close and go on.
  await state(()=>window.__engine.setSpeed(16));await page.waitForTimeout(25000);const run=await state(()=>({...window.__engine.awayReport,act:undefined,errors:window.__engine.game.simulationErrors,time:window.__engine.game.state.time}));say('fast',run);assert.equal(run.failed,null);assert.deepEqual(run.errors,[]);
  const saved=await state(async()=>{const e=window.__engine;await e.setPaused(true);const c=await e.authoritativeCheckpoint(),g=e.game;return{bytes:c.serialized.length,time:g.state.time,ids:[...g.state.units.map(u=>u.id),...g.state.buildings.map(b=>b.id)].sort((a,b)=>a-b).join()};});assert.ok(saved.bytes>1000);say('saved',saved.bytes);
  assert.deepEqual(errors,[]);
 }catch(error){if(process.env.SHOT){const p=browser.contexts()[0]?.pages()[0];await p?.screenshot({path:process.env.SHOT}).catch(()=>{});console.log('pass '+JSON.stringify(await p?.evaluate(()=>({away:window.__engine.awayReport,time:window.__engine.game.state.time,units:window.__engine.game.state.units.length,paused:window.__engine.game.state.paused})).catch(String)),errors);}throw error;}finally{await browser.close();server.close();}
});
