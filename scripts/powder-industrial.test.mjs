// Industrial as linked troubles: water in the pit and steam that pays there first, mills and idle weavers, strikes, drains and cholera, bird dung, rails. Player and rival by the same rules.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,openAtAge,rivalBuilds,saved} from './helpers/age-buildings.mjs';
import {work,knows,ERAS_METHOD_DEFS} from './helpers/eras.mjs';
import {INDUSTRIAL_BUILDINGS} from '../src/game/eras/industrial/table.ts';
import {MODERN_METHOD_DEFS} from '../src/game/methods/defs-modern.ts';
import {methodTableProblems,methodAdjacent} from '../src/game/methods/index.ts';
import {productionIssue,PRODUCTION_RECIPES} from '../src/game/production.ts';
import {buildingEraIssue} from '../src/game/methodGates.ts';
import {agePeace,serviceLine} from '../src/game/ages/runtime.ts';
import {steamKnown,PIT_PUMP} from '../src/game/eras/steam.ts';
import {modernState,modernOf,modernTeam} from '../src/game/eras/modern.ts';
import {pitWater,PIT} from '../src/game/eras/industrial/pit.ts';
import {onStrike,strike,steamPace,handsDay,millsIdle} from '../src/game/eras/industrial/hands.ts';
import {filth,DRAINS} from '../src/game/eras/industrial/drains.ts';
import {guanoLeft,dryShore} from '../src/game/eras/industrial/guano.ts';
import {startOutbreak,outbreakIn,tickSickness} from '../src/game/eras/sickness.ts';
import {METHOD_BY_ID} from '../src/game/methods/index.ts';
import {readCounter} from '../src/game/methods/insight.ts';
import {waterQuality} from '../src/game/waterQuality.ts';
import {yearSecondsOf,simulationDaySeconds} from '../src/game/calendarPacing.ts';
import {tradeNeed} from '../src/game/tradeNeeds.ts';
import {ensureFarmDepthState,bankOf} from '../src/game/farmDepth.ts';
const TYPES=Object.keys(INDUSTRIAL_BUILDINGS),why=(f,b,r)=>productionIssue(f.g,r,b.id);
const fixture=(team,people)=>{const f=ageFixture(team,6,people);f.g.state.ladderE=1;return f;};
const both=(name,fn)=>{for(const team of [0,1])test(`${name} (${team?'a rival':'the player'})`,()=>fn(fixture(team),team));};

