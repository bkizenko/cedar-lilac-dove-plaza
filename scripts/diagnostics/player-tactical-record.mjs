// Isolated, controlled battle capture. Never use a player's save or active game.
import {Game} from '../../src/game/sim.ts';
import {encodeGame,decodeGame} from '../../src/game/persistence.ts';
import {SAVE_KEY} from '../../src/game/constants.ts';
import {chromium} from 'playwright';
import {mkdirSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const [base,after,out]=process.argv.slice(2);
assert.ok(base&&after&&out,'usage: recording script BASE_URL AFTER_URL output-directory');
for(const url of [base,after])assert.ok(['127.0.0.1','localhost'].includes(new URL(url).hostname),'isolated loopback only');
mkdirSync(out,{recursive:true});
function arena(n){
 const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();
 g.state.units=[];g.state.buildings=[g.makeBld('townhall',-30,38,0)];g.state.paused=true;g.state.autoWorkEnabled=false;
 g.state.weather='clear';g.state.weatherT=10000;g.state.visitorTimer=900;g.state.raidT=900;g.state.birthT=10000;g.state.growthPolicy='stable';
 for(const t of g.state.tribes)t.thinkT=10000;
 for(const k of ['trees','stones','copper','iron','forage','fish','wildlife'])g.state[k]=[];
 g.tribe(3).hostile=true;g.rebuildWalk();g.vision.fill(2);
 const group=(team,x)=>Array.from({length:n},(_,i)=>{const u=g.spawnUnit(i%4===3?'archer':'spearman',x+(i%4)*1.5,30+Math.floor(i/4)*1.7,team);assert.ok(g.walkable(u.x,u.z),`native terrain unavailable for ${u.id}`);u.y=g.travelHeight(u.x,u.z);u.order='hold';return u.id;});
 const A=group(0,20),B=group(3,36);
 const w=g.spawnUnit('worker',23,32,0);w.y=g.travelHeight(w.x,w.z);w.order='hold';
 const save={...encodeGame(g),savedAt:Date.now()};decodeGame(save);
 return {save,A,B,w:w.id};
}
const arenas=(process.env.COUNTS||'10,40').split(',').map(Number).map(n=>({n,...arena(n)}));
if(process.env.FIXTURE_ONLY==='1'){
 for(const entry of arenas)console.log(JSON.stringify({count:entry.n,owned:entry.A.length,enemy:entry.B.length,serialized:JSON.stringify(entry.save).length,strictSaveRestore:true}));
 process.exit(0);
}
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
try{
 for(const {n,save,A,B,w} of arenas){
  for(const [label,url] of [['before',base],['after',after]]){
   let context,stage='launch';
   try{
    context=await browser.newContext({viewport:{width:1280,height:800},recordVideo:{dir:out,size:{width:1024,height:640}}});
    const page=await context.newPage(),errors=[];page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(({key,save})=>{localStorage.setItem(key,JSON.stringify(save));localStorage.setItem('hearthwild:graphics-quality','low');},{key:SAVE_KEY,save});
    stage='boot';await page.goto(url,{waitUntil:'commit'});
    await page.waitForFunction(ids=>window.__engine?.game?.state.units.some(u=>u.id===ids[0])&&window.__engine.game.started&&!window.__engine.game.awaitingStart,A,{timeout:45000});
    stage='camera';await page.evaluate(({n,A})=>{const e=window.__engine,g=e.game;assertOwned();function assertOwned(){if(!g.state.units.some(u=>u.id===A[0]&&u.team===0))throw Error('controlled arena not loaded');}
      g.state.paused=true;g.revealMap=true;g.vision.fill(2);e.view.yaw=0;e.view.pitch=.88;e.view.dist=n===40?64:52;e.focusMinimap(29,n===40?38:32);
      e.game.clearSelect();e.pushHud();
    },{n,A});
    await page.waitForTimeout(1500);
    const projected=await page.evaluate(({A,B})=>{const e=window.__engine,g=e.game,p=u=>e.view.project(u.x,u.y+.6,u.z),all=A.map(id=>g.state.units.find(u=>u.id===id)).map(p),targets=B.map(id=>g.state.units.find(u=>u.id===id));
     const hits=targets.map(u=>({id:u.id,...p(u)})).filter(q=>!q.behind&&e.view.pickEntity(q.x,q.y,g)?.id===q.id);
     return{box:{x1:Math.min(...all.map(q=>q.x))-8,y1:Math.min(...all.map(q=>q.y))-8,x2:Math.max(...all.map(q=>q.x))+8,y2:Math.max(...all.map(q=>q.y))+8},target:hits[0],canvas:{w:e.canvas.clientWidth,h:e.canvas.clientHeight}};
    },{A,B});
    const b=projected.box;assert.ok(b.x1>=0&&b.y1>=0&&b.x2<=projected.canvas.w&&b.y2<=projected.canvas.h&&projected.target,JSON.stringify(projected));
    stage='player drag';await page.mouse.move(b.x1,b.y1);await page.mouse.down();await page.mouse.move(b.x2,b.y2,{steps:8});await page.mouse.up();
    const selected=await page.evaluate(()=>window.__engine.game.selectedUnits().map(u=>u.id));
    assert.deepEqual(selected,A,'plain drag must select exactly the original army even with a worker mixed in');
    await page.waitForTimeout(700);
    stage='right-click';await page.evaluate(({A,target})=>{
     const e=window.__engine;
     e.canvas.addEventListener('pointerup',event=>{if(event.button!==2)return;const start=performance.now();queueMicrotask(()=>{window.__tacticalClick={ms:performance.now()-start,ordered:e.game.state.units.filter(u=>A.includes(u.id)&&u.order==='attack'&&u.target?.id===target).length};});},{capture:true,once:true});
    },{A,target:projected.target.id});
    await page.mouse.click(projected.target.x,projected.target.y,{button:'right'});
    const acknowledgement=await page.evaluate(()=>window.__tacticalClick);
    assert.equal(acknowledgement?.ordered,n,JSON.stringify({projected,acknowledgement}));
    stage='battle';const initial=await page.evaluate(()=>{const e=window.__engine,g=e.game;g.state.paused=false;g.state.speed=1;return g.state.time;});
    await page.waitForTimeout(8500);
    const witness=await page.evaluate(({A,B})=>{const e=window.__engine,g=e.game,mine=g.state.units.filter(u=>A.includes(u.id)),foes=g.state.units.filter(u=>B.includes(u.id));return{time:g.state.time,aliveA:mine.filter(u=>u.hp>0).length,aliveB:foes.filter(u=>u.hp>0).length,waypoints:new Set(mine.filter(u=>u.hp>0&&u.order==='attack').map(u=>`${u.tx.toFixed(3)},${u.tz.toFixed(3)}`)).size,fps:e.fps,simErrors:g.simulationErrors,playerTactics:mine.filter(u=>u.playerTactical).length};},{A,B});
    assert.ok(witness.time>initial,'actual sim must advance under the rendered game');assert.deepEqual(errors,[]);assert.deepEqual(witness.simErrors,[]);
    stage='record';const video=page.video();await context.close();context=null;const raw=await video.path();const final=join(out,`Hearthwild-${n}v${n}-${label}.webm`);renameSync(raw,final);
    console.log(JSON.stringify({label,count:n,file:final,acknowledgement,simSeconds:witness.time-initial,...witness,scope:'Isolated synthetic army on original terrain, real browser input and renderer; cloud software-renderer FPS is not mature Mac campaign FPS.'}));
   }catch(err){console.error(JSON.stringify({label,n,stage,error:String(err)}));process.exitCode=1;}
   finally{await context?.close();}
  }
 }
}finally{await browser.close();}
