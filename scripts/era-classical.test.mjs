// Classical systems: coin and pay, the bread right, sickness that travels, officials, who belongs. Player by hand, Auto, and rivals, through the real game loop.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,run,batch,saved} from './helpers/age-buildings.mjs';
import {eraCards,eraChoice,eraMood,reviewEras} from '../src/game/eras/shared/core.ts';
import {waysOf,coinFaith,soldierHeart,coinPassed} from '../src/game/eras/shared/state.ts';
import {priceLevel,payArmy} from '../src/game/eras/classical/coin.ts';
import {infect,spreadIn,runCourse,illOf,reviewFever} from '../src/game/eras/shared/fever.ts';
import {reviewOffices,ambitionOf,unseen} from '../src/game/eras/classical/officials.ts';
import {workAgeBuildings} from '../src/game/ages/runtime.ts';
import {tradeWorth} from '../src/game/tradeNeeds.ts';
import {adoptGovernment,appointGovernor,governanceOf} from '../src/game/governance.ts';
import {recordLocalFood} from '../src/game/settlements/economy.ts';
import {yearSecondsOf} from '../src/game/calendarPacing.ts';
import {foodInventory} from '../src/game/pantry.ts';
const soldiers=(f,n)=>{const l=f.people.slice(-n);for(const u of l){u.type='spearman';u.militia=true;u.order='hold';}return l;};
const year=f=>yearSecondsOf(f.g.state);
for(const team of [0,1])test(`thin coin pays twice, once (${team?'a rival':'the player'})`,()=>{
 const f=ageFixture(team,3,16),{g,t}=f,mint=f.add('mint');f.add('barracks');soldiers(f,5);Object.assign(t.items,{silver:3,charcoal:4});t.copper=6;
 if(team===0){assert.ok(eraChoice(g,0,mint.id,'coin:thin').accepted);batch(f,'strikeThin');}
 else{t.items.coins=4;payArmy(g,1,.01);waysOf(g,1).coin.pay=true;waysOf(g,1).coin.owed=20;run(g,200,()=>{workAgeBuildings(g,1);return g.state.production?.projects.some(p=>p.recipe==='strikeThin'&&p.phase==='complete');});}
 const c=waysOf(g,team).coin;assert.ok(c.fine<.6,`fineness ${c.fine}`);
 const face=tradeWorth(g,1-team,'coins');assert.equal(tradeWorth(g,team,'coins')>=face*.99,true,'nobody has weighed it yet');
 const other=1-team;(g.tribe(other).items??={}).coins=60;coinPassed(g,team,other,60);assert.ok(coinFaith(g,team)<.6,'whoever handled it knows');assert.ok(tradeWorth(g,team,'coins')<face*.62);
 assert.ok(waysOf(g,other).coin.fine<1,'the thin coins went along');
});
test('wages: coins go into hands, a market brings them back, and unpaid men fight worse and go home',()=>{
 const f=ageFixture(0,3,20),{g,t}=f,b=f.add('barracks');const list=soldiers(f,6);t.items.coins=40;
 assert.ok(eraChoice(g,0,b.id,'coin:pay').accepted);payArmy(g,0,.25);const c=waysOf(g,0).coin;
 assert.ok(c.hands>=17&&c.hands<=19,`${c.hands} in hands`);assert.ok(Math.abs(c.hands+t.items.coins-40)<1e-6,'no coin made or lost');assert.ok(soldierHeart(g,0)>1);
 f.add('market');const before=t.items.coins;const held=c.hands;payArmy(g,0,.0001);assert.ok(t.items.coins!==before||held!==c.hands);
 t.items.coins=0;c.hands=0;t.food=100;t.foodLots={provisions:100};for(let i=0;i<4;i++)payArmy(g,0,.25);
 assert.ok(soldierHeart(g,0)<.95);const left=list.filter(u=>u.disbanding||u.demobilizing||u.type==='worker'&&!u.militia).length;assert.ok(left>=1&&left<6,`${left} went home`);
});
test('too much coin for too little bread: prices climb and people grumble',()=>{
 const f=ageFixture(0,3,12),{g,t}=f;t.items.coins=1;payArmy(g,0,.001);waysOf(g,0).coin.hands=300;assert.ok(priceLevel(g,0)>3);assert.ok(eraMood(g,0).why.includes('Bread costs too many coins'));
});
test('bread given for years becomes a right; stopping it brings people into the street',()=>{
 const f=ageFixture(0,3,30),{g,t}=f,b=f.add('market');t.foodLots={provisions:2500,bread:500};t.food=3000;
 assert.ok(eraChoice(g,0,b.id,'bread:on').accepted);const had=t.food;for(let i=0;i<8;i++)reviewEras(g,0,year(f)/4);
 assert.ok(t.food<had-20);assert.ok(waysOf(g,0).bread.right>.9);assert.ok(eraMood(g,0).calm>=5);
 eraChoice(g,0,b.id,'bread:off');reviewEras(g,0,20);const m=eraMood(g,0);assert.ok(m.why.includes('The bread they counted on has stopped'));assert.ok(m.calm<=-10,`${m.calm}`);
});
test('a rival starts to give bread in a full town, and stops when its store is low',()=>{
 const f=ageFixture(1,3,40),{g,t}=f;t.food=9000;t.foodLots={provisions:9000};reviewEras(g,1,20);assert.equal(waysOf(g,1).bread?.on,true);
 t.food=20;t.foodLots={provisions:20};reviewEras(g,1,20);assert.equal(waysOf(g,1).bread?.on??false,false);
});
test('a sick trader brings fever into a town; shut gates keep it out; those who had it are safe',()=>{
 const caught=shut=>{const f=ageFixture(0,3,50),{g,hall}=f;for(let i=0;i<4;i++){const s=g.spawnUnit('worker',hall.x+i,hall.z+4,1);infect(g,s,'plague');}
  if(shut)eraChoice(g,0,hall.id,'fever:shut');(g.state.ways??={v:1,teams:{}}).teams[0]??={};if(shut)g.state.ways.teams[0].fever={dead:0,shut:true};
  for(let i=0;i<4;i++){spreadIn(g,hall,20);g.state.time+=20;}return{f,n:f.people.filter(u=>illOf(u)).length};};
 const open=caught(false),shut=caught(true);assert.ok(open.n>=4,`${open.n} caught it`);assert.ok(shut.n<open.n/2,`${shut.n} behind shut gates`);
 assert.match(waysOf(open.f.g,0).fever.news,/Plague came to/);
 const {g}=open.f;g.state.time+=5000;runCourse(g);const well=open.f.people.find(u=>u.hp>0&&u.safe?.plague);assert.ok(well);assert.equal(infect(g,well,'plague'),false,'safe for years');
 assert.ok(open.f.people.some(u=>u.hp<=0)||open.n<8,'plague kills some');
});
test('a small village never breeds plague or fever by itself',()=>{const f=ageFixture(0,3,14),{g}=f;for(let i=0;i<400;i++){g.state.time+=20;reviewFever(g,0,20/year(f));}assert.ok(f.people.every(u=>!illOf(u)||illOf(u).k==='flux'));assert.ok(f.people.every(u=>u.hp>0));});
for(const team of [0,1])test(`a far official keeps part of the harvest back until someone walks there and counts (${team?'a rival':'the player'})`,()=>{
 const f=ageFixture(team,3,24),{g,t}=f;if(team===0)(g.state.settlements??={}).capital??=f.hall.id;
 const far=g.makeBld('townhall',f.hall.x+300,f.hall.z,team);g.state.buildings.push(far);g.rebuildWalk();g.state.governance={[team]:{gov:'monarchy',since:0,changed:-1e9,policies:[],governors:{}}};
 const man=g.spawnUnit('worker',far.x+3,far.z+6,team);man.homeHall=far.id;man.ageT=1800*30;assert.ok(appointGovernor(g,team,far.id,man.id).ok);assert.ok(unseen(g,far,f.hall)>.5);
 t.food=20000;t.foodLots={provisions:20000};
 for(let i=0;i<24&&(waysOf(g,team)?.offices?.[far.id]?.food??0)<40;i++){for(let k=0;k<5;k++)recordLocalFood(g,team,{x:far.x,z:far.z},300,'provisions',1);reviewOffices(g,team,.25);}
 const o=waysOf(g,team).offices[far.id];assert.ok(o.food>=25,`${o.food} kept back`);assert.ok(ambitionOf(g,far)>15);const store=t.food,kept=Math.floor(o.food);
 if(team===0){const r=eraChoice(g,0,far.id,'office:count');assert.ok(r.accepted,r.reason);}
 else{o.checked=-1e6;reviewOffices(g,1,.001);}
 assert.ok(o.auditor!==undefined,'someone set out');const walker=g.state.units.find(u=>u.id===o.auditor);assert.ok(Math.hypot(walker.x-far.x,walker.z-far.z)>150,'on foot from home');
 run(g,400,()=>{reviewOffices(g,team,.0001);return !waysOf(g,team).offices[far.id]||waysOf(g,team).offices[far.id].unit!==man.id||waysOf(g,team).offices[far.id].food<1;});
 assert.equal(Object.values(governanceOf(g,team).governors).includes(man.id),false,'out of office');assert.ok(kept>=25&&store>0);
});
test('strangers kept apart are a grievance; sworn in, they are nobody\'s rebels',()=>{
 const f=ageFixture(0,3,20),{g}=f;for(const u of f.people.slice(0,6))u.originTribe={name:'Oru',gen:0,rebel:true};
 assert.ok(eraMood(g,0).why.includes('Those kept apart have no say'));assert.ok(eraChoice(g,0,f.hall.id,'law:citizens').accepted);
 for(let i=0;i<6;i++)reviewEras(g,0,year(f)/3);assert.ok(f.people.every(u=>!u.originTribe));assert.ok(eraMood(g,0).why.includes('Old citizens grudge the new ones'));
});
test('a ready Classical town on Auto takes these up by itself and a save keeps them',()=>{
 const f=ageFixture(0,3,40),{g,t}=f;g.state.autoWorkEnabled=true;for(const b of ['mint','market','barracks','warehouse'])f.add(b);soldiers(f,5);t.items.coins=90;t.food=9000;t.foodLots={provisions:8000,bread:1000};
 const end=g.state.time+70;run(g,120,()=>g.state.time>=end);assert.equal(waysOf(g,0).coin.pay,true);assert.equal(waysOf(g,0).bread?.on,true);infect(g,f.people[0],'fever');
 const back=saved(g);assert.deepEqual(back.state.ways,JSON.parse(JSON.stringify(g.state.ways)));assert.equal(back.state.units.find(u=>u.id===f.people[0].id).ill.k,'fever');
 g.state.ways.teams[0].coin.fine='bad';g.state.ways.teams[9999999]={};assert.equal(saved(g).state.ways.teams[0].coin.fine,1);
 for(const b of g.state.buildings)for(const c of eraCards(g,b)){assert.ok(c.lines.length<=4);for(const l of c.lines)assert.ok(l.length<=110,l);}
 void foodInventory;void adoptGovernment;
});
