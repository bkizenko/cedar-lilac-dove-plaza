/** F8: sound cues for the forces layer, as a pure diff over the game. Three cues: creak (a Failing building groans, now and then),
 *  collapse (a building went down), gale (the wind crossed the gale line). The scene feeds the result to the shared sfx queue
 *  (characterAnim.queueSceneSfx); this file never touches audio. A loaded save records its state silently (no cue storm on load). */
import type {Game} from '../../game/sim';
import {FORCES,forcesEnabled,windNow,type StructureState} from '../../game/forces/index';
import {hash01} from './forcesVisuals';

export type CueKind='creak'|'collapse'|'gale';
export type Cue={kind:CueKind;x:number;z:number;id:number};
/** What each cue plays: sound kinds from audioMix (positional, queued like tool strikes). Retune here only. */
export const CUE_SFX:Readonly<Record<CueKind,readonly ('creak'|'thunder'|'clash')[]>>=Object.freeze({creak:['creak'],collapse:['thunder','clash'],gale:['creak','creak']});
export const CUE_RULES=Object.freeze({/** sim seconds between creaks of one Failing building */creakEvery:30,/** at most this many cues per scan */maxPerScan:3,/** wind must fall to this share of the gale line before the next gale cue */galeReset:.9});
export type CueMemory={primed:boolean;states:Map<number,StructureState>;lastCreak:Map<number,number>;gale:boolean};
export const newCueMemory=():CueMemory=>({primed:false,states:new Map(),lastCreak:new Map(),gale:false});
/** One scan. Returns the cues to play now (at most CUE_RULES.maxPerScan) and updates the memory. Empty without state.forces. */
export function nextCues(mem:CueMemory,g:Game,listener:{x:number;z:number}):Cue[]{
 if(!forcesEnabled(g.state))return [];
 const out:Cue[]=[],t=g.state.time,quiet=!mem.primed,seen=new Set<number>();
 for(const b of g.state.buildings){
  if(b.team!==0||b.type==='bridge')continue;const st=b.stress?.state??'sound';seen.add(b.id);
  const prev=mem.states.get(b.id);mem.states.set(b.id,st);
  if(quiet){if(st==='failing')mem.lastCreak.set(b.id,t-CUE_RULES.creakEvery*hash01(b.id,3));continue;}
  if(st==='collapsed'&&prev!==undefined&&prev!=='collapsed'){out.push({kind:'collapse',x:b.x,z:b.z,id:b.id});continue;}
  if(st==='failing'&&b.hp>0){
   const last=mem.lastCreak.get(b.id);
   if(prev!=='failing'||last===undefined||t-last>=CUE_RULES.creakEvery){mem.lastCreak.set(b.id,t);out.push({kind:'creak',x:b.x,z:b.z,id:b.id});}
  }else mem.lastCreak.delete(b.id);
 }
 for(const id of mem.states.keys())if(!seen.has(id)){mem.states.delete(id);mem.lastCreak.delete(id);}
 let strength=0;try{strength=windNow(g.state as never).strength;}catch{strength=0;}
 const line=FORCES.sail.galeStrength;
 if(strength>=line&&!mem.gale){mem.gale=true;if(!quiet)out.push({kind:'gale',x:listener.x,z:listener.z,id:-1});}
 else if(strength<line*CUE_RULES.galeReset)mem.gale=false;
 mem.primed=true;
 // collapses and gales first, then creaks, so a crowded scan never drops the important cue
 out.sort((a,b)=>(a.kind==='creak'?1:0)-(b.kind==='creak'?1:0));
 return out.slice(0,CUE_RULES.maxPerScan);
}
