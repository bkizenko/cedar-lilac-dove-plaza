/**
 * RAIDWAR (Boris 12-05: "my defenses didn't really work ... no fighting and they didn't burn the pen on fire ... That I think is how damage should happen").
 * Opt-in by the new-game option raidWarVersion 1 (state.raidWar = 1, which also switches on D1 fire). Absent = nothing here runs and every
 * seeded default world is bit-identical. Applies to every society as attacker and defender: it hooks the one place units hurt buildings (Game.dealDamage).
 *
 *  - Torches, not axes. A fighting unit that strikes a flammable building lights it (D1 igniteBuilding, cause 'raid') and only chips it
 *    (RAID_WAR_RULES.chipShare of a blow); the building then burns progressively, spreads to neighbours, and the bucket line can save it.
 *    Stone does not take fire, so it is still hacked down. Sodden ground (rain) defeats the torch and the blow lands in full.
 *  - A building that is already ablaze is not hacked further: its attackers turn on defenders or the next building.
 *  - Pens never just vanish. Penned animals bolt as their pen burns, one by one, and a raider who hits a pen may drive an animal out
 *    (a raiding band's thief walks off with it as stolen food; any other attacker scatters it). Released animals keep their identity as wildlife.
 *  - People do not carry buckets into a melee: the fire crew stands off while armed foes are at the building.
 * Deterministic: no Math.random, hashed on seed and ids.
 */
import {robHens} from './hens';
import {wildKind} from './animalSpecies';
import type {Game} from './sim';
import type {Building,Unit,Livestock} from './types';
import {FORCES} from './forces/rules';
import {kindleBlow} from './forces/kindling';
import {isBurning,takesTorch,burningBuildings} from './forces/fire';
import {noteAttack} from './animalBehaviour';
import {setCarriedFood} from './tradeFood';
import {markStolenLoad,stolenMarkRoom} from './stolenCargo';

export const RAID_WAR_RULES=Object.freeze({
 version:1,
 /** share of a blow that lands as direct damage on a flammable building (the torch does the rest) */chipShare:.15,
 /** a pen's herd bolts as it burns: animal k leaves once progress reaches exodusFrom + exodusStep * k (capped at exodusMax) */exodusFrom:.2,exodusStep:.12,exodusMax:.8,
 /** chance per blow on a pen that an animal is driven out of it */rustleChance:.3,
 /** food a stolen animal is worth to the thief */stolenFood:6,
 /** metres: armed foes this close to a burning building keep the bucket crew away */crewStandOff:16,
 /** metres a bolting animal runs from the pen */bolt:8,
});
export const raidWarOn=(g:Game)=>g.state.raidWar===1&&g.state.fires!==undefined;
const unit=(seed:number,a:number,b:number,c=0)=>{let h=(seed^Math.imul(a+1,0x9e3779b1)^Math.imul(b+7,0x85ebca6b)^Math.imul(c+31,0xc2b2ae35))>>>0;h=Math.imul(h^(h>>>15),0x2c1b3c6d)>>>0;h=Math.imul(h^(h>>>12),0x297a2d39)>>>0;return((h^(h>>>15))>>>0)/4294967296;};

/** A wall in the way is no house to be left to the flames: burning stakes still bar the road, so those who lit them go on hacking at the same place. */
const BARS:ReadonlySet<string>=new Set(['palisade','gate','stonewall']);
/** A building that attackers should leave to the fire. */
export const raidWarAblaze=(g:Game,t:unknown)=>{const b=t as Building|null|undefined;return !!b&&b.kind==='building'&&!BARS.has(b.type)&&g.state.raidWar===1&&g.state.fires!==undefined&&isBurning(g,b.id);};

/** Multiplier on the damage of one blow by `attacker` on `target`. 1 when raid war is off or the target is not a building. */
export function raidWarStrike(g:Game,attacker:Unit,target:Building):number{
 if(!raidWarOn(g)||target.hp<=0)return 1;
 let torched=isBurning(g,target.id);
 if(!torched&&takesTorch(target)&&g.finished(target)&&(g.state.forces?.wet??0)<FORCES.fireGrid.torchWetFrom){kindleBlow(g,attacker,target);torched=true;}
 if(target.type==='henhouse')robHens(g,attacker,target);
 if(target.type==='pen')rustle(g,attacker,target);
 return torched&&!BARS.has(target.type)?RAID_WAR_RULES.chipShare:1;
}

