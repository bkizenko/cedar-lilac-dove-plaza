/** The Iron Age as linked troubles. Ore is common; the wood to smelt it is not.
 *  Woods:  furnaces eat charcoal, charcoal eats the trees around them. Rain then runs off the bare slope onto the field below, which gives less.
 *          Ways out: cut the woods in turn (a craft people learn once their hills are bare), replant, move the furnaces to standing trees, or buy bars.
 *  Shares: iron opens wet, heavy ground that a wooden ard only scratches. On slopes the deeper cut lets more soil go.
 *  Tin:    every people that smelts iron needs the far tin road less, so tin and bronze lose their worth, and the old metal lords their living.
 *  Arms:   iron spearheads are cheap, so a village can arm the many. Then guards awe nobody, and a far town with iron spears is harder to hold.
 * Read by every people through the same seams; nothing here asks who the player is.
 * Sources: charcoal and wood per kilogram of iron, Jack, HMS Journal (docs/DESIGN-ERAS-AND-PEOPLES.md, section 3). Heavy soils, coppice, runoff: general knowledge [UNVERIFIED]. All amounts are game units. */
import type {Game} from '../../sim';
import type {Building} from '../../types';
import {registerCropYearHook,registerCounterReader,registerFarmWorkHook,registerFarmYieldModifier,registerProductionPracticeHook,registerTickHook} from '../../extensions';
import {farmToolCondition} from '../../farmTools';
import {fieldTerrain} from '../../fieldTerrain';
import {weaponStockTotal} from '../../armingCall';
import {isDependent} from '../../settlement';
import {methodWorking} from '../../methods/state';
import {registerCardNote} from '../hooks';
import {erasState,ERAS_CAPS} from '../state';

export const IRON={/** woods within this of a furnace feed it */reach:60,/** a field this near a furnace stands under its hill */hill:90,runoff:55,minTrees:12,/** harvest lost under a wholly bare hill */wash:.2,/** the first third of the trees can go without harm */spare:.35,
 /** harvest gained on the wettest ground sown wholly with iron */heavy:.2,/** harvest lost to the deep cut on the steepest worked ground */cut:.08,steep:6,
 look:20,/** cut woods left to shoot grow back this much faster, in thinner poles */coppice:1,poles:.4,
 /** what tin and bronze lose in worth once everybody smelts iron */tin:.6,spears:6,/** weapons to a grown person at which everybody is armed */armed:.6} as const;
