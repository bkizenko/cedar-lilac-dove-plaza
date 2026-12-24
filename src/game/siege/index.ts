/**
 * SIEGE1 riding and siege (claude/MASTER-BACKLOG-RECONCILED.md ANI-08, MIL-07). Entry: tick, rival siege train, invasion modifier,
 * commands and read model. Optional saved state state.siege, created by the new-game option siegeVersion 1; absent = off, every hook
 * returns at once and Game.travelSpeed sees a pace of exactly 1, so default games are bit-identical and SAVE_VERSION stays 17.
 *
 * Unlocks come from methods (methods/defs-siege.ts, gates 'ride:*' and 'siege:*'), practice (the 'riding' skill, building practice from
 * device work) and copying (the methods layer's watching and teaching), never from research. Without the methods layer the old age rule applies.
 * Rival invasions (rivalInvasion.ts, rivalSiege.ts) keep their rams; in the siege phase a rival society may also commission ladders, towers
 * and throwing engines from its own goods and crew them with its own army. A stronghold under siege records breaches and, for a player
 * put-down quest (cult or raider camp), credits the ambition ledger once.
 */
import {commandsInField} from '../warLead';
import type {Game} from '../sim';
import {registerTickHook,registerStateSanitizer} from '../extensions';
import {lifeEvent} from '../communities';
import {isRivalTeam} from '../factions';
import {registerInvasionModifier} from '../invasionModifiers';
import {SIEGE_RULES as R,DEVICE_DEFS,DEVICE_KINDS,isDeviceKind,deriveDevice,type DeviceKind} from './rules';
import {siegeGate} from './gates';
import {sanitizeSiege,type SiegeState,type SiegeDevice} from './state';
import {tickRiding,tickTack,mountRider,dismountRider,beginSaddle,ridingMastery,mountOf,craftShop,saddleIssue,mountIssue,horseCondition} from './riding';
import {reviewRivalRiding,tickTame} from './rivalRiding';
import {tickBanks,banksFor} from './banks';
import {fateOfDevices,tickBuilding,stepDevice,wearDevice,commissionDevice,commissionIssue,deployIssue,crewIssue,deployDevice,releaseDevice,isLive,FORT_TYPES,statsOf,routeOf,windStrengthNow} from './devices';
import {tickCrossings,deviceEffect,defenceResponse,anchorOf,garrisonOf,isCultAnchor} from './defence';
export * from './means';export {bankIssue,bankWall,tickBanks,planBanks} from './banks';
export * from './rules';export * from './state';export {siegeGate} from './gates';
export {ridingPace,mountRider,dismountRider,beginSaddle,mountIssue,ridingMastery,horseCondition} from './riding';
export {buildOnSpot,spotIssue,placeEngine,screenAt,coverOf,commissionDevice,commissionIssue,deployDevice,deployIssue,crewIssue,planDeviceRoute,statsOf,damageDevice} from './devices';
export {reviewRivalRiding,tickTame} from './rivalRiding';
export {craftShop} from './riding';
export {garrisonOf,anchorOf,siegeRecord} from './defence';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const BEST:DeviceKind[]=['trebuchet','tower','catapult','ram','ladder'];

