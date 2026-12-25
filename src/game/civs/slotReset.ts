/**
 * Society slot reset (design section 4.4, "Slot reuse"; decision D5). Package C2.
 * state.tribes is indexed by society id and capped at 8, so a new people can take a dead society's slot only after
 * EVERY record keyed by that id is gone: relations, dated reports and messages, rulers, agreements, competence,
 * identity, skins, languages, history, intel and the rest. This file holds the enumeration of where society ids live
 * in GameState (found by scanning live worlds; see scripts/civs-slot-reset.test.mjs, which runs an independent broad
 * scan) and the reset itself. The reset finishes by scanning again; if any reference is left it reports ok:false and
 * the caller falls back to no reuse for that slot (D5 option b), so an incomplete enumeration fails safe.
 *
 * How a reference is cleared depends on what holds it:
 * - a record in a list (a relation, report, agreement, sighting, history line ...) is removed from the list;
 * - an entry of a record keyed by society id (rulers.societies['4'], tradeRep[4] ...) is deleted;
 * - a field of a person, building or other society (a trader's tradeTeam, another society's peaceOffer) is unset;
 * - a map region it owned and a ruin it left keep existing and become unowned (-1);
 * - the society's own buildings fall into ruin (a ruinsWorld site, unowned) and are removed with its dead; its tribe row is blanked.
 * Transient review timers kept in WeakMaps by rival modules are schedules only and are not state.
 */
import type {Game} from '../sim';
import type {GameState,Tribe} from '../types';
import {tickRuins,RUIN_RULES} from '../ruinsWorld';

/** Field names that hold a society id wherever they appear. */
export const SOCIETY_ID_KEYS=['team','owner','observer','subject','partner','heardFrom','withTeam','custodyTeam','tradeTeam','winner','loser','newTeam'] as const;
/** Field names that hold a society id only under these paths (elsewhere the same name means something else). */
export const CONTEXT_KEYS:readonly [RegExp,readonly string[]][]=[
 [/^state\.societyRelations\[\]$/,['from','to']],
 [/^state\.tradeNeeds\.offers\[\]$/,['from','to']],
 [/^state\.commerce\.pairs\[\]$/,['a','b']],
 [/^state\.raidReports\.(active|done)\[\]$/,['attacker','defender']],
 [/^state\.rivalCompetence\.pressure\[\]$/,['from','to']],
 [/^state\.rulers\.decisions\.agreements\[\]$/,['a','b']],
 [/\.prehistory\.ties\[\]$/,['a','b']],
 [/^state\.rulers\.decisions\.breakaways\[\]$/,['parent']],
 [/^state\.rulers\.decisions\.history\.\{n\}\[\]$/,['with']],
 [/^state\.rulers\.decisions\.(plans|last)\.\{n\}(\.alternatives\[\])?$/,['target']],
 [/^state\.tribes\[\]\.peaceOffer$/,['from']],
 [/^state\.raidReports\.(active|done)\[\]$/,['attacker','defender']],
];
/** Society ids stored as strings (the rulers lane keys houses by String(team)). */
export const STRING_KEYS:readonly [RegExp,readonly string[]][]=[
 [/^state\.rulers\.(wards|wardReturns)\[\]$/,['from','to']],
 [/^state\.rulers\.orphanCare\[\]$/,['society']],
 [/^state\.rulers\.gatherings\[\]$/,['host']],
 [/^state\.rulers\.(claims|grudges)\[\]$/,['holder','target']],
];
/** Records keyed by society id: the entry for the slot is deleted. */
export const SOCIETY_RECORDS:readonly RegExp[]=[
 /^state\.languages\.byTeam$/,/^state\.rivalCompetence\.(profiles|nextReview|nextBirth|herds)$/,/^state\.rivalInvasion\.nextReview$/,
 /^state\.routeWear\.corridors\[\]\.byTeam$/,/^state\.rulers\.(societies|unrestYears|weary|cbDebt)$/,
 /^state\.rulers\.decisions\.(reviewAt|plans|director|last|history|outcomes|lastRuler)$/,
 /^state\.rulers\.decisions\.civic\.(identity|politics|institutions|proposals|legitimacy|autonomy|answers|snapshot|pending|reviewAt)$/,
 /^state\.skillModel\.towns$/,/^state\.skins\.slots$/,/^state\.tradeCapacity$/,/^state\.tradeRep$/,/^state\.governance$/,
];
/** Records keyed by a pair of society ids 'a|b'. */
export const PAIR_RECORDS:readonly RegExp[]=[/^state\.rulers\.ties$/];
/** Lists of bare society ids. */
export const ID_LISTS:readonly RegExp[]=[/^state\.contacts$/,/^state\.tradeFoes$/,/^state\.rulers\.gatherings\[\]\.guests$/];
/** Records that outlive their society and become unowned instead of being removed. */
export const NEUTRAL_KEYS:readonly [RegExp,string][]=[[/^state\.regions\[\]$/,'owner'],[/^state\.ruins\.sites\[\]$/,'team']];
/** Fields inside these holders are unset; the holder itself (a person, a building, another society) stays. */
const ENTITY=/^state\.(units|buildings|tribes)\[\]$/;
/** Our own bookkeeping, handled by the caller: a rumour heard from the slot keeps existing without its source. */
const UNSET_ONLY:readonly [RegExp,string][]=[[/^state\.civs\.rumours\[\]$/,'heardFrom'],[/^state\.civs\.records\[\]\.offer$/,'claim']];
/** Never walked: bulk world data with no society ids, and the slot owner's own rows handled explicitly. */
const SKIP_TOP=new Set(['trees','stones','forage','fish','copper','iron','lodes','particles','floaters','projectiles','trails','wildlife','selBld','excavations']);

