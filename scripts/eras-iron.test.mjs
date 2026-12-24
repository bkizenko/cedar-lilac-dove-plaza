// Iron as linked troubles: charcoal strips the hills, bare hills wash fields, cut woods come back; iron shares open heavy ground; cheap spears arm the
// many and weaken guards; coin hires a neighbour's young people, who want pay. Each for the player and for a rival.
import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture,run,saved} from './helpers/age-buildings.mjs';
import {BUILDINGS} from '../src/game/constants.ts';
import {bareWoods,hillWash,heavyGround,ironShare,armedMany,fieldNote,furnaceNote,tinFall,IRON} from '../src/game/eras/iron/index.ts';
import {hireSource,hireBand,payBands,hiredBands,hiredNote,HIRED} from '../src/game/eras/iron/hired.ts';
import {farmYieldFactor,notifyFarmWork,notifyCropYear} from '../src/game/extensions.ts';
import {serviceLine,workAgeBuildings} from '../src/game/ages/runtime.ts';
import {productionIssue} from '../src/game/production.ts';
import {tradeWorth} from '../src/game/tradeNeeds.ts';
import {unitEraIssue} from '../src/game/methodGates.ts';
import {civicPressure} from '../src/game/settlements/civicLife.ts';
import {ensureMethodsState,ERAS_METHOD_DEFS,atStores,knows,work} from './helpers/eras.mjs';

const wood=(g,x,z,n,amount)=>{for(let i=0;i<n;i++)g.state.trees.push({id:g.id(),kind:'tree',x:x+(i%6)*3,z:z+Math.floor(i/6)*3,amount,maxAmt:10,regenT:amount?0:900});};
const later=(g,s=IRON.look+1)=>{g.state.time+=s;};
const farm=(g,team,x,z)=>{const b=g.makeBld('farm',x,z,team);g.state.buildings.push(b);return b;};
/** Lift the ground so that everything at z below the line lies on a hill. */
const hill=(g,line)=>{const h=g.height.bind(g);g.height=(x,z)=>h(x,z)+(z<line?Math.min(20,line-z):0);};

for(const team of [0,1]){const who=team?'a rival':'the player';
test(`${who}: felled woods round a furnace wash the field below, and woods cut in turn come back`,()=>{
 const f=ageFixture(team,2),{g}=f,forge=f.add('forge'),b=farm(g,team,forge.x,forge.z+40);hill(g,forge.z+25);
 wood(g,forge.x-8,forge.z-4,24,10);assert.equal(bareWoods(g,forge),0);assert.equal(hillWash(g,b),0);assert.equal(furnaceNote(g,forge),null);const full=farmYieldFactor(g,b,'grain');
 for(const t of g.state.trees){t.amount=0;t.regenT=900;}later(g);
 assert.equal(bareWoods(g,forge),1);assert.ok(Math.abs(hillWash(g,b)-IRON.wash)<1e-9);assert.ok(farmYieldFactor(g,b,'grain')<full*.85);
 assert.match(fieldNote(g,b),/bare hill/);if(team===0)assert.match(serviceLine(g,forge),/Woods near here: 0 trees/);
 // the way out: stools shoot again, sooner and thinner
 ensureMethodsState(g.state).teams[String(team)]={'field.coppice':working(g,f.people[0].id)};for(const u of f.people)u.order='hold';
 const before=g.state.trees[0].regenT;run(g,80,()=>before-g.state.trees[0].regenT>110);
 assert.ok(g.state.trees[0].pressure>=IRON.poles-.02,'poles, not beams');
});
test(`${who}: iron shares open wet heavy ground, and only while they do the sowing`,()=>{
 const f=ageFixture(team,2),{g,people:[u]}=f,b=farm(g,team,40,60);g.world.rivers=[{pts:[{x:-200,z:60},{x:200,z:60}]}];
 const wet=heavyGround(g,b);assert.ok(wet>.5,`wet ${wet}`);const by=farmYieldFactor(g,b,'grain');
 u.farmTool='copperTools';notifyFarmWork(g,u,b,0,10,true);assert.equal(ironShare(g,b),0);assert.equal(farmYieldFactor(g,b,'grain'),by);
 u.farmTool='ironTools';u.farmToolCondition=1;notifyFarmWork(g,u,b,0,30,true);assert.ok(ironShare(g,b)>.7);assert.ok(farmYieldFactor(g,b,'grain')>by*1.06);
 const back=saved(g);assert.ok(ironShare(back,back.state.buildings.find(x=>x.id===b.id))>.7,'a save keeps it');
 notifyCropYear(g,b,{year:0,planted:1,remaining:0,ripened:true});assert.equal(farmYieldFactor(g,b,'grain'),by,'a new year is sown anew');
});
test(`${who}: three irons make six spears, and an armed people is not awed by guards`,()=>{
 const f=ageFixture(team,2),{g,t}=f;f.add('smithy');t.iron=12;t.items.charcoal=4;t.spears=0;
 const guards=f.people.slice(0,3);for(const u of guards){u.militia=true;u.order='hold';u.guardPost=undefined;}
 assert.equal(armedMany(g,team),false);for(const u of guards)u.militia=false;
 work(f,'forgeSpearheads');assert.equal(t.spears,IRON.spears);assert.equal(t.iron,9);
 t.spears=12;assert.equal(armedMany(g,team),true);t.spears=1;assert.equal(armedMany(g,team),false);assert.equal(typeof civicPressure(g,team).pressure,'number');
});}
const working=(g,id)=>({v:1,stage:'working',insight:1,ceiling:1,trials:1,failures:0,holders:[id],provenance:[],firstAt:g.state.time,workingAt:g.state.time,lastPractisedAt:g.state.time});

