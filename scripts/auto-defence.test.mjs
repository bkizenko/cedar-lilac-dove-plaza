// AUTO3 (BT6-3): Auto work defends the village (src/game/autoDefence.ts) and routine meetings no longer pause an unattended Auto game.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {UNITS} from '../src/game/constants.ts';
import {INVASION_DIFFICULTY,activeCampaign,tickRivalInvasion} from '../src/game/rivalInvasion.ts';
import {defenceThreat,wantedArmed,tickAutoDefence,autoDefenceBuildWants,AUTO_DEFENCE_RULES} from '../src/game/autoDefence.ts';
import {autoGrowthWants} from '../src/game/autoGrowth.ts';
import {answerEncounter,tickEncounters} from '../src/game/encounters.ts';
function seeded(seed,fn){const old=Math.random;let n=seed>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};try{return fn();}finally{Math.random=old;}}
/** A new worldgen-21 world with a founded player hall and the rival nearest to it grown into a real army (existing-adult spawns stand in for years of growth). */
function stage(difficulty='hard',seed=1,{army=14,unarmed=6}={}){return seeded(seed*97+5,()=>{
 const g=new Game();g.reset(seed*7919+13,21,{size:1040,layout:'pangaea',difficulty});g.enterIsland();g.checkVictory=()=>{};
 for(let i=0;i<3*150;i++){if(g.state.encounter)answerEncounter(g,'observe');g.step(1/3);} // rivals found their halls in the first minutes
 for(const b of g.state.buildings)if(b.team>0&&b.team!==3&&b.type==='townhall')b.build=1;
 const home=g.campOf(0);let ok=false;for(const r of [6,10,14,18,24,30,40])for(let i=0;i<16&&!ok;i++){const a=i/16*Math.PI*2;ok=g.placeBuilding('townhall',home.x+Math.cos(a)*r,home.z+Math.sin(a)*r,0);}
 assert.ok(ok,'player hall placed');for(const b of g.state.buildings)if(b.team===0)b.build=1;
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall');
 const rivals=g.state.tribes.filter(t=>t.id>0&&t.id!==3).map(t=>t.id).sort((a,b)=>Math.hypot(g.campOf(a).x-hall.x,g.campOf(a).z-hall.z)-Math.hypot(g.campOf(b).x-hall.x,g.campOf(b).z-hall.z));
 const rival=rivals[0];
 if(!g.state.buildings.some(b=>b.team===rival&&b.type==='townhall'&&b.hp>0)){const c=g.campOf(rival),t=g.tribe(rival),wood=t.wood;t.wood=Math.max(wood,100);/* a camp-only rival may have spent its timber on huts and fields; founding a hall costs real timber */let placed=false;for(const r of [4,8,12,16,24,32])for(let i=0;i<16&&!placed;i++){const a=i/16*Math.PI*2;placed=g.placeBuilding('townhall',c.x+Math.cos(a)*r,c.z+Math.sin(a)*r,rival);}assert.ok(placed,'rival hall');t.wood=wood;}
 for(const b of g.state.buildings)if(b.team===rival&&b.type==='townhall')b.build=1;
 const rh=g.campOf(rival);
 for(let i=0;i<army+unarmed;i++){const u=g.spawnUnit('worker',rh.x+3+(i%6),rh.z+3+Math.floor(i/6),rival);u.maturesAt=0;if(i<army){u.militia=true;u.dmg=UNITS.spearman.dmg;u.range=UNITS.spearman.range;u.rof=UNITS.spearman.rof;}}
 g.tribe(rival).food=Math.max(g.tribe(rival).food,4000);
 g.state.time=INVASION_DIFFICULTY[difficulty].first+5;
 // The rival's own people have been out on the land: one of its residents walks within sight of the player's hall (awareness, not omniscience).
 const watcher=g.spawnUnit('worker',hall.x+30,hall.z+30,rival);watcher.maturesAt=0;
 return {g,rival,hall};});}


const armedCount=g=>g.state.units.filter(u=>u.team===0&&u.hp>0&&(u.militia||!['worker','leader'].includes(u.type))).length;
function villagers(g,n){const h=g.state.buildings.find(b=>b.team===0&&b.type==='townhall');for(let i=0;i<n;i++){const u=g.spawnUnit('worker',h.x+4+(i%6),h.z+4+Math.floor(i/6),0);u.maturesAt=0;}}