const isObj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const any=(list:readonly RegExp[],p:string)=>list.some(r=>r.test(p));
const keysFor=(list:readonly [RegExp,readonly string[]][],p:string)=>{const out:string[]=[];for(const [r,k] of list)if(r.test(p))out.push(...k);return out;};

type Hit={path:string;key:string;how:'drop'|'unset'|'neutral'|'entry'|'id'};
/** One pass over state. With fix=true the references are cleared as described above; returns what was found. */
function walk(s:GameState,team:number,fix:boolean):Hit[]{
 const hits:Hit[]=[],str=String(team);
 // returns true when the node holds a reference that should remove it from its container
 const visit=(node:unknown,path:string):boolean=>{
  if(Array.isArray(node)){
   if(any(ID_LISTS,path)){for(let i=node.length-1;i>=0;i--)if(node[i]===team||node[i]===str){hits.push({path,key:String(i),how:'id'});if(fix)node.splice(i,1);}return false;}
   const item=path+'[]';
   for(let i=node.length-1;i>=0;i--){
    const x=node[i];if(!isObj(x)&&!Array.isArray(x))continue;
    if(path==='state.tribes'&&i===team)continue; // the slot's own row: blanked by the caller
    if(visit(x,item)&&fix)node.splice(i,1);
   }
   return false;
  }
  if(!isObj(node))return false;
  let drop=false;
  const entity=ENTITY.test(path),ctx=keysFor(CONTEXT_KEYS,path),strs=keysFor(STRING_KEYS,path);
  for(const [r,k] of NEUTRAL_KEYS)if(r.test(path)&&node[k]===team){hits.push({path,key:k,how:'neutral'});if(fix)node[k]=-1;}
  for(const [r,k] of UNSET_ONLY)if(r.test(path)&&node[k]===team){hits.push({path,key:k,how:'unset'});if(fix)delete node[k];}
  if(entity)for(const k of SOCIETY_ID_KEYS)if(k!=='team'&&node[k]===team){hits.push({path,key:k,how:'unset'});if(fix)delete node[k];} // a trader's tradeTeam, a custody pointer
  if(!entity&&path!=='state'){
   for(const k of [...SOCIETY_ID_KEYS,...ctx])if(node[k]===team&&!NEUTRAL_KEYS.some(([r,n])=>n===k&&r.test(path))&&!UNSET_ONLY.some(([r,n])=>n===k&&r.test(path))){hits.push({path,key:k,how:'drop'});drop=true;}
   for(const k of strs)if(node[k]===str){hits.push({path,key:k,how:'drop'});drop=true;}
  }
  if(drop&&fix)return true;
  const record=any(SOCIETY_RECORDS,path),pair=any(PAIR_RECORDS,path);
  for(const k of Object.keys(node)){
   if(path==='state'&&SKIP_TOP.has(k))continue;
   if(record&&k===str){hits.push({path,key:k,how:'entry'});if(fix)delete node[k];continue;}
   if(pair&&k.split('|').includes(str)){hits.push({path,key:k,how:'entry'});if(fix)delete node[k];continue;}
   const v=node[k];if(!isObj(v)&&!Array.isArray(v))continue;
   const child=record?`${path}.{n}`:`${path}.${k}`;
   const held=Array.isArray(v)?v.length:0;
   if(visit(v,child)&&fix){
    if(entity||path==='state'||record){delete node[k];continue;} // a person's or building's pointer, an optional top-level record, a keyed entry
    if(ENTITY.test(child))continue;
    return true; // a nested record inside a listed item: the item goes
   }
   if(fix&&path==='state.units[]'&&held&&!(v as unknown[]).length)delete node[k]; // a scout whose every report was of them has none left to carry: an empty list is no report, and saves refuse it
  }
  return drop;
 };
 visit(s,'state');
 return hits;
}

