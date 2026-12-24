import test from 'node:test';
import assert from 'node:assert/strict';
import {indexWorkplaces,activeWorkplace,workPresentation} from '../src/game/workPose.ts';
import {scanVisibleUnits,newVisibleScan} from '../src/scene/frameLists.ts';
const make=()=>{
 const buildings=Array.from({length:600},(_,i)=>({id:i+1,type:i%3===0?'workshop':'forge',hp:i%17===0?0:100,w:6,d:6,x:i,z:0,build:1}));
 const units=Array.from({length:800},(_,i)=>({id:i+1000,x:i%600,z:0,hp:i%13===0?0:50,team:i%3===0?1:0,type:'worker',haulage:'pack',packAnimal:{species:'horse',hp:20}}));
 const projects=units.filter((_,i)=>i%2===0).map((u,i)=>({actorId:u.id,workplace:i+1,phase:i%7===0?'paused':'working',blockedReason:i%11===0?'blocked':undefined}));
 projects.push({actorId:units[2].id,workplace:4,phase:'working'});
 units[3].weaponWork={workplace:5};units[5].copperStudy={workplace:6,phase:'working'};
 return {state:{buildings,units,production:{projects}},finished:b=>b.build===1};
};
test('indexed workplace query matches the original across 800 residents and 600 structures, including destroyed and duplicate projects',()=>{
 const g=make(),index=indexWorkplaces(g);
 for(const u of g.state.units){assert.equal(activeWorkplace(g,u,index),activeWorkplace(g,u));assert.deepEqual(workPresentation(g,u,index),workPresentation(g,u));}
 g.state.production.projects=[];assert.equal(activeWorkplace(g,g.state.units[2],indexWorkplaces(g)),undefined);
});
test('cargo scan culls off-camera actors before counting vehicles, ploughing and expensive fog queries',()=>{
 const g=make(),f=(x,z)=>x%2===0,view=u=>u.x<20;
 const all=g.state.units,old=scanVisibleUnits(all,f,s=>s==='horse',()=>false,()=>true,newVisibleScan());
 let lookups=0;
 const cut=scanVisibleUnits(all,(x,z)=>{lookups++;return f(x,z);},s=>s==='horse',()=>false,()=>true,newVisibleScan(),view);
 assert.deepEqual(cut.units,old.units.filter(view));assert.equal(cut.packHorses,cut.units.length);assert.equal(cut.ards,cut.units.length);assert.ok(lookups<40);
});
