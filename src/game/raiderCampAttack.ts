import {noteDeed} from './honour';
import type {Game} from './sim';
import type {Building,ResKind,Unit} from './types';
import {fighter,isLeaving,orderAssault,strength,withdrawFighters} from './battle';
import {isDependent} from './settlement';
import {armEligible,armingCallStatus,weaponStockTotal} from './armingCall';
import {governsItself,warUnderWay} from './warLead';

/** Clearing out a raider camp, the same for every people: send enough, beat the band, carry its plunder home, and its raids are over. */
export const CAMP_ATTACK_RULES={sight:34,troubleMetres:240,/** longest wait for those who fetch their arms */armSeconds:180,reviewSeconds:60,margin:1.7,most:24,least:4} as const;
const R=CAMP_ATTACK_RULES,GOODS=['food','wood','stone','copper','iron'] as const;
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export const campById=(g:Game,id:number)=>g.state.buildings.find(b=>b.id===id&&b.team===3&&b.raiderCamp===true&&b.hp>0);
export const campBand=(g:Game,camp:Building)=>g.state.units.filter(u=>u.team===3&&u.hp>0&&!u.prisoner&&(u.homeCamp===camp.id||u.campTrip?.campId===camp.id));
const atCamp=(g:Game,camp:Building)=>g.state.units.filter(u=>u.team===3&&u.hp>0&&!u.prisoner&&dist(u,camp)<=R.sight);
/** What the player's people have seen: counted now if someone is looking, otherwise as it was when last seen. */
export function campSighting(g:Game,camp:Building):{count:number;at:number}|undefined{
 if(g.visibleAt(camp.x,camp.z)){const n=atCamp(g,camp).filter(u=>g.visibleAt(u.x,u.z)).length;camp.campSeen={count:n,at:g.state.time};}
 return camp.campSeen;
}
/** Those who could go: the selected fighters, or everyone under arms who is free, nearest first. */
export function campParty(g:Game,team:number,camp:Building):Unit[]{
 const chosen=team===0?g.selectedUnits().filter(u=>fighter(u)&&!isDependent(g,u)&&!isLeaving(u)):[];
 const pool=chosen.length?chosen:g.state.units.filter(u=>u.team===team&&fighter(u)&&u.type!=='leader'&&!isDependent(g,u)&&!isLeaving(u)&&!u.emergency&&!u.boat&&!u.expedition&&!u.envoy&&!u.visit&&!u.trade&&u.escortId===undefined&&!u.conflictIntent&&!u.assault&&u.pillage<0&&!u.societyMissionId&&u.massRaidTarget===undefined&&u.hp>=u.maxHp*.5);
 return pool.filter(u=>g.workBoard.connected(g,u.x,u.z,camp.x,camp.z)||!!g.interactionSpot(u,camp)).sort((a,b)=>dist(a,camp)-dist(b,camp)||a.id-b.id).slice(0,64);
}
export type CampModel={campId:number;seen?:number;ago?:number;ready:number;/** at work now, who could take up arms from the stores */able:number;/** being armed for it now */arming?:number;suggest:number};
/** Grown people at work for whom there is a weapon, kept at home or in the stores. */
export function couldArm(g:Game,team:number):number{let kept=0,free=0;for(const u of g.state.units){if(u.team!==team||u.hp<=0||u.prisoner)continue;if(u.reserve)kept++;else if(armEligible(g,u,team,false))free++;}return kept+Math.min(free,Math.floor(weaponStockTotal(g,team)));}
export function campModel(g:Game,id:number):CampModel|null{
 const camp=campById(g,id);if(!camp||!g.exploredAt(camp.x,camp.z))return null;const s=campSighting(g,camp),ready=campParty(g,0,camp).length,able=ready?0:couldArm(g,0);
 return{campId:id,...(s?{seen:s.count,ago:Math.max(0,Math.round(g.state.time-s.at))}:{}),ready,able,...(camp.campCall?{arming:camp.campCall.count}:{}),suggest:Math.min(ready||able,Math.max(R.least,Math.ceil((s?.count??5)*1.5)))};
}
export function attackCamp(g:Game,team:number,id:number,count:number):{accepted:boolean;reason:string;sent?:number}{
 const camp=campById(g,id);if(!camp||team===0&&!g.exploredAt(camp.x,camp.z))return{accepted:false,reason:'That camp is gone'};
 const party=campParty(g,team,camp).slice(0,Math.max(1,Math.min(R.most,Math.floor(count))));if(!party.length){
  // Nobody is under arms: people leave their work, arm themselves, and go as soon as they have.
  const want=Math.min(couldArm(g,team),Math.max(1,Math.min(R.most,Math.floor(count))));if(!want)return{accepted:false,reason:'No weapons in the stores. Make spears first.'};
  g.callToArms(team,want);camp.campCall={count:want,until:g.state.time+R.armSeconds};return{accepted:true,reason:`${want} ${want===1?'takes':'take'} up arms, then ${want===1?'goes':'go'} for the camp`,sent:0};
 }
 const n=orderAssault(g,party,camp);for(const u of party)if(u.assault){u.assault.home=true;u.workReason='Marching on the raider camp';}
 return{accepted:n>0,reason:`${n} marching on the raider camp`,sent:n};
}
/** The camp is broken: its plunder lies in the open for the victors to carry off, and its people scatter. */
export function campFallen(g:Game,camp:Building,by:number){
 if(!camp.raiderCamp||camp.raidLoot)return;
 const t=g.tribe(3),others=g.state.buildings.filter(b=>b.team===3&&b.raiderCamp&&b.hp>0&&b!==camp).length,share=1/(others+1),loot:Partial<Record<ResKind,number>>={};
 for(const k of GOODS){const n=Math.floor((t[k]||0)*share);if(n<1)continue;if(k==='food')g.spend(3,{food:n});else t[k]-=n;loot[k]=n;}
 camp.raidLoot=loot;camp.lootTeam=by;camp.lootClaimed=true;
 for(const u of campBand(g,camp))if(u.homeCamp===camp.id)u.homeCamp=undefined;
 noteDeed(g,by,'camp');if(by===0)g.banner('The raider camp is broken. Your fighters gather up what was stolen.',7);
}
/** Called when a party sent home-and-back runs out of enemies: load the plunder if there is any, then walk home. */
export function campWorkDone(g:Game,u:Unit){
 const ruin=g.state.buildings.find(b=>b.team===3&&b.raiderCamp&&b.hp<=0&&b.lootTeam===u.team&&dist(b,u)<30&&b.raidLoot&&Object.values(b.raidLoot).some(n=>(n||0)>0));
 delete u.assault;
 if(ruin&&!u.carry){u.pillage=3;u.order='idle';u.target=null;u.attackDestination=null;u.stationOnArrival=undefined;u.returnAfterCombat=u.team===0?undefined:u.returnAfterCombat;return;}
 withdrawFighters(g,[u],'judged');
}
const reviewed=new WeakMap<Game,number>();
/** Peoples that lead themselves clear out a camp that sits near them, when they can spare enough fighters. */
/** Those called up for a camp set out once they hold their weapons, or with whoever has one when the wait is over. */
function setOut(g:Game){
 for(const camp of g.state.buildings){const c=camp.campCall;if(!c)continue;if(camp.hp<=0){delete camp.campCall;continue;}
  const party=campParty(g,0,camp);if(party.length<c.count&&g.state.time<c.until&&(party.length===0||armingCallStatus(g,0).waiting>0))continue;delete camp.campCall;if(party.length){const r=attackCamp(g,0,camp.id,c.count);if(r.accepted)g.banner(r.reason,4);}}
}
export function tickCampClearing(g:Game){
 setOut(g);
 if(g.state.time<(reviewed.get(g)??0))return;reviewed.set(g,g.state.time+R.reviewSeconds);
 const camps=g.state.buildings.filter(b=>b.team===3&&b.raiderCamp&&b.hp>0);if(!camps.length)return;
 for(const t of g.state.tribes){
  if(!t?.alive||t.id===3||!governsItself(g.state,t.id)||warUnderWay(g.state,t.id)||g.state.units.some(u=>u.team===t.id&&u.assault?.home))continue;
  const home=g.campOf(t.id);if(!home)continue;const camp=camps.filter(c=>dist(c,home)<R.troubleMetres&&(t.id!==0||g.exploredAt(c.x,c.z))).sort((a,b)=>dist(a,home)-dist(b,home))[0];if(!camp)continue;
  const known=t.id===0?campSighting(g,camp)?.count??5:Math.max(3,atCamp(g,camp).length),party=campParty(g,t.id,camp).filter(u=>!u.selected&&!u.standingGuard),keep=Math.ceil(party.length*.25);
  let sum=0,n=0;for(const u of party){if(n>=party.length-keep)break;sum+=strength(u);n++;if(sum>=known*R.margin&&n>=R.least)break;}
  if(sum<known*R.margin||n<R.least)continue;const r=attackCamp(g,t.id,camp.id,n);if(r.accepted&&t.id===0)g.banner(`Your council sends ${r.sent} fighters to clear the raider camp.`,7);
 }
}
