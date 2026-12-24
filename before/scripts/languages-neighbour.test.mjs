// L1: the nearest rival is at .25 or less from the player in every tested seed (design section 11).
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {buildWorldLanguages,distance,NEIGHBOUR_MAX} from '../src/game/languages/index.ts';

const nearest=(camps,i=0)=>camps.filter(c=>c.team!==camps[i].team).reduce((b,c)=>Math.hypot(c.x-camps[i].x,c.z-camps[i].z)<Math.hypot(b.x-camps[i].x,b.z-camps[i].z)?c:b);
test('synthetic camps: guaranteed over many seeds and spreads',()=>{
 let rerolled=0,forced=0;
 for(let s=1;s<=400;s++){
  const spread=300+(s%7)*500,camps=[0,1,2,3].map(t=>({team:t,x:Math.cos(s+t*1.9)*spread*(t?1:0.2),z:Math.sin(s*1.3+t*2.3)*spread*(t?1:0.2)}));
  const w=buildWorldLanguages(s,camps),p=w.langs[0],r=nearest(camps),rl=w.langs[camps.indexOf(r)];
  assert.ok(distance(p,rl)<=NEIGHBOUR_MAX,`seed ${s}: ${distance(p,rl)}`);
  if(w.attempt>0)rerolled++;if(w.forced)forced++;
 }
 assert.ok(rerolled>0,'the re-roll path was exercised');
 console.log('rerolled',rerolled,'forced',forced);
});
test('new worldgen-21 games with languages on',()=>{
 for(const seed of [21,22,23,24]){
  const g=new Game();g.reset(seed,21,{languagesVersion:1});const L=g.state.languages;
  const camps=g.world.camps,r=nearest(camps);
  const d=distance(L.langs.find(l=>l.id===L.byTeam['0']),L.langs.find(l=>l.id===L.byTeam[String(r.team)]));
  assert.ok(d<=NEIGHBOUR_MAX,`seed ${seed}: ${d}`);
 }
});