/** Every place in state that still refers to the society by this id (other than its own tribe row, its people and buildings). */
export function societyRefs(s:GameState,team:number):string[]{
 const out=walk(s,team,false).map(h=>`${h.path}.${h.key}`);
 for(const u of s.units)if(u.team===team)out.push(`state.units[${u.id}].team`);
 for(const b of s.buildings)if(b.team===team)out.push(`state.buildings[${b.id}].team`);
 return out;
}

/** Why a slot may not be reset now (null when it may). */
export function slotBlocker(g:Game,team:number):string|null{
 const t=g.state.tribes[team];
 if(team===0||team===3||!Number.isInteger(team))return 'the player and the raiders never change hands';
 if(!t)return 'no such society';
 if(t.alive)return 'the society still lives';
 if(t.peaceTerm==='annexation')return 'an annexed society is part of its conqueror';
 if(g.state.units.some(u=>u.team===team&&u.hp>0))return 'some of its people still live';
 if(g.state.buildings.some(b=>b.team===team&&b.hp>0&&g.state.units.some(u=>u.hp>0&&(u.buildOrder===b.id||u.homeHall===b.id))))return 'its buildings are still in use';
 return null;
}
function blankTribe(old:Tribe,time:number):Tribe{
 return {id:old.id,name:'Empty lands',short:'Empty',color:old.color,food:0,wood:0,stone:0,copper:0,iron:0,age:0,aggro:0,expand:0,tech:0,lastRaid:0,thinkT:1,
  alive:false,hostile:false,ally:false,spec:old.spec,tradeCd:0,leader:'',leaderTitle:'',csType:'Settled',tension:0,tensionBand:0,spears:0,bows:0,blades:0,fallenT:old.fallenT||time};
}
export type SlotResetResult={ok:boolean;reason?:string;cleared:number;left:string[]};
/**
 * Clears every record keyed by the society id, so a new people can take the slot. Refused (nothing changed) while
 * slotBlocker gives a reason. ok:false with the paths left when the final scan still finds a reference: the caller
 * must then not reuse the slot (D5 fallback b).
 */
export function resetSocietySlot(g:Game,team:number):SlotResetResult{
 const why=slotBlocker(g,team);if(why)return {ok:false,reason:why,cleared:0,left:[]};
 const s=g.state;
 // its buildings fall into ruin first (ruinsWorld.ts records fallen buildings on its scan; the walk below makes them unowned)
 let fell=0;for(const b of s.buildings)if(b.team===team&&b.hp>0){b.hp=0;fell++;}
 if(fell||s.buildings.some(b=>b.team===team))tickRuins(g,RUIN_RULES.scanEvery);
 // its own rows: the dead, every building, the identity
 const before=s.units.length+s.buildings.length;
 const gone=new Set(s.buildings.filter(b=>b.team===team).map(b=>b.id));
 s.units=s.units.filter(u=>u.team!==team);
 s.buildings=s.buildings.filter(b=>b.team!==team);
 for(const u of s.units){if(u.homeHall!==undefined&&gone.has(u.homeHall))u.homeHall=undefined;if(u.buildOrder!==undefined&&gone.has(u.buildOrder))u.buildOrder=undefined;}
 if(s.selBld&&gone.has(s.selBld.id))s.selBld=null;
 if(gone.size)s.walkDirty=true;
 s.tribes[team]=blankTribe(s.tribes[team],s.time);
 if(s.survivalVersion===1)s.tribes[team].survival={waterLiters:0,waterConsumedLiters:0,waterDeliveredLiters:0,waterLostLiters:0,fuelBurnedWood:0,waterShortageSeconds:0,coldExposurePersonSeconds:0}; // a slot nobody could take in the end must not spoil the save
 const hits=walk(s,team,true);
 const left=societyRefs(s,team);
 if(gone.size)g.workBoard.reset();
 return left.length?{ok:false,reason:'records still refer to the old society',cleared:hits.length+before-(s.units.length+s.buildings.length),left}:{ok:true,cleared:hits.length+before-(s.units.length+s.buildings.length),left:[]};
}
