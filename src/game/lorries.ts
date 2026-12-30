/** Engines under the carts, for every people. From the Electric age on whoever pulls a sled or a handcart to the stores gets it fitted out there with an engine, once there is an engine set and steel to spare.
 *  It goes faster and holds more, and burns motor fuel; without fuel it is pushed. From the Solar age on it runs on current. */
import {planesWanted} from './liners';
import type {Game} from './sim';
import type {GameState,Unit} from './types';
import {registerStateSanitizer,registerTickHook} from './extensions';
import {LORRIES,motorOf,roomAhead,sumAllowed} from './lorryRules';
export * from './lorryRules';
const items=(g:Game,team:number)=>(g.tribe(team).items??={}) as Record<string,number>;
/** Carriers that still go by hand though their people know engines. */
export const lorriesWanted=(g:Game,team:number)=>g.tribe(team).age<LORRIES.age?0:g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&(u.haulage==='cart'||u.haulage==='sled')&&u.motor===undefined).length;
/** At the stores with a load: fuel is taken on, or a cart becomes a lorry. */
export function atThePump(g:Game,u:Unit){
 const t=g.tribe(u.team);if(!t||t.age<LORRIES.age||u.haulage!=='cart'&&u.haulage!=='sled'||u.haulageWork||u.draftCart)return;const it=items(g,u.team);
 if(!motorOf(u)){const C=LORRIES.cost;if((it.engineSet||0)<C.engineSet+/* the engines of a plane that waits for them are not for lorries */2*planesWanted(g,u.team)||(it.steel||0)<C.steel||!sumAllowed(u))return;it.engineSet-=C.engineSet;it.steel-=C.steel;u.haulage='cart';u.motor=0;g.onSfx('engine',{x:u.x,z:u.z});}
 else u.motor=Math.max(0,u.motor!-1);
 if(t.age>=LORRIES.current){u.motor=LORRIES.trips;return;}
 if(u.motor!<1&&(it.motorFuel||0)>=1){it.motorFuel-=1;u.motor=LORRIES.trips;}
}
/** Nose to tail: whoever comes up behind another that goes his way holds back until there is a lorry's length between them. Nobody ever stops for it. */
export function keepDistance(g:Game){
 const on=g.state.units.filter(u=>u.motor!==undefined&&u.hp>0);if(on.length<2){for(const u of on)roomAhead.delete(u);return;}
 for(const u of on){let k=1;const v=Math.hypot(u.vx,u.vz);if(v>.4){const hx=u.vx/v,hz=u.vz/v;for(const o of on){if(o===u)continue;const dx=o.x-u.x,dz=o.z-u.z;if(Math.abs(dx)>7||Math.abs(dz)>7)continue;const w=Math.hypot(o.vx,o.vz);if(w<=.4||(o.vx*hx+o.vz*hz)/w<.4)continue;
   const ahead=dx*hx+dz*hz,off=Math.abs(dx*hz-dz*hx);if(off>2.2||ahead>6.2||ahead<-.6||ahead<.6&&o.id>u.id)continue;k=Math.min(k,ahead<4.8?.4:.8);}}
  if(k<1)roomAhead.set(u,k);else roomAhead.delete(u);}
}
const looked=new WeakMap<Game,number>();
registerTickHook('lorries:apart',g=>{const n=Math.floor(g.state.time*5);if(looked.get(g)===n)return;looked.set(g,n);keepDistance(g);});
/** A lorry that lost its owner's trade is nobody's lorry. */
registerTickHook('lorries:keep',g=>{if(Math.floor(g.state.time)%4)return;for(const u of g.state.units)if(u.motor!==undefined&&u.haulage!=='cart')delete u.motor;});
registerStateSanitizer('lorries:schema',(s:GameState)=>{for(const u of s.units??[])if(u.motor!==undefined&&(u.haulage!=='cart'||typeof u.motor!=='number'||!Number.isFinite(u.motor)||u.motor<0||u.motor>LORRIES.trips))delete u.motor;});
