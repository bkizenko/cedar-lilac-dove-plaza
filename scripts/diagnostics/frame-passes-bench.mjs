// Micro-benchmark for the per-frame list passes in src/scene/world.ts (package 0.4).
// Run: node --import ./scripts/game-loader.mjs scripts/diagnostics/frame-passes-bench.mjs
// "old" = the filter chains world.ts used before; "new" = frameLists.ts / indexed lookups now used.
import assert from 'node:assert/strict';
import {isEquine,isBovine} from '../../src/game/animalSpecies.ts';
import {newVisibleScan,scanVisibleUnits} from '../../src/scene/frameLists.ts';
let seed=12345;const rnd=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
const U=3000,B=1500,L=800,TEAMS=4;
const units=[],buildings=[],livestock=[];
for(let i=0;i<U;i++){const pack=rnd()<.25;units.push({id:i,hp:rnd()<.95?10:0,shelterId:rnd()<.1?1:0,team:i%TEAMS,x:rnd()*500,z:rnd()*500,boat:rnd()<.03,haulage:pack?'pack':rnd()<.1?'cart':undefined,packAnimal:pack?{species:['horse','cattle','donkey'][i%3],hp:rnd()<.9?5:0}:null,type:'worker',militia:rnd()<.1,caravanArmed:rnd()<.05,ard:rnd()<.08});}
for(let i=0;i<B;i++)buildings.push({id:i+1,team:i%TEAMS,type:i%25===0?'townhall':'hut',hp:10,done:rnd()<.9});
for(let i=0;i<L;i++)livestock.push({id:i,hp:5,species:['horse','cattle','goat','sheep'][i%4],team:i%TEAMS,x:rnd()*500,z:rnd()*500,pen:1+Math.floor(rnd()*B)});
const visibleAt=(x,z)=>x<350&&z<350;
const ploughing=u=>!!u.ard;
const oldScan=()=>{const visible=units.filter(u=>u.hp>0&&!u.shelterId&&(u.team===0||visibleAt(u.x,u.z)));
 const h=visible.filter(u=>!u.boat&&u.haulage==='pack'&&isEquine(u.packAnimal?.species)&&u.packAnimal.hp>0&&(u.type==='worker'&&!u.militia||u.caravanArmed)).length;
 const c=visible.filter(u=>!u.boat&&u.haulage==='pack'&&isBovine(u.packAnimal?.species)&&u.packAnimal.hp>0&&(u.type==='worker'&&!u.militia||u.caravanArmed)).length;
 const a=visible.filter(u=>!u.boat&&ploughing(u)).length;return{visible,h,c,a};};
const scan=newVisibleScan();
const newScan=()=>scanVisibleUnits(units,visibleAt,isEquine,isBovine,ploughing,scan);
const o=oldScan(),n=newScan();
assert.equal(n.units.length,o.visible.length);assert.deepEqual(n.units.map(u=>u.id),o.visible.map(u=>u.id));
assert.equal(n.packHorses,o.h);assert.equal(n.packCattle,o.c);assert.equal(n.ards,o.a);
const finished=b=>b.done,halls=buildings.filter(b=>b.type==='townhall'&&finished(b));
const oldHalls=()=>{let t=0;for(const b of buildings)t+=halls.filter(h=>h.team===b.team).length;return t;};
const byTeam=new Map(),NO=[];
const newHalls=()=>{byTeam.clear();for(const h of halls){const l=byTeam.get(h.team);if(l)l.push(h);else byTeam.set(h.team,[h]);}let t=0;for(const b of buildings)t+=(byTeam.get(b.team)??NO).length;return t;};
assert.equal(oldHalls(),newHalls());
const oldPens=()=>{const out=[];for(const a of livestock)out.push(buildings.find(b=>b.id===a.pen));return out;};
const idx=new Map(),newPens=()=>{idx.clear();for(const b of buildings)if(!idx.has(b.id))idx.set(b.id,b);const out=[];for(const a of livestock)out.push(idx.get(a.pen));return out;};
assert.deepEqual(oldPens(),newPens());
function time(name,fn,iters){for(let i=0;i<Math.min(20,iters);i++)fn();const t=process.hrtime.bigint();for(let i=0;i<iters;i++)fn();const ms=Number(process.hrtime.bigint()-t)/1e6/iters;console.log(name.padEnd(34),ms.toFixed(4),'ms/call');return ms;}
console.log(`village: ${U} units, ${B} buildings, ${L} livestock`);
const r=[['syncCargo visible+counts',oldScan,newScan,300],['dwellingYaw halls per sync',oldHalls,newHalls,300],['domestic pen owner lookup',oldPens,newPens,100]];
for(const[nm,a,b,it]of r){const x=time(nm+' OLD',a,it),y=time(nm+' NEW',b,it);console.log(`  -> ${(x/y).toFixed(1)}x\n`);}
