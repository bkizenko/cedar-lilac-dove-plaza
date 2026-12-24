import test from 'node:test';
import assert from 'node:assert/strict';
import {warField,resolve,follow} from './war-path.mjs';
import {assessInvasion} from '../src/game/rivalInvasion.ts';
import {ensureMindState} from '../src/game/mind/state.ts';
import {mulberry32} from '../src/game/rng.ts';
import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';
const seeded=fn=>{const old=Math.random;Math.random=mulberry32(5);try{return fn();}finally{Math.random=old;}};
const war=(from,to)=>{const {g,hall}=warField({from,to,host:26,guard:5,folk:8});if(from===0){g.state.autoWorkEnabled=true;g.state.fullAutonomy=true;}resolve(g,from,to);
 const r=follow(g,hall,{from,to,seconds:700,each:()=>{if(g.state.strategy?.teams[from]?.steps[0]?.v!=='take')resolve(g,from,to);}});return{g,hall,...r};};
const check=({g,hall,seen},from,to)=>{
 const phases=seen.map(r=>r.phase);for(const p of ['scouting','marching','siege','won'])assert.ok(phases.includes(p),`${p}: ${phases} (${seen.at(-1).why})`);
 assert.equal(g.state.buildings.find(b=>b.id===hall.id).team,from,'the town changed hands');
 assert.ok(g.state.units.filter(u=>u.team===from&&u.hp>0&&u.militia&&Math.hypot(u.x-hall.x,u.z-hall.z)<40).length>=2,'a garrison stays');
 assert.ok(g.state.units.filter(u=>u.team===from&&u.hp>0).length>28,'its people live on under the new ruler');
 validateGameSave(gameSnapshot(g));
};
test('a rival that resolves to take a weaker town scouts, marches, besieges, takes and garrisons it',()=>seeded(()=>check(war(1,2),1,2)));
test('the self-governing player goes the same way, and hears of it before anyone marches',()=>seeded(()=>{
 const w=war(0,2);check(w,0,2);const notice=w.said.findIndex(s=>/council means to take/.test(s)),march=w.said.findIndex(s=>/host of \d+ marches/.test(s));
 assert.ok(notice>=0&&march>notice,w.said.join('\n'));assert.ok(parseInt(w.said[march])-parseInt(w.said[notice])>=55,'a minute of warning');
}));
test('the player can call the war off, and without full autonomy nobody goes to war for them',()=>seeded(()=>{
 const {g}=warField({from:0,to:2});g.state.autoWorkEnabled=true;resolve(g,0,2);for(let i=0;i<240;i++)g.step(1/3);assert.equal(g.state.rivalInvasion?.campaigns.some(c=>c.team===0)??false,false);
 g.tribe(2).compactUntil=0;for(const r of g.state.societyRelations??[])r.peaceUntil=0; // the unasked village keeps the peace; start afresh
 g.state.fullAutonomy=true;resolve(g,0,2);for(let i=0;i<200;i++)g.step(1/3);const c=g.state.rivalInvasion.campaigns.find(c=>c.team===0);assert.ok(c,JSON.stringify(assessInvasion(g,0).considered));
 delete g.state.fullAutonomy;for(let i=0;i<9;i++)g.step(1/3);assert.equal(c.phase,'withdrawn');
}));
test('left to itself, the player\'s own ruler thinks and makes plans only under full autonomy',()=>seeded(()=>{
 const {g}=warField({from:0,to:2});g.state.autoWorkEnabled=true;g.state.fullAutonomy=true;ensureMindState(g.state);g.tribe(2).compactUntil=0;const errors=[];const b=g.reportSimulationError.bind(g);g.reportSimulationError=(...a)=>{errors.push(String(a[1]));return b(...a);};
 for(let i=0;i<600;i++)g.step(1/3);const t=g.state.strategy?.teams['0'];assert.deepEqual(errors,[]);assert.ok(t?.steps.length,'the ruler has a plan');console.log('plan',JSON.stringify(t?.steps.map(s=>s.v+(s.to??''))));
}));
