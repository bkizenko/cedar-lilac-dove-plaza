// A people with a breeding herd takes beasts out of it to carry; settled worlds begin with one.
import test from 'node:test';import assert from 'node:assert/strict';import {saved} from './helpers/age-buildings.mjs';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,defaultStartOptions,coreStartOptions}=await import('../src/game/startOptions.ts');const {AUTO_PACK}=await import('../src/game/autoPack.ts');
test('settled peoples keep a herd and lead some of it to work, and the herd goes on',()=>{
 const g=new Game(31);g.reset(31,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:4})).request);g.started=true;g.awaitingStart=false;g.state.autoWorkEnabled=true;
 const kept=t=>(g.state.livestock??[]).filter(a=>a.team===t&&a.hp>0);const teams=g.state.tribes.filter(t=>t.id!==3&&t.alive).map(t=>t.id);console.log('#',teams.map(t=>t+':'+kept(t).map(a=>a.species).join()).join(' | '));assert.ok(teams.filter(t=>kept(t).length>=3).length>=2);
 for(let i=0;i<4500;i++){g.state.paused=false;g.step(.1);}
 const led=t=>g.state.units.filter(u=>u.team===t&&u.hp>0&&u.haulage==='pack').length;console.log('#',teams.map(t=>`${t} led ${led(t)} kept ${kept(t).length}`).join(' | '));assert.deepEqual(g.simulationErrors??[],[]);
 assert.ok(teams.some(t=>led(t)>0));for(const t of teams)if(led(t))assert.ok(kept(t).length>=AUTO_PACK.breed-1);saved(g);
});