const FURNACE=new Set(['forge','bloomery','blastForge','kiln']);
type Near={at:number;total:number;bare:number};
const seen=new WeakMap<Game,Map<string,Near>>();
function woods(g:Game,key:string,x:number,z:number,reach:number,above=-Infinity):Near{
 let m=seen.get(g);if(!m)seen.set(g,m=new Map());const had=m.get(key);if(had&&g.state.time>=had.at&&g.state.time-had.at<IRON.look)return had;
 let total=0,gone=0;for(const n of g.state.trees){const dx=n.x-x,dz=n.z-z;if(dx*dx+dz*dz>reach*reach||above>-Infinity&&g.height(n.x,n.z)<above)continue;total++;if(n.amount<=0)gone+=n.planted?.5:1;}
 const r={at:g.state.time,total,bare:total>=IRON.minTrees?gone/total:0};if(m.size>1200)m.clear();m.set(key,r);return r;
}
export const furnacesOf=(g:Game,team?:number)=>g.state.buildings.filter(b=>FURNACE.has(b.type)&&b.hp>0&&g.finished(b)&&(team===undefined||b.team===team));
/** Share of the trees around a furnace that are felled (0 to 1; 0 where there never was a wood). */
export const bareWoods=(g:Game,b:Building)=>woods(g,'w'+b.id,b.x,b.z,IRON.reach).bare;
export const barestWoods=(g:Game,team:number)=>furnacesOf(g,team).reduce((n,b)=>Math.max(n,bareWoods(g,b)),0);
/** Share of the harvest washed off a field that lies under a hill stripped for furnaces. */
export function hillWash(g:Game,b:Building):number{
 if(!furnacesOf(g).some(f=>Math.hypot(f.x-b.x,f.z-b.z)<=IRON.hill))return 0;
 return IRON.wash*Math.max(0,(woods(g,'f'+b.id,b.x,b.z,IRON.runoff,g.height(b.x,b.z)+2).bare-IRON.spare)/(1-IRON.spare));
}
const tilt=(g:Game,b:Building)=>{const w=Math.max(4,b.w/2),d=Math.max(4,b.d/2),dx=(g.height(b.x+w,b.z)-g.height(b.x-w,b.z))/(2*w),dz=(g.height(b.x,b.z+d)-g.height(b.x,b.z-d))/(2*d);return Math.atan(Math.hypot(dx,dz))*180/Math.PI;};
/** Wet bottom land: rich, sticky and slow to plough (0 to 1). */
export const heavyGround=(g:Game,b:Building)=>{const t=fieldTerrain(g,b);return Math.max(0,Math.min(1,(t.droughtWater-.45)/.4))*Math.max(0,1-tilt(g,b)/IRON.steep);};
export const ironShare=(g:Game,b:Building)=>{const f=g.state.eras?.fields[b.id];return f&&f.w>0?f.i/f.w:0;};
registerFarmYieldModifier('eras:iron',(g,b)=>{
 const share=ironShare(g,b),heavy=share>0?share*(IRON.heavy*heavyGround(g,b)-IRON.cut*Math.min(1,tilt(g,b)/IRON.steep/2)):0;
 return(1+heavy)*(1-hillWash(g,b));
});
registerFarmWorkHook('eras:iron',(g,u,b,_phase,dt,sowing)=>{
 if(!sowing||!(dt>0))return;const iron=u.farmTool==='ironTools'&&farmToolCondition(u)>0,had=g.state.eras?.fields[b.id];if(!iron&&!had)return;
 const all=erasState(g.state).fields;if(!had&&Object.keys(all).length>=ERAS_CAPS.fields)return;const f=had??(all[b.id]={w:0,i:0});f.w+=dt;if(iron)f.i+=dt;
});
registerCropYearHook('eras:iron',(g,b)=>{if(g.state.eras)delete g.state.eras.fields[b.id];});
/** 'woods:bare' = percent of the trees around this people's barest furnace that are gone. */
registerCounterReader('woods',(g,team,key)=>key==='bare'?Math.round(barestWoods(g,team)*100):0);
/** Woods cut in turn: stools shoot again by themselves, in poles instead of beams. */
const cutAt=new WeakMap<Game,number>();
registerTickHook('eras:coppice',g=>{
 const now=g.state.time,last=cutAt.get(g)??now;if(!cutAt.has(g))cutAt.set(g,now);if(now-last<IRON.look)return;cutAt.set(g,now);if(!g.state.methods)return;
 for(const t of g.state.tribes){if(!t.alive||!methodWorking(g,t.id,'field.coppice'))continue;const at=furnacesOf(g,t.id);if(!at.length)continue;
  for(const n of g.state.trees)if(n.amount<=0&&n.regenT>1&&at.some(b=>Math.hypot(b.x-n.x,b.z-n.z)<=IRON.reach)){n.regenT=Math.max(1,n.regenT-(now-last)*IRON.coppice);n.pressure=Math.max(n.pressure??0,IRON.poles);}}
});
registerProductionPracticeHook('eras:spears',(g,ev)=>{if(ev.recipe==='forgeSpearheads'&&ev.success)g.tribe(ev.team).spears+=IRON.spears;});
const TIN=new Set(['tinOre','tin','bronze']);
/** Who needs far tin when iron lies in every hill? Its worth falls with each people that smelts, and those who lived by the tin road feel it. */
export function tinFall(g:Game,kind:string):number{
 if(!TIN.has(kind)||!g.state.methods)return 1;const all=g.state.tribes.filter(t=>t.alive&&t.id!==3);
 return all.length?1-IRON.tin*all.filter(t=>methodWorking(g,t.id,'metal.ironSmelting')).length/all.length:1;
}
/** Weapons to each grown person, in hand and in store, once iron makes them cheap. */
export function armedMany(g:Game,team:number):boolean{
 if((g.tribe(team)?.productionPractice?.forgeSpearheads?.batches??0)<1)return false;let folk=0,held=0;
 for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner&&!isDependent(g,u)){folk++;if(u.type!=='worker'&&u.type!=='leader'||u.militia)held++;}
 return folk>0&&(held+weaponStockTotal(g,team))/folk>=IRON.armed;
}
export function furnaceNote(g:Game,b:Building):string|null{
 if(!FURNACE.has(b.type))return null;const w=woods(g,'w'+b.id,b.x,b.z,IRON.reach);if(w.total<IRON.minTrees||w.bare<.2)return null;
 return `Woods near here: ${Math.round((1-w.bare)*10)} trees in 10 still stand${w.bare>IRON.spare?'. Bare slopes wash the fields below':''}`;
}
export function fieldNote(g:Game,b:Building):string|null{
 const out:string[]=[],wash=hillWash(g,b),heavy=heavyGround(g,b),share=ironShare(g,b);
 if(wash>.01)out.push(`Rain off the bare hill takes ${Math.round(wash*100)}% of the harvest`);
 if(heavy>.3)out.push(share>.05?`Iron shares turn this heavy soil: ${Math.round(share*IRON.heavy*heavy*100)}% more`:'Heavy, rich soil: iron tools would get more from it');
 return out.length?out.join(' · '):null;
}
registerCardNote('iron:woods',furnaceNote);