function rivalTrain(g:Game,s:SiegeState){
 const camps=g.state.rivalInvasion?.campaigns.filter(c=>c.phase==='siege'&&!c.stage/* a led host sees to its own engines (means.ts) */&&commandsInField(g.state,c.team))??[];
 for(const c of camps){
  const hall=g.state.buildings.find(b=>b.id===c.hallId&&b.hp>0);if(!hall)continue;
  const mine=s.devices.filter(d=>d.team===c.team&&isLive(d));
  const forts=g.state.buildings.filter(b=>b.team===hall.team&&FORT_TYPES.includes(b.type)&&b.hp>0&&g.finished(b)&&dist(b,hall)<=40);
  const army=g.state.units.filter(u=>c.armyIds.includes(u.id)&&u.hp>0&&u.team===c.team&&!u.prisoner);
  if(!army.length)continue;
  const ready=mine.find(d=>d.phase==='ready');
  if(ready){
   const def=DEVICE_DEFS[ready.kind],centre=army[0],pool=forts.length?forts:def.targets.includes('any')?[hall]:[];
   const target=[...pool].sort((a,b)=>Math.min(...army.map(u=>dist(u,a)))-Math.min(...army.map(u=>dist(u,b)))||a.id-b.id)[0];if(!target)continue;
   // the commander picks the crew from its own army; every other rule is the player's (deployIssue)
   const crew=[...army].sort((a,b)=>dist(a,ready)-dist(b,ready)||a.id-b.id).filter(u=>!s.devices.some(o=>o.crew.includes(u.id))&&crewIssue(g,u,c.team,true)===null).slice(0,Math.min(def.maxCrew,Math.max(def.minCrew,R.rival.crewSize)));
   if(crew.length>=def.minCrew&&deployDevice(g,ready.id,target.id,crew.map(u=>u.id),true).accepted)void centre;
   continue;
  }
  if(mine.length>=R.rival.maxDevices)continue;
  const shop=craftShop(g,c.team);if(!shop)continue;
  const want=forts.length?BEST:BEST.filter(k=>DEVICE_DEFS[k].targets.includes('any'));
  for(const k of want)if(commissionDevice(g,c.team,k,shop.id).accepted)break;
 }
}

export function tickSiege(g:Game,_dt:number){
 const s=g.state.siege;if(!s||s.version!==1)return;
 if(g.state.time<s.nextCheckAt)return;
 const dt=clamp(g.state.time-s.lastAt,0,R.maxElapsed);s.nextCheckAt=g.state.time+R.checkSeconds;s.lastAt=g.state.time;
 const note=(text:string,loud=false)=>{s.log.push({at:g.state.time,text});while(s.log.length>R.maxLog)s.log.shift();if(loud)lifeEvent(g,0,text);};
 if(dt>0){
  tickRiding(g,s,dt,note);tickTack(g,s,dt,note);tickTame(g,s,dt,note);tickBuilding(g,s,dt,note);tickBanks(g,dt);
  for(const d of s.devices){
   if(d.phase!=='moving'&&d.phase!=='engaged')continue;
   stepDevice(g,s,d,dt,note);if(d.phase!=='moving'&&d.phase!=='engaged')continue;
   defenceResponse(g,s,d,dt,note);deviceEffect(g,s,d,dt,note);wearDevice(g,s,d,dt,note);
   if(!isLive(d)){for(const id of d.crew){const u=g.state.units.find(x=>x.id===id);if(u&&u.order==='hold')u.order='idle';}d.crew=[];}
  }
 }
 if(dt>0){fateOfDevices(g,s,dt,note);tickCrossings(g,s);}
 if(g.state.time>=s.nextReview){s.nextReview=g.state.time+R.rival.reviewSeconds;rivalTrain(g,s);banksFor(g);reviewRivalRiding(g,s,note);}
 // old finished business is dropped so lists never grow
 s.sieges=s.sieges.filter(r=>g.state.time-r.lastAt<1800||s.devices.some(d=>isLive(d)&&d.crew.length>0));
}

/** Rival appetite: a society that can field siege devices is more willing to attack a walled hall; one that cannot hesitates. 0 without the option. */
registerInvasionModifier((g,from,to)=>{
 if(!g.state.siege)return 0;
 let cap=0;for(const k of ['ladder','ram','mine','tower','catapult','trebuchet','bombard','siegeGun','heavyGun'] as const)if(siegeGate(g,from,DEVICE_DEFS[k].gate)===null)cap++;
 const walls=g.state.buildings.filter(b=>b.team===to&&FORT_TYPES.includes(b.type)&&b.hp>0).length;
 return cap>0?.06*Math.min(5,cap):-Math.min(.5,walls*.03);
});
registerTickHook('siege:tick',tickSiege);
registerStateSanitizer('siege:schema',sanitizeSiege);

