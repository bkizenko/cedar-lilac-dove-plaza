import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {tickFamineAid,FAMINE_AID} from '../src/game/famineAid.ts';
import {receiveFood} from '../src/game/pantry.ts';
import {societyRelation} from '../src/game/societyRelations.ts';
import {knownSettlementSite} from '../src/game/barter.ts';
function world(){let n=9;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};const g=new Game();g.reset(2003,14,{size:1040,layout:'pangaea'});g.enterAsBand();
 for(const t of g.state.tribes)if(t&&t.id!==3){t.food=0;t.foodLots=undefined;}receiveFood(g,1,4000,'provisions','production');return g;}
const carrying=g=>g.state.units.filter(u=>u.team===1&&u.visit&&/hungry people/.test(u.workReason||''));
test('strangers get nothing; known neighbours in hunger get a carrier with food; enemies do not',()=>{
 const g=world();const to=[2,4,0].find(t=>g.tribe(t)?.alive&&g.popNow(t)>0);assert.ok(to!==undefined);
 for(const a of [1])for(const t of g.state.tribes)if(t&&t.id!==a&&t.id!==3)societyRelation(g,a,t.id).known=false;
 tickFamineAid(g);assert.equal(carrying(g).length,0,'nobody helps people they never met');
 societyRelation(g,1,to).known=true;societyRelation(g,1,to).hostile=true;g.state.time+=FAMINE_AID.every+1;tickFamineAid(g);assert.equal(carrying(g).length,0,'no aid to an enemy');
 societyRelation(g,1,to).hostile=false;const site=knownSettlementSite(g,to,1);console.log('knows site',!!site);
 g.state.time+=FAMINE_AID.every+1;tickFamineAid(g);if(site)assert.equal(carrying(g).length,1);
 for(let i=0;i<8;i++){g.state.time+=FAMINE_AID.every+1;tickFamineAid(g);}assert.ok(carrying(g).length<=FAMINE_AID.carriers);
});
