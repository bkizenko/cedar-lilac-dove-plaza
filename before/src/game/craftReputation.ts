import type {Game} from './sim';
import {innateAptitude,masteryOf,skillGenome} from './skills';
import type {SettlementPractice} from './settlements/schema';
import {isWorkToolId} from './workTools';

type Craft=keyof SettlementPractice;
const craftByGood:Partial<Record<string,Craft>>={pottery:'pottery',basket:'weaving',cordage:'weaving',cloth:'weaving',woolCloth:'weaving',heavyRope:'weaving',sailcloth:'weaving',blueCloth:'weaving',purpleCloth:'weaving',broadcloth:'weaving',leather:'tanning',skinClothes:'tanning',hideCoat:'tanning',woolCoat:'tanning',bronze:'smithing',pigIron:'smithing'};
export const CRAFT_TRADE_RULES={minBatches:3,fullProofBatches:8,maxPremium:.25,/** each age deepens the gap between a master's work and anyone's: more kinds of tools, longer training, choosier buyers */premiumPerAge:.12} as const;
/** How much more a famous maker's goods fetch, and how much faster practised hands turn them out, in this age. */
export const mastersEdge=(age:number)=>CRAFT_TRADE_RULES.maxPremium+CRAFT_TRADE_RULES.premiumPerAge*Math.max(0,age);
/** 0–1: best proven standing home workshop tradition for an existing bulk
 * good. Do not infer a premium from innate aptitude alone or add the same
 * town's reputation once per building. This describes a society's pooled
 * goods, not the provenance of each individual unmarked item. */
export function craftReputation(g:Game,team:number,item:string){
 const craft=isWorkToolId(item)?'toolmaking':craftByGood[item];if(!craft)return 0;
 let result=0;
 for(const h of g.state.buildings){if(h.type!=='townhall'||h.hp<=0||h.team!==team||!g.finished(h))continue;
  const practice=h.localPractice?.[craft];if(!practice||!Number.isFinite(practice.xp)||practice.xp<=0||practice.batches<CRAFT_TRADE_RULES.minBatches)continue;
  result=Math.max(result,Math.min(1,masteryOf(craft,practice.xp,innateAptitude(skillGenome(g.state.seed,h.id),craft)))*Math.min(1,practice.batches/CRAFT_TRADE_RULES.fullProofBatches));
 }
 return result;
}
