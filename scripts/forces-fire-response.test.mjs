// D2 fire response: goods and injuries, steward, drought and flood, save, default-off.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {windHere,spreadChance,FIRE_RULES,tickFire,igniteBuilding,isBurning,setFireSteward,stewardPass,tickFireResponse,disasterOpen,DISASTER_RULES,sanitizeFireState} from '../src/game/forces/index.ts';
import {suppression} from '../src/game/forces/index.ts';
import {fireHoverText,fireReadout,fireChip} from '../src/game/fireView.ts';
import {buildingStore} from '../src/game/buildingStores.ts';

function fresh(seed,req={fireVersion:1}){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}
function standing(g,type,dx,dz,extra={}){const h=g.campOf(0),b=g.makeBld(type,h.x+dx,h.z+dz,0);Object.assign(b,extra);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;}
const step=(g,n=1)=>{for(let i=0;i<n;i++){g.state.time=Math.max(g.state.time,g.state.fires.nextCheckAt);tickFire(g,1);tickFireResponse(g,1);}};
const downwind=g=>{const h=g.campOf(0),w=windHere(g,h.x,h.z);return{x:Math.sin(w.toward),z:Math.cos(w.toward)};};
const workers=g=>g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker');

test('default games: D2 hooks are inert without state.fires',()=>{
 assert.ok(registeredExtensions().ticks.includes('forces:fireResponse'));
 const g=fresh(51,{});assert.equal(g.state.fires,undefined);
 const h=standing(g,'hut',0,0);tickFireResponse(g,1);assert.equal(g.state.fires,undefined);
 assert.ok(!('fires' in JSON.parse(JSON.stringify(g.state))));
});

test('a building lost to fire loses stored goods and hurts people at it; outcome is logged',()=>{
 const g=fresh(54);g.state.weather='clear';const house=standing(g,'house',0,0);
 const st=buildingStore(g,house.id,true);st.outputs.cheese=10;st.inputs.cheese=5;
 const u=workers(g)[0];u.x=house.x+1;u.z=house.z;u.shelterId=house.id;const hp0=u.hp;
 igniteBuilding(g,house,'raid');for(let i=0;i<200&&house.hp>0;i++)step(g);
 assert.equal(house.hp,0);const e=g.state.fires.log.at(-1);assert.equal(e.outcome,'ruin');assert.ok(e.lost>0,'goods lost');assert.ok((st.outputs.cheese||0)<10);
 assert.ok(u.hp<hp0&&u.hp>=1,'hurt but not killed');assert.ok(e.hurt>=1);assert.ok(g.state.fires.hurt>=1);assert.ok(g.state.fires.lostGoods>=e.lost);
 // saved by rain loses a share only
 const g2=fresh(54);g2.state.weather='clear';const h2=standing(g2,'house',0,0);const s2=buildingStore(g2,h2.id,true);s2.outputs.cheese=20;
 igniteBuilding(g2,h2,'raid');step(g2,3);g2.state.weather='rain';g2.state.time+=FIRE_RULES.douseDelaySeconds+1;step(g2,1);
 assert.equal(g2.state.fires.log.at(-1).outcome,'saved');assert.ok(s2.outputs.cheese<20&&s2.outputs.cheese>0);
});


test('steward: puts a well among flammable roofs, cuts a firebreak across a spread, and rebuilds after a fire; off for the player until switched on',()=>{
 const g=fresh(59);g.state.weather='drought';const d=downwind(g);
 const a=standing(g,'hut',0,0),b=standing(g,'hut',d.x*7,d.z*7),c=standing(g,'hut',d.x*14,d.z*14);
 const t=g.tribe(0);t.wood=200;t.stone=100;
 g.state.time=1e4;tickFireResponse(g,1);
 assert.equal(g.state.buildings.filter(x=>x.type==='well').length,0,'player steward is off');
 assert.equal(setFireSteward(g,true),true);
 const acts=stewardPass(g,0);assert.ok(acts.includes('well'),`well ${acts}`);assert.ok(g.state.buildings.some(x=>x.type==='well'&&x.team===0));
 // firebreak across a spread
 const g2=fresh(59);g2.state.weather="storm";const d2=downwind(g2);const s=standing(g2,'hut',0,0);standing(g2,'hut',d2.x*13,d2.z*13);g2.tribe(0).wood=200;g2.tribe(0).stone=0;
 igniteBuilding(g2,s,'raid');step(g2,2);const before=g2.state.fires.breaks.length;const a2=stewardPass(g2,0);
 assert.ok(a2.includes('firebreak'),`${a2}`);assert.equal(g2.state.fires.breaks.length,before+1);
 // rebuild
 const g3=fresh(60);g3.state.weather='clear';const h3=standing(g3,'hut',0,0);g3.tribe(0).wood=200;
 igniteBuilding(g3,h3,'raid');for(let i=0;i<80&&h3.hp>0;i++)step(g3);assert.equal(h3.hp,0);
 const n=g3.state.buildings.length;const a3=stewardPass(g3,0);assert.ok(a3.includes('rebuild'),`${a3}`);assert.equal(g3.state.buildings.length,n+1);
 assert.equal(stewardPass(g3,0).includes('rebuild'),false,'once per ruin');
});

