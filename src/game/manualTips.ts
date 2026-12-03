// PLAY2 (BT11b-5, BT10-5 follow-up): plain "what to do next" lines for a manual player. Read-only: no saved state, nothing placed or ordered.
//  - housingFullTip: every bed is taken and nothing is raising one. Says what a home costs and what is missing.
//  - spareMaterialsTip: logs/stone are piling up unused; names the next building that fits the village's age and size (storehouse, smokehouse, huts, barracks, palisade...).
//  - coldTip: people are cold and the village has no clothes for them: tailor, hides, fires. Uses the existing clothing system (clothingNeed/clothingGuide), never autoClothing.
// Shown through growthTips (shared-routes worlds, Auto work off); every society reads the same rules through its own team id.
import {plural} from './plural';
import {siteTip} from './siteSuggest';
import type {Game} from './sim';
import type {BldType} from './types';
import {BUILDINGS} from './constants';
import {buildingCost} from './construction';
import {hideStock,HIDE_RULES} from './clothingGuide';
import {preferredRivalHome} from './housing';
import {reserveSeconds,isDependent} from './settlement';

export const MANUAL_TIP_RULES={
 /** logs kept back before a spare-materials tip fires (the player keeps a working float) */woodSlack:120,
 /** a stockpile this big counts as sitting idle */idleWood:300,idleStone:180,
 /** people this cold (seconds) count as cold for the clothing tip; the alert strip's "freezing" chip waits for 180 s */coldSeconds:12,minCold:2,
 /** beds left that count as "nearly full" for the spare-materials home line */nearlyFull:2,
 /** adults before a barracks / palisade is worth suggesting */barracksAdults:10,palisadeAdults:8,
} as const;
const R=MANUAL_TIP_RULES;
const name=(t:BldType)=>BUILDINGS[t].name.toLowerCase();
const have=(g:Game,team:number,type:BldType,finished=false)=>g.state.buildings.some(b=>b.team===team&&b.type===type&&b.hp>0&&(!finished||g.finished(b)));
const openHome=(g:Game,team:number)=>g.state.buildings.some(b=>b.team===team&&b.hp>0&&!g.finished(b)&&(b.type==='hut'||b.type==='house'));
const costWords=(c:{wood?:number;stone?:number})=>[c.wood?`${c.wood} logs`:'',c.stone?`${c.stone} stone`:''].filter(Boolean).join(' and ');
const homeType=(g:Game,team:number):BldType=>team===0?(preferredRivalHome(g,team) as BldType):'hut';

/** Every bed taken and no home going up. Null otherwise. */
export function housingFullTip(g:Game,team=0):string|null{
 const t=g.tribe(team);if(!t?.alive)return null;
 const pop=g.popNow(team),cap=g.popCap(team);if(pop<cap||openHome(g,team))return null;
 const type=homeType(g,team),c=buildingCost(type,g,team),w=Math.floor(t.wood||0),s=Math.floor(t.stone||0);
 const need=costWords(c),lack=(c.wood||0)>w?`${Math.ceil((c.wood||0)-w)} more logs`:(c.stone||0)>s?`${Math.ceil((c.stone||0)-s)} more stone`:'';
 if(lack)return `Everyone has a bed (${pop} of ${cap}) and no one new can be born: a ${name(type)} costs ${need}; you need ${lack}. Send people to ${(c.wood||0)>w?'Wood':'Stone'}.${siteTip(g,type,'it')}`;
 return `Everyone has a bed (${pop} of ${cap}) and no one new can be born: build a ${name(type)} (${need}) from the Build menu. After placing it, select a few people and press Build.${siteTip(g,type,'it')}`;
}