/** Two peoples at peace; the second has many hands and little else. */
function neighbours(hirer){
 const f=ageFixture(hirer,2),{g}=f,from=hirer===0?1:2,n=g.tribe(from);Object.assign(n,{alive:true,age:2,food:200,foodLots:{provisions:200},spears:6,items:{}});if(n.survival)n.survival.waterLiters=3000;
 const home=g.makeBld('townhall',60,120,from);g.state.buildings.push(home);const folk=[];for(let i=0;i<16;i++){const u=g.spawnUnit('worker',50+(i%8)*2,130+Math.floor(i/8)*2,from);u.homeHall=home.id;folk.push(u);}
 for(const t of g.state.tribes)if(t.id!==from&&t.id!==hirer)t.alive=t.id===3?t.alive:false;
 g.isFoe=()=>false;(g.state.observedSettlements??=[]).push({version:1,witnessId:f.people[0].id,observer:hirer,owner:from,siteId:home.id,x:home.x,z:home.z,active:true,observedAt:g.state.time});
 f.add('mootHall');for(let i=0;i<3;i++)f.add('house');g.rebuildWalk();return{...f,from,n,folk,home};
}
for(const hirer of [0,1])test(`${hirer?'a rival':'the player'} hires a neighbour's young people for coin; unpaid they take food, then go home`,()=>{
 const f=neighbours(hirer),{g,t,from,n}=f;const src=hireSource(g,hirer);assert.ok(src,'somebody would come');assert.equal(src.from,from);
 assert.match(productionIssue(g,'hireFighters',g.state.buildings.find(b=>b.type==='mootHall').id),/coins/);
 t.items.coins=HIRED.fee+5;work(f,'hireFighters');
 const band=hiredBands(g,hirer)[0];assert.ok(band);assert.equal(n.items.coins,HIRED.fee,'their people got the coins');assert.equal(t.items.coins,5);
 const men=()=>g.state.units.filter(u=>band.ids.includes(u.id));assert.ok(men().every(u=>u.team===hirer&&u.type==='spearman'));assert.equal(n.spears,6-band.ids.length);assert.match(hiredNote(g,hirer),/hired fighters/);
 const back=saved(g);assert.deepEqual(back.state.eras.hired[0].ids,band.ids);
 const count=band.ids.length,ids=[...band.ids];g.state.time=band.paidUntil+1;const food=t.food;payBands(g);assert.ok(t.food<=food-count*HIRED.foodPay+.01,'paid in food');assert.equal(hiredBands(g,hirer).length,1);
 t.food=0;t.foodLots={};g.state.time=g.state.eras.hired[0].paidUntil+1;payBands(g);assert.equal(hiredBands(g,hirer).length,0);
 assert.ok(g.state.units.filter(u=>ids.includes(u.id)).every(u=>u.team===from&&u.type==='worker'));assert.equal(n.spears,6);
});
test('war with their own people sends hired fighters home, and nobody is hired from a foe',()=>{
 const f=neighbours(0),{g}=f;assert.equal(hireBand(g,0),true);g.isFoe=(a,b)=>a!==b&&a!==3&&b!==3;payBands(g);assert.equal(hiredBands(g,0).length,0);assert.equal(hireSource(g,0),null);
});
test('tin loses its worth with every people that smelts iron, and riders can fight before the age of knights',()=>{
 const f=ageFixture(0,2),{g}=f;assert.equal(tinFall(g,'tin'),1);knows(f);const full=tradeWorth(g,0,'tin'),iron=tradeWorth(g,0,'iron');
 knows(f,'metal.ironSmelting');const one=tradeWorth(g,0,'tin');assert.ok(one<full);for(const t of g.state.tribes)if(t.alive&&t.id!==3)knows({g,team:t.id,people:f.people},'metal.ironSmelting');
 assert.ok(Math.abs(tradeWorth(g,0,'tin')-full*(1-IRON.tin))<1e-9);assert.equal(tradeWorth(g,0,'iron'),iron);assert.ok(one>tradeWorth(g,0,'tin'));
 for(const team of [0,1]){delete g.state.methods.teams[String(team)];knows({g,team,people:f.people},'herd.horseKeeping');assert.match(unitEraIssue(g,'cavalry',team),/Nobody/);knows({g,team,people:f.people},'arms.riders');assert.equal(unitEraIssue(g,'cavalry',team),null);}
});
test('a smithy arms a threatened rival by itself, and an old save without any of this opens',()=>{
 const f=ageFixture(1,2),{g,t}=f;f.add('smithy');Object.assign(t,{iron:30,spears:0});t.items.charcoal=6;atStores(f);run(g,120,()=>{workAgeBuildings(g,1);return g.state.production?.projects.some(p=>p.team===1&&p.recipe==='forgeSpearheads');});
 const old=saved(ageFixture(0,1).g);assert.equal(old.state.eras,undefined);assert.ok(BUILDINGS.tabletHouse);assert.ok(ERAS_METHOD_DEFS.every(d=>d.anyAge));
});