export type SiegeCommand={kind:'siege-order';action:'mount'|'dismount'|'saddle'|'build'|'deploy'|'recall';unitId?:number;deviceKind?:string;workplaceId?:number;deviceId?:number;targetId?:number};
/** Player command executor (team 0). Crew for deploy are the selected people. */
export function applySiegeCommand(g:Game,c:SiegeCommand,selected:readonly number[]=[]){
 const no=(reason:string)=>({accepted:false,reason});if(!g.state.siege)return no('Riding and siege are not enabled in this world');
 switch(c.action){
  case 'mount':return c.unitId===undefined?no('Choose a rider'):mountRider(g,c.unitId);
  case 'dismount':return c.unitId!==undefined&&dismountRider(g,c.unitId)?{accepted:true,reason:'Dismounted'}:no('Not mounted');
  case 'saddle':return beginSaddle(g,0,c.workplaceId);
  case 'build':return isDeviceKind(c.deviceKind)&&c.workplaceId!==undefined?commissionDevice(g,0,c.deviceKind,c.workplaceId):no('Choose a device and a workshop');
  case 'deploy':return c.deviceId!==undefined&&c.targetId!==undefined?deployDevice(g,c.deviceId,c.targetId,[...selected]):no('Choose a device and a target');
  case 'recall':{const d=g.state.siege.devices.find(x=>x.id===c.deviceId&&x.team===0);if(!d||!isLive(d)||d.phase==='building')return no('No such device');releaseDevice(g,d,'Recalled by order');return{accepted:true,reason:'Crew stood down'};}
 }
}

export type SiegeCost={wood:number;stone:number;iron?:number;copper?:number;items:Record<string,number>};
export type SiegeView={riders:{id:number;name:string;saddle:boolean;mastery:number;horse:number}[];
 /** people with a horse who are not mounted, with the reason when they cannot be */candidates:{id:number;name:string;issue:string|null}[];
 saddles:number;saddleWork:number;saddle:{cost:{leather:number;cordage:number;wood:number};issue:string|null};workshop:number|null;
 builds:{kind:DeviceKind;name:string;note:string;/** worth showing now: this age or before, or known already */shown:boolean;against:string;cost:SiegeCost;crewMin:number;crewMax:number;margin:number;state:string;issue:string|null}[];
 devices:{id:number;kind:DeviceKind;name:string;phase:string;state:string;margin:number;hp:number;maxHp:number;damage:number;progress:number;crew:number;crewMin:number;crewMax:number;blocked:string;target?:number;route?:'walking'|'none'}[];
 breaches:number;breachLog:{id:number;type:string;by:DeviceKind;team:number;at:number;x:number;z:number}[];log:{at:number;text:string}[];
 /** other societies' devices on the move or at work against your buildings */incoming:{id:number;kind:DeviceKind;name:string;team:number;target:number;metres:number}[];
 stats:SiegeState['stats'];
 /** open put-down quests with a stronghold: what a siege would face */advice:{questId:number;title:string;target:number;x:number;z:number;cult?:boolean;garrison:number;walls:number;gates:{kind:DeviceKind;open:boolean}[]}[]};