test('drought: event opens and closes, wells run low; flood: low ground damaged, stores spoiled once, recovery recorded',()=>{
 const g=fresh(61);g.state.weather='clear';const h=standing(g,'house',0,0);standing(g,'well',6,0);
 const clear=suppression(g,h.x,h.z,0);step(g);assert.equal(disasterOpen(g,'drought'),undefined);
 g.state.weather='drought';step(g);const ev=disasterOpen(g,'drought');assert.ok(ev);
 const dry=suppression(g,h.x,h.z,0);assert.ok(dry<clear&&dry>0,`wells low ${dry} vs ${clear}`);
 g.state.weather='clear';step(g);assert.ok(!disasterOpen(g,'drought'));assert.ok(g.state.fires.events[0].endedAt!==undefined);
 const f=fresh(62);f.state.weather='clear';const home=standing(f,'house',0,0),hi=standing(f,'house',30,0);
 const st=buildingStore(f,home.id,true);st.outputs.cheese=20;const water=f.waterAt.bind(f);
 f.height=(x,z)=>Math.abs(x-hi.x)<5&&Math.abs(z-hi.z)<5?water(x,z)+5:water(x,z)+.3;
 f.state.weather='flood';step(f);const fl=disasterOpen(f,'flood');assert.ok(fl);assert.ok(home.hp<home.maxHp,'low ground damaged');assert.equal(hi.hp,hi.maxHp,'high ground dry');
 assert.ok(fl.damaged>=1);assert.ok(st.outputs.cheese<20,'stores spoiled');const once=st.outputs.cheese;step(f,3);assert.equal(st.outputs.cheese,once,'spoiled once per event');
 assert.ok(home.hp>=home.maxHp*DISASTER_RULES.floodHpFloor-1e-6,'never below the floor');
 f.state.weather='clear';step(f);assert.ok(!disasterOpen(f,'flood'));assert.equal(f.state.fires.events.at(-1).kind,'flood');
});

test('save round trip keeps D2 state, bad records are dropped, a plain D1 state is unchanged',()=>{
 const g=fresh(63);g.state.weather='drought';setFireSteward(g,true);
 const hut=standing(g,'hut',0,0);g.state.weather='clear';igniteBuilding(g,hut,'raid');g.state.weather='drought';step(g);g.state.weather='flood';step(g);
 const g2=decodeGame(encodeGame(g));assert.deepEqual(g2.state.fires,g.state.fires);assert.ok(g2.state.fires.events.length&&g2.state.fires.steward);
 const s={buildings:[{id:1}],forces:{version:1,wet:0},fires:{version:1,nextCheckAt:0,index:0,burning:[{id:1,bid:1,type:'hut',cause:'raid',startedAt:0,progress:.2,x:0,z:0,team:0,fought:'x'}],breaks:[],log:[],events:[{id:2,kind:'flood',startedAt:0,damaged:0,spoiled:0,hit:[1]},{id:3,kind:'hail'}],steward:'yes',hurt:-4}};
 sanitizeFireState(s);assert.equal(s.fires.burning.length,1);assert.equal(s.fires.wild,undefined);assert.equal(s.fires.events.length,1);assert.equal(s.fires.steward,undefined);assert.equal(s.fires.hurt,undefined);
 const plain=fresh(64);assert.deepEqual(Object.keys(decodeGame(encodeGame(plain)).state.fires).sort(),['breaks','burning','index','log','nextCheckAt','version']);
});

test('determinism: the same seed gives the same fire, disasters and steward actions',()=>{
 const run=()=>{const g=fresh(65);g.state.weather='drought';const hut=standing(g,'hut',0,0);igniteBuilding(g,hut,'raid');g.tribe(0).wood=100;setFireSteward(g,true);
  for(let i=0;i<30;i++)step(g);return JSON.stringify([g.state.fires,g.state.buildings.length]);};
 assert.equal(run(),run());
});

test('fire UI text: flammability readout, burning percent, risk near a fire, chip; nothing without fire',()=>{
 const g=fresh(66);g.state.weather='drought';const d=downwind(g);const a=standing(g,'hut',0,0),b=standing(g,'hut',d.x*7,d.z*7),st=standing(g,'cistern',-30,0);
 assert.match(fireHoverText(g,b),/very flammable/);assert.match(fireHoverText(g,b),/no water near/);assert.match(fireHoverText(g,st),/fire-resistant/);
 assert.equal(fireChip(g).burning,0);igniteBuilding(g,a,'raid');step(g,1);g.state.fires.burning[0].progress=.3;
 assert.match(fireHoverText(g,a),/^burning \d+%/);assert.ok(fireReadout(g,b).risk>0);assert.match(fireHoverText(g,b),/fire near/);assert.equal(fireChip(g).burning,1);assert.ok(fireChip(g).worst.progress>0);
 const off=fresh(66,{});assert.equal(fireHoverText(off,standing(off,'hut',0,0)),'');assert.equal(fireChip(off),null);
});
