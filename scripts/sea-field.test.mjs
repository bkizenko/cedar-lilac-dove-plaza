// The battle field has a place at sea: the same people and orders, in the ships of each age, until one side is out of it.
import test from 'node:test';import assert from 'node:assert/strict';
import {beginFight,buildField,plainField,resultOf,rosterOf,setEnemy} from '../src/game/battleField.ts';
import {chosenShips} from '../src/game/sea/orders.ts';
const field=(age,enemy='attack')=>({...plainField(),place:'sea',age,enemy});
const run=(g,s,done=()=>false)=>{const end=g.state.time+s;while(g.state.time<end&&!done()){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);return done();};
test('sea-field: every age puts both sides aboard, picked and ready, with a helmsman in each ship',()=>{
 for(const age of [1,3,5]){const g=buildField(field(age)),r=rosterOf(g);assert.ok(r.mine.length>=40&&r.mine.every(u=>u.boat?.phase==='aboard'));assert.ok(g.state.boats.length>=2);for(const b of g.state.boats)assert.ok(g.state.units.some(u=>u.id===b.captain&&u.boat?.id===b.id),b.planId);
  assert.equal(chosenShips(g).length,g.state.boats.filter(b=>b.team===0).length,'his ships are picked');}
});
test('sea-field: the fleets fight until one is dead, taken, or in the water, and the end is said',{timeout:300000},()=>{
 const set=field(3),g=buildField(set);beginFight(g,set);assert.ok(run(g,900,()=>!!resultOf(g)),JSON.stringify(g.state.boats.map(b=>[b.team,b.planId,b.hp|0,b.war?.kind,g.state.units.filter(u=>u.boat?.id===b.id).length])));const end=resultOf(g);assert.ok(end.mine.fell+end.theirs.fell+end.mine.ran+end.theirs.ran>=40,JSON.stringify(end));
});
test('sea-field: his order moves the fleet in line and an enemy told to stand still does not come',()=>{
 const set=field(2,'still'),g=buildField(set);setEnemy(g,set,'still');const mine=chosenShips(g),theirs=g.state.boats.filter(b=>b.team!==0).map(b=>[b,b.x,b.z]);g.issueMove(0,420);run(g,12);assert.ok(mine.every(b=>b.z>390),mine.map(b=>b.z|0).join());for(let i=1;i<mine.length;i++)assert.ok(Math.hypot(mine[i].x-mine[i-1].x,mine[i].z-mine[i-1].z)>7);for(const [b,x,z] of theirs)assert.ok(Math.hypot(b.x-x,b.z-z)<4);
});