test('Auto work keeps a standing guard in proportion to the village once an invasion is possible, and none before',()=>{
 const {g}=stage('normal');villagers(g,14);g.state.autoWorkEnabled=true;g.tribe(0).food=4000;
 g.state.time=10;assert.equal(wantedArmed(g,0),0,'too early for any rival to march');
 g.state.time=INVASION_DIFFICULTY.normal.first;const A=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker').length;
 const want=wantedArmed(g,0);assert.ok(want>=3&&want<=AUTO_DEFENCE_RULES.baseMax&&want<A,`want ${want} of ${A}`);
 assert.ok(autoDefenceBuildWants(g,0).includes('barracks'),'a barracks is wanted');
 assert.ok(autoGrowthWants(g,0).includes('barracks')||g.state.buildings.some(b=>b.team===0&&b.type==='barracks'),'the growth planner carries it');
});

test('a declared war raises the wanted guard to the host, crafts weapons, arms adults and sends a peace messenger',async()=>{
 const {g,rival}=stage('hard');villagers(g,14);g.state.autoWorkEnabled=true;const t=g.tribe(0);t.food=4000;t.wood=400;t.stone=100;t.spears=3;
 for(let i=0;i<20&&!activeCampaign(g,rival);i++){g.state.time+=61;tickRivalInvasion(g);}
 const c=activeCampaign(g,rival);assert.ok(c,'campaign started');c.phase='declared';c.prepareUntil=g.state.time+300;g.tribe(rival).hostile=true;
 {const rh=g.state.buildings.find(b=>b.team===rival&&b.type==='townhall'),w=g.state.units.find(u=>u.team===0&&u.hp>0);(g.state.observedSettlements??=[]).push({version:1,observer:0,owner:rival,siteId:rh.id,x:rh.x,z:rh.z,observedAt:g.state.time,witnessId:w.id,active:true});}// the player has found the aggressor's hall
 const th=defenceThreat(g,0);assert.ok(th.level>=2,JSON.stringify(th));
 const want=wantedArmed(g,0,th);assert.ok(want>=5,`want ${want} against host ${th.host}`);
 const before=armedCount(g);
 for(let i=0;i<40;i++){g.state.time+=10;tickAutoDefence(g,0);g.step(1/3);}
 assert.ok(armedCount(g)>before||g.state.units.some(u=>u.team===0&&u.hp>0&&(u.weaponWork||u.order==='move'&&/take up arms/.test(u.workReason||''))),'people were armed or sent to arm');
 assert.ok(g.state.units.some(u=>u.team===0&&u.envoy?.kind==='peace'&&u.envoy.team===rival),'a peace messenger went to the aggressor');
});

test('with Auto work off nothing is armed, crafted or sent',()=>{
 const {g,rival}=stage('hard');villagers(g,14);g.state.autoWorkEnabled=false;const t=g.tribe(0);t.food=4000;t.wood=400;t.stone=100;g.state.time=INVASION_DIFFICULTY.hard.first+400;
 assert.equal(tickAutoDefence(g,0),false);assert.equal(g.state.units.some(u=>u.team===0&&(u.weaponWork||u.envoy)),false);
});

test('a routine first meeting is answered by Auto work without pausing; strained meetings are observed without pausing',()=>{
 for(const [auto,tension,pausedAfter] of [[true,0,false],[false,0,true],[true,.6,false]]){
  const {g,rival}=stage('normal');g.state.autoWorkEnabled=auto;g.state.paused=false;g.state.contacts=[];
  const me=g.state.units.find(u=>u.team===0&&u.hp>0),s=g.state.units.find(u=>u.team===rival&&u.hp>0);
  g.tribe(rival).tension=tension;g.tribe(rival).hostile=false;s.x=me.x+4;s.z=me.z;g.visibleAt=()=>true;
  tickEncounters(g);
  assert.equal(g.state.paused,pausedAfter,`auto=${auto} tension=${tension}`);assert.equal(!!g.state.encounter,pausedAfter);
 }
});
