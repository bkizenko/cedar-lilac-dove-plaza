/** Daughter languages and lazy drift (design 3.2 "Daughters"). Nothing ticks: the drifted genome is recomputed when read. */
import {hash32} from '../rulerCore';
import type {LangGenome,LangId,LanguagesState} from './schema';
import {LANG_SLOTS,LANG_CAP} from './schema';
import {languageName} from './genome';

export const DRIFT_SPAN=1800*12; // seconds of game time per flipped slot (twelve Classic years) [UNVERIFIED tuning]
export const DRIFT_CAP=4;
export const LINK_FACTOR=0.5; // drift halves while a road or water link to the parent exists

/** Number of flipped slots after elapsed seconds; a link halves the effective time. */
export function driftSteps(elapsed:number,linked=false,span=DRIFT_SPAN){
 if(!(elapsed>0))return 0;
 return Math.min(DRIFT_CAP,Math.floor(elapsed*(linked?LINK_FACTOR:1)/span));
}
/** The genome as it reads at `now`: the stored copy with the first n drift flips applied. Flip i depends only on (seed, id, i) and the genome, so earlier flips never change as time passes. */
export function driftedGenome(g:LangGenome,seed:number,now:number,linked=false,span=DRIFT_SPAN):LangGenome{
 if(g.splitAt===undefined)return g;
 const n=driftSteps(now-g.splitAt,linked,span);if(n===0)return g;
 const feats=g.feats.slice(),used=new Set<number>();
 for(let i=0;i<n;i++){
  let slot=hash32('ds',seed,g.id,i)%LANG_SLOTS;while(used.has(slot))slot=(slot+1)%LANG_SLOTS;used.add(slot);
  feats[slot]=(feats[slot]+1+hash32('dv',seed,g.id,i)%3)&3;
 }
 return{...g,feats};
}
/** Adds a daughter that starts equal to its parent. Returns its id, or undefined when the cap of 24 languages is reached or the parent is unknown. */
export function addDaughter(s:LanguagesState,parent:LangId,at:number,society:string,home?:{x:number;z:number}):LangId|undefined{
 const p=s.langs.find(l=>l.id===parent);if(!p||s.langs.length>=LANG_CAP)return undefined;
 const id=s.nextId++;
 s.langs.push({v:1,id,stock:p.stock,feats:p.feats.slice(),home:home?{x:home.x,z:home.z}:{x:p.home.x,z:p.home.z},parent:p.id,splitAt:at,name:languageName(p.stock,society)});
 return id;
}
export const genomeOf=(s:LanguagesState,id:LangId)=>s.langs.find(l=>l.id===id);
/** Genome for a team at `now`, with drift applied. */
export function teamGenome(s:LanguagesState,team:number,seed:number,now:number,linked=false){
 const id=s.byTeam[String(team)];const g=id===undefined?undefined:genomeOf(s,id);return g&&driftedGenome(g,seed,now,linked);
}
