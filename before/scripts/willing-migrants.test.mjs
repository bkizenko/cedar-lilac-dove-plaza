import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {WILLING_RULES,migrationPull,migrationPush,reviewWillingMigrants,tickWillingMigrants,validWillingState,willingArrivalsThisYear} from '../src/game/willingMigrants.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
/** Flat dry world, a finished hall and ample food for us; one rival (team 1) in trouble with several adults standing near our hall. */
function fixture(){
 const g=new Game();g.reset(123456);g.enterIsland();g.world.heights.fill(4);g.state.weather='clear';
 const hall=g.makeBld('townhall',0,0,0);hall.build=1;const rh=g.makeBld('townhall',60,0,1);rh.build=1;g.state.buildings=[hall,rh];
 g.state.units=[];g.rebuildWalk();g.state.time=1200;
 for(let i=0;i<4;i++)g.spawnUnit('worker',i*2,5,0);
 const t=g.tribe(0);t.food=4000;t.foodLots={provisions:4000};
 const donors=[];for(let i=0;i<8;i++){const u=g.spawnUnit('worker',40+i*2,5,1);u.ageT=20*1800;u.maturesAt=undefined;donors.push(u);}
 const r=g.tribe(1);r.food=0;r.foodLots={};r.alive=true;
 for(const o of g.state.tribes)if(o.id!==0&&o.id!==1&&o.id!==3)o.alive=false;
 g.state.growthPolicy='welcome';g.rebuildWalk();
 return{g,donors};
}
const force=(g)=>{for(let w=5;w<400;w++){const u=reviewWillingMigrants(g,w);if(u)return{u,w};}return null;};
test('pull measures food, housing and safety; a hungry cramped or besieged village is less attractive',()=>{
 const{g}=fixture();const good=migrationPull(g,0);assert.ok(good.score>=WILLING_RULES.minimumPull,JSON.stringify(good));
 g.tribe(0).food=0;g.tribe(0).foodLots={};const poor=migrationPull(g,0);assert.ok(poor.food<good.food&&poor.score<good.score);
 const f=fixture();for(let i=0;i<40;i++)f.g.spawnUnit('worker',i%8,8+(i>>3),0);assert.ok(migrationPull(f.g,0).housing<good.housing);
});
test('push comes from the neighbour trouble: hunger raises it',()=>{
 const{g}=fixture();assert.ok(migrationPush(g,1)>=WILLING_RULES.minimumPush);g.tribe(1).food=100000;g.tribe(1).foodLots={provisions:100000};assert.ok(migrationPush(g,1)<migrationPush(fixture().g,1));
});
test('a willing adult walks to our hall: changes society, not copied; donor keeps adults; deterministic',()=>{
 const run=()=>{const{g,donors}=fixture();const before=g.state.units.length;const r=force(g);return{g,r,before,donors};};
 const a=run();assert.ok(a.r,'someone eventually comes');const{u}=a.r;
 assert.equal(u.team,0);assert.equal(a.g.state.units.length,a.before,'nobody created or deleted');assert.equal(a.g.state.units.filter(x=>x.id===u.id).length,1);
 assert.ok(u.x>=30,'still stands where they lived and walks over land');
 assert.ok(a.g.state.units.filter(x=>x.team===1&&x.type==='worker').length>=WILLING_RULES.donorMinAdults);
 const b=run();assert.equal(b.r.u.id,u.id);assert.equal(b.r.w,a.r.w,'same seed, same window');
});
test('capped per year, per review and by housing; stable policy and foes refuse',()=>{
 const{g}=fixture();let got=0;for(let w=5;w<5+WILLING_RULES.yearSeconds/WILLING_RULES.reviewSeconds-1;w++){g.state.time=w*WILLING_RULES.reviewSeconds;if(reviewWillingMigrants(g,w))got++;}
 assert.ok(got<=WILLING_RULES.maxPerYear);assert.equal(willingArrivalsThisYear(g),got);
 const s=fixture();s.g.state.growthPolicy='stable';assert.equal(force(s.g),null,'stable refuses');
 const h=fixture();for(let i=0;i<h.g.popCap(0);i++)h.g.spawnUnit('worker',i%8,8+(i>>3),0);assert.equal(force(h.g),null,'no housing, no arrivals');
 const cap=fixture();cap.g.state.willingMigrants={version:1,arrivals:Array.from({length:WILLING_RULES.maxPerYear},()=>({at:cap.g.state.time,from:1})),lastWindow:-1};assert.equal(force(cap.g),null,'yearly cap holds');
 const one=fixture();one.g.state.time=0;tickWillingMigrants(one.g);assert.equal(one.g.state.willingMigrants,undefined,'nothing before the first minutes');
});
test('a window reviews once; ledger saves and validates; old saves have none',()=>{
 const{g}=fixture();const r=force(g);assert.ok(r);assert.equal(reviewWillingMigrants(g,r.w),null,'same window does not roll twice');
 const c=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.equal(c.state.willingMigrants.arrivals.length,g.state.willingMigrants.arrivals.length);
 assert.ok(validWillingState(undefined,10));assert.ok(!validWillingState({version:1,arrivals:[{at:99,from:1}],lastWindow:1},10));assert.ok(!validWillingState({version:1,arrivals:[],lastWindow:'x'},10));
 const old=decodeGame(JSON.parse(JSON.stringify(encodeGame(fixture().g))));assert.equal(old.state.willingMigrants,undefined);
});
