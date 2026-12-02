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
import type {Game} from '../sim';
import {registerTickHook,registerStateSanitizer} from '../extensions';
import {lifeEvent} from '../communities';
import {isRivalTeam} from '../factions';
import {registerInvasionModifier} from '../rivalInvasion';
import {SIEGE_RULES as R,DEVICE_DEFS,DEVICE_KINDS,isDeviceKind,type DeviceKind} from './rules';
import {siegeGate} from './gates';
import {sanitizeSiege,type SiegeState,type SiegeDevice} from './state';
import {tickRiding,tickTack,mountRider,dismountRider,beginSaddle,ridingMastery,mountOf} from './riding';
import {tickBuilding,stepDevice,wearDevice,commissionDevice,deployDevice,releaseDevice,isLive,FORT_TYPES,statsOf} from './devices';
import {deviceEffect,defenceResponse,anchorOf,garrisonOf,isCultAnchor} from './defence';
export * from './rules';export * from './state';export {siegeGate} from './gates';
export {ridingPace,mountRider,dismountRider,beginSaddle,mountIssue,ridingMastery,horseCondition} from './riding';
export {commissionDevice,commissionIssue,deployDevice,deployIssue,statsOf,damageDevice} from './devices';
export {garrisonOf,anchorOf,siegeRecord} from './defence';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const BEST:DeviceKind[]=['trebuchet','tower','catapult','ram','ladder'];

function rivalTrain(g:Game,s:SiegeState){
 const camps=g.state.rivalInvasion?.campaigns.filter(c=>c.phase==='siege'&&isRivalTeam(c.team))??[];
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
   const crew=[...army].sort((a,b)=>dist(a,ready)-dist(b,ready)||a.id-b.id).filter(u=>!s.devices.some(o=>o.crew.includes(u.id))).slice(0,Math.min(def.maxCrew,Math.max(def.minCrew,R.rival.crewSize)));
   if(crew.length>=def.minCrew&&deployDevice(g,ready.id,target.id,crew.map(u=>u.id)).accepted)void centre;
   continue;
  }
  if(mine.length>=R.rival.maxDevices)continue;
  const shop=g.state.buildings.filter(b=>b.team===c.team&&(b.type==='workshop'||b.type==='townhall')&&b.hp>0&&g.finished(b)).sort((a,b)=>dist(a,hall)-dist(b,hall)||a.id-b.id)[0];if(!shop)continue;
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
  tickRiding(g,s,dt,note);tickTack(g,s,dt,note);tickBuilding(g,s,dt,note);
  for(const d of s.devices){
   if(d.phase!=='moving'&&d.phase!=='engaged')continue;
   stepDevice(g,s,d,dt,note);if(d.phase!=='moving'&&d.phase!=='engaged')continue;
   defenceResponse(g,s,d,dt,note);deviceEffect(g,s,d,dt,note);wearDevice(g,s,d,dt,note);
   if(!isLive(d)){for(const id of d.crew){const u=g.state.units.find(x=>x.id===id);if(u&&u.order==='hold')u.order='idle';}d.crew=[];}
  }
 }
 if(g.state.time>=s.nextReview){s.nextReview=g.state.time+R.rival.reviewSeconds;rivalTrain(g,s);}
 // old finished business is dropped so lists never grow
 s.sieges=s.sieges.filter(r=>g.state.time-r.lastAt<1800||s.devices.some(d=>isLive(d)&&d.crew.length>0));
}

/** Rival appetite: a society that can field siege devices is more willing to attack a walled hall; one that cannot hesitates. 0 without the option. */
registerInvasionModifier((g,from,to)=>{
 if(!g.state.siege)return 0;
 let cap=0;for(const k of ['ram','tower','catapult','trebuchet'] as const)if(siegeGate(g,from,DEVICE_DEFS[k].gate)===null)cap++;
 const walls=g.state.buildings.filter(b=>b.team===to&&FORT_TYPES.includes(b.type)&&b.hp>0).length;
 return cap>0?.08*cap:-Math.min(.5,walls*.03);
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

export type SiegeView={riders:{id:number;name:string;saddle:boolean;mastery:number}[];saddles:number;saddleWork:number;
 devices:{id:number;kind:DeviceKind;name:string;phase:string;state:string;margin:number;hp:number;maxHp:number;progress:number;crew:number;blocked:string}[];
 breaches:number;stats:SiegeState['stats'];
 /** open put-down quests with a stronghold: what a siege would face */advice:{questId:number;title:string;target:number;cult?:boolean;garrison:number;walls:number;gates:{kind:DeviceKind;open:boolean}[]}[]};
export function siegeView(g:Game):SiegeView|null{
 const s=g.state.siege;if(!s)return null;
 const by=new Map(g.state.units.map(u=>[u.id,u]));
 const advice:SiegeView['advice']=[];
 for(const q of g.state.quests?.open??[]){
  if(q.kind!=='putDownCamp'&&q.kind!=='putDownCult')continue;const a=g.state.buildings.find(b=>b.id===q.target&&b.hp>0);if(!a)continue;
  advice.push({questId:q.id,title:q.title,target:a.id,cult:isCultAnchor(g,a)||undefined,garrison:garrisonOf(g,a).length,walls:g.state.buildings.filter(b=>b.team===a.team&&FORT_TYPES.includes(b.type)&&b.hp>0&&dist(b,a)<=90).length,
   gates:DEVICE_KINDS.map(k=>({kind:k,open:siegeGate(g,0,DEVICE_DEFS[k].gate)===null}))});
 }
 return{riders:s.mounts.map(m=>({id:m.u,name:by.get(m.u)?.name||`Rider ${m.u}`,saddle:m.saddle,mastery:by.get(m.u)?ridingMastery(g,by.get(m.u)!):0})),saddles:s.tack.saddles,saddleWork:s.tackWork.length,
  devices:s.devices.filter(d=>d.team===0).map(d=>{const st=statsOf(g,d);return{id:d.id,kind:d.kind,name:DEVICE_DEFS[d.kind].name,phase:d.phase,state:st.state,margin:Number.isFinite(st.margin)?st.margin:99,hp:d.hp,maxHp:d.maxHp,progress:d.total>0?d.progress/d.total:1,crew:d.crew.length,blocked:d.blocked};}),
  breaches:s.breaches.length,stats:{...s.stats},advice};
}
void mountOf;void anchorOf;