function release(g:Game,a:Livestock,fromX:number,fromZ:number){
 const R=RAID_WAR_RULES,ang=Math.atan2(a.x-fromX,a.z-fromZ);
 const w={id:a.id,species:wildKind(a.species) as typeof a.species,...(a.fleece?{fleece:{...a.fleece}}:{}),x:a.x+Math.sin(ang)*R.bolt*.3,y:a.y,z:a.z+Math.cos(ang)*R.bolt*.3,facing:ang,vx:Math.sin(ang)*2,vz:Math.cos(ang)*2,wanderT:0,hp:a.hp,maxHp:a.maxHp,fly:0,scale:a.scale,grazing:{x:a.x+Math.sin(ang)*R.bolt,z:a.z+Math.cos(ang)*R.bolt}};
 if(!g.state.wildlife.some(c=>c.id===a.id))g.state.wildlife.push(w);
 if(a.beh===undefined&&g.state.animalBehaviourVersion===1){/* the behaviour record is made by the wildlife tick */}
 const c=g.state.wildlife.find(x=>x.id===a.id);if(c?.beh)noteAttack(g,c,fromX,fromZ);
 a.hp=0;a.carcass=undefined;
}
/** A blow on a pen may drive one animal out. A raiding band's thief takes it as stolen food; anyone else scatters it. */
function rustle(g:Game,attacker:Unit,pen:Building){
 const R=RAID_WAR_RULES,herd=(g.state.livestock??[]).filter(a=>a.hp>0&&a.pen===pen.id&&a.ledBy===undefined);if(!herd.length)return;
 if(unit(g.state.seed,attacker.id,pen.id,Math.floor(g.state.time*4))>=R.rustleChance)return;
 const a=herd.sort((p,q)=>Math.hypot(p.x-attacker.x,p.z-attacker.z)-Math.hypot(q.x-attacker.x,q.z-attacker.z)||p.id-q.id)[0];
 if(attacker.team===3&&attacker.seaRaid&&!attacker.carry&&stolenMarkRoom(g,attacker)){
  setCarriedFood(attacker,{provisions:R.stolenFood});markStolenLoad(g,attacker,pen.team,attacker.seaRaid.plan?.objectiveBandId??attacker.seaRaid.plan?.bandId);
  a.hp=0;a.carcass=undefined;noted(g,pen,`Raiders are driving off a ${a.species} from the pen`);return;
 }
 release(g,a,attacker.x,attacker.z);noted(g,pen,`A ${a.species} bolted from the pen as raiders broke in`);
}
/** A thief who came for food leads one beast out of the pen and away. True when it has one. */
export function driveOff(g:Game,u:Unit,pen:Building):boolean{
 if(u.carry||!stolenMarkRoom(g,u))return false;const a=(g.state.livestock??[]).filter(x=>x.hp>0&&x.pen===pen.id&&x.ledBy===undefined).sort((p,q)=>Math.hypot(p.x-u.x,p.z-u.z)-Math.hypot(q.x-u.x,q.z-u.z)||p.id-q.id)[0];if(!a)return false;
 setCarriedFood(u,{provisions:RAID_WAR_RULES.stolenFood});markStolenLoad(g,u,pen.team,u.seaRaid?.plan?.objectiveBandId??u.seaRaid?.plan?.bandId);a.hp=0;a.carcass=undefined;noted(g,pen,`Raiders are driving off a ${a.species} from the pen`);return true;
}
function noted(g:Game,pen:Building,text:string){if(pen.team===0)g.banner(text,5);}

/** Husbandry hook: animals of a burning pen bolt, one by one, instead of vanishing when it falls. Returns the ids set loose. */
export function penFireExodus(g:Game,escaped?:Set<number>):number[]{
 if(!raidWarOn(g)||!g.state.livestock?.length)return[];
 const out:number[]=[],R=RAID_WAR_RULES;
 for(const burn of burningBuildings(g)){
  if(burn.type!=='pen')continue;const pen=g.state.buildings.find(b=>b.id===burn.bid);if(!pen||pen.hp<=0)continue;
  const herd=g.state.livestock.filter(a=>a.hp>0&&a.pen===pen.id&&a.ledBy===undefined).sort((p,q)=>p.id-q.id);let k=0;
  for(const a of herd){
   if(burn.progress>=Math.min(R.exodusMax,R.exodusFrom+R.exodusStep*(k++))){release(g,a,pen.x,pen.z);escaped?.add(a.id);out.push(a.id);}
  }
  if(out.length&&pen.team===0)g.banner(`The animals are bolting from the burning pen (${out.length} loose)`,5);
 }
 return out;
}

/** Fire crew safety: armed foes at the building keep unarmed workers away. */
export function crewUnsafe(g:Game,b:Building):boolean{
 if(!raidWarOn(g))return false;
 return g.state.units.some(e=>e.hp>0&&e.team!==b.team&&g.isFoe(b.team,e.team)&&(e.type!=='worker'||e.militia)&&Math.hypot(e.x-b.x,e.z-b.z)<=RAID_WAR_RULES.crewStandOff);
}