/** Spare logs or stone with nothing to spend them on: the next building that fits. Null when there is no hoard or nothing suits. */
export function spareMaterialsTip(g:Game,team=0):string|null{
 const t=g.tribe(team);if(!t?.alive)return null;
 const wood=Math.floor(t.wood||0),stone=Math.floor(t.stone||0);
 if(wood<R.idleWood&&stone<R.idleStone)return null;
 const age=t.age??0,pop=g.popNow(team),cap=g.popCap(team),adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)).length;
 const open=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&!g.finished(b)&&b.type!=='farm').length;if(open>=2)return null;
 const can=(type:BldType)=>{const b=BUILDINGS[type];if(!b||b.age>age)return null;const c=buildingCost(type,g,team);return wood>=(c.wood||0)+R.woodSlack&&stone>=(c.stone||0)?c:null;};
 const say=(type:BldType,why:string)=>{const c=can(type)!;return `You have spare materials (${wood} logs, ${stone} stone): ${why} Build ${/^[aeiou]/.test(name(type))?'an':'a'} ${name(type)} (${costWords(c)}).`;};
 const reserve=reserveSeconds(g,team),home=homeType(g,team);
 if(cap-pop<=R.nearlyFull&&!openHome(g,team)&&can(home))return say(home,`only ${plural(Math.max(0,cap-pop),'free bed')} left.`);
 if(!have(g,team,'warehouse')&&can('warehouse'))return say('warehouse','a storehouse holds more food and logs and keeps the larder from rotting.');
 if(have(g,team,'warehouse',true)&&!have(g,team,'smokehouse')&&(t.food||0)>=150&&can('smokehouse'))return say('smokehouse','smoked food keeps through winter.');
 if(adults>=R.barracksAdults&&!have(g,team,'barracks')&&can('barracks'))return say('barracks','arm some people before raiders come.');
 if(pop>=R.palisadeAdults&&!have(g,team,'palisade')&&can('palisade'))return say('palisade','a palisade slows raiders (place sections side by side, leave a gate).');
 if(stone>=R.idleStone&&adults>=R.barracksAdults&&!have(g,team,'watchtower')&&can('watchtower'))return say('watchtower','a tower sees raiders sooner.');
 if(reserve>=240&&cap-pop<=Math.max(4,Math.ceil(pop/3))&&!openHome(g,team)&&can(home))return say(home,'more beds let the village grow.');
 if(wood>=R.idleWood*2&&!openHome(g,team)&&can(home))return say(home,'extra beds mean more births.');
 return null;
}

/** Cold villagers with no clothes: tailor, hides, fires. Manual play. Null when fewer than two are cold (being cold is the season test). */
export function coldTip(g:Game,team=0):string|null{
 if(g.state.survivalVersion!==1)return null;
 const cold=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&(u.coldSeconds||0)>=R.coldSeconds).length;
 if(cold<R.minCold)return null;
 const who=cold===1?'1 person is cold':`${cold} people are cold`;
 const ready=(g.tribe(team).items?.skinClothes||0)+(g.tribe(team).items?.leatherClothes||0)+(g.tribe(team).items?.hideCoat||0)+(g.tribe(team).items?.woolCoat||0);
 if(ready>0)return `${who}: ${ready} finished garments are in the stores. Select a cold person and press Wear.`;
 const h=hideStock(g,team);
 const tailor=g.state.buildings.some(b=>b.team===team&&b.type==='tailor'&&b.hp>0&&g.finished(b));
 const fires='stand near a lit hearth to warm up';
 if(!tailor)return `${who}: build a Skin sewing shelter (tailor, 8 logs) and sew clothes from hides (${HIDE_RULES.hidesPerSimpleClothes} raw hides a set; ${h.total} in store${h.total<HIDE_RULES.hidesPerSimpleClothes?', hunt deer, goats or boar for more':''}). Until then ${fires}.`;
 if(h.total<HIDE_RULES.hidesPerSimpleClothes)return `${who} and there are no hides to sew: send hunters after deer, goats or boar. Until then ${fires}.`;
 return `${who}: select a worker at the tailor and sew clothes (${HIDE_RULES.hidesPerSimpleClothes} raw hides a set; ${h.total} in store; raw hides spoil in minutes). Until then ${fires}.`;
}
