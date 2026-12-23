/** Births with no corpse to revive (populationVersion 1). Dead records are reused first (sim.ts tickWildlife); when a species has none
 * left because its bodies were taken whole (explorers, snares, penning), an owed birth makes a newborn beside a living mate, out of sight.
 * The newborn is a real new animal: a new id, young scale, following its dam until grown. Deterministic (hashes of seed, mate and clock). */
import {newFleece} from './sheep';
import type {Game} from './sim';
import type {Critter} from './types';
import {FAUNA_RULES,faunaAllowsBirth,faunaBirthSpent} from './population';
import {newBeh,animalRand} from './animalBehaviour';
import {wildlifeBodyRadius,type WildlifeObstacles} from './wildlifeMovement';
export function birthsWithoutCarcass(g:Game,obstacles:WildlifeObstacles){
 const f=g.state.fauna;if(!f)return;
 for(const c of g.state.wildlife)if(c.species==='sheep'&&!c.fleece)c.fleece=newFleece(); // worlds that already hold a lamb born without one could not be saved
 for(const sp of FAUNA_RULES.tracked){
  if((f.growth[sp]||0)<1||!faunaAllowsBirth(g,sp))continue;
  if(g.state.wildlife.some(c=>c.species===sp&&c.hp<=0))continue; // a dead record will be revived instead
  const mates=g.state.wildlife.filter(c=>c.species===sp&&c.hp>0);if(!mates.length)continue;
  const slot=Math.floor(g.state.time/60),mate=mates[Math.floor(animalRand(g.state.seed,0xb1f7,slot+sp.length)*mates.length)%mates.length];
  for(let attempt=0;attempt<24;attempt++){
   const a=animalRand(g.state.seed,mate.id,attempt+slot*31+9001)*Math.PI*2,d=8+animalRand(g.state.seed,mate.id,attempt+slot*31+9002)*14;
   const x=mate.x+Math.cos(a)*d,z=mate.z+Math.sin(a)*d,y=g.height(x,z);
   if(!g.withinWorld(x,z,4)||!g.walkable(x,z)||!obstacles.clearAt({x,z},wildlifeBodyRadius(mate))||y<=g.waterAt(x,z)+.35||g.visibleAt(x,z))continue;
   const born:Critter={id:g.id(),species:sp,x,y,z,facing:a,vx:0,vz:0,wanderT:0,hp:mate.maxHp,maxHp:mate.maxHp,fly:0,scale:mate.scale*.62,grazing:{x,z},...(sp==='sheep'?{fleece:newFleece()}:{})};
   if(mate.beh){born.beh=newBeh(g,born);born.beh.grp=mate.beh.grp;delete born.beh.lead;born.beh.h0x=mate.beh.h0x;born.beh.h0z=mate.beh.h0z;born.beh.dam=mate.id;born.beh.adult=mate.scale;}
   g.state.wildlife.push(born);faunaBirthSpent(g,sp);break;
  }
 }
}
