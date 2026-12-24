import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {sowingMargin,learnFromTheYear,LESSON} from '../src/game/foodPlan.ts';
import {planFieldKit} from '../src/game/fieldKit.ts';
import {tickHallPlans,HALL_PLANS} from '../src/game/hallPlans.ts';
import {yearSecondsOf} from '../src/game/calendarPacing.ts';
import {reviewSitePreparations} from '../src/game/sitePreparation.ts';
import {pioneerSite} from '../src/game/settlements/volunteers.ts';
import {coreStartOptions,DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';
import {receiveFood} from '../src/game/pantry.ts';
function world(){let n=77;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};const g=new Game();g.reset(777,14,{size:1040,layout:'pangaea'});g.enterAsBand();g.state.autoWorkEnabled=true;return g;}
test('a hungry year makes the village sow more, fat years ease it off, never below the least margin',()=>{
 const g=world(),y=yearSecondsOf(g.state),t=g.tribe(0);t.food=0;t.foodLots=undefined;learnFromTheYear(g);assert.equal(sowingMargin(g),LESSON.least);
 g.state.time+=y+1;learnFromTheYear(g);const once=sowingMargin(g);assert.ok(once>LESSON.least);g.state.time+=y+1;learnFromTheYear(g);assert.ok(sowingMargin(g)>once);
 receiveFood(g,0,1e5,'provisions','production');for(let i=0;i<40;i++){g.state.time+=y+1;learnFromTheYear(g);}assert.equal(sowingMargin(g),LESSON.least);
});
for(const team of [0,1])test(`a forgotten hall plan gets a crew (people ${team})`,()=>{
 const g=world(),home=g.campOf(team);
 if(team===0){const first=g.makeBld('townhall',home.x,home.z,0);first.build=1;first.hp=first.max??first.hp;g.state.buildings.push(first);g.state.founding=false;g.rebuildWalk();assert.ok(g.finished(first));}
 receiveFood(g,team,3000,'provisions','production');Object.assign(g.tribe(team),{wood:500,stone:500});
 while(g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker').length<6)g.spawnUnit('worker',home.x+3,home.z+3,team);
 let spot=null;for(let r=40;r<=160&&!spot;r+=20)for(let k=0;k<8&&!spot;k++){const x=home.x+Math.cos(k*Math.PI/4)*r,z=home.z+Math.sin(k*Math.PI/4)*r,s=g.findOpenSpot(x,z,'townhall',1);if(s&&Math.hypot(s.x-home.x,s.z-home.z)>25&&g.workBoard.connected(g,home.x+3,home.z+3,s.x,s.z))spot=s;}assert.ok(spot,'a place a hall can stand and people can walk to');const b=g.makeBld('townhall',spot.x,spot.z,team);b.build=0;b.hp=10;g.state.buildings.push(b);g.rebuildWalk();
 for(const u of g.state.units)if(u.team===team&&u.type==='worker'){u.order='idle';u.node=null;u.buildOrder=undefined;}
 tickHallPlans(g);g.state.time+=HALL_PLANS.idle+HALL_PLANS.every+1;tickHallPlans(g);
 const crew=g.state.units.filter(u=>u.team===team).map(u=>[u.type,u.order,u.workReason]);
 assert.ok(g.state.units.some(u=>u.team===team&&(u.buildOrder===b.id||u.node===b||u.sitePreparationId===b.id)),JSON.stringify(crew));
});

test('settlers finish their own far hall with Auto off, even after carrying logs home',()=>{
 let n=5;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
 const g=new Game();g.reset(134,21,{...newWorldArgs(coreStartOptions({...DEFAULT_START_OPTIONS,seed:134,preset:'desert',size:1040})).request,settlementsVersion:1});
 g.enterIsland();const home=g.campOf(0),cap=g.makeBld('townhall',home.x,home.z,0);g.state.buildings.push(cap);Object.assign(g.tribe(0),{wood:500,stone:300,stoneStage:2});receiveFood(g,0,6000,'provisions','production');
 g.state.weather='clear';g.state.autoWorkEnabled=false;g.vision.fill(2);g.rebuildWalk();const site=pioneerSite(g,cap);assert.ok(site);
 assert.ok(g.placeBuilding('townhall',site.x,site.z,0));const hall=g.state.buildings.at(-1),crew=g.state.units.filter(u=>u.homeHall===hall.id);assert.ok(crew.length>=2);
 let i=0;for(;i<9000&&!g.finished(hall);i++){g.state.time+=.2;g.navBudget=30;tickHallPlans(g);if(i%5===0)reviewSitePreparations(g);for(const u of crew)g.workerAI(u,.2);}
 console.log('finished after',Math.round(i*.2),'s');assert.ok(g.finished(hall),JSON.stringify(crew.map(u=>[u.order,u.workReason,u.buildOrder,Math.round(Math.hypot(u.x-hall.x,u.z-hall.z))])));
});
test('a town that has sown grain sets up threshing, then grinding, then an oven, one at a time',()=>{
 const g=world(),home=g.campOf(0),hall=g.makeBld('townhall',home.x,home.z,0);hall.build=1;g.state.buildings.push(hall);g.state.founding=false;g.state.fullAutonomy=true;g.vision.fill(2);
 Object.assign(g.tribe(0),{wood:900,stone:900});receiveFood(g,0,3000,'provisions','production');g.rebuildWalk();
 assert.equal(planFieldKit(g),false,'nothing sown, nothing needed');
 const f=g.makeBld('farm',home.x+40,home.z,0);f.build=1;f.cerealProcessingVersion=1;f.cropType='grain';f.crop={year:0,planted:1,tended:0,remaining:0,ripened:false,water:1,kind:'grain'};g.state.buildings.push(f);
 for(const type of ['threshingFloor','grindingStone','oven']){g.state.time+=16;const ok=planFieldKit(g);const b=g.state.buildings.at(-1);assert.ok(ok&&b.type===type,`${type}: got ${ok} ${b.type} ${g.state.banner}`);
  g.state.time+=16;assert.equal(planFieldKit(g),false,'waits for it');b.build=1;delete b.sitePreparation;delete b.plannedCost;g.rebuildWalk();}
 g.state.time+=16;assert.equal(planFieldKit(g),false);
});
