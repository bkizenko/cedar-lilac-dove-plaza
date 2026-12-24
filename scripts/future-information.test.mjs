// The Information Age played from both sides: chips that only practice makes well, computers and robots and the hands they idle, a cable that copies crafts, lies that outrun truth, one heat for all.
import test from 'node:test';import assert from 'node:assert/strict';
import {town,run,work,saved,knows} from './helpers/future.mjs';
import {settlementCraftRate} from '../src/game/settlementSkills.ts';
import {agePeace,serviceLine} from '../src/game/ages/runtime.ts';
import {productionIssue} from '../src/game/production.ts';
import {chipYield,chipMaster,robotsAtWork,setRobotRule,copyCrafts,onCable,setCable,tell,spread,believers,illFame,heatOf,INFO} from '../src/game/eras/information/index.ts';
import {futureState} from '../src/game/eras/future.ts';
import {shutTap} from '../src/game/eras/electric/index.ts';
import {choicesFor,answerEraChoice} from '../src/game/eras/choices.ts';
import {societyRelation,nudgeSocietyRelation} from '../src/game/societyRelations.ts';
import {invasionModifiers} from '../src/game/invasionModifiers.ts';
import {farmYieldFactor} from '../src/game/extensions.ts';
import {ensureMethodsState} from '../src/game/methods/index.ts';
import {methodRecord} from '../src/game/methods/state.ts';
import {daylightNow,windShare} from '../src/game/eras/grid.ts';
import {gridOf} from '../src/game/ladder/power.ts';
const appetite=(g,a,b)=>invasionModifiers.reduce((n,m)=>n+m(g,a,b),0),serve=(b,g,s=9000)=>{b.service={until:g.state.time+s};return b;};
for(const team of [0,1]){const who=team?'a rival':'the player',foe=team?0:1;
test(`${who}: the first chips mostly fail, the hundredth hardly; a flicker stops the work`,()=>{
 const f=town(team,9),{g,t}=f;f.power(2);const b=f.add('chipWorks');t.items.glassSand=8;work(f,'drawChips');const first=t.items.microchip;assert.ok(first>=1&&first<=2,`${first} of 8`);
 futureState(g.state).made[team]=60;assert.ok(chipYield(60)>.8);work(f,'drawChips');assert.ok(t.items.microchip-first>=6);for(let i=0;i<3;i++)f.add('nitrogenWorks');g.state.time+=1;t.items.glassSand=8;assert.match(productionIssue(g,'drawChips',b.id,f.people[3].id),/steady/);
 assert.equal(saved(g).state.future.made[team],61);
});
test(`${who}: computers and robots quicken every shop; idle hands are angry until the gain is shared`,()=>{
 const f=town(team,9),{g,t}=f;f.power(2);const shop=f.add('workshop'),hall=f.add('dataHall'),rate=settlementCraftRate(g,shop,'weaveCloth');t.items.microchip=8;work(f,'runMachines');assert.ok(Math.abs(settlementCraftRate(g,shop,'weaveCloth')/rate-INFO.computers)<1e-6);void hall;
 t.items.robot=8;const quick=settlementCraftRate(g,shop,'weaveCloth')/rate;assert.ok(quick>1.5);const anger=()=>-(agePeace(g,team).why.some(w=>/Robots/.test(w))?agePeace(g,team).calm:0);const angry=anger();assert.ok(angry>=4);
 setRobotRule(g,team,'share');assert.ok(anger()<angry*.6);const food=t.food;run(g,70,()=>t.food<food-3);assert.ok(t.items.microchip<8,'robots wear out parts');setRobotRule(g,team,'hold');assert.equal(robotsAtWork(g,team),4);assert.ok(settlementCraftRate(g,shop,'weaveCloth')/rate<quick);
});
test(`${who}: a cable copies crafts both ways and nobody can keep one in; cut, it stops`,()=>{
 const f=town(team,9),{g}=f,o=f.other(foe,320,40);f.power();serve(f.add('cableHouse'),g);o.at('powerStation',20,20);Object.assign(o.t.items,{dynamo:1,steamEngine:1,coal:40,copperWire:9});serve(o.at('cableHouse',34,20),g);
 const m=ensureMethodsState(g.state);m.teams['0']={};m.teams['1']={};knows(f,'metal.oreSmelting','kiln.pitFiring');g.state.time+=1;assert.ok(onCable(g,team)&&onCable(g,foe));assert.ok(copyCrafts(g)>=1);const got=methodRecord(g,foe,'metal.oreSmelting');assert.ok(got.insight>0);for(let i=0;i<30;i++)copyCrafts(g);assert.ok(got.insight<=.8+1e-9,'reading is not doing');assert.notEqual(got.stage,'working');
 setCable(g,team,true);const was=got.insight;assert.equal(copyCrafts(g),0);assert.equal(got.insight,was);
});
test(`${who}: a lie outruns the truth, sours the listener, and comes home to its teller`,()=>{
 const f=town(team,9),{g}=f;f.other(foe,320,40);const w=f.other(2,-300,-200);w.at('powerStation',20,20);Object.assign(w.t.items,{dynamo:1,steamEngine:1,coal:40,copperWire:9});serve(w.at('cableHouse',34,20),g);g.state.time+=1;
 nudgeSocietyRelation(g,2,team,{trust:.5});const lie=tell(g,foe,team),truth=tell(g,foe,team,false,'fed the hungry');const trust=societyRelation(g,2,team).trust,want=appetite(g,2,team);for(let i=0;i<10;i++){g.state.time+=20;spread(g);}
 assert.ok(lie.heard[2]>3*truth.heard[2],`${lie.heard[2]} against ${truth.heard[2]}`);assert.deepEqual(believers(lie),[2]);assert.ok(illFame(g,team,2)>.5);assert.ok(societyRelation(g,2,team).trust<trust);assert.ok(appetite(g,2,team)>want);
 assert.ok(saved(g).state.future.rumours.length===2);const grudge=societyRelation(g,team,foe).grievance;for(let i=0;i<30;i++){g.state.time+=20;spread(g);}assert.ok(lie.out);assert.ok(societyRelation(g,team,foe).grievance>grudge+.15);
 for(let i=0;i<150&&g.state.future.rumours.length;i++){g.state.time+=20;spread(g);}assert.equal(g.state.future.rumours.length,0,'even a lie is forgotten');
});
test(`${who}: the heat is everyone's, whoever burnt it; living soil halves the harm`,()=>{
 const f=town(team,9),{g}=f;f.power();const farm=f.at('farm',-40,70),full=farmYieldFactor(g,farm,'grain');futureState(g.state).burnt=2000;const hot=farmYieldFactor(g,farm,'grain');assert.ok(heatOf(g)>.5);assert.ok(hot<full);assert.match(serviceLine(g,farm),/hot/);
 g.state.future.worn[farm.id]=.6;f.add('soilWorks');f.t.items.livingSoil=4;work(f,'mendFields');assert.ok(g.state.future.worn[farm.id]<=.41);g.state.future.worn={};assert.ok(farmYieldFactor(g,farm,'grain')>hot);
});
}
test('whoever has made most chips makes them for all: safe while it sells, looked at hard when it does not',()=>{
 const f=town(1,9),{g,t}=f,o=f.other(2,320,40);f.meet(1,2);f.add('chipWorks');o.at('chipWorks',20,20);Object.assign(futureState(g.state).made,{1:2,2:20});assert.equal(chipMaster(g),2);t.items.microchip=0;const calm=appetite(g,1,2);t.items.microchip=8;assert.ok(appetite(g,1,2)<calm);t.items.microchip=0;shutTap(g,2,1,true);assert.ok(appetite(g,1,2)>calm+.3);
});
test('the player answers a lie, tells one, sets a rule for robots and cuts the cable from the buildings themselves',()=>{
 const f=town(0,9),{g,t}=f;f.other(1,320,40);f.other(2,-300,-200);f.power(2);const news=f.add('newsroom'),bots=f.add('robotWorks'),cable=f.add('cableHouse');(g.state.societyRelations??=[]).push({from:0,to:1,known:true,trust:.5,grievance:0,hostile:false,peaceUntil:0,lastContactSeconds:1});
 const r=tell(g,1,0);r.heard={2:.8};t.items.paper=2;const a=choicesFor(g,news).find(c=>/Answer the lie/.test(c.label));assert.equal(answerEraChoice(g,a.id).ok,true);assert.ok(r.heard[2]<.4);assert.equal(t.items.paper,0);
 const l=choicesFor(g,news).find(c=>/Spread a lie/.test(c.label));assert.equal(answerEraChoice(g,l.id).ok,true);assert.ok(g.state.future.rumours.some(x=>x.by===0&&x.about===1));
 assert.equal(answerEraChoice(g,choicesFor(g,bots).find(c=>/Share/.test(c.label)).id).ok,true);assert.equal(g.state.future.rule[0],'share');assert.equal(answerEraChoice(g,choicesFor(g,cable)[0].id).ok,true);assert.equal(g.state.future.cut[0],1);assert.match(choicesFor(g,cable)[0].label,/Join/);
});
test('wind and daylight carry the wire when they are there, and a battery carries the day into the night',()=>{
 const f=town(1,10),{g,t}=f;f.add('solarField');f.add('windFarm');const load=f.add('waterworks');Object.assign(t.items,{copperWire:20,solarPanel:4});const span=g.dayPhase.bind(g);let hour=12;g.dayPhase=()=>hour/24;g.state.time+=1;
 const noon=gridOf(g,1);assert.ok(daylightNow(g)>.8);assert.ok(noon.stations.some(s=>s.mode==='sun'&&s.kw>3));g.state.weather='rain';assert.ok(daylightNow(g)<.4);g.state.weather='clear';
 f.add('batteryHouse');t.items.battery=4;run(g,30,()=>(g.state.future?.charge[1]??0)>20);hour=1;g.state.time+=1;assert.equal(daylightNow(g),0);const night=gridOf(g,1);if(windShare(g)<.2)assert.ok(night.stored>0);assert.ok(night.share>.9);t.items.battery=0;g.state.time+=1;const dark=gridOf(g,1);assert.ok(dark.share<=1&&dark.stored===0);void load;g.dayPhase=span;
});
