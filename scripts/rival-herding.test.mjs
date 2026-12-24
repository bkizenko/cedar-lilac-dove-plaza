import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {validRivalCompetence} from '../src/game/rivalCompetence.ts';
import {RIVAL_HERD_RULES,tickRivalHerding,rivalHerdRoom,rivalHerdOf,rivalHerdHead} from '../src/game/rivalHerding.ts';
import {supplyAccounting} from '../src/game/simulationEvents.ts';
import {CARCASS_MEAT} from '../src/game/hunting.ts';

const P=(economy,growth=.5,military=.5,expansion=.5,diplomacy=.5)=>({economy,growth,military,expansion,diplomacy});
function seeded(seed){let n=(seed*2654435761)>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
function newGame(seed=777){seeded(seed);const g=new Game();g.reset(seed,14,{size:1040,layout:'pangaea'});g.enterAsBand();return g;}
function founded(g,team){const home=g.campOf(team);for(const [type,dx,dz] of [['townhall',0,0],['hut',12,10],['hut',-12,10]]){const b=g.makeBld(type,home.x+dx,home.z+dz,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}g.rebuildWalk?.();return g;}
const setProfiles=(g,a,b)=>{g.state.rivalCompetence.profiles['1']=a;g.state.rivalCompetence.profiles['2']=b;};
const legacy=g=>{delete g.state.rivalCompetence;return g;};
/** Put n wild animals of a species on connected ground near the rival's hall, and make sure the rival has hands. */
function stage(g,team,species='goat',n=6){
 const hall=g.campOf(team);g.state.wildlife=g.state.wildlife.filter(a=>!['goat','sheep'].includes(a.species));
 const proto=g.state.wildlife[0]||{};let placed=0;
 for(let i=0;i<64&&placed<n;i++){const r=14+i*1.3,a=i*2.4,x=hall.x+Math.cos(a)*r,z=hall.z+Math.sin(a)*r;if(!g.walkable(x,z))continue;
  g.state.wildlife.push({...proto,id:g.id(),species,x,y:g.height(x,z),z,facing:0,vx:0,vz:0,wanderT:0,hp:30,maxHp:30,fly:0,scale:1,grazing:{x,z}});placed++;}
 while(g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker').length<5)g.spawnUnit('worker',hall.x,hall.z,team);
 return placed;
}
const run=(g,team,seconds,step=5)=>{const t0=g.state.time;for(let s=0;s<=seconds;s+=step){g.state.time=t0+s;tickRivalHerding(g,team);}};
/** Hunger opens the herd record (a well-fed rival does not start one); then the larder is set to `food`. */
const open=(g,team,food)=>{const t=g.tribe(team);t.food=20;t.foodLots=undefined;tickRivalHerding(g,team);t.food=food;t.foodLots=undefined;return rivalHerdOf(g,team);};
const wildGoats=g=>g.state.wildlife.filter(a=>a.species==='goat'&&a.hp>0).length;

test('without a profile, and for the player and neutral teams, herding does nothing at all',()=>{
 const g=legacy(founded(newGame(),1));stage(g,1);g.tribe(1).food=0;
 const wild=g.state.wildlife.length;
 for(const team of [0,1,2,3]){g.state.time=500;assert.equal(tickRivalHerding(g,team),false);}
 assert.equal(g.state.rivalCompetence,undefined);assert.equal(g.state.wildlife.length,wild);
 const p=founded(newGame(),1);setProfiles(p,P(.9),P(.9));stage(p,1);p.tribe(0).food=0;
 p.state.time=500;assert.equal(tickRivalHerding(p,0),false);assert.equal(tickRivalHerding(p,3),false);assert.equal(p.state.rivalCompetence.herds,undefined);
});

test('a well-fed rival does not start herding; a hungry one with hands does',()=>{
 const g=founded(newGame(),1);setProfiles(g,P(.7),P(.7));stage(g,1);
 g.tribe(1).food=50000;g.state.time=100;assert.equal(tickRivalHerding(g,1),false);assert.equal(rivalHerdOf(g,1),undefined);
 g.tribe(1).food=30;g.state.time=100;tickRivalHerding(g,1);assert.ok(rivalHerdOf(g,1),'hungry: a herd record opens');
 const lone=founded(newGame(),1);setProfiles(lone,P(.7),P(.7));stage(lone,1);for(const u of lone.state.units)if(u.team===1&&u.type==='worker')u.hp=0;lone.tribe(1).food=30;
 lone.state.time=100;assert.equal(tickRivalHerding(lone,1),false,'no hands, no herd');
});

test('animals come from the real wild stock and bait comes from the real larder: nothing is made from nothing',()=>{
 const g=founded(newGame(),1);setProfiles(g,P(.9),P(.2));const n=stage(g,1,'goat',8);assert.ok(n>=6,'fixture '+n);
 const w0=wildGoats(g);g.tribe(1).food=300; // hungry enough to herd, enough to pay bait
 run(g,1,900);
 const h=rivalHerdOf(g,1);assert.ok(h.tamed>=1,'a capable rival tames at least one goat: '+JSON.stringify(h));
 assert.equal(wildGoats(g),w0-h.tamed,'each tamed head retired exactly one wild goat');
 assert.ok(h.goat+h.sheep+h.culled===h.tamed+h.born,'head plus slaughtered equals tamed plus born');
 // no wild animals in reach: the herd cannot grow by taming
 const e=founded(newGame(),1);setProfiles(e,P(.9),P(.2));stage(e,1,'goat',0);e.tribe(1).food=300;run(e,1,900);
 assert.equal(rivalHerdOf(e,1).tamed,0);assert.equal(rivalHerdHead(rivalHerdOf(e,1)),0);
 // no bait, no taming
 const b=founded(newGame(),1);setProfiles(b,P(.9),P(.2));stage(b,1,'goat',8);b.tribe(1).food=0;run(b,1,600);
 assert.equal(rivalHerdOf(b,1)?.tamed||0,0);assert.equal(wildGoats(b),8,'no bait, no wild animal taken');
});

test('bait is paid per attempt whether or not the animal is won, and wild stock only falls on success',()=>{
 const g=founded(newGame(),1);setProfiles(g,P(.9),P(.2));stage(g,1,'goat',8);g.tribe(1).food=300;
 const f0=g.tribe(1).food,w0=wildGoats(g);g.state.time=100;tickRivalHerding(g,1);g.state.time=200;tickRivalHerding(g,1);
 const h=rivalHerdOf(g,1);assert.ok(f0-g.tribe(1).food>=6-1e-6,'bait left the larder');
 assert.ok(w0-wildGoats(g)===h.tamed&&h.tamed<=1);
 assert.ok(supplyAccounting(g,1).foodConsumed>=6-1e-6,'bait is recorded as eaten, so the food ledger balances');
});

test('economy ability: a capable rival tames more, holds more head and breeds sooner than a weak one on the same ground',()=>{
 const cnt={};
 for(const [name,eco] of [['weak',.05],['strong',.95]]){
  const g=founded(newGame(),1);setProfiles(g,P(eco),P(eco));stage(g,1,'goat',12);g.state.time=0;open(g,1,150);
  for(let s=5;s<=3000;s+=5){g.state.time=s;if(g.tribe(1).food<150){g.tribe(1).food=150;g.tribe(1).foodLots=undefined;}tickRivalHerding(g,1);}
  cnt[name]=rivalHerdOf(g,1);cnt[name+'Room']=rivalHerdRoom(g,1);
 }
 assert.ok(cnt.strongRoom>cnt.weakRoom);
 assert.ok(cnt.strong.tamed+cnt.strong.born>cnt.weak.tamed+cnt.weak.born,`strong ${JSON.stringify(cnt.strong)} vs weak ${JSON.stringify(cnt.weak)}`);
 assert.ok(rivalHerdHead(cnt.strong)<=cnt.strongRoom&&rivalHerdHead(cnt.weak)<=cnt.weakRoom,'never past herd room');
});

test('increase needs a pair, room and a fed larder; head never exceeds room',()=>{
 const g=founded(newGame(),1);setProfiles(g,P(.8),P(.8));stage(g,1,'goat',0);g.state.time=0;const h=open(g,1,150);h.goat=1;h.nextBreed=0;g.state.time=400;tickRivalHerding(g,1);assert.equal(h.goat,1,'one animal cannot breed');
 h.goat=2;h.nextBreed=0;g.state.time=430;tickRivalHerding(g,1);assert.equal(h.goat,3,'a pair breeds: '+JSON.stringify(h));assert.equal(h.born,1);
 const full=rivalHerdRoom(g,1);h.goat=full;h.nextBreed=0;h.nextCull=1e9;g.state.time=900;tickRivalHerding(g,1);assert.equal(h.goat,full,'a full herd does not breed');
 h.goat=2;h.nextBreed=0;g.tribe(1).food=5;g.state.time=1000;tickRivalHerding(g,1);assert.equal(h.goat,2,'a starving larder does not breed');
});

test('milk and meat are real: milk arrives in the larder as milk, slaughter pays the animal\'s own carcass meat and removes the head',()=>{
 const g=founded(newGame(),1);setProfiles(g,P(.8),P(.8));stage(g,1,'goat',0);g.state.time=0;const h=open(g,1,300);h.goat=6;h.nextBreed=1e9;h.nextTame=1e9;h.last=0;
 const milk0=g.tribe(1).foodLots?.milk||0;g.state.time=30;tickRivalHerding(g,1);g.state.time=60;tickRivalHerding(g,1);g.state.time=90;tickRivalHerding(g,1);
 assert.ok((g.tribe(1).foodLots?.milk||0)>milk0,'milk reached the larder');
 // famine: hungry village slaughters, and the meat is exactly one goat's carcass
 g.tribe(1).food=2;g.tribe(1).foodLots={};const meat0=g.tribe(1).foodLots.meat||0,total0=g.tribe(1).food;h.nextCull=0;g.state.time=200;
 tickRivalHerding(g,1);assert.equal(h.goat,5);assert.equal(h.culled,1);assert.ok(g.tribe(1).food-total0>=CARCASS_MEAT.goat-1e-6,'meat paid');void meat0;
 // overstock is culled down to room but breeders are kept
 const room=rivalHerdRoom(g,1);h.goat=room+3;h.nextCull=0;g.tribe(1).food=500;for(let s=0;s<20;s++){g.state.time=300+s*40;h.nextBreed=1e9;tickRivalHerding(g,1);}
 assert.ok(h.goat<=room);assert.ok(h.goat>=RIVAL_HERD_RULES.keepBreeders);
});

test('winter fodder is paid from the larder, and when it cannot be paid an animal is slaughtered, not lost',()=>{
 const g=founded(newGame(),1);setProfiles(g,P(.8),P(.8));stage(g,1,'goat',0);g.state.time=0;const h=open(g,1,800);h.goat=6;h.nextBreed=1e9;h.nextTame=1e9;h.nextCull=1e9;
 const Y=g.state.yearLength?g.state.yearLength:1800,winter=3*(Y/4)+5;
 g.state.time=winter;h.last=winter-30;const f0=g.tribe(1).food;tickRivalHerding(g,1);
 assert.ok(h.fodder>0||g.tribe(1).food<f0,'fodder accrues against winter');
 h.fodder=2;g.tribe(1).food=0;g.tribe(1).foodLots={};g.state.time=winter+30;tickRivalHerding(g,1);
 assert.equal(h.goat,5,'unpaid fodder kills one animal for meat');assert.equal(h.culled,1);
});

test('same seed, same herd: herding is deterministic and does not touch Math.random',()=>{
 const sim=()=>{const g=founded(newGame(),1);setProfiles(g,P(.7),P(.3));stage(g,1,'goat',8);g.tribe(1).food=300;const orig=Math.random;let calls=0;Math.random=()=>{calls++;return orig();};
  run(g,1,1500);Math.random=orig;return {h:JSON.stringify(rivalHerdOf(g,1)),calls};};
 const a=sim(),b=sim();assert.equal(a.h,b.h);assert.equal(a.calls,0);
});

test('herds is an optional validated save field and round-trips',()=>{
 const g=founded(newGame(),1);setProfiles(g,P(.7),P(.3));stage(g,1,'goat',6);g.tribe(1).food=300;run(g,1,700);
 const h=rivalHerdOf(g,1);assert.ok(h);
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 assert.deepEqual(decodeGame(raw).state.rivalCompetence.herds['1'],h);
 const bad=[s=>{s.rivalCompetence.herds=[1];},s=>{s.rivalCompetence.herds={'3':{}};},s=>{s.rivalCompetence.herds['1'].goat=-1;},s=>{s.rivalCompetence.herds['1'].goat=1.5;},
  s=>{s.rivalCompetence.herds['1'].sheep=2001;},s=>{s.rivalCompetence.herds['1'].milk='x';},s=>{s.rivalCompetence.herds['1'].nextTame=1/0;},s=>{s.rivalCompetence.herds['1'].tamed=-2;},s=>{delete s.rivalCompetence.herds['1'].last;}];
 for(const mutate of bad){const x=JSON.parse(JSON.stringify(raw));mutate(x.state);assert.equal(validRivalCompetence(x.state,x.state.tribes.length),false);}
 const old=JSON.parse(JSON.stringify(raw));delete old.state.rivalCompetence.herds;assert.doesNotThrow(()=>validateGameSave(old));
});
