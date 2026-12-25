/** What the person at the top is worth to a people, in the daily run of things. A ruler who cares for learning keeps those who try things fed and heard; one who can keep a house sees that the stores
 *  are dry and counted. It dies with them: the heir is another person. The same for every people, the player's too. */
import type {Game} from '../sim';
import {rulerOf} from '../rulersRuntime';
import {registerStorageLossModifier} from '../extensions';
export const REIGN={/** from the worst to the best ruler: pace of learning, and what is lost in store */learning:[.7,1.35],loss:[1.3,.75]} as const;
type Skill='learning'|'stewardship';
export function reignSkill(g:Game,team:number,k:Skill):number|null{const c=rulerOf(g,team)?.ruler?.comp as Record<string,number>|undefined,v=c?.[k];return typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(100,v)):null;}
const between=([a,b]:readonly [number,number],v:number|null)=>v===null?1:v<50?a+(1-a)*v/50:1+(b-1)*(v-50)/50;
export const learningUnder=(g:Game,team:number)=>between(REIGN.learning,reignSkill(g,team,'learning'));
export const lossUnder=(g:Game,team:number)=>between(REIGN.loss,reignSkill(g,team,'stewardship'));
/** One thing known is the way to the next: the potter's kiln led to copper, the hoe to the plough. The more crafts a people works at, the more there is to put together. */
export const LORE={per:7,most:2.6} as const;
export const loreFactor=(known:number)=>Math.min(LORE.most,Math.sqrt(1+Math.max(0,known)/LORE.per));
registerStorageLossModifier('reign:stores',(g,team)=>lossUnder(g,team));
