// Renaissance as linked troubles: dung for bread or powder, quicksilver and silver, print and strife, debt and unpaid soldiers, sickness from the sea. Player and rival by the same rules.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,openAtAge,rivalBuilds,saved,run} from './helpers/age-buildings.mjs';
import {work} from './helpers/eras.mjs';
import {RENAISSANCE_BUILDINGS} from '../src/game/eras/renaissance/table.ts';
import {ensureFarmDepthState,bankOf} from '../src/game/farmDepth.ts';
import {productionIssue} from '../src/game/production.ts';
import {agePeace,serviceLine,planAgeBuilding,workAgeBuildings} from '../src/game/ages/runtime.ts';
import {modernState,modernOf,modernTeam} from '../src/game/eras/modern.ts';
import {ideasDay} from '../src/game/eras/renaissance/print.ts';
import {blowUp} from '../src/game/eras/renaissance/powder.ts';
import {debtsOf,tickDebts,payArmies,lenderFor} from '../src/game/eras/renaissance/debt.ts';
import {crewsMeet} from '../src/game/eras/renaissance/ocean.ts';
import {outbreakIn,seasonedTo,tickSickness} from '../src/game/eras/sickness.ts';
import {societyRelation,rememberGift} from '../src/game/societyRelations.ts';
import {yearSecondsOf} from '../src/game/calendarPacing.ts';
import {AGE_WORK} from '../src/game/ages/runtime.ts';
const TYPES=Object.keys(RENAISSANCE_BUILDINGS),why=(f,b,r)=>productionIssue(f.g,r,b.id);
const both=(name,fn)=>{for(const team of [0,1])test(`${name} (${team?'a rival':'the player'})`,()=>fn(ageFixture(team,5),team));};
/** Another people with a hall somewhere, known and at peace. */
function other(f,id,x=520,z=520,people=8){const {g}=f,t=g.tribe(id);Object.assign(t,{alive:true,age:5,food:3000,foodLots:{provisions:3000},wood:200,stone:200,items:{}});const hall=g.makeBld('townhall',x,z,id);g.state.buildings.push(hall);for(let i=0;i<people;i++){const u=g.spawnUnit('worker',x-8+i%10*2,z+8+Math.floor(i/10)*2,id);u.homeHall=hall.id;}g.state.conflict='quiet';rememberGift(g,id,f.team);return t;}

