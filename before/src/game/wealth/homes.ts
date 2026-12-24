/** A house that has everything it needs builds itself a bigger home: a wing if there is room beside it, else another floor. It is the ordinary building work,
 *  with real timber, stone and hands; the family pays the store for the materials out of what it has put by. */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {beginEraUpgrade,housingFundingIssue} from '../housing';
import {ERA_UPGRADE_RULES,eraUpgradeIssue} from '../buildingFabric';
import {TRADE_PRICING} from '../tradePricing';
import {autoMayStartBuilding} from '../autoScope';
import {isRivalTeam} from '../factions';
import type {House} from './state';
/** Timber that stays in the store for everybody's needs. */
export const HOME={spareWood:120,/** a family pays more than the bare goods: the hands eat too */markup:2} as const;
const SIDES=['north','south','east','west'] as const;
/** Returns what the family paid, or 0 when nothing was begun. */
export function biggerHome(g:Game,team:number,house:House,members:readonly Unit[],free:number):number{
 if(!(isRivalTeam(team)||team===0&&g.state.autoWorkEnabled===true&&autoMayStartBuilding(g,0)))return 0; // the player's timber is his unless Auto builds for him
 const id=members.find(u=>u.homeDwelling)?.homeDwelling?.building,home=g.state.buildings.find(b=>b.id===id&&b.team===team&&b.type==='house'&&b.hp>0);if(!home)return 0;
 if(g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.renovation))return 0;
 for(const mode of ['extend','rebuild'] as const){const q=ERA_UPGRADE_RULES[mode],price=HOME.markup*(q.wood*TRADE_PRICING.worth.wood+q.stone*TRADE_PRICING.worth.stone);
  if(free<price||(g.tribe(team).wood||0)<q.wood+HOME.spareWood||housingFundingIssue(g,team,{wood:q.wood,stone:q.stone,plantFibre:q.plantFibre}))continue;
  for(const side of mode==='extend'?SIDES:[undefined])if(!eraUpgradeIssue(g,home.id,mode,side,team)&&beginEraUpgrade(g,home.id,mode,side,team).accepted)return price;}
 return 0;
}
