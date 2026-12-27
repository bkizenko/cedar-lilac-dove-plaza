// Isolated rendered fight. No user data, no remote hosts, no save imports.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
const staged=process.argv.includes('--stage');
const url=staged?'http://127.0.0.1:8159/local-play.html':'http://127.0.0.1:8126/';
const release=staged?'0':(await (await fetch(url+'__hearthwild_health')).json()).release;
assert.match(release,/^[\dTZ-]+$/);
const dir='.play/battles/'+release+'-'+Date.now();
mkdirSync(dir,{recursive:true});
console.log(dir);
const requestedSize=process.argv.find(arg=>arg.startsWith('--size='))?.split('=')[1];
assert.ok(requestedSize===undefined||['10','40'].includes(requestedSize),'--size must be 10 or 40');
const sizes=requestedSize===undefined?[10,40]:[Number(requestedSize)];
const executablePath=process.env.HW_COMBAT_CHROMIUM;
const browser=await chromium.launch({
 ...(executablePath?{executablePath}:{channel:'chrome'}),
 args:['--enable-unsafe-swiftshader',...(executablePath?['--use-gl=angle','--use-angle=swiftshader','--no-sandbox']:[])],
});
try{
 for(const size of sizes){
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
  const origin=new URL(url).origin;
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const shot=label=>page.screenshot({path:dir+'/'+size+'-'+label+'.jpg',quality:84});
  try{
   await page.goto(url+'?quick=1',{waitUntil:'domcontentloaded'});
   await page.getByRole('button',{name:'Pause',exact:true}).click({timeout:60000});
   await page.evaluate(size=>{
    const e=window.__engine,g=e.game,v=e.view;
    if(e.workerHost)throw Error('Requires the local simulation');
    g.reset(42,10,{size:1040,layout:'pangaea'});
    g.enterIsland();g.state.paused=true;g.state.autoWorkEnabled=false;g.state.speed=1;
    g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];
    g.state.units=[];g.state.buildings=[g.makeBld('townhall',-30,38,0)];
    for(const k of ['trees','stones','copper','iron','forage','fish','wildlife'])g.state[k]=[];
    g.tribe(3).hostile=true;g.state.time=10;g.revealMap=true;g.rebuildWalk();g.vision.fill(2);
    const spawn=(team,x,dir)=>Array.from({length:size},(_,i)=>{
     const col=Math.floor(i/10),row=i%10;
     const type=team===3?'cavalry':i%4===3?'archer':'spearman';
     const u=g.spawnUnit(type,x+dir*col*2,30+(row-4.5)*2,team);
     u.y=g.travelHeight(u.x,u.z);u.facing=-dir*Math.PI/2;u.order='hold';
     return u;
    });
    const home=spawn(0,18,-1),away=spawn(3,38,1);
    for(const u of away){u.order='attackmove';u.tx=16;u.tz=u.z;u.attackDestination={x:u.tx,z:u.z};}
    g.clearSelect();v.rebuild(g);v.look.set(28,4,30);v.dist=62;v.pitch=.83;v.yaw=0;
    v.updateCamera(0);e.pushHud();
    window.battle={home,away};
   },size);
   await page.waitForTimeout(1500);
   const points=await page.evaluate(()=>{
    const {home,away}=window.battle,{view:v,game:g,canvas}=window.__engine;
    const at=u=>v.project(u.x,u.y+.6,u.z);
    const onCanvas=p=>!p.behind&&document.elementFromPoint(p.x,p.y)===canvas;
    const screenUnit=units=>units.map(u=>({id:u.id,...at(u)})).find(p=>onCanvas(p)&&v.pickEntity(p.x,p.y,g)?.id===p.id);
    const empty=places=>places.map(([x,z])=>v.project(x,4,z)).find(p=>onCanvas(p)&&!v.pickEntity(p.x,p.y,g)&&v.groundAt(p.x,p.y));
    return {mine:home.map(at),same:screenUnit(home.filter(u=>u.type==='spearman')),target:screenUnit(away),
     move:empty([[26,26],[27,27],[28,33]]),goal:empty([[46,25],[45,24],[42,43],[36,44],[33,42]])};
   });
   // Same-kind double click, then replace that selection with an actual army box.
   assert.ok(points.same&&points.target&&points.move&&points.goal,JSON.stringify(points));
   await page.evaluate(()=>{
    const {canvas,game}=window.__engine,b=window.battle;
    b.doubleClicks=[];
    const record=event=>{
     b.doubleClicks.push({eventMs:event.timeStamp,observedMs:performance.now(),ids:game.selectedUnits().map(u=>u.id)});
     if(b.doubleClicks.length===2)canvas.removeEventListener('pointerup',record);
    };
    canvas.addEventListener('pointerup',record);
   });
   await page.mouse.dblclick(points.same.x,points.same.y);
   const {sameKind,doubleClicks}=await page.evaluate(()=>({
    sameKind:window.__engine.game.selectedUnits().filter(u=>u.type==='spearman').length,
    doubleClicks:window.battle.doubleClicks,
   }));
   console.log(JSON.stringify({size,sameKind,doubleClicks}));
   await page.keyboard.press('Escape');
   await page.waitForTimeout(300);
   const xs=points.mine.map(p=>p.x),ys=points.mine.map(p=>p.y);
   // The First steps guide can cover the upper-left corner of the 40-person box.
   const start={x:Math.max(...xs)+12,y:Math.max(...ys)+12};
   assert.ok(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)===window.__engine.canvas,start),
    'box drag must start on the game canvas');
   await page.mouse.move(start.x,start.y);
   await page.mouse.down();
   await page.mouse.move(Math.min(...xs)-12,Math.min(...ys)-12,{steps:6});
   await page.mouse.up();
   await page.waitForTimeout(500);
   const selected=await page.evaluate(()=>window.__engine.game.selectedUnits().length);
   console.log(size,selected,points.mine[0],points.target);
   assert.equal(selected,size);
   const controls=await page.evaluate(()=>{
    const panel=document.querySelector('.hw-sel'),box=panel.getBoundingClientRect();
    const hidden=Array.from(panel.querySelectorAll('.hw-mil button, .hw-ctx button, .hw-sel-head button'))
     .filter(b=>b.getBoundingClientRect().right>box.right+1).map(b=>b.ariaLabel||b.innerText);
    const note=document.querySelector('[data-note="raiders"]');
    if(note){
     const clip=note.closest('.hw-notes').getBoundingClientRect();
     if(note.getBoundingClientRect().bottom>clip.bottom+1)hidden.push('Raid warning');
    }
    return {hidden,overflow:panel.scrollWidth-panel.clientWidth,guide:!!document.querySelector('[data-first-hour-goals]')};
   });
   console.log(controls);
   await shot('selected');
   const orders=[];
   for(const [kind,point] of [['attack',points.target],['move',points.move]]){
    await page.evaluate(({kind,targetId})=>{
     const {canvas}=window.__engine,b=window.battle;
     // This bubble listener is registered after the engine's native pointer handler.
     canvas.addEventListener('pointerup',event=>{
      const accepted=b.home.filter(u=>kind==='move'?u.order==='move':
       (u.order==='attack'&&u.target?.id===targetId)||(u.order==='attackmove'&&!!u.assault)).length;
      b.order={kind,accepted,inputMs:performance.now()-event.timeStamp,trusted:event.isTrusted};
     },{once:true});
    },{kind,targetId:points.target.id});
    await page.mouse.click(point.x,point.y,{button:'right'});
    const order=await page.evaluate(()=>window.battle.order);
    assert.equal(order?.trusted,true);
    console.log(JSON.stringify({size,order}));
    assert.equal(order.accepted,size,kind);
    orders.push(order);
   }
   const [focused,moved]=orders.map(o=>o.accepted);
   const attackButton=await page.getByRole('button',{name:'Attack',exact:true}).boundingBox({timeout:15000});
   assert.ok(attackButton,'the Attack button is visible');
   await page.mouse.click(attackButton.x+attackButton.width/2,attackButton.y+attackButton.height/2);
   assert.ok(await page.evaluate(()=>window.__engine.attackMoveArmed),'Attack armed the destination click');
   await page.evaluate(()=>{
    const e=window.__engine,b=window.battle,g=e.game;
    b.frames=[];
    b.positions=b.home.map(u=>[u.x,u.z]);
    b.chunks=[];
    b.rec=new MediaRecorder(e.canvas.captureStream(30),{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:3000000});
    b.rec.ondataavailable=ev=>b.chunks.push(ev.data);
    // Inside sync, positions include the interpolation actually given to the scene.
    let moved=0;
    const sync=e.view.sync.bind(e.view);
    e.view.sync=(...args)=>{
     if(b.start!==undefined)moved=b.home.filter((u,i)=>Math.hypot(u.x-b.positions[i][0],u.z-b.positions[i][1])>.01).length;
     return sync(...args);
    };
    const draw=e.view.render.bind(e.view);
    e.view.render=(...args)=>{
     const r=draw(...args);
     if(b.start!==undefined&&!e.view.lost&&e.view.latestRenderMetrics?.calls>0){
      b.frames.push([performance.now()-b.start,g.state.time,moved,b.home.filter(u=>u.hp>0).length,b.away.filter(u=>u.hp>0).length]);
     }
     return r;
    };
    e.canvas.addEventListener('pointerup',event=>{
     b.start=event.timeStamp;b.simStart=g.state.time;
     // Start on the input event so no previous order can move a fighter before it.
     e.setPaused(false);
    },{once:true,capture:true});
    e.canvas.addEventListener('pointerup',event=>{
     const accepted=b.home.filter(u=>u.playerTactical?.mode==='advance').length;
     b.order={kind:'attack-move',accepted,inputMs:performance.now()-event.timeStamp,trusted:event.isTrusted};
    },{once:true});
    b.rec.start();
   });
   await page.mouse.move(points.goal.x,points.goal.y);
   await page.mouse.click(points.goal.x,points.goal.y);
   const advanceOrder=await page.evaluate(()=>window.battle.order);
   assert.equal(advanceOrder?.trusted,true);
   console.log(JSON.stringify({size,order:advanceOrder}));
   assert.equal(advanceOrder.accepted,size);
   orders.push(advanceOrder);
   const advance=advanceOrder.accepted;
   await page.waitForTimeout(9000);
   // Slow software-rendered runs may need more wall time to advance even one movement tick.
   await page.waitForFunction(()=>window.battle.frames.some(frame=>frame[2]>0),undefined,{timeout:16000})
    .catch(error=>{if(error.name!=='TimeoutError')throw error;});
   const result=await page.evaluate(async()=>{
    const b=window.battle;
    const stopped=new Promise(resolve=>{b.rec.onstop=resolve;});
    b.rec.stop();await stopped;
    const clip=await new Promise(resolve=>{
     const reader=new FileReader();reader.onload=()=>resolve(reader.result);
     reader.readAsDataURL(new Blob(b.chunks,{type:'video/webm'}));
    });
    const {game,view}=window.__engine;
    return {clip,frames:b.frames,simStart:b.simStart,simulationErrors:game.simulationErrors,
     quality:view.quality,pixelRatio:view.renderer.getPixelRatio()};
   });
   const {frames,simStart,simulationErrors,quality,pixelRatio}=result;
   assert.ok(frames.length>=2,'need two successful scene draws');
   const latency=frames.find(r=>r[2])?.[0],wallSeconds=(frames.at(-1)[0]-frames[0][0])/1000;
   const fps=(frames.length-1)/wallSeconds,seconds=frames.at(-1)[1]-simStart;
   const gaps=frames.slice(1).map((frame,i)=>frame[0]-frames[i][0]).sort((a,b)=>a-b);
   const p95Ms=gaps[Math.ceil(gaps.length*.95)-1];
   const report={release,size,selected,sameKind,doubleClicks,controls,focused,moved,advance,orders,latency,fps,p95Ms,wallSeconds,seconds,
    quality,pixelRatio,errors,simulationErrors,frames};
   console.log(JSON.stringify({...report,frames:undefined}));
   writeFileSync(dir+'/'+size+'.webm',Buffer.from(result.clip.split(',')[1],'base64'));
   writeFileSync(dir+'/'+size+'.json',JSON.stringify(report,null,2)+'\n');
   await shot('last');
   assert.ok(latency>=0&&fps>0&&seconds>0);
   assert.deepEqual(errors,[]);
   assert.deepEqual(simulationErrors,[]);
   assert.equal(sameKind,size-Math.floor(size/4),'double-click selects visible spears');
   if(!process.argv.includes('--baseline'))assert.deepEqual(controls,{hidden:[],overflow:0,guide:false});
  }catch(error){
   await shot('failure').catch(()=>{});
   console.error(JSON.stringify({size,error:String(error),pageErrors:errors.slice(0,3)}));
   process.exitCode=1;
  }finally{await page.close();}
 }
}finally{await browser.close();}
