/** Metal, coke and engines from what lies in the store: work for the kiln, forge, ironworks, brickworks and colliery of any people that runs by itself. Ore in a heap is no use to anybody, and a town
 *  that builds, wires and mends uses metal every year. Each row only says when a batch is worth making; the goods, the hands and the knowledge are asked for as ever. */
import type {Game} from '../sim';
import type {Look,Batch} from './runtime';
/** The building of the later ages that a people wants next and cannot yet pay for (runtime.ts planAgeBuilding). Hands go to stone and timber for it, and furnaces to its metal. */
export type Wish={type:string;wood:number;stone:number;copper:number;iron:number;until:number};
const wishes=new WeakMap<Game,Map<number,Wish>>();
export const wishOf=(g:Game,team:number):Wish|undefined=>{const w=wishes.get(g)?.get(team);return w&&w.until>g.state.time?w:undefined;};
export function setWish(g:Game,team:number,w:Wish|undefined){let m=wishes.get(g);if(!m)wishes.set(g,m=new Map());if(w)m.set(team,w);else m.delete(team);}
const n=(c:Look,k:string)=>c.it[k]??0,copper=(c:Look)=>c.g.tribe(c.team).copper||0;
/** Metal a people of this size likes to have by it. */
export const METAL_KEPT={copper:16,copperEach:.15,iron:40,ironEach:.4,wire:12} as const;
const copperWanted=(c:Look)=>copper(c)<(wishOf(c.g,c.team)?.copper??0)+METAL_KEPT.copper+c.pop*METAL_KEPT.copperEach+(c.g.tribe(c.team).age>=6?METAL_KEPT.wire*2:0);
export const ironWanted=(c:Look)=>c.iron<(wishOf(c.g,c.team)?.iron??0)+METAL_KEPT.iron+c.pop*METAL_KEPT.ironEach;
const big=(c:Look)=>c.done('bloomery')||c.done('blastForge');
export const METAL_WORK:Readonly<Record<string,Batch[]>>={
 kiln:[{recipe:'smeltCopper',want:c=>n(c,'copperOre')>=8&&copperWanted(c)},{recipe:'cokeCoal',want:c=>n(c,'coke')<20&&n(c,'coal')>=16&&(c.done('ironworks')||c.done('steelworks'))}],
 forge:[{recipe:'consolidateIron',want:c=>!big(c)&&n(c,'ironBloom')>=4&&ironWanted(c)},{recipe:'smeltIron',want:c=>!big(c)&&n(c,'ironOre')>=8&&n(c,'ironBloom')<12&&ironWanted(c)}],
 ironworks:[{recipe:'puddleIron',want:c=>n(c,'pigIron')>=14&&ironWanted(c)},{recipe:'castSteamEngine',want:c=>n(c,'steamEngine')<2+Math.floor(c.pop/150)},{recipe:'smeltPigIron',want:c=>n(c,'pigIron')<24},{recipe:'recastIron',want:c=>n(c,'pigIron')<24&&n(c,'ironOre')<8&&c.iron>=60&&!ironWanted(c)}],
 brickworks:[{recipe:'fireBricks',want:c=>n(c,'brick')<(c.g.tribe(c.team).age>=6?50:24)}],
 colliery:[{recipe:'windDeepCoal',want:c=>n(c,'coal')<40+c.pop*.2}],
};
