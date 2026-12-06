/** Genome sampling, naming and the neighbour rule (design 3.2). Pure functions of the world seed and the camp positions. */
import {hash32} from '../rulerCore';
import type {LangGenome,LangId} from './schema';
import {LANG_SLOTS,MAP_STOCKS} from './schema';
import {sampleStock,sampleFeats} from './fields';
import {distance} from './distance';
import {STOCK_NAMES} from './phonology';

export const NEIGHBOUR_MAX=0.25;
export const NEIGHBOUR_TRIES=24;
const cap=(s:string)=>s?s[0].toUpperCase()+s.slice(1):s;
/** "Upland speech of the Krau" */
export function languageName(stock:number,society:string){return `${cap(STOCK_NAMES[Math.min(STOCK_NAMES.length-1,Math.max(0,stock))])} speech of the ${society}`;}

export function sampleGenome(seed:number,attempt:number,id:LangId,home:{x:number;z:number},name:string):LangGenome{
 return{v:1,id,stock:sampleStock(seed,attempt,home.x,home.z),feats:sampleFeats(seed,attempt,home.x,home.z),home:{x:home.x,z:home.z},name};
}
export type CampSeed={team:number;x:number;z:number};
export type WorldLanguages={langs:LangGenome[];byTeam:Record<string,LangId>;attempt:number;forced:boolean};
const nearestRival=(camps:CampSeed[],player:CampSeed)=>{let best:CampSeed|undefined,bd=Infinity;for(const c of camps){if(c.team===player.team)continue;const d=Math.hypot(c.x-player.x,c.z-player.z);if(d<bd){bd=d;best=c;}}return best;};

/**
 * One language per society at its camp. Neighbour rule: if the nearest rival to the player is farther than .25, the field offset is
 * re-rolled (bounded tries, seeded). If every try fails, the roll with the smallest gap is kept and the rival's stock and the
 * habits beyond the sixth are copied from the player, so the guarantee holds on every seed.
 */
export function buildWorldLanguages(seed:number,camps:CampSeed[],names:readonly string[]=[]):WorldLanguages{
 const seen=new Set<number>(),list=camps.filter(c=>Number.isInteger(c.team)&&c.team>=0&&!seen.has(c.team)&&(seen.add(c.team),true)).sort((a,b)=>a.team-b.team);
 const player=list.find(c=>c.team===0)??list[0];
 const roll=(attempt:number)=>list.map((c,i)=>sampleGenome(seed,attempt,i,c,''));
 const gap=(gs:LangGenome[])=>{if(!player)return 0;const rival=nearestRival(list,player);if(!rival)return 0;return distance(gs[list.indexOf(player)],gs[list.indexOf(rival)]);};
 let gs=roll(0),attempt=0,best=gap(gs),bestRoll=gs,bestAttempt=0;
 for(let a=0;a<NEIGHBOUR_TRIES&&best>NEIGHBOUR_MAX;a++){const g=roll(a+1),d=gap(g);if(d<best){best=d;bestRoll=g;bestAttempt=a+1;}}
 gs=bestRoll;attempt=bestAttempt;
 let forced=false;
 if(player&&best>NEIGHBOUR_MAX){
  const rival=nearestRival(list,player)!,p=gs[list.indexOf(player)],r=gs[list.indexOf(rival)];forced=true;
  r.stock=p.stock;let diff=0;
  for(let i=0;i<LANG_SLOTS;i++){if(r.feats[i]!==p.feats[i]){diff++;if(diff>6)r.feats[i]=p.feats[i];}}
 }
 const byTeam:Record<string,LangId>={};
 list.forEach((c,i)=>{gs[i].name=languageName(gs[i].stock,names[c.team]??`society ${c.team}`);byTeam[String(c.team)]=gs[i].id;});
 return{langs:gs,byTeam,attempt,forced};
}

/** A people from beyond the map edge: outland stock (7..9), slots hashed from the arrival id, home point beyond the edge. */
export function outlandGenome(seed:number,id:LangId,arrivalId:number|string,mapSize:number,society:string):LangGenome{
 const stock=MAP_STOCKS+hash32('os',seed,arrivalId)%3,ang=(hash32('oa',seed,arrivalId)/4294967296)*Math.PI*2,rad=mapSize/2+200+(hash32('or',seed,arrivalId)%400);
 const feats:number[]=[];for(let i=0;i<LANG_SLOTS;i++)feats.push(hash32('of',seed,arrivalId,i)&3);
 return{v:1,id,stock,feats,home:{x:Math.cos(ang)*rad,z:Math.sin(ang)*rad},name:languageName(stock,society)};
}

/** The player's chosen people speaks its own sound stock (src/game/peoples.ts). The neighbour rule still holds: if the nearest rival is now too far in speech, that rival
 * takes the stock and the habits beyond the sixth, exactly as the forced path above does. Rivals otherwise keep their own. Returns true when the stock changed. */
export function applyPlayerStock(langs:LangGenome[],byTeam:Record<string,LangId>,stock:number,society:string):boolean{
 const p=langs.find(g=>g.id===byTeam['0']);if(!p||!Number.isInteger(stock)||stock<0||stock>=MAP_STOCKS)return false;
 p.stock=stock;p.name=languageName(stock,society);
 let rival:LangGenome|undefined,bd=Infinity;
 for(const [team,id] of Object.entries(byTeam)){if(team==='0')continue;const g=langs.find(x=>x.id===id);if(!g)continue;const d=Math.hypot(g.home.x-p.home.x,g.home.z-p.home.z);if(d<bd){bd=d;rival=g;}}
 if(rival&&distance(p,rival)>NEIGHBOUR_MAX){
  rival.stock=stock;let diff=0;
  for(let i=0;i<LANG_SLOTS;i++){if(rival.feats[i]!==p.feats[i]){diff++;if(diff>6)rival.feats[i]=p.feats[i];}}
  const names=rival.name.split(' speech of the ');rival.name=languageName(stock,names[1]??rival.name);
 }
 return true;
}

/** peopleVersion 1: every society speaks the sound stock of its own people (src/game/peoples.ts), so its names and its language agree. Rivals only; the player's is
 * applyPlayerStock above, which runs after this and keeps the neighbour rule for the nearest rival. Pure; returns the teams whose stock changed. */
export function applySocietyStocks(langs:LangGenome[],byTeam:Record<string,LangId>,stockByTeam:Record<string,number>,societyByTeam:Record<string,string>):string[]{
 const changed:string[]=[];
 for(const [team,id] of Object.entries(byTeam)){
  if(team==='0')continue;const g=langs.find(x=>x.id===id),stock=stockByTeam[team];
  if(!g||!Number.isInteger(stock)||stock<0||stock>=MAP_STOCKS||g.stock===stock)continue;
  g.stock=stock;g.name=languageName(stock,societyByTeam[team]??`society ${team}`);changed.push(team);
 }
 return changed;
}
