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
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
 for(const size of [10,40]){
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const shot=label=>page.screenshot({path:dir+'/'+size+'-'+label+'.jpg',quality:84});
  try{
   await page.goto(url+'?quick',{waitUntil:'domcontentloaded'});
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
    const {home,away}=window.battle,v=window.__engine.view;
    const at=u=>v.project(u.x,u.y+.6,u.z);
    return {mine:home.map(at),target:at(away[4]),move:v.project(25,4,26),goal:v.project(44,4,30)};
   });
   // Same-kind double click, then replace that selection with an actual army box.
   await page.mouse.dblclick(points.mine[4].x,points.mine[4].y,{delay:45});
   await page.waitForTimeout(250);
   const sameKind=await page.evaluate(()=>window.__engine.game.selectedUnits().filter(u=>u.type==='spearman').length);
   console.log({sameKind});
   assert.equal(sameKind,size-Math.floor(size/4));
   await page.keyboard.press('Escape');
   await page.waitForTimeout(300);
   const xs=points.mine.map(p=>p.x),ys=points.mine.map(p=>p.y);
   await page.mouse.move(Math.min(...xs)-12,Math.min(...ys)-12);
   await page.mouse.down();
   await page.mouse.move(Math.max(...xs)+12,Math.max(...ys)+12,{steps:6});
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
   if(!process.argv.includes('--baseline')){
    assert.deepEqual(controls,{hidden:[],overflow:0,guide:false});
   }
   await page.mouse.click(points.target.x,points.target.y,{button:'right'});
   const focused=await page.evaluate(()=>window.battle.home.filter(u=>u.order==='attack'&&u.target?.team===3).length);
   assert.equal(focused,size);
   await page.mouse.click(points.move.x,points.move.y,{button:'right'});
   const moved=await page.evaluate(()=>window.battle.home.filter(u=>u.order==='move').length);
   assert.equal(moved,size);
   await page.getByRole('button',{name:'Attack-Move',exact:true}).click({timeout:5000});
   await page.evaluate(()=>{
    const e=window.__engine,b=window.battle,g=e.game;
    b.frames=[];
    b.positions=b.home.map(u=>[u.x,u.z]);
    b.chunks=[];
    b.rec=new MediaRecorder(e.canvas.captureStream(30),{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:3000000});
    b.rec.ondataavailable=ev=>b.chunks.push(ev.data);
    const draw=e.view.render.bind(e.view);
    e.view.render=(...args)=>{
     const r=draw(...args);
     if(b.start!==undefined){
      const moved=b.home.filter((u,i)=>Math.hypot(u.x-b.positions[i][0],u.z-b.positions[i][1])>.01).length;
      b.frames.push([performance.now()-b.start,g.state.time,moved,b.home.filter(u=>u.hp>0).length,b.away.filter(u=>u.hp>0).length]);
     }
     return r;
    };
    e.canvas.addEventListener('pointerup',event=>{
     b.start=event.timeStamp;b.simStart=g.state.time;
     // Start on the input event so no previous order can move a fighter before it.
     e.setPaused(false);
    },{once:true,capture:true});
    b.rec.start();
   });
   await page.mouse.move(points.goal.x,points.goal.y);
   await page.mouse.click(points.goal.x,points.goal.y);
   const advance=await page.evaluate(()=>window.battle.home.filter(u=>u.playerTactical?.mode==='advance').length);
   console.log({focused,advance});
   assert.equal(advance,size);
   await page.waitForTimeout(9000);
   const result=await page.evaluate(async()=>{
    const b=window.battle;
    const stopped=new Promise(resolve=>{b.rec.onstop=resolve;});
    b.rec.stop();await stopped;
    const clip=await new Promise(resolve=>{
     const reader=new FileReader();reader.onload=()=>resolve(reader.result);
     reader.readAsDataURL(new Blob(b.chunks,{type:'video/webm'}));
    });
    return {clip,frames:b.frames,simStart:b.simStart};
   });
   const {frames,simStart}=result;
   const latency=frames.find(r=>r[2])?.[0],fps=(frames.length-1)*1000/(frames.at(-1)[0]-frames[0][0]);
   const seconds=frames.at(-1)[1]-simStart;
   const report={release,size,selected,sameKind,controls,focused,moved,advance,latency,fps,seconds,errors,frames};
   console.log({size,latency,fps,seconds,errors});
   writeFileSync(dir+'/'+size+'.webm',Buffer.from(result.clip.split(',')[1],'base64'));
   writeFileSync(dir+'/'+size+'.json',JSON.stringify(report,null,2)+'\n');
   await shot('last');
   assert.ok(latency>=0&&fps>0&&seconds>0);
   assert.deepEqual(errors,[]);
  }catch(error){
   await shot('failure');
   console.log(errors.slice(0,3));
   throw error;
  }finally{await page.close();}
 }
}finally{await browser.close();}
