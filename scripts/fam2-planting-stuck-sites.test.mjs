// FAM2 (BT14-1 / BT14-8): a hungry shared-routes Auto village sows and tends its finished fields instead of every hand drifting to wild food (BT14 seed 178642132: 14 bare fields, 836 seeds, 32 of 45 foraging, food 0 for ~1000 s);
// far Auto sites (quarry, hut...) stuck at build 0 are given up and a different outcrop is chosen. Default worlds are untouched.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
import {rivalSowingCrewShort} from '../src/game/rivalGrowth.ts';
import {calendar,isDependent} from '../src/game/settlement.ts';
import {reviewStuckSites,STUCK_SITE_RULES,abandonedSites} from '../src/game/stuckSites.ts';
import {nearestOutcrop} from '../src/game/settlement.ts';
function seeded(seed,fn){const real=Math.random;let s=seed;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};try{return fn();}finally{Math.random=real;}}
function newGame(flow){const g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});
 g.reset(178642132,21,flow?{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1}:{preset:'random',size:1560,difficulty:'normal'});g.enterIsland();enableWildCraft(g);g.checkVictory=()=>{};
 for(let i=0;i<40;i++){if(g.state.encounter)answerEncounter(g,'greet');g.step(.34);}g.setAutoWork(true);return g;}
function finishedField(g){
 const hall=g.state.buildings.find(b=>b.team===0&&(b.type==='townhall'||b.type==='hearth'))??g.campOf(0);g.tribe(0).seeds=500;g.tribe(0).cultivated=['tubers'];
 for(let r=12;r<60;r+=4)for(let k=0;k<12;k++){const x=Math.round((hall.x+Math.cos(k/12*6.283)*r)/2)*2,z=Math.round((hall.z+Math.sin(k/12*6.283)*r)/2)*2;const n=g.state.buildings.length;
  if(!g.placeBuilding('farm',x,z,0)||g.state.buildings.length===n)continue;const b=g.state.buildings[g.state.buildings.length-1];
  if(b.sitePreparation)b.sitePreparation.completedAt=g.state.time;b.plannedCost=undefined;b.build=1;b.hp=b.maxHp;g.state.walkDirty=true;g.workBoard.reset();if(g.finished(b))return b;}
 return null;}
function sowers(g,f){return g.state.units.filter(u=>u.team===0&&u.hp>0&&u.order==='gather'&&u.node===f).length;}
function hungrySpring(flow){const g=newGame(flow);const f=finishedField(g);assert.ok(f,'a finished field exists');assert.equal(calendar(g).phase,0,'spring');
 for(let i=0;i<12;i++)g.step(.34);/* let the two-second crew cache expire */g.tribe(0).food=0;const free=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!isDependent(g,u));
 for(const u of free){u.order='idle';u.node=null;u.job=null;u.jobLock=false;u.workCheckAt=0;u.carry=0;}
 g.workBoard.reset();for(const u of free){u.workCheckAt=0;g.workBoard.assign(g,u);}
 return {g,f,free};}
test('FAM2 BT14-1: hungry spring, shared-routes Auto: a sowing crew works the unsown field instead of everyone foraging',()=>seeded(7,()=>{
 const {g,f,free}=hungrySpring(true);assert.equal(g.state.worldOptions?.flowFieldVersion,1);
 assert.ok(rivalSowingCrewShort(g,0)||sowers(g,f)>0,'the crew rule is live for the player');
 assert.ok(sowers(g,f)>=1,`at least one of ${free.length} free hands sows the field (got ${sowers(g,f)})`);
}));
test('FAM2 BT14-1: the crew rule is off for default worlds and when Auto work is off',()=>seeded(7,()=>{
 const g=newGame(false);finishedField(g);assert.equal(rivalSowingCrewShort(g,0),false,'default world: unchanged');
 const h=newGame(true);finishedField(h);h.setAutoWork(false);assert.equal(rivalSowingCrewShort(h,0),false,'Auto off: unchanged');
}));
test('FAM2 BT14-8: a quarry stuck at build 0 is given up, materials return and its outcrop is skipped (shared-routes Auto)',()=>seeded(7,()=>{
 const g=newGame(true);const home=g.campOf(0);const stone=[...g.state.stones].filter(n=>n.amount>0&&g.exploredAt(n.x,n.z)).sort((a,b)=>Math.hypot(a.x-home.x,a.z-home.z)-Math.hypot(b.x-home.x,b.z-home.z))[0];
 assert.ok(stone,'an explored outcrop exists');g.tribe(0).wood=500;g.tribe(0).food=5000;
 const spot=g.findOpenSpot(stone.x,stone.z,'quarry',0);assert.ok(spot,'a quarry spot');const n=g.state.buildings.length;
 assert.ok(g.placeBuilding('quarry',spot.x,spot.z,0)&&g.state.buildings.length>n);const q=g.state.buildings[g.state.buildings.length-1];q.plannedCost=undefined;q.build=0;
 const wood=g.tribe(0).wood;reviewStuckSites(g);assert.ok(q.hp>0,'too young to give up');
 g.state.time+=STUCK_SITE_RULES.maxAgeSeconds+60;g.tribe(0).food=5000;reviewStuckSites(g);
 assert.ok(q.hp<=0,'stuck quarry given up');assert.ok(g.tribe(0).wood>wood,'wood returned');
 assert.ok(abandonedSites(g,'quarry').some(a=>a.x===q.x&&a.z===q.z));
 const next=nearestOutcrop(g,0,400,undefined,true);assert.ok(!next||Math.hypot(next.node.x-q.x,next.node.z-q.z)>=STUCK_SITE_RULES.avoidMetres,'a different outcrop is chosen');
}));
test('FAM2 BT14-8: default worlds never give up a stuck site',()=>seeded(7,()=>{
 const g=newGame(false);const home=g.campOf(0);g.tribe(0).wood=500;const spot=g.findOpenSpot(home.x,home.z,'hut',0);assert.ok(spot);
 const n=g.state.buildings.length;assert.ok(g.placeBuilding('hut',spot.x,spot.z,0)&&g.state.buildings.length>n);const h=g.state.buildings[g.state.buildings.length-1];h.plannedCost=undefined;
 reviewStuckSites(g);g.state.time+=5000;g.tribe(0).food=5000;reviewStuckSites(g);assert.ok(h.hp>0);assert.equal(abandonedSites(g).length,0);
}));
