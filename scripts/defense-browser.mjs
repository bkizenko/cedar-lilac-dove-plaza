// Isolated rendered fight. No user data, no remote hosts, no save imports.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
// Default to the disposable stage. Release mode requires an exact isolated release ID.
const expectedRelease=process.env.HW_DEFENSE_RELEASE;
const url=expectedRelease?'http://127.0.0.1:8126/':'http://127.0.0.1:8159/local-play.html';
if(expectedRelease){
 const health=await fetch(new URL('/__hearthwild_health',url)).then(response=>response.json());
 assert.deepEqual(health,{service:'hearthwild-play',release:expectedRelease});
}
const dir='.play/defense/stage-'+Date.now();
mkdirSync(dir,{recursive:true});
console.log(dir);
const executablePath=process.env.HW_DEFENSE_CHROMIUM;
const browser=await chromium.launch({
 ...(executablePath?{executablePath}:{channel:'chrome'}),
 args:['--enable-unsafe-swiftshader',...(executablePath?['--use-gl=angle','--use-angle=swiftshader','--no-sandbox']:[])],
});
try{

 const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
 const origin=new URL(url).origin;
 await page.route('**/*',route=>{
  const request=route.request();
  if(new URL(request.url()).origin!==origin)return route.abort();
  return request.method()==='GET'?route.continue():route.fulfill({status:204});
 });
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url+'?quick',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__engine?.game?.started&&!window.__engine.game.awaitingStart,undefined,{timeout:60000});
 await page.evaluate(()=>{
   const e=window.__engine,g=e.game,v=e.view;
   g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();
   g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.ecology=undefined;
   Object.assign(g.state,{units:[],buildings:[],campSites:[{team:0,x:0,z:30}],autoWorkEnabled:false,fullAutonomy:false,
     weather:'clear',weatherT:10000,visitorTimer:10000,raidT:10000,birthT:10000,calamityT:10000,
     conflict:'quiet',paused:true,speed:1,contacts:[],encounter:undefined});
   for(const key of ['trees','forage','stones','copper','iron','fish','wildlife'])g.state[key]=[];
   for(const tribe of g.state.tribes)tribe.thinkT=10000;
   Object.assign(g.tribe(0),{age:2,food:360,foodLots:{provisions:360},wood:0,stone:0,spears:6,bows:0,blades:0,items:{}});
   if(g.tribe(0).survival)g.tribe(0).survival.waterLiters=250;
   const halls=[0].map(x=>{
     const hall=g.makeBld('townhall',x,30,0);
     g.state.buildings.push(hall,g.makeBld('warehouse',x-21,31,0),g.makeBld('barracks',x+21,31,0));
     for(const offset of [-24,-12,0,12,24])g.state.buildings.push(g.makeBld('hut',x+offset,10,0));
     for(let i=0;i<6;i++)g.state.forage.push({id:g.id(),kind:'forage',x:x-20+8*i,z:53,y:4,amount:240,maxAmt:240,regenT:0,rich:1,scale:1});
     return hall;
   });
   g.dayPhase=()=>.5;g.vision.fill(2);g.rebuildWalk();
   for(const hall of halls)for(let i=0;i<12;i++){
     const u=g.spawnUnit('worker',hall.x+(i%6-2.5)*2,hall.z+6+Math.floor(i/6)*3,0);
     u.homeHall=hall.id;u.y=4;u.selected=true;
   }
   g.assignJob('food');g.clearSelect();
   g.revealMap=true;g.tribe(3).hostile=true;
   v.rebuild(g);v.look.set(12,4,36);v.dist=69;v.pitch=.83;v.yaw=0;v.updateCamera(0);
   const raid=window.raid={people:[...g.state.units],sounds:[],halls,actions:[],kit:[],raiders:[]};
   g.observeDefenseKit=(action,u,store)=>{
    const before=g.tribe(0).spears;
    return ()=>raid.kit.push({action,id:u.id,store:store.id,team:store.team,delta:g.tribe(0).spears-before});
   };
   const sound=g.onSfx;
   g.onSfx=s=>{if(s==='horn')raid.sounds.push(s);sound(s);};
   const dispatch=e.dispatch.bind(e);
   e.dispatch=async (command,...args)=>{
    const click=raid.click;
    const result=await dispatch(command,...args);
    if(click&&(command.kind==='defense-horn'||command.kind==='repel-raiders')){
     raid.actions.push({kind:command.kind,accepted:result.accepted,reason:result.reason,
      trusted:click.trusted,inputMs:performance.now()-click.at});
    }
    return result;
   };
   e.pushHud();
 });
 const warning=()=>page.locator('[data-note="raiders"]').evaluateAll(([note])=>{
  if(!note)return {present:false};
  const button=note.querySelector('button.hw-note-act');
  const stack=note.closest('.hw-notes'),panel=stack.getBoundingClientRect();
  const card=note.getBoundingClientRect(),hit=button?.getBoundingClientRect();
  const center=hit&&document.elementFromPoint(hit.x+hit.width/2,hit.y+hit.height/2);
  return {present:true,scrollTop:stack.scrollTop,
   clippedPx:Math.max(0,panel.top-card.top,card.bottom-panel.bottom),
   hornReachable:!!(center&&button.contains(center))};
 });
 for(const wave of [1,2]){
   await page.evaluate(()=>{
    const e=window.__engine,g=e.game,{people,halls,raiders}=window.raid;
    g.clearSelect();
    window.raid.kit.length=0;
    window.raid.foes=[22,28].map(x=>{
      const u=g.spawnUnit('spearman',x,40,3),hall=halls[0];
      Object.assign(u,{y:4,hp:12,maxHp:12,order:'attack',target:hall,
       seaRaid:{x:116,z:40,goalX:hall.x,goalZ:hall.z,phase:'raid',
        thinkAt:g.state.time+15,departAt:g.state.time+180}});
      raiders.push(u);
      return u;
    });
    g.state.raidCampaign={active:true,adults:people.length,buildings:g.state.buildings.length,loss:0,people:people.map(u=>u.id),sites:g.state.buildings.map(b=>b.id)};
    g.updateVision();e.pushHud();
   });
   await page.waitForTimeout(1250);
   const beforeSelection=await warning();
   if(wave===2){
    const pts=await page.evaluate(()=>window.raid.foes.map(u=>window.__engine.view.project(u.x,u.y+.6,u.z)));
    const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
    const corners=[
     {x:Math.min(...xs)-12,y:Math.min(...ys)-12},{x:Math.max(...xs)+12,y:Math.max(...ys)+12},
    ];
    if(!await page.evaluate(({x,y})=>document.elementFromPoint(x,y)===window.__engine.canvas,corners[0]))corners.reverse();
    assert.ok(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)===window.__engine.canvas,corners[0]));
    await page.mouse.move(corners[0].x,corners[0].y);
    await page.mouse.down();
    await page.mouse.move(corners[1].x,corners[1].y,{steps:6});
    await page.mouse.up();
   }
   await page.screenshot({path:dir+'/'+wave+'-before.jpg',quality:85});
   const afterSelection=await warning();
   const source=wave===2?'selection-repel':afterSelection.hornReachable?'warning-horn':'rail-horn';
   const button=source==='warning-horn'
    ?page.locator('[data-note="raiders"]').getByRole('button',{name:'Horn',exact:true})
    :page.getByRole('button',{name:wave===1?'Defense horn':'Sound horn · Repel 2 raiders',exact:true});
   await button.waitFor({timeout:15000});
   const {x,y}=await button.evaluate(element=>{
    const rect=element.getBoundingClientRect(),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
    if(!element.contains(document.elementFromPoint(x,y)))throw Error('Defense button center is blocked');
    element.addEventListener('click',event=>{window.raid.click={trusted:event.isTrusted,at:event.timeStamp};},{once:true});
    return {x,y};
   });
   await page.mouse.click(x,y);
   await page.waitForFunction(wave=>window.raid.actions.length>=wave,wave,{timeout:15000});
   const report=await page.evaluate(wave=>{
     const e=window.__engine,g=e.game,{people,foes,sounds,halls,kit,raiders}=window.raid;
     const targeted=people.filter(u=>u.emergency?.defending&&foes.includes(u.target));
     const rally=targeted.filter(u=>u.emergency.rallyHall===halls[0].id).length;
     const armed=new Set(),gathered=new Map(),start=g.state.time;
     const census=()=>{
      const onField=g.state.units.filter(u=>u.hp>0);
      const hands=onField.filter(u=>u.type==='spearman').length;
      const packed=onField.flatMap(u=>u.pack??[]).filter(a=>a.type==='spearman').length;
      const fallen=(g.state.fallenArms??[]).filter(a=>a.type==='spearman').length;
      const departed=raiders.filter(u=>u.hp>0&&u.seaRaid?.phase==='retreat'&&!g.state.units.includes(u)).length;
      const stock=g.tribe(0).spears;
      return {stock,hands,packed,fallen,departed,total:stock+hands+packed+fallen+departed};
     };
     const expected=6+2*wave;
     let delivery=null,finished=null,returned=null;
     g.state.paused=false;
     for(let i=0;i<2000;i++){
       g.step(.1);
       if(g.simulationErrors.length||g.state.ended||g.state.paused)throw Error('Simulation interrupted '+g.simulationErrors);
       const militia=people.filter(u=>u.militia);
       const ledger=census();
       if(ledger.total!==expected)throw Error('Spear count changed '+JSON.stringify({wave,at:g.state.time,expected,ledger,kit}));
       for(const u of militia)armed.add(u);
       if(foes.some(u=>u.hp>0&&u.seaRaid?.phase!=='retreat')||g.state.raidCampaign.active)continue;
       finished??=g.state.time;
       for(const u of armed)if(!u.militia&&!u.emergency&&!u.demobilizing&&!gathered.has(u.id)&&u.order==='gather'&&u.node?.kind==='forage'&&!u.carry)gathered.set(u.id,g.state.time);
       delivery??=g.state.simulationEvents?.recent.find(a=>a.kind==='cargo_delivered'&&a.resource==='food'&&a.amount>0&&a.timeSeconds>gathered.get(a.actorId));
       if(!militia.length&&people.every(u=>!u.emergency&&!u.demobilizing)){
         returned??=g.state.time;
         if(delivery)break;
       }
     }
     g.state.paused=true;e.pushHud();
     return {start,finished,returned,delivery,armed:armed.size,ledger:census(),kit,targets:targeted.length,rally,
      raiders:foes.map(u=>({id:u.id,hp:u.hp,phase:u.seaRaid?.phase})),
      struck:foes.some(u=>u.hp<u.maxHp),
      horns:sounds.length,foodWorkers:people.filter(u=>u.hp>0&&u.job==='food'&&u.jobLock).length};
   },wave);
   const actions=await page.evaluate(()=>window.raid.actions);
   assert.equal(actions.length,wave);
   const action=actions.at(-1);
   console.log(JSON.stringify({wave,source,action,beforeSelection,afterSelection,...report}));
   assert.equal(action.kind,wave===1?'defense-horn':'repel-raiders');
   assert.equal(action.trusted,true);
   assert.equal(action.accepted,true,action.reason);
   assert.equal(report.horns,wave);
   assert.ok(report.targets>0);
   if(wave===1)assert.equal(report.rally,report.targets);
   assert.ok(report.struck,'at least one raider took actual combat damage');
   assert.ok(report.armed>0&&report.delivery&&report.returned);
   const loans=new Set(),borrowers=new Set();
   for(const entry of report.kit){
    assert.equal(entry.team,0,'cache belongs to the village');
    if(entry.action==='borrow'){
     assert.equal(entry.delta,-1);
     assert.ok(!loans.has(entry.id),'resident cannot hold two defense loans');
     loans.add(entry.id);borrowers.add(entry.id);
    }else{
     assert.equal(entry.delta,1);
     loans.delete(entry.id);
    }
   }
   assert.ok(borrowers.has(report.delivery.actorId),'the food delivery came from a resident who borrowed and returned a spear');
   assert.equal(loans.size,0,'all temporary loans were returned');
   assert.ok(report.ledger.stock>=6,'the original six spears reached the stores');
   assert.equal(report.foodWorkers,12);
   await page.waitForTimeout(350);
   await page.screenshot({path:dir+'/'+wave+'-returned.jpg',quality:85});
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
