import test from 'node:test';
import assert from 'node:assert/strict';
import {firstNear} from '../src/game/buildingsNear.ts';
import {bestTarget,targetScore} from '../src/game/battle.ts';
import {beginCrewCount,endCrewCount} from '../src/game/practiceBuilderRegistry.ts';
const dice=s=>()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
test('looking only at what is near finds the same building as asking them all, also while one is enlarged or founded',()=>{
 const r=dice(5),make=i=>{const w=2+Math.floor(r()*r()*22),d=2+Math.floor(r()*r()*22);return{id:i,x:r()*500-250,z:r()*500-250,w,d,hp:r()<.9?10:0};};
 const g={state:{buildings:Array.from({length:900},(_,i)=>make(i))}};beginCrewCount(g);let hits=0;
 for(let n=0;n<4000;n++){
  if(n%500===250){const b=g.state.buildings[Math.floor(r()*900)];b.expansion={w:b.w+4,d:b.d+4};}
  if(n%700===350)g.state.buildings.push(make(1000+n));
  const x=r()*520-260,z=r()*520-260,w=1+r()*20,test=b=>{const o=b.expansion??b;return b.hp>0&&Math.abs(b.x-x)<(o.w+w)/2+1&&Math.abs(b.z-z)<(o.d+w)/2+1;};
  const all=g.state.buildings.find(test);assert.equal(firstNear(g,x,z,w/2+2,test),all);if(all)hits++;
 }
 assert.ok(hits>500);endCrewCount(g);
});
test('whom to strike: skipping hopeless foes changes nobody\'s choice',()=>{
 const r=dice(9),types=['spearman','archer','swordsman'];
 for(let round=0;round<60;round++){
  const units=Array.from({length:90},(_,i)=>({id:i+1,kind:'unit',team:i%2,type:types[Math.floor(r()*3)],militia:true,x:r()*24,z:r()*24,r:.4,hp:5+r()*30,maxHp:35,range:r()<.3?14:1.8,speed:3,order:'attack',target:null}));
  const g={state:{units,time:round+1}};for(const u of units)u.target=r()<.7?units[Math.floor(r()*90)]:null;
  for(const u of units.slice(0,20)){const found=units.filter(o=>o.team!==u.team).map(o=>({unit:o,d:Math.hypot(o.x-u.x,o.z-u.z)}));
   let best=null,low=Infinity;for(const f of found){const s=targetScore(g,u,f.unit,f.d);if(s<low-1e-9||s===low&&best&&f.unit.id<best.id){low=s;best=f.unit;}}
   assert.equal(bestTarget(g,u,found),best);}
 }
});
