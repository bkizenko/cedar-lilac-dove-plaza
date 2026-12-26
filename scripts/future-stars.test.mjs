// The end of the game, played by real work: rockets and ships are built in the works, people land on Mars, live there, go on to the far worlds, and at last a town leaves for another star. Then the game goes on.
import test from 'node:test';import assert from 'node:assert/strict';
import {town,run,work,saved} from './helpers/future.mjs';
import {settle,settleIssue,coloniesOf,live,closed,starsIssue,sailForStars,starShipOf,starsProgress,COLONY,STARS,WORLDS} from '../src/game/eras/solar/colony.ts';
import {WORLD_IDS} from '../src/game/eras/future.ts';
import {planWorlds} from '../src/game/eras/solar/index.ts';
import {choicesFor,answerEraChoice} from '../src/game/eras/choices.ts';
import {ensureVictoryState,reviewVictory,victoryView,dismissVictory} from '../src/game/victory.ts';
import {specialityMul,ageGain} from '../src/game/settlements/speciality.ts';
const RAW={steel:200,copperWire:120,glassPane:60,fertiliser:60,motorFuel:120,microchip:40,fuelRod:12,solarPanel:0,airTank:0,rocket:0,starship:0};
for(const team of [0,1])test(`${team?'a rival':'the player'} builds a ship by work, lands on Mars and lives there`,()=>{
 const f=town(team,10,44),{g,t}=f;f.power(4);f.add('spaceport');f.add('panelWorks');f.add('rocketBase');Object.assign(t.items,RAW);t.food=9000;
 for(let i=0;i<4;i++)work(f,'buildRocket');assert.ok(t.items.rocket>=4,`rockets ${t.items.rocket}`);for(let i=0;i<6;i++)work(f,'makePanels');for(let i=0;i<4;i++)work(f,'fillAirTanks');t.items.microchip=Math.max(t.items.microchip,20);
 work(f,'buildShip');assert.ok(t.items.starship>=1,'a ship was built by hand');const before=g.popNow(team);assert.equal(settleIssue(g,team,'mars'),null);const v=settle(g,team,'mars');assert.ok(v);assert.ok(g.popNow(team)<before);
 v.arrives=g.state.time+2;run(g,12,()=>coloniesOf(g,team).length===1);const c=coloniesOf(g,team)[0];assert.equal(c.world,'mars');
 for(let y=0;y<14&&!closed(c);y++)for(let i=0;i<90;i++){g.state.time+=COLONY.look;live(g,c);if(i===0){c.food+=80;c.parts+=14;c.nitrogen+=24;}}
 assert.ok(c.people>=6,`people on Mars ${c.people}`);assert.ok(c.loops.water>.5);
});
test('the far worlds open one after another, each needs what it really needs, and all of them are saved',()=>{
 const f=town(0,10,120),{g,t}=f;f.power(4);f.add('spaceport');Object.assign(t.items,{...RAW,starship:9,airTank:90,solarPanel:60,microchip:60,steel:400,fuelRod:40});t.food=20000;
 for(const w of ['venus','mercury','ceres','callisto','titan'])assert.match(settleIssue(g,0,w),/First a living town/);
 for(const w of WORLD_IDS){t.food=20000;assert.equal(settleIssue(g,0,w),null,`${w}: ${settleIssue(g,0,w)}`);const rods=t.items.fuelRod,v=settle(g,0,w);assert.ok(v,w);assert.equal(rods-t.items.fuelRod,WORLDS[w].also?.fuelRod??0);v.arrives=g.state.time+1;run(g,10,()=>coloniesOf(g,0).some(c=>c.world===w));}
 assert.deepEqual(saved(g).state.future.colonies.map(c=>c.world),[...WORLD_IDS]);assert.ok(WORLDS.titan.trip>WORLDS.callisto.trip&&WORLDS.callisto.trip>WORLDS.ceres.trip&&WORLDS.ceres.trip>WORLDS.mars.trip);
});
test('a town leaves for another star: it is a win, and the game goes on',()=>{
 const f=town(0,10,120),{g,t}=f;f.power(4);const port=f.add('spaceport');ensureVictoryState(g.state);t.food=20000;Object.assign(t.items,{...RAW,starship:8,airTank:90,solarPanel:60,microchip:90,steel:400,fuelRod:40});
 assert.match(starsIssue(g,0),/4 worlds/);assert.equal(sailForStars(g,0),false);for(const w of ['moon','mars','venus','mercury']){const v=settle(g,0,w);assert.ok(v,w+' '+settleIssue(g,0,w));v.arrives=g.state.time+1;run(g,10,()=>coloniesOf(g,0).some(c=>c.world===w));t.food=20000;}
 assert.match(starsIssue(g,0),/their own air/);for(const c of coloniesOf(g,0).slice(0,2))c.loops={air:.97,water:.97,soil:.97};assert.equal(starsProgress(g,0).closed,2);t.items.starship=4;assert.equal(starsIssue(g,0),null);
 const n=g.popNow(0);assert.ok(choicesFor(g,port).some(c=>/another star/.test(c.label)));assert.equal(answerEraChoice(g,'era:world:0:stars').ok,true);assert.equal(g.popNow(0),n-STARS.crew);assert.equal(starShipOf(g,0).people,STARS.crew);assert.equal(saved(g).state.future.stars.length,1);
 assert.ok(reviewVictory(g,true).includes('stars'));assert.equal(victoryView(g).pending,true);dismissVictory(g);assert.equal(victoryView(g).pending,false);assert.equal(g.state.ended,null);const at=g.state.time;run(g,5,()=>g.state.time>at+3);assert.equal(sailForStars(g,0),false,'once is enough');
});
test('a rival may leave for the stars by the same rules',()=>{
 const f=town(1,10,120),{g,t}=f;f.power(4);f.add('spaceport');t.food=20000;Object.assign(t.items,{...RAW,starship:8,airTank:90,solarPanel:60,microchip:90,steel:400,fuelRod:40});
 for(let i=0;i<4;i++){t.food=20000;assert.ok(planWorlds(g,1));const v=g.state.future.voyages.at(-1);v.arrives=g.state.time+1;run(g,10,()=>coloniesOf(g,1).length===i+1);}for(const c of coloniesOf(g,1)){c.loops={air:.97,water:.97,soil:.97};c.free='kin';}t.items.starship=4;t.food=20000;assert.equal(starsIssue(g,1),null);assert.ok(planWorlds(g,1));assert.ok(starShipOf(g,1));
});
test('trades part with the ages: little in the Stone Age, several times over with machines, and less on farms than in workshops',()=>{
 const f=town(0,6,12),{g,t}=f,at=a=>{t.age=a;return ageGain(g,0,'crafts');};assert.equal(at(0),0);assert.ok(at(4)>at(2)&&at(4)<1);assert.ok(at(6)>=3);assert.ok(at(10)>at(6));t.age=6;assert.ok(ageGain(g,0,'fields')<ageGain(g,0,'crafts')/2);assert.ok(ageGain(g,0,'wilds')<.4);
});
