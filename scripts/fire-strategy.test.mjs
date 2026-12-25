// FIRE2: firefighting strategy. Water chains from real water, soaked buildings, clearing a firebreak, rain, thatch vs timber vs stone, every society,
// default-off, save. Boris 12-06: "need a way to put out fires, real fire strategy use water".
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS,coreStartOptions,newWorldArgs,DEFAULT_START_OPTIONS} from '../src/game/startOptions.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {FIRE_RULES,tickFire,igniteBuilding,isBurning,spreadChance,sanitizeFireState,windHere} from '../src/game/forces/index.ts';
import {orderWaterChain,clearForBreak,chainWater,chainView,fireStatusLine,roofWord,crewNeeded,chainSlot,tickFireStrategy,tickWaterCarriers,STRATEGY_RULES,sanitizeStrategy} from '../src/game/forces/fireStrategy.ts';
import {soakOf,addSoak,burnFactor,catchFactor} from '../src/game/forces/fireSoak.ts';
import {fireHoverText,fireOrders} from '../src/game/fireView.ts';
import {seaSurfaceY} from '../src/game/localWater.ts';

function fresh(seed,req={fireVersion:1,fireStrategyVersion:1}){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}
function standing(g,type,dx,dz,extra={},team=0){const h=g.campOf(0),b=g.makeBld(type,h.x+dx,h.z+dz,team);Object.assign(b,extra);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;}
const step=(g,n=1)=>{for(let i=0;i<n;i++){g.state.time=Math.max(g.state.time,g.state.fires.nextCheckAt);tickFire(g,1);tickFireStrategy(g,1);}};
const workers=(g,team=0)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker');
/** one full round for every carrier: teleport to the water, fill, teleport to the wall, pour (the walk is the engine's job; what a carried bucket does is tested) */
const seat=g=>{const f=g.state.fires;for(const ch of f.chains??[]){const b=g.state.buildings.find(x=>x.id===ch.bid),end=chainSlot(ch.src,b,1,2);
 for(const phase of [ch.src,end]){for(const id of ch.crew){const u=g.state.units.find(x=>x.id===id);u.x=phase.x;u.z=phase.z;}g.state.time+=1;tickWaterCarriers(g,1);}}};
const calm=g=>{g.state.weather='clear';};
// Nobody in sight: everyone of the player's is moved out of sight of the fire (a fire in plain view is answered unasked since the owner's rule).
const unseen=(g,keep=[])=>{for(const u of g.state.units)if(u.team===0&&!keep.includes(u.id)){u.x+=400;u.z+=400;}};

