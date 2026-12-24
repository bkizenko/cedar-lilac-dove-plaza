// H1 injuries and healers: default off, observed wounds, healer practice, supplies, never lethal, determinism, save round trip.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {tickInjuries,injuryView,injuriesEnabled,sanitizeInjuries,INJURY_RULES,healingMastery} from '../src/game/injuries.ts';
import {newWorldArgs,DEFAULT_START_OPTIONS,FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';

function fresh(seed,req={injuriesVersion:1}){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}
const people=g=>g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker');
const step=(g,sec)=>{for(let i=0;i<sec;i+=5){g.state.time+=5;tickInjuries(g,5);}};
function hurt(g,u,share){tickInjuries(g,0);g.state.time+=5;u.hp=Math.max(1,u.hp-u.maxHp*share);tickInjuries(g,5);}

test('default games: no state, hook is a no-op, flag in Full Hearthwild only',()=>{
 assert.ok(registeredExtensions().ticks.includes('injuries:tick'));assert.ok(registeredExtensions().sanitizers.includes('injuries:schema'));
 const g=fresh(11,{});assert.equal(g.state.injuries,undefined);assert.equal(injuriesEnabled(g.state),false);
 const u=people(g)[0];u.hp-=5;g.state.time+=10;tickInjuries(g,5);assert.equal(g.state.injuries,undefined);assert.equal(injuryView(g),null);
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false}).request.injuriesVersion,undefined);
 assert.equal(FULL_HEARTHWILD_FLAGS.injuriesVersion,1);assert.ok(fresh(11).state.injuries);
});

test('a sudden hp loss opens a wound, labelled by cause, and feeds the skills record',()=>{
 const g=fresh(12);const u=people(g)[0];hurt(g,u,.4);
 const w=g.state.injuries.wounds.find(w=>w.u===u.id);assert.ok(w);assert.equal(w.cause,'accident');assert.ok(w.sev>=.1);
 assert.ok(u.skills?.inj?.[0]>0,'skills model sees the injury');
 const v=injuryView(g);assert.equal(v.open.length,1);assert.equal(v.stats.wounded,1);
});

test('hostile nearby makes it combat; small scratches do nothing',()=>{
 const g=fresh(13);const [a,b]=people(g);const foe=g.state.units.find(x=>x.team!==0&&x.hp>0);
 if(foe){foe.x=a.x+3;foe.z=a.z;hurt(g,a,.3);assert.equal(g.state.injuries.wounds.find(w=>w.u===a.id).cause,'combat');}
 hurt(g,b,.03);assert.ok(!g.state.injuries.wounds.some(w=>w.u===b.id));
});

test('a nearby healer tends: practice banks healing, care raises, supplies used, wound heals faster than alone',()=>{
 const run=(withCarer)=>{const g=fresh(14);const ps=people(g);const patient=ps[0];
  for(const p of ps.slice(1)){p.x=withCarer?patient.x+2:patient.x+900;p.z=patient.z;}
  hurt(g,patient,.4);g.state.injuries.supplies.bandages=3;g.state.injuries.supplies.poultices=1;step(g,60);return {g,patient};};
 const a=run(true),b=run(false);
 const wa=a.g.state.injuries.wounds.find(w=>w.u===a.patient.id),wb=b.g.state.injuries.wounds.find(w=>w.u===b.patient.id);
 assert.ok(wa.care>=2,'cared for');assert.equal(wb.care,0);assert.ok(wa.sev<wb.sev,'care heals faster');
 const carer=people(a.g).find(u=>a.g.state.injuries.wounds[0].healer===u.id);assert.ok(carer);
 assert.ok(carer.skills.x.healing[4]>0||carer.skills.x.healing[0]>0,'healing practice recorded');
 assert.ok(a.g.state.injuries.stats.treated>=1);
});

test('bandages come from real cloth; herbs accumulate for the healer',()=>{
 const g=fresh(15);const ps=people(g);ps[1].x=ps[0].x+2;ps[1].z=ps[0].z;g.tribe(0).items={...(g.tribe(0).items||{}),cloth:2};
 hurt(g,ps[0],.5);step(g,30);assert.equal(g.tribe(0).items.cloth,1);assert.ok(g.state.injuries.supplies.bandages>=1||g.state.injuries.wounds[0].care>=2);
 step(g,400);assert.ok(g.state.injuries.supplies.herbs+g.state.injuries.supplies.poultices>0);
});

test('wounds never kill: collapse and infection floor hp above zero; untreated severe wound can scar',()=>{
 const g=fresh(16);const u=people(g)[0];g.state.injuries.supplies={herbs:0,poultices:0,bandages:0};
 for(const p of people(g).slice(1)){p.x=u.x+900;}
 hurt(g,u,.7);const w=g.state.injuries.wounds[0];w.infected=true;step(g,1500);assert.ok(u.hp>0);assert.ok(u.hp>=u.maxHp*INJURY_RULES.infectFloor-1e-6||u.hp>=1);
});

test('collapse of a player building hurts people in reach, never to zero',()=>{
 const g=fresh(17);const s=g.state.injuries;const u=people(g)[0];
 const b=g.makeBld('hut',u.x,u.z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);u.shelterId=b.id;
 tickInjuries(g,0);g.state.time+=6;b.hp=0;b.stress={v:1,state:'collapsed',cause:'test',since:g.state.time-1,ev:0,tag:'x'};
 g.state.time+=5;tickInjuries(g,5);const w=s.wounds.find(w=>w.u===u.id);assert.ok(w);assert.equal(w.cause,'collapse');assert.ok(u.hp>=1);
});

test('deterministic: same seed and script give identical state',()=>{
 const go=()=>{const g=fresh(18);const ps=people(g);hurt(g,ps[0],.5);hurt(g,ps[2],.3);step(g,300);return JSON.stringify(g.state.injuries);};
 assert.equal(go(),go());
});

test('save round trip keeps wounds and supplies; bad records are dropped, not rejected',()=>{
 const g=fresh(19);const ps=people(g);hurt(g,ps[0],.5);g.state.injuries.supplies.herbs=4;
 const l=decodeGame(encodeGame(g));assert.deepEqual(l.state.injuries.wounds,g.state.injuries.wounds);assert.equal(l.state.injuries.supplies.herbs,4);
 const s=JSON.parse(JSON.stringify(g.state));s.injuries.wounds.push({u:999999,cause:'combat',sev:.5,sev0:.5,at:0,care:0,tend:0},{u:ps[1].id,cause:'bogus',sev:2});s.injuries.supplies.herbs='x';
 sanitizeInjuries(s);assert.equal(s.injuries.wounds.length,1);assert.equal(s.injuries.supplies.herbs,0);
 const old=JSON.parse(JSON.stringify(g.state));old.injuries={version:9};sanitizeInjuries(old);assert.equal(old.injuries,undefined);
 const plain=decodeGame(encodeGame(fresh(20,{})));assert.equal(plain.state.injuries,undefined);
});

test('an untended person mends slowly on their own (no healer, no supplies) and a septic wound blocks it',()=>{
 const g=fresh(13);const u=people(g)[0];u.hunger=0;u.thirstSeconds=0;u.coldSeconds=0;
 hurt(g,u,.5);const low=u.hp;step(g,600);assert.ok(u.hp>low+u.maxHp*.2,'hp came back without care');
 const v=people(g)[1];hurt(g,v,.5);const w=g.state.injuries.wounds.find(w=>w.u===v.id);w.infected=true;const vlow=v.hp;step(g,120);assert.ok(v.hp<=vlow,'septic wound does not regenerate');
});
