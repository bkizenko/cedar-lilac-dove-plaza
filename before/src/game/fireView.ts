/** D2 fire presentation: pure text over fire state for hover, selection panel and HUD chip. Reads state.fires only; invents nothing; '' / null without it. */
import type {Game} from './sim';
import type {Building} from './types';
import {burningBuildings,flammability,spreadChance,suppression,FIRE_RULES} from './forces/fire';
import {wallMaterial} from './forces/buildings';
import {fireStatusLine} from './forces/fireStrategy';
import {soakOf} from './forces/fireSoak';

export type FlammabilityWord='very flammable'|'flammable'|'fire-resistant';
export const flammabilityWord=(b:Pick<Building,'type'>&{faced?:boolean}):FlammabilityWord=>{const f=flammability(b);return f>=.9?'very flammable':f>0?'flammable':'fire-resistant';};
export type FireReadout={burning:number|null;word:FlammabilityWord;risk:number;water:boolean;material:string};
/** Per-building readout, or null when the world has no fire. risk = chance per check that a burning neighbour lights it now. */
export function fireReadout(g:Game,b:Building):FireReadout|null{
 const f=g.state.fires;if(!f||b.hp<=0)return null;
 const burn=f.burning.find(x=>x.bid===b.id);let risk=0;
 if(!burn&&flammability(b)>0)for(const o of f.burning){if(o.progress<FIRE_RULES.spreadFrom)continue;const src=g.state.buildings.find(x=>x.id===o.bid);if(src)risk=Math.max(risk,spreadChance(g,src,b));}
 return{burning:burn?burn.progress:null,word:flammabilityWord(b),risk,water:suppression(g,b.x,b.z,b.team)>0,material:wallMaterial(b)};
}
/** Short hover suffix, e.g. 'burning 40%' or 'very flammable · water near'. '' without fire. */
export function fireHoverText(g:Game,b:Building):string{
 const r=fireReadout(g,b);if(!r)return '';
 if(r.burning!==null)return g.state.fires?.strategy===1?fireStatusLine(g,b):`burning ${Math.round(r.burning*100)}%`;
 const bits:string[]=[r.word];if(soakOf(g.state.fires,b.id)>=.1)bits.push(`${Math.round(soakOf(g.state.fires,b.id)*100)}% soaked`);if(r.risk>0)bits.push(r.risk>=.1?'fire near: high risk':'fire near: at risk');if(r.word!=='fire-resistant')bits.push(r.water?'water near':'no water near');
 return bits.join(' · ');
}
export type FireChip={burning:number;breaks:number;steward:boolean;hurt:number;lostGoods:number;worst:{type:string;progress:number}|null};
export function fireChip(g:Game):FireChip|null{
 const f=g.state.fires;if(!f)return null;const b=burningBuildings(g).filter(x=>x.team===0).sort((a,c)=>c.progress-a.progress)[0];
 return{burning:f.burning.filter(x=>x.team===0).length,breaks:f.breaks.filter(k=>k.team===0).length,steward:!!f.steward,hurt:f.hurt||0,lostGoods:f.lostGoods||0,worst:b?{type:b.type,progress:b.progress}:null};
}
/** FIRE2 selection-panel readout for one of the player's burning buildings: the status line, or null (not burning, not the player's, no strategy). */
export function fireOrders(g:Game,b:Building):{status:string}|null{
 const f=g.state.fires;if(!f||f.strategy!==1||b.team!==0||b.hp<=0||!f.burning.some(x=>x.bid===b.id))return null;
 return{status:fireStatusLine(g,b)};
}
