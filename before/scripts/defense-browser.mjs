// Isolated rendered fight. No user data, no remote hosts, no save imports.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
// Only a separate scratch server is eligible, even when run without arguments.
const url='http://127.0.0.1:8159/local-play.html';
const dir='.play/defense/stage-'+Date.now();
mkdirSync(dir,{recursive:true});
console.log(dir);
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{

 const page=await browser.newPage({viewport:{width:1280,height:720}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url+'?quick',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Pause',exact:true}).click({timeout:60000});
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
   window.raid={people:[...g.state.units],sounds:[],halls};
   g.onSfx=s=>{if(s==='horn')window.raid.sounds.push(s);};
   e.pushHud();
 });
 for(const wave of [1,2]){
   await page.evaluate(()=>{
    const e=window.__engine,g=e.game,{people}=window.raid;
    g.clearSelect();
    window.raid.foes=[17,22].map(x=>{
      const u=g.spawnUnit('spearman',x,40,3);u.y=4;u.hp=12;u.order='hold';return u;
    });
    g.state.raidCampaign={active:true,adults:people.length,buildings:g.state.buildings.length,loss:0,people:people.map(u=>u.id),sites:g.state.buildings.map(b=>b.id)};
    g.updateVision();e.pushHud();
   });
   await page.waitForTimeout(1250);
   if(wave===2){
    const pts=await page.evaluate(()=>window.raid.foes.map(u=>window.__engine.view.project(u.x,u.y+.6,u.z)));
    const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
    await page.mouse.move(Math.min(...xs)-12,Math.min(...ys)-12);
    await page.mouse.down();
    await page.mouse.move(Math.max(...xs)+12,Math.max(...ys)+12,{steps:6});
    await page.mouse.up();
   }
   const button=page.getByRole('button',{name:wave===1?'Defense horn':'Sound horn · Repel 2 raiders',exact:true});
   await button.waitFor({timeout:4500});
   await page.waitForTimeout(350);
   await page.screenshot({path:dir+'/'+wave+'-before.jpg',quality:85});
   await button.click({timeout:4000});
   await page.waitForTimeout(300);
   const report=await page.evaluate(()=>{
     const e=window.__engine,g=e.game,{people,foes,sounds,halls}=window.raid;
     const targeted=people.filter(u=>u.emergency?.defending&&foes.includes(u.target));
     const rally=targeted.filter(u=>u.emergency.rallyHall===halls[0].id).length;
     const armed=new Set(),gathered=new Map(),start=g.state.time;
     let delivery=null,finished=null,returned=null;
     g.state.paused=false;
     for(let i=0;i<2000;i++){
       g.step(.1);
       if(g.simulationErrors.length||g.state.ended||g.state.paused)throw Error('Simulation interrupted '+g.simulationErrors);
       const militia=people.filter(u=>u.militia);
       if(g.tribe(0).spears+militia.length!==6)throw Error('Spear count changed');
       for(const u of militia)armed.add(u);
       if(foes.some(u=>u.hp>0)||g.state.raidCampaign.active)continue;
       finished??=g.state.time;
       for(const u of armed)if(!u.militia&&!u.emergency&&!u.demobilizing&&!gathered.has(u.id)&&u.order==='gather'&&u.node?.kind==='forage'&&!u.carry)gathered.set(u.id,g.state.time);
       delivery??=g.state.simulationEvents?.recent.find(a=>a.kind==='cargo_delivered'&&a.resource==='food'&&a.amount>0&&a.timeSeconds>gathered.get(a.actorId));
       if(!militia.length&&people.every(u=>!u.emergency&&!u.demobilizing)){
         returned??=g.state.time;
         if(delivery)break;
       }
     }
     g.state.paused=true;e.pushHud();
     return {start,finished,returned,delivery,armed:armed.size,spears:g.tribe(0).spears,targets:targeted.length,rally,horns:sounds.length,foodWorkers:people.filter(u=>u.hp>0&&u.job==='food'&&u.jobLock).length};
   });
   console.log(JSON.stringify({wave,...report}));
   assert.equal(report.horns,wave);
   assert.ok(report.targets>0);
   if(wave===1)assert.equal(report.rally,report.targets);
   assert.ok(report.armed>0&&report.delivery&&report.returned);
   assert.equal(report.spears,6);
   assert.equal(report.foodWorkers,12);
   await page.waitForTimeout(350);
   await page.screenshot({path:dir+'/'+wave+'-returned.jpg',quality:85});
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