test('nine Renaissance buildings open with the age, each with work',()=>{assert.equal(TYPES.length,9);openAtAge(TYPES,5);});
both('saltpetre takes real dung out of the heap the fields wait for',(f,team)=>{
 const {g,t}=f;ensureFarmDepthState(g.state);const heap=bankOf(g.state.farmDepth,team,true);heap.manure=8;const b=f.add('saltpetreWorks');Object.assign(t.items,{straw:20,charcoal:4});
 work(f,'workNitreBeds');assert.ok(heap.manure<2.6,`${heap.manure} left`);assert.equal(t.items.saltpetre,8);assert.match(why(f,b,'workNitreBeds'),/dung heap is too small/);
});
both('or it is dug from under floors, which people hate, and only once in years',f=>{
 const {g,t,team}=f,b=f.add('saltpetreWorks');f.add('hut');t.items.charcoal=4;const calm=agePeace(g,team).calm;
 work(f,'digFloors');assert.equal(t.items.saltpetre,6);assert.equal(agePeace(g,team).calm,calm-6);assert.equal(modernOf(g.state,team).dug,1);modernTeam(g.state,team).dug=50;assert.match(why(f,b,'digFloors'),/dug lately/);
});
both('powder is milled by the load, and a burning mill goes up with what is in store',f=>{
 const {g,t,team}=f,b=f.add('powderMill'),near=f.add('hut');Object.assign(t.items,{saltpetre:12,sulphur:2,charcoal:2});work(f,'millPowder');assert.equal(t.items.gunpowder,20);
 near.x=b.x+8;near.z=b.z;const hp=near.hp;assert.equal(blowUp(g,b),true);assert.equal(t.items.gunpowder,8);assert.ok(near.hp<hp*.8);
 t.items.gunpowder=2;assert.equal(blowUp(g,b),false,'an empty mill only burns');
});
both('quicksilver ruins its maker; forced turns save coin and cost peace; silver needs far less ore',f=>{
 const {g,t,team}=f;f.add('mercuryWorks');f.add('silverYard');Object.assign(t.items,{sulphur:8,charcoal:4,coins:8,saltLoaf:1});
 const p=work(f,'roastPaid');void p;assert.equal(t.items.coins,0);assert.equal(t.items.mercury,3);const hurt=f.people.filter(u=>u.maxHp<f.people[11].maxHp||(u.sickUntil??0)>g.state.time);assert.equal(hurt.length,1);const calm=agePeace(g,team).calm;
 work(f,'roastForced');assert.equal(agePeace(g,team).calm,calm-7);t.items.silverLeadOre=12;work(f,'mixSilver');assert.equal(t.items.silver,4);assert.equal(t.items.mercury,5);
});
both('print spreads a teaching; a people split in half quarrels; ban, join and debate each do something else',f=>{
 const {g,t,team}=f;f.add('printShop');Object.assign(t.items,{paper:20,ink:4});work(f,'printBooks');assert.equal(t.items.book,5);assert.ok(modernOf(g.state,team).split>0);
 const m=modernTeam(g.state,team);m.split=.5;const torn=agePeace(g,team).calm;assert.ok(torn<=-12);
 work(f,'holdDebate');assert.ok(agePeace(g,team).calm>torn+7,'heard, both live side by side');
 work(f,'burnBooks');assert.ok(Math.abs(m.split-.34)<.03);assert.ok(agePeace(g,team).why.includes('Books were burnt'));assert.equal(t.items.book,3);
 m.split=.9;work(f,'printTeaching');assert.equal(m.split,1);assert.ok(!agePeace(g,team).why.some(w=>/teaching/.test(w)),'one people again');
});
test('ideas cross to peoples who read, not to those without books',()=>{
 const f=ageFixture(0,5),{g}=f,a=other(f,1),b=other(f,2,-520,520);modernTeam(g.state,0).split=.6;f.t.items.book=4;a.items.book=3;ideasDay(g);assert.ok(modernOf(g.state,1).split>0);assert.equal(modernOf(g.state,2).split,0);void b;
});
both('coin is lent by a real people, paid back with more, and who does not pay is shut out',(f,team)=>{
 const {g,t}=f,rich=other(f,2);rich.items.coins=200;const b=f.add('countingHouse');assert.equal(lenderFor(g,team),2);work(f,'borrowCoins');
 assert.equal(t.items.coins,40);assert.equal(rich.items.coins,160);const half=yearSecondsOf(g.state)/2;g.state.time+=half;tickDebts(g);assert.equal(t.items.coins,28);assert.equal(rich.items.coins,172);
 t.items.coins=0;const grudge=societyRelation(g,2,team).grievance;for(let i=0;i<3;i++){g.state.time+=half;tickDebts(g);}
 assert.equal(debtsOf(g,team).length,0);assert.ok(societyRelation(g,2,team).grievance>grudge+.2);assert.match(why(f,b,'borrowCoins'),/did not pay/);
});
both('gunmen want coin twice a year, then food, then they help themselves',(f,team)=>{
 const {g,t}=f;for(let i=0;i<4;i++)g.spawnUnit('arquebusier',5+i,45,team);t.items.coins=20;const half=yearSecondsOf(g.state)/2+1;payArmies(g);assert.equal(t.items.coins,20,'nothing owed on the first day');
 g.state.time+=half;payArmies(g);assert.equal(t.items.coins,12);t.items.coins=1;const food=t.food;g.state.time+=half;payArmies(g);assert.ok(t.food<food-39);assert.equal(t.items.coins,1);
 t.food=0;t.foodLots={};g.state.time+=half;payArmies(g);assert.equal(t.items.coins,0);assert.ok(agePeace(g,team).why.includes('Soldiers have not been paid'));
});
both('a crowded far people brings its fever by ship; a lazaret stops it; survivors are seasoned',(f,team)=>{
 const {g}=f,far=other(f,2,520,520,34);const herd=()=>{g.state.livestock=Array.from({length:8},(_,i)=>({id:900000+i,team:2,hp:10,maxHp:10,species:'goat',x:520,z:530}));};f.grow(24);
 f.add('lazaret');f.t.foodLots.bread=20;f.t.food+=20;work(f,'holdShips');herd();crewsMeet(g,2,team);assert.equal(outbreakIn(g,team),undefined,'kept apart');
 g.state.buildings.find(b=>b.type==='lazaret').service.until=0;g.state.time+=1;crewsMeet(g,2,team);const o=outbreakIn(g,team);assert.ok(o);assert.equal(outbreakIn(g,2),undefined);
 const before=g.state.units.filter(u=>u.team===team&&u.hp>0).length;let most=0;for(let i=0;i<60&&outbreakIn(g,team);i++){g.state.time+=20;tickSickness(g);most=Math.max(most,o.had.length);}
 assert.equal(outbreakIn(g,team),undefined,'it ends');assert.ok(most>4,`${most} fell ill`);const after=g.state.units.filter(u=>u.team===team&&u.hp>0).length;assert.ok(after>=before*.69,'most live');
 assert.ok(seasonedTo(g,team,'sea:2'));crewsMeet(g,2,team);assert.equal(outbreakIn(g,team),undefined);void far;
});
const war=f=>{const {g}=f,o=f.team===0?1:0;g.tribe(o).alive=true;g.isFoe=()=>true;};
const need={saltpetreWorks:f=>{f.grow(16);f.add('barracks');},powderMill:f=>{f.add('barracks');Object.assign(f.t.items,{saltpetre:14,sulphur:3,charcoal:6});},
 mercuryWorks:f=>{f.grow(18);Object.assign(f.t.items,{sulphur:8,charcoal:4,silverLeadOre:14,coins:30});},silverYard:f=>{f.grow(16);Object.assign(f.t.items,{silverLeadOre:14,mercury:2,saltLoaf:2});},
 printShop:f=>{f.grow(20);f.t.iron=20;Object.assign(f.t.items,{paper:8,ink:2});}};
