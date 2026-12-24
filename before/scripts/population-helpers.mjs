import {huntingWeapon,HUNTING_WEAPONS} from '../src/game/hunting.ts';
import {advanceHuntingProjectile} from '../src/game/hunting.ts';
/** Kill an animal through the same damage rule hunters use (a thrown stone), attributed to a society. */
export function damagePreyForTest(g,c,hp,team){
 const u=g.state.units.find(u=>u.team===team)||g.spawnUnit('worker',c.x+1,c.z,team);
 g.state.projectiles.push({x:c.x,y:c.y+.4,z:c.z,tx:c.x,ty:c.y+.4,tz:c.z,target:null,attackerId:u.id,team,wildlifeTargetId:c.id,huntingWeapon:'stone',huntingVelocity:{x:0,y:0,z:0},speed:16,life:1,dmg:hp});
 const p=g.state.projectiles.at(-1);p.huntingVelocity={x:1,y:0,z:0};p.speed=1;p.x=c.x-.2;p.tx=c.x;
 for(let i=0;i<5&&c.hp>0;i++)advanceHuntingProjectile(g,p,.1);
 void huntingWeapon;void HUNTING_WEAPONS;
}
