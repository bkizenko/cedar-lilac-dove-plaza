// The end of the game, played by real work: rockets and ships are built in the works, people land on Mars, live there, go on to the far worlds, and at last a town leaves for another star. Then the game goes on.
import test from 'node:test';import assert from 'node:assert/strict';
import {receiveFood} from '../src/game/pantry.ts';
import {town,run,work,saved} from './helpers/future.mjs';
import {settle,settleIssue,coloniesOf,live,closed,starsIssue,sailForStars,starShipOf,starsProgress,COLONY,STARS} from '../src/game/eras/solar/colony.ts';
import {solarSystem,worldOf,isWorldId,KINDS} from '../src/game/eras/solar/system.ts';
import {planWorlds} from '../src/game/eras/solar/index.ts';
import {choicesFor,answerEraChoice} from '../src/game/eras/choices.ts';
import {ensureVictoryState,reviewVictory,victoryView,dismissVictory} from '../src/game/victory.ts';
import {specialityMul,ageGain} from '../src/game/settlements/speciality.ts';
const RAW={steel:200,copperWire:120,glassPane:60,fertiliser:60,motorFuel:120,microchip:40,fuelRod:12,duskglass:20,solarPanel:0,airTank:0,rocket:0,starship:0};
{const team=0;test('the player builds a ship by work, lands on Mars and lives there',()=>{
 const f=town(team,10,44),{g,t}=f;f.power(4);f.add('spaceport');f.add('panelWorks');f.add('rocketBase');for(let i=0;i<4;i++)f.add('warehouse');Object.assign(t.items,RAW);receiveFood(g,t.id,2000,'provisions');
 const coal=()=>{t.items.coal=60;}; // as a colliery would bring
 for(let i=0;i<4;i++){coal();work(f,'buildRocket');}assert.ok(t.items.rocket>=4,`rockets ${t.items.rocket}`);for(let i=0;i<6;i++){coal();work(f,'makePanels');}for(let i=0;i<4;i++){coal();work(f,'fillAirTanks');}t.items.microchip=Math.max(t.items.microchip,20);
 for(let i=0;i<5&&!(t.items.starship>=1)&&t.items.rocket<4;i++){coal();work(f,'buildRocket');}coal();if(!(t.items.starship>=1))work(f,'buildShip'); // a rival may have finished one by itself
 assert.ok(t.items.starship>=1,'a ship was built by hand');const before=g.popNow(team);assert.equal(settleIssue(g,team,'mars'),null);const v=settle(g,team,'mars');assert.ok(v);assert.ok(g.popNow(team)<before);
 v.arrives=g.state.time+2;run(g,12,()=>coloniesOf(g,team).length===1);const c=coloniesOf(g,team)[0];assert.equal(c.world,'mars');
 for(let y=0;y<14&&!closed(c);y++)for(let i=0;i<90;i++){g.state.time+=COLONY.look;live(g,c);if(i===0){c.food+=80;c.parts+=14;c.nitrogen+=24;}}
 assert.ok(c.people>=6,`people on Mars ${c.people}`);assert.ok(c.loops.water>.5);
});}
test('a rival left alone builds its own rockets and ship, sails and lives on another world',()=>{
 const f=town(1,10,44),{g,t}=f;f.power(4);f.add('spaceport');f.add('panelWorks');f.add('rocketBase');for(let i=0;i<4;i++)f.add('warehouse');Object.assign(t.items,RAW);
 // mines, works and farms bring what this bare ground cannot; every rocket, panel, tank and ship is the rival's own work and its own idea
 const bring=()=>{t.items.coal=60;for(const[k,n]of Object.entries({steel:120,motorFuel:60,microchip:20,copperWire:60,fertiliser:30,glassPane:30}))t.items[k]=Math.max(t.items[k]??0,n);if(t.food<2500)receiveFood(g,1,1500,'provisions');if(g.tribe(0).food<500)receiveFood(g,0,800,'provisions');if(g.tribe(0).survival)g.tribe(0).survival.waterLiters=2000;}; // and the player's two people far away live on, or the game would end
 for(let i=0;i<60&&!coloniesOf(g,1).length;i++){bring();const end=g.state.time+60;for(let k=0;k<900&&g.state.time<end;k++){g.state.paused=false;g.step(.1);}assert.ok(g.state.time>=end);assert.deepEqual(g.simulationErrors,[]);} // meeting strangers stops the clock once: the player reads it and goes on
 const c=coloniesOf(g,1)[0];assert.ok(c,'nobody told it to, and it lives on another world');assert.ok(c.people>=6,`people there ${c.people}`);
});
test('every game has a solar system of its own: one to three moons, rock near the Sun, gas far out, and nobody finds the same one twice',()=>{
 const seen=new Set(),moons=new Set();for(let seed=1;seed<=60;seed++){const l=solarSystem(seed*7919),home=l.filter(w=>w.of==='home'),gas=l.filter(w=>/Giant/.test(w.kind)),rock=l.filter(w=>w.of==='the Sun'&&!/Giant/.test(w.kind));
  moons.add(home.length);assert.ok(home.length>=1&&home.length<=3);assert.ok(gas.length>=1&&rock.length>=2);assert.ok(Math.min(...gas.map(w=>w.a))>Math.max(...rock.map(w=>w.a)));assert.ok(gas.every(w=>w.afloat));assert.equal(new Set(l.map(w=>w.name)).size,l.length);assert.ok(l.every(w=>isWorldId(w.id)&&KINDS[w.kind]));assert.ok(l.some(w=>w.id==='mars'&&!w.afloat&&!w.after));seen.add(l.map(w=>w.kind+w.name).join());assert.deepEqual(solarSystem(seed*7919),l);}
 assert.equal(moons.size,3);assert.equal(seen.size,60);
});
test('the far worlds open one after another, each needs what it really needs, and all of them are saved',()=>{
 const f=town(0,10,200),{g,t}=f;f.power(4);f.add('spaceport');Object.assign(t.items,{...RAW,starship:20,airTank:190,solarPanel:90,microchip:90,steel:600,fuelRod:90});receiveFood(g,0,2000,'provisions');
 const all=solarSystem(g.state.seed),shut=all.filter(w=>w.after);assert.ok(shut.every(w=>/First a living town/.test(settleIssue(g,0,w.id))));let went=0;
 for(const w of [...all].sort((a,b)=>a.a-b.a||a.id.localeCompare(b.id)).sort((a,b)=>(a.after?1:0)-(b.after?1:0)||a.a-b.a)){if(settleIssue(g,0,w.id)&&/First a living town/.test(settleIssue(g,0,w.id)))continue;receiveFood(g,0,400,'provisions');assert.equal(settleIssue(g,0,w.id),null,`${w.id}: ${settleIssue(g,0,w.id)}`);const rods=t.items.fuelRod,v=settle(g,0,w.id);assert.ok(v,w.id);assert.equal(rods-t.items.fuelRod,w.also?.fuelRod??0);v.arrives=g.state.time+1;run(g,10,()=>coloniesOf(g,0).some(c=>c.world===w.id));went++;}
 assert.ok(went>=5,`went to ${went} of ${all.length}`);assert.equal(saved(g).state.future.colonies.length,went);
});
test('a town leaves for another star: it is a win, and the game goes on',()=>{
 const f=town(0,10,120),{g,t}=f;f.power(4);const port=f.add('spaceport');ensureVictoryState(g.state);receiveFood(g,t.id,2000,'provisions');Object.assign(t.items,{...RAW,starship:8,airTank:90,solarPanel:60,microchip:90,steel:400,fuelRod:40});
 assert.match(starsIssue(g,0),/4 worlds/);assert.equal(sailForStars(g,0),false);for(const w of ['moon','mars',...solarSystem(g.state.seed).filter(w=>w.after==='any').map(w=>w.id),...solarSystem(g.state.seed).filter(w=>w.after==='near').map(w=>w.id)].slice(0,4)){const v=settle(g,0,w);assert.ok(v,w+' '+settleIssue(g,0,w));v.arrives=g.state.time+1;run(g,10,()=>coloniesOf(g,0).some(c=>c.world===w));receiveFood(g,t.id,2000,'provisions');}
 assert.match(starsIssue(g,0),/their own air/);for(const c of coloniesOf(g,0).slice(0,2))c.loops={air:.97,water:.97,soil:.97};assert.equal(starsProgress(g,0).closed,2);t.items.starship=4;assert.equal(starsIssue(g,0),null);
 const n=g.popNow(0);assert.ok(choicesFor(g,port).some(c=>/another star/.test(c.label)));assert.equal(answerEraChoice(g,'era:world:0:stars').ok,true);assert.equal(g.popNow(0),n-STARS.crew);assert.equal(starShipOf(g,0).people,STARS.crew);assert.equal(saved(g).state.future.stars.length,1);
 assert.ok(reviewVictory(g,true).includes('stars'));assert.equal(victoryView(g).pending,true);dismissVictory(g);assert.equal(victoryView(g).pending,false);assert.equal(g.state.ended,null);const at=g.state.time;run(g,5,()=>g.state.time>at+3);assert.equal(sailForStars(g,0),false,'once is enough');
});
test('a rival may leave for the stars by the same rules',()=>{
 const f=town(1,10,120),{g,t}=f;f.power(4);f.add('spaceport');receiveFood(g,t.id,2000,'provisions');Object.assign(t.items,{...RAW,starship:8,airTank:90,solarPanel:60,microchip:90,steel:400,fuelRod:40});
 for(let i=0;i<4;i++){receiveFood(g,t.id,2000,'provisions');assert.ok(planWorlds(g,1));const v=g.state.future.voyages.at(-1);v.arrives=g.state.time+1;run(g,10,()=>coloniesOf(g,1).length===i+1);}for(const c of coloniesOf(g,1)){c.loops={air:.97,water:.97,soil:.97};c.free='kin';}t.items.starship=4;receiveFood(g,t.id,2000,'provisions');assert.equal(starsIssue(g,1),null);assert.ok(planWorlds(g,1));assert.ok(starShipOf(g,1));
});
test('trades part with the ages: little in the Stone Age, several times over with machines, and less on farms than in workshops',()=>{
 const f=town(0,6,12),{g,t}=f,at=a=>{t.age=a;return ageGain(g,0,'crafts');};assert.equal(at(0),0);assert.ok(at(4)>at(2)&&at(4)<1);assert.ok(at(6)>=3);assert.ok(at(10)>at(6));t.age=6;assert.ok(ageGain(g,0,'fields')<ageGain(g,0,'crafts')/2);assert.ok(ageGain(g,0,'wilds')<.4);
});
