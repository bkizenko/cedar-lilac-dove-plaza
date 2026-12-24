import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {sowingMargin,learnFromTheYear,LESSON} from '../src/game/foodPlan.ts';
import {tickHallPlans,HALL_PLANS} from '../src/game/hallPlans.ts';
import {yearSecondsOf} from '../src/game/calendarPacing.ts';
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