for(const type of Object.keys(need))test(`a rival builds and works a ${type} when its stores say so`,()=>{rivalBuilds(type,5,f=>{if(type==='saltpetreWorks'){war(f);Object.assign(f.t.items,{straw:20,charcoal:4});f.g.state.livestock=[1,2,3].map(i=>({id:900000+i,team:1,hp:10,maxHp:10,species:'goat',x:0,z:45}));}need[type](f);});});
test('a rival takes up paid work again after its maker was called away',()=>{
 const f=ageFixture(1,5),{g,t}=f;f.add('printShop');Object.assign(t.items,{paper:6,ink:1});let p;run(g,120,()=>{workAgeBuildings(g,1);p=g.state.production?.projects.find(p=>p.recipe==='printBooks');return p?.phase==='working';});
 g.interruptMission(g.state.units.find(u=>u.id===p.actorId));assert.equal(p.phase,'paused');run(g,300,()=>p.phase==='complete');assert.equal(t.items.book,5);
});
test('Auto uses the same planner, and nothing is laid out without need',()=>{const f=ageFixture(0,5);f.g.state.autoWorkEnabled=true;assert.equal(planAgeBuilding(f.g,0),null);need.printShop(f);let got;for(let i=0;i<6&&got!=='printShop';i++){got=planAgeBuilding(f.g,0);const b=f.g.state.buildings.at(-1);b.build=1;b.hp=b.maxHp;f.g.rebuildWalk();Object.assign(f.t,{wood:900,stone:600});}assert.equal(got,'printShop');});
test('fields come before powder in peace; war turns it round',()=>{
 const f=ageFixture(1,5);ensureFarmDepthState(f.g.state);bankOf(f.g.state.farmDepth,1,true).manure=8;f.add('barracks');const c={g:f.g,team:1,pop:20,it:{},lots:{bread:0},iron:0,has:()=>0,done:t=>t==='barracks'},bed=AGE_WORK.saltpetreWorks.find(w=>w.recipe==='workNitreBeds');
 f.g.isFoe=()=>false;assert.equal(bed.want(c),false);f.g.isFoe=()=>true;assert.equal(bed.want(c),true);
});
test('saves keep it all, repair what is broken, and old saves have none',()=>{
 const f=ageFixture(0,5),{g}=f;for(const type of TYPES)f.add(type);other(f,1);const m=modernState(g.state);modernTeam(g.state,0).split=.4;m.debts.push({from:1,team:0,each:12,left:4,dueAt:g.state.time+50,missed:0});m.seasoned['sea:1']=[0];
 let r=saved(g);assert.equal(r.state.modern.debts.length,1);assert.equal(modernOf(r.state,0).split,.4);assert.ok(r.state.buildings.some(b=>b.type==='printShop'));
 m.debts.push({from:99,team:0,each:NaN,left:1,dueAt:0,missed:0});m.teams['0'].loom=7;r=saved(g);assert.equal(r.state.modern.debts.length,1);assert.equal(r.state.modern.teams['0'].loom,1);
 delete g.state.modern;r=saved(g);assert.equal(r.state.modern,undefined);assert.equal(typeof serviceLine(r,r.state.buildings.find(b=>b.type==='lazaret')),'string');void run;
});