test('default games and fire-only games are untouched: no strategy, identity factors, hook inert',()=>{
 assert.ok(registeredExtensions().ticks.includes('forces:fireStrategy'));
 const g0=fresh(71,{});assert.equal(g0.state.fires,undefined);tickFireStrategy(g0,1);assert.equal(g0.state.fires,undefined);
 const g=fresh(71,{fireVersion:1});assert.ok(g.state.fires);assert.equal(g.state.fires.strategy,undefined);
 const a=standing(g,'hut',0,0),b=standing(g,'hut',8,0);
 assert.equal(orderWaterChain(g,0,a.id).ok,false);
 g.state.fires.soak={[b.id]:1};assert.equal(soakOf(g.state.fires,b.id),0,'soak is ignored without strategy');assert.equal(burnFactor(g.state.fires,b.id),1);assert.equal(catchFactor(g.state.fires,b.id),1);
 const p=spreadChance(g,a,b);g.state.fires.soak={};assert.equal(spreadChance(g,a,b),p);
 assert.ok(!('chains' in g.state.fires)&&!('strategy' in g.state.fires));
});
test('the option is in Full Hearthwild and a plain New game',()=>{
 assert.equal(FULL_HEARTHWILD_FLAGS.fireStrategyVersion,1);
 assert.equal(newWorldArgs(coreStartOptions(DEFAULT_START_OPTIONS)).request.fireStrategyVersion,1);
 const g=fresh(72);assert.equal(g.state.fires.strategy,1);assert.ok(g.state.forces,'implies forces');
});
test('materials: thatch burns fastest, timber slower, stone does not take fire',()=>{
 const R=FIRE_RULES;assert.ok(R.burnSeconds.wattle<R.burnSeconds.timberFrame&&R.burnSeconds.timberFrame<R.burnSeconds.rubbleStone);
 assert.equal(R.flammability.rubbleStone,0);assert.equal(R.flammability.dressedStone,0);
 assert.equal(roofWord({type:'hut'}),'thatch');assert.equal(roofWord({type:'house'}),'timber');assert.equal(roofWord({type:'keep'}),'stone');
});
test('chain from a well: crew is called, soak builds, the burn slows and is put out; the same fire without a chain burns to a ruin',()=>{
 const g=fresh(73);calm(g);const h=standing(g,'hut',0,0);standing(g,'well',9,0);
 const crew=workers(g).slice(0,8);assert.ok(crew.length>=3,'workers exist');unseen(g,crew.map(u=>u.id));
 igniteBuilding(g,h,'raid');step(g,1);
 const r=orderWaterChain(g,0,h.id,crew.map(u=>u.id));assert.ok(r.ok,r.reason);assert.equal(r.source.kind,'well');
 const ch=g.state.fires.chains[0];assert.ok(ch.crew.length>=2);assert.ok(crew.filter(u=>ch.crew.includes(u.id)).every(u=>u.order==='move'&&u.workReason==='Passing water'));
 assert.ok(fireStatusLine(g,h).includes('water chain'),fireStatusLine(g,h));
 seat(g);let saved=false;for(let i=0;i<30&&isBurning(g,h.id);i++){step(g);seat(g);}
 assert.equal(g.state.fires.log.at(-1).outcome,'saved');assert.ok(h.hp>0,'the hut stands');for(let i=0;i<120&&g.state.fires.burning.length;i++){step(g);seat(g);} // a spread to the well is answered too now; let every fire end, then nothing may be left
 assert.ok(!g.state.fires.chains,'chain released at the end');
 assert.ok(crew.every(u=>u.workReason!=='Passing water'),'crew released');
 // control: no chain, same hut and well suppression only
 const g2=fresh(73);calm(g2);const h2=standing(g2,'hut',0,0);standing(g2,'well',9,0);unseen(g2);igniteBuilding(g2,h2,'raid');for(let i=0;i<80&&isBurning(g2,h2.id);i++)step(g2);
 assert.equal(g2.state.fires.log.at(-1).outcome,'ruin');
});
test('a half-manned chain works at half strength; an unmanned one does nothing',()=>{
 const g=fresh(74);calm(g);const h=standing(g,'hut',0,0);standing(g,'well',16,0);igniteBuilding(g,h,'raid');step(g);
 const src=chainWater(g,h),need=crewNeeded(src.len);assert.ok(need>=3,`need ${need}`);
 const crew=workers(g).slice(0,Math.ceil(need/2));const r=orderWaterChain(g,0,h.id,crew.map(u=>u.id));assert.ok(r.ok);
 const ch=g.state.fires.chains[0];ch.crew=ch.crew.slice(0,Math.ceil(need/2));unseen(g,ch.crew);const s0=soakOf(g.state.fires,h.id);seat(g);step(g);
 assert.ok(ch.strength>0&&ch.strength<1,`strength ${ch.strength}`);assert.ok(soakOf(g.state.fires,h.id)>s0,'carried buckets soak the roof');
 const g2=fresh(74);calm(g2);const h2=standing(g2,'hut',0,0);standing(g2,'well',16,0);igniteBuilding(g2,h2,'raid');step(g2);
 orderWaterChain(g2,0,h2.id,workers(g2).slice(0,3).map(u=>u.id));for(const u of workers(g2)){u.x=h2.x+60;u.z=h2.z+60;}step(g2);
 assert.equal(soakOf(g2.state.fires,h2.id),0,'nobody in place, no water');
});
test('open water is a real source and the sea is tide-aware: the shore is further at low tide',()=>{
 const g=fresh(75);calm(g);const sea=seaSurfaceY(g.world);let site=null;
 for(let x=-220;x<=220&&!site;x+=6)for(let z=-220;z<=220&&!site;z+=6){
  if(!(g.height(x,z)<g.waterAt(x,z)))continue;
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])for(let d=10;d<=22;d+=2){const px=x+dx*d,pz=z+dz*d;if(g.withinWorld(px,pz,5)&&g.height(px,pz)>g.waterAt(px,pz)+.6&&g.height(x+dx*(d-4),z+dz*(d-4))>g.waterAt(x+dx*(d-4),z+dz*(d-4))){site={x:px,z:pz};break;}}}
 assert.ok(site,'a shore exists in this world');
 const b=g.makeBld('hut',site.x,site.z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);
 const src=chainWater(g,b);assert.ok(src&&(src.kind==='river'||src.kind==='sea'),JSON.stringify(src));assert.ok(src.len>0&&src.len<=STRATEGY_RULES.chainReach);
 assert.ok(g.height(src.x,src.z)>=g.waterAt(src.x,src.z)-.001,'the stand point is dry ground');
 if(src.kind==='sea'){const save=g.world.seaTideY??0;g.world.seaTideY=save-1;const low=chainWater(g,b);g.world.seaTideY=save+1;const high=chainWater(g,b);g.world.seaTideY=save;
  assert.ok(!low||!high||low.len>=high.len,`low ${low?.len} high ${high?.len}`);}
 assert.ok(crewNeeded(src.len)>=2);
});
test('no water in reach: refusal says so and names the remedy; clearing a firebreak takes down the neighbouring thatch',()=>{
 const g=fresh(76);calm(g);g.state.weather='drought';const w=windHere(g,g.campOf(0).x,g.campOf(0).z),dx=Math.sin(w.toward),dz=Math.cos(w.toward);
 const a=standing(g,'hut',0,0),n=standing(g,'hut',dx*7,dz*7);
 g.state.buildings=g.state.buildings.filter(x=>x.type!=='well');
 igniteBuilding(g,a,'raid');step(g);
 const src=chainWater(g,a);
 if(!src){const r=orderWaterChain(g,0,a.id);assert.equal(r.ok,false);assert.ok(/clear the thatch|well/.test(r.reason),r.reason);}
 const c=clearForBreak(g,0,a.id);assert.ok(c.ok,c.reason);assert.equal(c.id,n.id);assert.equal(n.hp,0,'cleared');assert.equal(n.stress.cause,'cleared as a firebreak');
 assert.equal(clearForBreak(g,0,a.id).ok,false,'nothing left to clear');
 const th=standing(g,'townhall',dx*9,dz*9);assert.equal(clearForBreak(g,0,a.id).ok,false);assert.ok(th.hp>0,'never the hall');
});
test('soaked buildings resist: spread chance and burn rate fall with soak; rain soaks every roof and dry weather lets it go',()=>{
 const g=fresh(77);g.state.weather='drought';const a=standing(g,'hut',0,0),b=standing(g,'hut',6,0);const f=g.state.fires;
 const dry=spreadChance(g,a,b);addSoak(f,b.id,1);const wet=spreadChance(g,a,b);assert.ok(dry>0&&wet<dry*.2,`${dry} ${wet}`);assert.ok(burnFactor(f,b.id)<.3);
 delete f.soak;g.state.weather='rain';step(g,3);assert.ok(soakOf(f,a.id)>.2&&soakOf(f,b.id)>.2,'rain soaks roofs');
 g.state.weather='clear';const before=soakOf(f,a.id);step(g,2);assert.ok(soakOf(f,a.id)<before,'dries out');
});
test('the chain also wets the buildings around the fire',()=>{
 const g=fresh(78);calm(g);const h=standing(g,'hut',0,0),n=standing(g,'hut',7,0);standing(g,'well',-8,0);igniteBuilding(g,h,'raid');step(g);
 assert.ok(orderWaterChain(g,0,h.id,workers(g).slice(0,6).map(u=>u.id)).ok);seat(g);step(g);assert.ok(soakOf(g.state.fires,n.id)>0&&soakOf(g.state.fires,n.id)<soakOf(g.state.fires,h.id));
});
test('societies answer their own fires: a rival forms a chain unprompted; the player village only with Auto work or the steward, or when ordered',()=>{
 const g=fresh(79);calm(g);const rivalTeam=1;if(!g.tribe(rivalTeam)){assert.ok(true,'no rival tribe in this world');}
 else{const h=standing(g,'hut',30,0,{},rivalTeam);standing(g,'well',38,0,{},rivalTeam);for(let i=0;i<5;i++)g.spawnUnit('worker',h.x+4+i,h.z+4,rivalTeam);
  igniteBuilding(g,h,'raid');step(g,1);assert.ok(g.state.fires.chains?.some(c=>c.bid===h.id&&c.team===rivalTeam),'rival chain');}
 const p=fresh(79);calm(p);const hut=standing(p,'hut',0,0);standing(p,'well',9,0);p.state.autoWorkEnabled=false;unseen(p);igniteBuilding(p,hut,'raid');step(p,1);
 assert.ok(!p.state.fires.chains,'Auto work off and nobody in sight: no chain');
 p.state.autoWorkEnabled=true;for(const u of workers(p)){u.x-=400;u.z-=400;u.order='idle';}step(p,1);assert.ok(p.state.fires.chains?.some(c=>c.bid===hut.id),'Auto work on: villagers answer');
 const q=fresh(79);calm(q);const h3=standing(q,'hut',0,0);standing(q,'well',9,0);q.state.autoWorkEnabled=false;q.state.fires.steward=true;for(const u of workers(q))u.order='idle';igniteBuilding(q,h3,'raid');step(q,1);assert.ok(q.state.fires.chains?.length,'steward on');
});
test('hover, selection readout and the Forces card line read the same status; fireOrders is null unless it is the player\'s burning building',()=>{
 const g=fresh(80);calm(g);const h=standing(g,'hut',0,0);standing(g,'well',9,0);unseen(g);assert.equal(fireOrders(g,h),null);
 igniteBuilding(g,h,'raid');step(g);const o=fireOrders(g,h);assert.ok(o&&o.status.includes('thatch roof')&&o.status.includes('burning'));assert.equal(fireHoverText(g,h),o.status);
 const v=chainView(g,h);assert.ok(v.source&&v.needed>=2&&v.chain===null);
});
test('save: strategy, chains and soak round-trip; bad records are dropped',()=>{
 const g=fresh(81);calm(g);const h=standing(g,'hut',0,0);standing(g,'well',9,0);const crew81=workers(g).slice(0,4);unseen(g,crew81.map(u=>u.id));igniteBuilding(g,h,'raid');step(g);orderWaterChain(g,0,h.id,crew81.map(u=>u.id));g.state.fires.soak={};addSoak(g.state.fires,h.id,.4);
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));const f=back.state.fires;assert.equal(f.strategy,1);assert.equal(f.chains.length,1);assert.equal(f.chains[0].bid,h.id);assert.ok(Math.abs(f.soak[h.id]-.4)<1e-9);
 const bad=sanitizeStrategy({strategy:1,chains:[{id:1},{id:2,bid:3,team:0,crew:[1,'x'],src:{kind:'lava',x:0,z:0,len:3},since:0,strength:0}],soak:{x:1,'5':7,'6':.5}});
 assert.equal(bad.chains,undefined);assert.deepEqual(bad.soak,{'6':.5});assert.deepEqual(sanitizeStrategy({chains:[]}),{});
});

