// Paid goods parked where a hall was built so close that nobody can stand there: they are dragged clear and the work is done. The same for the player and a rival.
import test from 'node:test';import assert from 'node:assert/strict';
import {town,run} from './helpers/future.mjs';
import {beginProduction,productionIssue,PRODUCTION_RECIPES} from '../src/game/production.ts';
for(const team of [0,1])test(`${team?'a rival':'the player'} gets goods out from under a wall`,()=>{
 const f=town(team,10,14),{g,t}=f;f.power(2);const port=f.add('spaceport');f.add('warehouse');Object.assign(t.items,{steel:20,fertiliser:20});
 const u=f.people.find(u=>productionIssue(g,'fillAirTanks',port.id,u.id)===null)??f.people[0];const why=productionIssue(g,'fillAirTanks',port.id,u.id);assert.equal(why,null);assert.equal(beginProduction(g,'fillAirTanks',port.id,u.id),true);
 const p=g.state.production.projects.at(-1);
 // a moot hall goes up beside the load: the ground square is still open, a grown body is not let in
 const hall=f.at('mootHall',-60,70),at={x:hall.x+hall.w*.4+.35,z:hall.z};Object.assign(p,{phase:'collecting',resumePhase:'carrying',cacheAnchor:{...at,kind:'camp'}});for(const x of f.people)if(x.id===p.actorId){x.x=at.x+5;x.z=at.z;x.order='hold';}
 run(g,PRODUCTION_RECIPES.fillAirTanks.workSeconds*2+240,()=>p.phase==='complete');
});