test('five Industrial buildings open with the age, each with work; the new crafts fit the table',()=>{assert.equal(TYPES.length,5);openAtAge(TYPES,6);assert.deepEqual(methodTableProblems(),[]);assert.equal(MODERN_METHOD_DEFS.length,4);assert.ok(ERAS_METHOD_DEFS.length);});
both('a coal pit fills with water; hands bail a little, steam at the pit clears it',(f,team)=>{
 const {g,t}=f,b=f.add('coalPit');work(f,'hewCoal');assert.ok(t.items.coal>=10);assert.ok(pitWater(g,b.id)>=PIT.hew-1e-9);
 modernState(g.state).pits[b.id]=1;assert.match(why(f,b,'hewCoal'),/flooded/);assert.match(serviceLine(g,b),/Flooded/);
 assert.match(why(f,b,'pumpPit'),/steam engine in store/);work(f,'bailPit');assert.ok(pitWater(g,b.id)<=.65);assert.equal(why(f,b,'hewCoal')===null||/adult|slots/.test(why(f,b,'hewCoal')??''),true);
 modernState(g.state).pits[b.id]=1;t.items.steamEngine=1;t.items.coal=2;work(f,'pumpPit');assert.ok(pitWater(g,b.id)<.25);void team;
});
test('steam is asked for in one place: early where the pit pump is known, else with the engine',{skip:!METHOD_BY_ID.has(PIT_PUMP)&&'the pit pump craft comes from claude/team-eras'},()=>{
 const f=ageFixture(0,3),{g}=f;assert.equal(steamKnown(g,0),false);knows(f,PIT_PUMP);assert.equal(steamKnown(g,0),true,'long before its age');
 const p=ageFixture(0,5),b=p.add('coalPit');knows(p,PIT_PUMP);modernState(p.g.state).pits[b.id]=1;p.t.items.coal=2;work(p,'pumpPit');assert.equal(pitWater(p.g,b.id),0);
 modernTeam(g.state,0).flooded=3;assert.equal(readCounter(g,0,'pit:flooded'),3);
});
both('steam cloth outdoes hands, and the hand weavers break the machines',(f,team)=>{
 const {g,t}=f,mill=f.add('cottonMill');f.add('weavingHall');Object.assign(t.items,{cotton:12,coal:3});assert.match(why(f,mill,'millCotton'),/steam engine in store/);
 t.items.steamEngine=1;work(f,'millCotton');assert.ok(t.items.cloth>=14);const m=modernTeam(g.state,team);assert.ok(m.loom>0);assert.ok(agePeace(g,team).why.includes('Hand weavers lost their work to steam'));
 const a=PRODUCTION_RECIPES.millCotton,h=PRODUCTION_RECIPES.loomCloth;assert.ok(a.outputs.cloth/a.workSeconds>2*h.outputs.cloth/h.workSeconds);
 m.loom=.79;const hp=mill.hp;Object.assign(t.items,{cotton:12,coal:3,cloth:0});work(f,'millCotton');assert.ok(mill.hp<hp*.6);assert.ok(m.loom<.5);
});
both('a mill town without cotton stands idle',(f,team)=>{
 const {g,t}=f;f.add('cottonMill');Object.assign(t.items,{cotton:12,coal:3,steamEngine:1});work(f,'millCotton');assert.equal(millsIdle(g,team),false);g.state.time+=yearSecondsOf(g.state)/2+1;assert.equal(millsIdle(g,team),true);assert.ok(agePeace(g,team).why.some(w=>/stand idle/.test(w)));
 if(team)assert.ok(tradeNeed(g,team,'cotton')>0,'it asks its neighbours for cotton');
});
both('worn-out hands strike; pay, force or hunger ends it, and shorter hours keep it away',(f,team)=>{
 const {g,t}=f,mill=f.add('cottonMill'),hall=f.add('workersHall');Object.assign(t.items,{cotton:30,coal:9,steamEngine:1,coins:0});const m=modernTeam(g.state,team);m.strain=.99;work(f,'millCotton');
 assert.ok(onStrike(g,team));assert.match(why(f,mill,'millCotton'),/on strike/);assert.match(why(f,hall,'payHands'),/coins/);assert.match(why(f,hall,'breakStrike'),/armed men/);
 t.items.coins=12;work(f,'payHands');assert.equal(onStrike(g,team),false);assert.equal(t.items.coins,0);
 for(let i=0;i<3;i++)g.spawnUnit('spearman',5+i,45,team);strike(g,team);work(f,'breakStrike');assert.equal(onStrike(g,team),false);assert.ok(agePeace(g,team).why.includes('A strike was broken by force'));
 strike(g,team);m.strikeAt=g.state.time-13*simulationDaySeconds;handsDay(g);assert.equal(onStrike(g,team),false,'hunger ends it at last');
 if(!hall.service||hall.service.until<g.state.time)work(f,'shortHours');g.state.time+=.01;assert.ok(steamPace(g,team,'millCotton')<1);
});
test('a town past what its ground can bear fouls its water; drains cure it',()=>{
 for(const team of [0,1]){const f=fixture(team),{g,t}=f;f.grow(DRAINS.bear+30);assert.ok(filth(g,team)>.3);assert.ok(waterQuality(g,team).factors.some(x=>/drains/.test(x)));assert.ok(waterQuality(g,team).contamination>.2);
  f.add('drainWorks');t.items.brick=8;work(f,'layDrains');assert.equal(modernOf(g.state,team).drains>=1,true);assert.ok(filth(g,team)<.1);}
 const small=fixture(0);small.grow(40);assert.equal(filth(small.g,0),0);
});
test('cholera runs through real people, ends, and never takes a whole people',()=>{
 const f=fixture(0),{g}=f;f.grow(60);assert.equal(startOutbreak(g,0,{strain:'flux:1',name:'Cholera',spread:DRAINS.spread,kills:.9}),true);const o=outbreakIn(g,0);for(let i=0;i<80&&outbreakIn(g,0);i++){g.state.time+=20;tickSickness(g);}
 assert.equal(outbreakIn(g,0),undefined);assert.ok(o.dead>0&&o.dead<=60*.3+2,`${o.dead} dead`);
});
both('bird dung lies on dry shores, feeds the heap or the powder, and runs out for good',(f,team)=>{
 const {g,t}=f;assert.equal(dryShore(g,0,0),false);const b=f.add('guanoDiggings');work(f,'digGuano');assert.ok(guanoLeft(g,b)<=232);
 ensureFarmDepthState(g.state);const heap=bankOf(g.state.farmDepth,team,true);heap.manure=0;f.add('saltpetreWorks');t.items.guano=12;t.items.charcoal=2;work(f,'spreadGuano');assert.ok(heap.manure>=14);t.items.guano=6;work(f,'leachGuano');assert.ok(t.items.saltpetre>=8);
 const m=modernState(g.state).mounds;for(const k of Object.keys(m))m[k]=240;assert.match(why(f,b,'digGuano'),/dug out/);const again=f.g.makeBld('guanoDiggings',b.x+1,b.z,team);g.state.buildings.push(again);assert.match(why(f,again,'digGuano'),/dug out/);
});
both('steel by the blast instead of by the basket',f=>{const {t}=f;f.add('steelworks');Object.assign(t.items,{pigIron:8,coke:1,steamEngine:1});work(f,'blowSteel');assert.ok(t.items.steel>=7);const a=PRODUCTION_RECIPES.blowSteel,b=PRODUCTION_RECIPES.makeSteelBar;assert.ok(a.outputs.steel/a.workSeconds>3*b.outputs.steel/b.workSeconds);});
test('in a world of crafts the new works wait for somebody who can',()=>{
 const f=fixture(0),{g}=f;knows(f,'power.steamEngine');assert.match(buildingEraIssue(g,'cottonMill',0),/Nobody here can/);knows(f,'power.steamMill');assert.equal(buildingEraIssue(g,'cottonMill',0),null);assert.equal(methodAdjacent(g,0,'build.brickDrains'),false);
});
const need={cottonMill:f=>{f.grow(24);f.t.iron=30;Object.assign(f.t.items,{steamEngine:1,coal:12,cotton:26});},steelworks:f=>{f.grow(24);f.t.iron=30;Object.assign(f.t.items,{steamEngine:1,pigIron:20,coke:6});},
 workersHall:f=>{f.grow(18);f.t.items.coins=20;strike(f.g,f.team);},drainWorks:f=>{f.grow(DRAINS.bear+30);f.t.iron=30;f.t.food=9000;f.t.foodLots={provisions:9000};f.t.items.brick=24;}};
for(const type of Object.keys(need))test(`a rival builds and works a ${type} when its need is there`,()=>{rivalBuilds(type,6,f=>{f.g.state.ladderE=1;need[type](f);});});
test('saves keep pits, strikes and outbreaks',()=>{const f=fixture(0),{g}=f;for(const type of [...TYPES,'coalPit'])f.add(type);const pit=g.state.buildings.at(-1);modernState(g.state).pits[pit.id]=.6;strike(g,0);startOutbreak(g,0,{strain:'flux:2',name:'Cholera',spread:1,kills:0});
 const r=saved(g);assert.equal(pitWater(r,pit.id),.6);assert.ok(onStrike(r,0));assert.equal(outbreakIn(r,0).had.length,3);});
both('old iron is melted into steel, and into iron for casting, where there is no ore',f=>{const {t}=f;f.add('steelworks');f.add('ironworks');t.iron=60;Object.assign(t.items,{coke:6,steamEngine:2,steel:0,pigIron:0});work(f,'meltOldIron');assert.ok(t.items.steel>=9);assert.ok(t.iron<=48);work(f,'recastIron');assert.ok(t.items.pigIron>=11);assert.ok(t.iron<=36);});
