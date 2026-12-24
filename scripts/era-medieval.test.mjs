// Medieval systems: whose mill, scarce hands, heavy plough and resting fields, guilds, fairs and credit, books. Player by hand, Auto, and rivals.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,run,batch,saved} from './helpers/age-buildings.mjs';
import {eraChoice,eraMood,reviewEras} from '../src/game/eras/shared/core.ts';
import {waysOf,coinOf,fairNow,fairDues} from '../src/game/eras/shared/state.ts';
import {payArmy} from '../src/game/eras/classical/coin.ts';
import {breakIn,reviewMill,MILL} from '../src/game/eras/medieval/mill.ts';
import {reviewHands} from '../src/game/eras/medieval/hands.ts';
import {heavyGround,turned,restThird,ploughsWanted} from '../src/game/eras/medieval/fields.ts';
import {reviewLords,LORD} from '../src/game/eras/medieval/lord.ts';
import {greed} from '../src/game/eras/classical/officials.ts';
import {appointGovernor} from '../src/game/governance.ts';
import {reviewFair,FAIR} from '../src/game/eras/medieval/town.ts';
import {notifyProductionPractice,farmYieldFactor} from '../src/game/extensions.ts';
import {workAgeBuildings} from '../src/game/ages/runtime.ts';
import {settlementCraftRate} from '../src/game/settlementSkills.ts';
import {lessonRate} from '../src/game/ages/serving.ts';
import {tradeReviewSeconds} from '../src/game/tradeNeeds.ts';
import {yearSecondsOf} from '../src/game/calendarPacing.ts';
const year=f=>yearSecondsOf(f.g.state);
const grind=(f,b,n=26)=>{f.t.items.flour=(f.t.items.flour??0)+n;notifyProductionPractice(f.g,{team:f.team,recipe:'grindGrainWindmill',makerId:f.people[0].id,outputs:{flour:n},useful:n,success:true,project:{workplace:b.id}});};
test('the ruler\'s mill: one sack in thirteen pays soldiers, feeds people in hunger, and is broken into when they have had enough',()=>{
 const f=ageFixture(0,4,20),{g,t}=f,b=f.add('windmill'),yard=f.add('barracks');assert.ok(eraChoice(g,0,b.id,'mill:ruler').accepted);grind(f,b,26);
 assert.equal(waysOf(g,0).coin.flour,2);assert.equal(t.items.flour,24);
 const man=f.people.at(-1);man.type='spearman';man.militia=true;man.order='hold';eraChoice(g,0,yard.id,'coin:pay');t.items.coins=1;eraChoice(g,0,yard.id,'coin:pay');payArmy(g,0,.1);assert.ok(waysOf(g,0).coin.flour<1.2,'paid in flour first');
 for(let i=0;i<60;i++)grind(f,b,26);const m=waysOf(g,0).mill;assert.ok(m.anger>=MILL.break);const barn=waysOf(g,0).coin.flour;assert.ok(barn>50);
 for(const u of f.people){u.x=b.x+4;u.z=b.z+5;}const guards=f.people.slice(0,3);for(const u of guards){u.type='spearman';u.militia=true;}
 assert.equal(breakIn(g,0,m,b),false,'three guards stop it');for(const u of guards){u.type='worker';u.militia=false;}
 const flour=t.items.flour;assert.equal(breakIn(g,0,m,b),true);assert.equal(m.rule,'free');assert.ok(b.hp<=b.maxHp*.51);assert.ok(Math.abs(t.items.flour-flour-barn)<1e-6,'what was taken goes home');
});
test('the toll barn opens by itself when hunger is near, and the town can buy its mill',()=>{
 const f=ageFixture(0,4,20),{g,t}=f,b=f.add('windmill');eraChoice(g,0,b.id,'mill:ruler');grind(f,b,260);t.food=5;t.foodLots={provisions:5};reviewMill(g,0,.01);assert.equal(waysOf(g,0).coin.flour,0);assert.ok(t.items.flour>=259.9);
 assert.equal(eraChoice(g,0,b.id,'mill:town').accepted,false);coinOf(g,0).hands=30;assert.ok(eraChoice(g,0,b.id,'mill:town').accepted);assert.equal(t.items.coins,MILL.price);grind(f,b,26);assert.equal(waysOf(g,0).coin.flour,0,'no toll in the town\'s mill');
});
test('a rival king with soldiers takes the toll at his mill',()=>{
 const f=ageFixture(1,4,20),{g}=f,b=f.add('watermill');g.state.governance={1:{gov:'monarchy',since:0,changed:0,policies:[],governors:{}}};for(const u of f.people.slice(-4)){u.type='spearman';u.militia=true;}
 reviewMill(g,1,.01);assert.equal(waysOf(g,1).mill.rule,'ruler');grind(f,b,26);assert.equal(waysOf(g,1).coin.flour,2);
});
test('after a great dying those left ask for more: paid from the store, or bound and slipping away to a people that pays',()=>{
 const f=ageFixture(0,4,40),{g,t}=f;g.state.governance={0:{gov:'chiefdom',since:0,changed:-1e9,policies:[],governors:{}}};reviewHands(g,0,.01);for(const u of f.people.slice(0,16))u.hp=0;g.state.units=g.state.units.filter(u=>u.hp>0);
 reviewHands(g,0,.01);const h=waysOf(g,0).hands;assert.ok(h.short>.5);assert.ok(eraMood(g,0).why.includes('Scarce hands ask for more'));
 t.items.coins=60;assert.ok(eraChoice(g,0,f.hall.id,'hands:pay').accepted);reviewHands(g,0,.25);assert.ok(t.items.coins<60);assert.ok(Math.abs(waysOf(g,0).coin.hands+t.items.coins-60)<1e-6);assert.ok(eraMood(g,0).why.includes('Labour is well paid'));
 // a neighbour close by with room
 const near=g.makeBld('townhall',f.hall.x+90,f.hall.z,1);g.state.buildings.push(near);for(let i=0;i<3;i++)g.state.buildings.push(g.makeBld('house',near.x+16+i*12,near.z+16,1));g.spawnUnit('worker',near.x+3,near.z+5,1);
 Object.assign(g.tribe(1),{alive:true,food:4000,foodLots:{provisions:4000},hostile:false});g.rebuildWalk();
 eraChoice(g,0,f.hall.id,'hands:bind');const mine=g.popNow(0);for(let i=0;i<60&&g.popNow(0)===mine;i++){g.state.time+=20;h.short=1;h.peak=80;reviewHands(g,0,.0001);}
 assert.equal(g.popNow(0),mine-1,'one slipped away');assert.ok(g.state.units.some(u=>u.team===1&&u.homeHall===near.id&&u.recalled));
});
test('a heavy plough and a team of beasts open wet ground, gain nothing on dry slopes, and tire the soil until a third rests',()=>{
 const f=ageFixture(0,4,12),{g,t}=f;const fields=[];for(let i=0;i<4;i++){const b=g.makeBld('farm',-60-i*22,40,0);b.cropType='grain';g.state.buildings.push(b);fields.push(b);}g.rebuildWalk();
 const wet=g.waterAt(fields[0].x,fields[0].z);const up=4-wet;assert.ok(Number.isFinite(up));g.world.heights.fill(wet+2.5);assert.ok(heavyGround(g,fields[0])>.8);
 const plain=farmYieldFactor(g,fields[0],'grain');t.items.heavyPlough=1;g.state.time+=6;assert.equal(turned(g,0).size,0,'nothing without beasts');
 g.state.livestock=[0,1].map(i=>({id:g.id(),team:0,species:'cattle',hp:10,maxHp:10,x:0,z:0,pen:0}));g.state.time+=6;assert.equal(turned(g,0).size,3);
 const best=fields.find(b=>turned(g,0).has(b.id));assert.ok(farmYieldFactor(g,best,'grain')>plain*1.18);
 g.world.heights.fill(wet+12);g.state.time+=6;assert.equal(turned(g,0).size,0,'dry and light');g.world.heights.fill(wet+2.5);
 for(const b of fields)b.fertility=.7;g.state.time=Math.ceil(g.state.time/year(f))*year(f)+5;assert.equal(restThird(g,0),1);assert.equal(fields.filter(b=>b.fallowYear!==undefined).length,1);
});
for(const team of [0,1])test(`the wheelwright builds a heavy plough where there is ground and beasts for it (${team?'a rival':'Auto'})`,()=>{
 const f=ageFixture(team,4,16),{g,t}=f;const b0=g.makeBld('farm',-60,40,team);g.state.buildings.push(b0);const wet=g.waterAt(-60,40);g.world.heights.fill(wet+2.5);f.add('wheelwright');if(team)f.add('stables');else g.state.livestock=[0,1].map(i=>({id:g.id(),team:0,species:'cattle',hp:10,maxHp:10,x:0,z:0,pen:0}));
 t.iron=20;g.rebuildWalk();assert.ok(ploughsWanted(g,team)>0);run(g,500,()=>{workAgeBuildings(g,team);return (t.items.heavyPlough??0)>=1;});assert.ok(t.iron<=16);
});
test('masters only: faster shops, few learners; open to all: the other way about',()=>{
 const f=ageFixture(0,4),{g,t}=f,b=f.add('guildHall'),shop=f.add('workshop');t.items.cloth=1;const base=settlementCraftRate(g,shop,'weaveCloth');batch(f,'holdGuild');const learn=lessonRate(g,0);
 eraChoice(g,0,b.id,'guild:closed');const fast=settlementCraftRate(g,shop,'weaveCloth')/base;assert.ok(fast>1.15);assert.ok(lessonRate(g,0)<learn*.7);
 eraChoice(g,0,b.id,'guild:open');assert.ok(settlementCraftRate(g,shop,'weaveCloth')/base<fast);assert.ok(lessonRate(g,0)>learn);
});
for(const team of [0,1])test(`an autumn fair brings traders, dues and credit, and an unpaid letter ends it (${team?'a rival':'the player'})`,()=>{
 const f=ageFixture(team,4,20),{g,t}=f,b=f.add('market'),other=team?2:1;Object.assign(g.tribe(other),{alive:true,hostile:false,items:{coins:200}});if(!g.state.buildings.some(x=>x.team===other))g.state.buildings.push(g.makeBld('townhall',200,-200,other));g.spawnUnit('worker',200,-190,other);
 if(team===0)assert.ok(eraChoice(g,0,b.id,'fair:on').accepted);const wait=tradeReviewSeconds(g,team),food=t.food;
 g.state.time=Math.ceil(g.state.time/year(f))*year(f)+year(f)*.55;reviewFair(g,team,.001);assert.equal(fairNow(g,team),true);assert.ok(Math.abs(food-t.food-FAIR.bread)<1e-6);assert.ok(tradeReviewSeconds(g,team)<wait*.6);
 fairDues(g,other,team,55);assert.equal(t.items.coins,5);
 if(team===0){const r=eraChoice(g,0,b.id,'fair:borrow');assert.ok(r.accepted,r.reason);}else{t.items.coins=0;const c=coinOf(g,1);c.pay=true;c.owed=90;reviewFair(g,1,.0001);}
 const w=waysOf(g,team).fair;assert.equal(w.loan.n,FAIR.loan);const lent=w.loan.from;t.items.coins=0;g.state.time+=year(f)*2.1;reviewFair(g,team,2.1);assert.equal(w.loan,undefined);assert.ok(w.burnt.includes(lent),'never again from them');
});
for(const team of [0,1])test(`land for service costs no coin, and a season away is all they owe (${team?'a rival':'the player'})`,()=>{
 const f=ageFixture(team,4,20),{g,t}=f,b=f.add('barracks');for(let i=0;i<3;i++)g.state.buildings.push(g.makeBld('farm',-60-i*22,40,team));g.state.governance={[team]:{gov:'feudalKingdom',since:0,changed:0,policies:[],governors:{}}};
 const men=f.people.slice(-4);for(const u of men){u.type='spearman';u.militia=true;u.order='hold';}t.items.coins=1;
 if(team===0)assert.ok(eraChoice(g,0,b.id,'coin:land').accepted);payArmy(g,team,.1);const c=waysOf(g,team).coin;assert.equal(c.land,true);assert.equal(c.owed,0);assert.equal(t.items.coins,1);
 const away=men[0];away.x+=260;payArmy(g,team,.001);assert.ok(!away.recalled);g.state.time+=year(f)*.26;payArmy(g,team,.001);assert.equal(away.recalled,true,'he goes home');assert.ok(!men[1].recalled);
});
test('a ready Medieval town on Auto, and its neighbour, take these up in the running game',()=>{
 const f=ageFixture(0,4,36),{g,t}=f;g.state.autoWorkEnabled=true;for(const x of ['market','windmill','barracks','guildHall','warehouse'])f.add(x);g.state.governance={0:{gov:'monarchy',since:0,changed:0,policies:[],governors:{}},1:{gov:'chiefdom',since:0,changed:0,policies:[],governors:{}}};
 for(const u of f.people.slice(-5)){u.type='spearman';u.militia=true;u.order='hold';}t.items.coins=30;t.food=9000;t.foodLots={provisions:9000};
 const end=g.state.time+70;run(g,120,()=>g.state.time>=end);const w=waysOf(g,0);assert.equal(w.mill.rule,'ruler');assert.ok(w.hands.peak>=36);assert.ok(w.guild);assert.ok(w.fair);assert.equal(g.popNow(0)>=36,true);
});
for(const team of [0,1])test(`a strong far lord with a full barn shuts his gate; he is sat out or paid (${team?'a rival':'the player'})`,()=>{
 const set=()=>{const f=ageFixture(team,4,20),{g}=f,far=g.makeBld('townhall',f.hall.x+300,f.hall.z,team),keep=g.makeBld('keep',far.x+24,far.z,team);g.state.buildings.push(far,keep);g.rebuildWalk();g.state.governance={[team]:{gov:'feudalKingdom',since:0,changed:0,policies:[],governors:{}}};
  let man;do{man=g.spawnUnit('worker',far.x+3,far.z+6,team);man.homeHall=far.id;man.ageT=1800*30;}while(greed(man.id)<.6);assert.ok(appointGovernor(g,team,far.id,man.id).ok);
  g.state.ways={v:1,teams:{[team]:{offices:{[far.id]:{unit:man.id,since:0,food:20}}}}};return{f,g,far,o:g.state.ways.teams[team].offices[far.id]};};
 const {f,g,far,o}=set();reviewLords(g,team,.01);assert.equal(o.defies,undefined,'an empty barn keeps him humble');o.food=130;reviewLords(g,team,.01);assert.ok(o.defies!==undefined);assert.ok(eraMood(g,team).calm<0);
 const men=f.people.slice(-6);for(const u of men){u.type='spearman';u.militia=true;u.order='hold';u.x=far.x+10;u.z=far.z+12;}const store=f.t.food;
 for(let i=0;i<400&&waysOf(g,team).offices[far.id];i++)reviewLords(g,team,.05);assert.equal(waysOf(g,team).offices[far.id],undefined,'sat out');assert.ok(f.t.food>store+100,'what he had is common again');
 const s=set();s.o.food=130;reviewLords(s.g,team,.01);s.f.t.items.coins=LORD.price;if(team===0)assert.ok(eraChoice(s.g,0,s.far.id,'lord:pay').accepted);reviewLords(s.g,team,.01);reviewLords(s.g,team,.01);assert.equal(s.o.defies,undefined);assert.equal(s.f.t.items.coins,0);
});
test('when a monastery burns its books burn with it; a save keeps all of this',()=>{
 const f=ageFixture(0,4,20),{g,t}=f,b=f.add('monastery');t.items.book=4;reviewEras(g,0,20);g.state.buildings=g.state.buildings.filter(x=>x!==b);reviewEras(g,0,20);assert.equal(t.items.book,0);
 const back=saved(g);assert.deepEqual(back.state.ways,JSON.parse(JSON.stringify(g.state.ways)));
});
