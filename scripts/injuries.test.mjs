// H1 injuries and healers: default off, observed wounds, healer practice, supplies, never lethal, determinism, save round trip.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {tickInjuries,healSpan,bodyNote,lamePace,lameWork,injuryView,injuriesEnabled,sanitizeInjuries,INJURY_RULES,healingMastery} from '../src/game/injuries.ts';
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

test('a tended wound never kills, septic or not: hit points stop at the floor',()=>{ // owner 2026-12-24: infection is the real danger, so one nobody ever tended may kill (next tests)
 const g=fresh(16);const u=people(g)[0];g.state.injuries.supplies={herbs:0,poultices:0,bandages:0};
 for(const p of people(g).slice(1)){p.x=u.x+900;}
 hurt(g,u,.7);const w=g.state.injuries.wounds[0];w.infected=true;w.care=1;step(g,1500);assert.ok(u.hp>0);assert.ok(u.hp>=u.maxHp*INJURY_RULES.infectFloor-1e-6||u.hp>=1);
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

// Owner, 2026-12-24: "People are recovering from wounds forever; should never be more than a couple of seasons."
const SEASON=450,alone=(g,u)=>{for(const p of people(g))if(p!==u)p.x=u.x+900;g.state.injuries.supplies={herbs:0,poultices:0,bandages:0};};
const days=(seed,share)=>{const g=fresh(seed),u=people(g)[0];alone(g,u);hurt(g,u,share);const w=g.state.injuries.wounds[0];let t=0;while(g.state.injuries.wounds.some(x=>x.u===u.id)&&u.hp>0&&t<5000){step(g,5);t+=5;}return {g,u,w,t};};
test('light wounds take days, middling ones about a season, grave ones at most two, with nobody to help',()=>{
 const light=days(31,.09),mid=days(31,.17),grave=days(31,.9);
 assert.ok(light.t<SEASON*.6,`light ${light.t}`);assert.ok(mid.t>SEASON*.5&&mid.t<SEASON*1.4,`middling ${mid.t}`);assert.ok(grave.t<=SEASON*2+10,`grave ${grave.t}`);
 assert.ok(healSpan(light.g,.2)<healSpan(light.g,.5)&&healSpan(light.g,.5)<healSpan(light.g,1));
});
test('a healed person is healed: five old wounds leave no mark for life, and the card says nothing',()=>{
 const g=fresh(32),u=people(g)[0];
 for(let i=0;i<5;i++){u.hp=u.maxHp;hurt(g,u,.2);assert.match(bodyNote(g,u),/wound.*day/);step(g,1000);}
 assert.equal(g.state.injuries.wounds.length,0);assert.equal(bodyNote(g,u),undefined);assert.ok(!u.skills?.inj,'no mark left');
});
test('an old save: marks for life are cleared, and wounds older than two seasons close at once',()=>{
 const g=fresh(33),[a,b]=people(g);hurt(g,b,.8);const s=g.state.injuries;delete s.healRules;s.wounds[0].at=g.state.time-4000;s.wounds[0].infected=true;delete s.wounds[0].septicAt;g.state.time+=4000;s.nextCheckAt=0;
 a.skills={...(a.skills??b.skills),inj:[0,.3]};const d=decodeGame(encodeGame(g));tickInjuries(d,5);
 const A=d.state.units.find(u=>u.id===a.id),B=d.state.units.find(u=>u.id===b.id);assert.equal(A.skills.inj,undefined);assert.equal(bodyNote(d,A),undefined);
 assert.equal(d.state.injuries.wounds.length,0);const low=B.hp;step(d,600);assert.ok(B.hp>low+B.maxHp*.3,'strength comes back');
});
test('a cold season does not stop healing, and weakness from cold does not open a new wound each time the old one closes',()=>{
 const g=fresh(34),u=people(g)[0];alone(g,u);hurt(g,u,.6);g.state.injuries.wounds[0].care=1;const low=u.hp;let opened=0,had=true;
 for(let t=0;t<1800;t+=5){u.coldSeconds=70;step(g,5);const has=g.state.injuries.wounds.some(w=>w.u===u.id);if(has&&!had)opened++;had=has;}
 assert.ok(u.hp>low+u.maxHp*.4,`${low} to ${u.hp}`);assert.equal(opened,0);assert.equal(had,false);
});
test('care, and a neglected infection: over many people the tended mend faster, few of the untended die, few are lamed, and the lame still work',()=>{
 const g=fresh(36),first=people(g)[0],x=first.x,z=first.z;const run=(tended,round)=>{let dead=0,lame=0,time=0;alone(g,first);for(const u of people(g))u.x=x+900;g.tribe(0).items={...(g.tribe(0).items||{}),cloth:tended?20:0};
   const make=(n,dx)=>Array.from({length:n},()=>{const u=g.spawnUnit('worker',x,z,0);u.x=x+dx;u.z=z;return u;}),sick=make(30,0),care=tended?make(30,2):[];
   if(!tended)sick.forEach((u,i)=>u.x=x-2000-i*60);
   step(g,10);g.state.time+=5;for(const u of sick)u.hp=u.maxHp*.15;tickInjuries(g,5);
   for(let t=0;t<1000;t+=5){step(g,5);time+=g.state.injuries.wounds.length*5;}
   for(const u of sick){if(u.hp<=0)dead++;else if(u.lame){lame++;assert.ok(lamePace(u)*lameWork(u)>=.7);assert.match(bodyNote(g,u),/limp|hand/);}}
   assert.equal(g.state.injuries.wounds.length,0);const gone=new Set([...sick,...care]);g.state.units=g.state.units.filter(u=>!gone.has(u));return {dead,lame,time};};
 const sum=t=>{const o={dead:0,lame:0,time:0};for(let i=0;i<4;i++){const r=run(t,i);for(const k in o)o[k]+=r[k]/120;}return o;},good=sum(true),bad=sum(false);
 assert.ok(good.time<bad.time*.8,JSON.stringify({good,bad}));assert.equal(good.dead,0);assert.ok(bad.dead<.4&&good.lame<.12&&bad.lame<.25,JSON.stringify({good,bad}));
});
test('a world without the wound system still mends',()=>{
 const g=fresh(35,{}),u=people(g)[0];u.hp=u.maxHp*.3;for(let i=0;i<120;i++){g.state.time+=5;tickInjuries(g,5);}assert.ok(u.hp>u.maxHp*.8);assert.equal(g.state.injuries,undefined);
});
