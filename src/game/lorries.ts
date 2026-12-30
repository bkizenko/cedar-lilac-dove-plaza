/** Engines under the carts, for every people. From the Electric age on whoever pulls a sled or a handcart to the stores gets it fitted out there with an engine, once there is an engine set and steel to spare.
 *  It goes faster and holds more, and burns motor fuel; without fuel it is pushed. From the Solar age on it runs on current. */
import type {Game} from './sim';
import type {GameState,Unit} from './types';
import {registerStateSanitizer,registerTickHook} from './extensions';
import {LORRIES,motorOf,sumAllowed} from './lorryRules';
export * from './lorryRules';
const items=(g:Game,team:number)=>(g.tribe(team).items??={}) as Record<string,number>;
/** Carriers that still go by hand though their people know engines. */
export const lorriesWanted=(g:Game,team:number)=>g.tribe(team).age<LORRIES.age?0:g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&(u.haulage==='cart'||u.haulage==='sled')&&u.motor===undefined).length;
/** At the stores with a load: fuel is taken on, or a cart becomes a lorry. */
export function atThePump(g:Game,u:Unit){
 const t=g.tribe(u.team);if(!t||t.age<LORRIES.age||u.haulage!=='cart'&&u.haulage!=='sled'||u.haulageWork||u.draftCart)return;const it=items(g,u.team);
 if(!motorOf(u)){const C=LORRIES.cost;if((it.engineSet||0)<C.engineSet||(it.steel||0)<C.steel||!sumAllowed(u))return;it.engineSet-=C.engineSet;it.steel-=C.steel;u.haulage='cart';u.motor=0;g.onSfx('engine',{x:u.x,z:u.z});}
 else u.motor=Math.max(0,u.motor!-1);
 if(t.age>=LORRIES.current){u.motor=LORRIES.trips;return;}
 if(u.motor!<1&&(it.motorFuel||0)>=1){it.motorFuel-=1;u.motor=LORRIES.trips;}
}
/** A lorry that lost its owner's trade is nobody's lorry. */
registerTickHook('lorries:keep',g=>{if(Math.floor(g.state.time)%4)return;for(const u of g.state.units)if(u.motor!==undefined&&u.haulage!=='cart')delete u.motor;});
registerStateSanitizer('lorries:schema',(s:GameState)=>{for(const u of s.units??[])if(u.motor!==undefined&&(u.haulage!=='cart'||typeof u.motor!=='number'||!Number.isFinite(u.motor)||u.motor<0||u.motor>LORRIES.trips))delete u.motor;});