test('owner rule: people who see a fire fight it unasked, with Auto work off too; nobody in sight, nobody comes',()=>{
 const g=fresh(82);calm(g);const h=standing(g,'hut',0,0);standing(g,'well',9,0);g.state.autoWorkEnabled=false;for(const u of workers(g)){u.x=h.x+6;u.z=h.z+6;u.order='hold';u.jobLock=false;}
 igniteBuilding(g,h,'raid');step(g,1);assert.ok(g.state.fires.chains?.some(c=>c.bid===h.id&&c.crew.length>=2),'people in sight formed a chain');
 const q=fresh(82);calm(q);const h2=standing(q,'hut',0,0);standing(q,'well',9,0);q.state.autoWorkEnabled=false;for(const u of workers(q)){u.x=h2.x+120;u.order='hold';}
 igniteBuilding(q,h2,'raid');step(q,1);assert.ok(!q.state.fires.chains,'out of sight: nobody comes');
});
test('snow douses a fire like rain and is wet fuel: winter fires go out, hearths do not light',()=>{
 const g=fresh(83);calm(g);const h=standing(g,'hut',0,0);unseen(g);igniteBuilding(g,h,'raid');
 g.state.snow=1;/* owner 2026-12-24: snow is what lies on the ground, not the name of the season */g.state.snowfall=true;for(let i=0;i<40&&isBurning(g,h.id);i++)step(g);
 assert.ok(!isBurning(g,h.id),'the snow put it out');assert.ok(['saved','doused'].includes(g.state.fires.log.at(-1).outcome));
});
