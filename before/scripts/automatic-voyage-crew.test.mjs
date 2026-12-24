import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {dispatchExploration,autoExplorationMembers,explorationIssue} from '../src/game/explorationParties.ts';
import {playerSeaVoyages,validPlayerSeaVoyages,recallPlayerSeaVoyage} from '../src/game/playerSeaVoyages.ts';
function fixture(){
 const g=new Game();g.reset(123456,3);g.enterIsland();g.state.units=[];g.state.buildings=[];
 const a=Object.assign(g.makeBld('townhall',0,-60,0),{build:1}),b=Object.assign(g.makeBld('townhall',0,80,0),{build:1});g.state.buildings.push(a,b);
 for(let i=0;i<7;i++){const u=g.spawnUnit('worker',-58+i,0,0);u.homeHall=a.id;u.order='gather';}
 for(let i=0;i<7;i++){const u=g.spawnUnit('worker',82+i,0,0);u.homeHall=b.id;u.order='idle';}
 g.tribe(0).food=400;return {g,a,b};
}
test('auto dispatch finds local busy adults and excludes guards',()=>{
 const {g,a}=fixture(),local=g.state.units.filter(u=>u.homeHall===a.id);
 local[0].standingGuard=true;local[1].selected=true;local[1].carry=3;local[1].carryType='wood';local[2].haulage='cart';
 const order={mode:'sea',members:[],hallId:a.id,crew:3,provisions:30};
 const chosen=autoExplorationMembers(g,order);
 assert.equal(chosen.length,3);assert.ok(chosen.includes(local[1].id));assert.ok(!chosen.includes(local[0].id));assert.ok(!chosen.includes(local[2].id));
 assert.equal(explorationIssue(g,order),null);assert.equal(dispatchExploration(g,order).accepted,true);
 assert.deepEqual(playerSeaVoyages(g)[0].members,chosen);assert.equal(local[1].order,'return');assert.equal(local[1].carry,3);assert.equal(local[1].recalled,true);
 assert.ok(validPlayerSeaVoyages(g.state));assert.ok(recallPlayerSeaVoyage(g,playerSeaVoyages(g)[0].id));assert.equal(local[1].carry,3);
});
test('loaded explicit land crew is reserved and keeps the load until delivered',()=>{
 const {g,a}=fixture(),local=g.state.units.filter(u=>u.homeHall===a.id);
 local[0].carry=5;local[0].carryType='wood';
 const order={mode:'land',members:local.slice(0,3).map(u=>u.id),hallId:a.id,provisions:30};
 assert.equal(dispatchExploration(g,order).accepted,true);
 const p=playerSeaVoyages(g)[0];assert.equal(p.landOrder.mode,'land');assert.equal(local[0].carry,5);assert.ok(validPlayerSeaVoyages(g.state));
});