export function siegeView(g:Game):SiegeView|null{
 const s=g.state.siege;if(!s)return null;
 const by=new Map(g.state.units.map(u=>[u.id,u]));
 const advice:SiegeView['advice']=[];
 for(const q of g.state.quests?.open??[]){
  if(q.kind!=='putDownCamp'&&q.kind!=='putDownCult')continue;const a=g.state.buildings.find(b=>b.id===q.target&&b.hp>0);if(!a)continue;
  advice.push({questId:q.id,title:q.title,target:a.id,x:a.x,z:a.z,cult:isCultAnchor(g,a)||undefined,garrison:garrisonOf(g,a).length,walls:g.state.buildings.filter(b=>b.team===a.team&&FORT_TYPES.includes(b.type)&&b.hp>0&&dist(b,a)<=90).length,
   gates:DEVICE_KINDS.map(k=>({kind:k,open:siegeGate(g,0,DEVICE_DEFS[k].gate)===null}))});
 }
 const shop=craftShop(g,0),sd=R.riding.saddle;
 const mine=s.mounts.filter(m=>m.team===0),mountedIds=new Set(mine.map(m=>m.u));
 const candidates=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.packAnimal?.species==='horse'&&!mountedIds.has(u.id)).slice(0,24).map(u=>({id:u.id,name:u.name||`Person ${u.id}`,issue:mountIssue(g,u)}));
 const builds=DEVICE_KINDS.map(k=>{const der=deriveDevice(k,DEVICE_DEFS[k].sections,1,windStrengthNow(g));return{kind:k,name:DEVICE_DEFS[k].name,note:DEVICE_DEFS[k].note,shown:DEVICE_DEFS[k].age<=(g.tribe(0).age??0)||siegeGate(g,0,DEVICE_DEFS[k].gate)===null,against:`Good against ${DEVICE_DEFS[k].good}. Weak against ${DEVICE_DEFS[k].bad}.`,cost:der.cost,crewMin:DEVICE_DEFS[k].minCrew,crewMax:DEVICE_DEFS[k].maxCrew,
  margin:Number.isFinite(der.margin)?der.margin:99,state:der.state,issue:commissionIssue(g,0,k,shop?.id??-1)};});
 const incoming:SiegeView['incoming']=[];
 for(const d of s.devices){if(d.team===0||!isLive(d)||(d.phase!=='moving'&&d.phase!=='engaged')||d.target===undefined)continue;const t=g.state.buildings.find(b=>b.id===d.target);
  if(t&&t.team===0)incoming.push({id:d.id,kind:d.kind,name:DEVICE_DEFS[d.kind].name,team:d.team,target:t.id,metres:Math.round(dist(d,t))});}
 return{riders:mine.map(m=>{const u=by.get(m.u);return{id:m.u,name:u?.name||`Rider ${m.u}`,saddle:m.saddle,mastery:u?ridingMastery(g,u):0,horse:u?horseCondition(u):0};}),candidates,
  saddles:s.tack.saddles,saddleWork:s.tackWork.filter(j=>j.team===0).length,saddle:{cost:{leather:sd.leather,cordage:sd.cordage,wood:sd.wood},issue:saddleIssue(g,0)},workshop:shop?.id??null,builds,
  devices:s.devices.filter(d=>d.team===0).map(d=>{const st=statsOf(g,d),def=DEVICE_DEFS[d.kind];return{id:d.id,kind:d.kind,name:def.name,phase:d.phase,state:st.state,margin:Number.isFinite(st.margin)?st.margin:99,hp:d.hp,maxHp:d.maxHp,damage:d.maxHp>0?1-d.hp/d.maxHp:1,
   progress:d.total>0?d.progress/d.total:1,crew:d.crew.length,crewMin:def.minCrew,crewMax:def.maxCrew,blocked:d.blocked,...(d.target!==undefined?{target:d.target}:{}),...(d.phase==='moving'&&routeOf(g,d)&&!routeOf(g,d)!.fail?{route:'walking' as const}:{})};}),
  breaches:s.breaches.length,breachLog:s.breaches.slice(-8).reverse().map(b=>({id:b.id,type:b.type,by:b.by,team:b.team,at:b.at,x:b.x,z:b.z})),log:s.log.slice(-6).reverse(),incoming,stats:{...s.stats},advice};
}
/** Why a deploy would be refused right now (null = it would go). For the panel's disabled buttons; same function the command runs. */
export function siegeDeployIssue(g:Game,deviceId:number,targetId:number|undefined,crew:readonly number[]):string|null{
 const d=g.state.siege?.devices.find(x=>x.id===deviceId&&x.team===0);if(targetId===undefined)return 'Choose a wall, gate or camp to attack';
 return deployIssue(g,d,targetId,[...crew]);
}
void mountOf;void anchorOf;
