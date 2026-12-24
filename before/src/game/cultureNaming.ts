/** Culture naming (coordination gap G6).
 * Invented, ancient-sounding given names; one phonology per society in a world; no
 * surnames (small villages know each other by one name). Names are a pure function of
 * (world seed, team, person id): stable across saves, no RNG state is consumed.
 *
 * Each culture decodes an index into onset/nucleus syllables with a mixed radix, and a
 * per-(seed,team) affine permutation maps person id → index, so ids 1..M never repeat
 * inside one society and different worlds start at unrelated points of the name space. */
import {PEOPLE_PHONOLOGY,decodePhonology,phonologySpace,reservedName} from './peopleNaming';
type Culture={id:string;onsets:string[];nuclei:string[];codas:string[];endings:string[]};
/** Sound inventories are invented and deliberately avoid modern English given names. */
export const NAMING_CULTURES:Culture[]=[
 {id:'river',onsets:['k','t','sh','m','n','r','l','b','z','ish'],nuclei:['a','u','i','e'],codas:['','','n','sh'],endings:['','n','sh','r','m','ul']},
 {id:'upland',onsets:['kr','gr','tr','dh','th','br','v','h','g','kh'],nuclei:['o','a','u','au'],codas:['','k','rn','th'],endings:['k','rn','th','og','ur','']},
 {id:'coast',onsets:['l','v','h','ny','s','w','il','al','y','m'],nuclei:['a','e','ei','ia'],codas:['','','l','s'],endings:['','h','ae','el','is','ua']},
 {id:'steppe',onsets:['q','kh','gh','t','ch','b','d','s','j','a'],nuclei:['a','ai','u','e'],codas:['','r','n','g'],endings:['n','r','gai','ud','ach','']},
 {id:'forest',onsets:['y','w','sy','f','p','d','ae','th','n','r'],nuclei:['e','y','i','a'],codas:['','w','l','r'],endings:['','wen','lis','ra','yn','el']},
 {id:'desert',onsets:['h','n','ks','sh','m','th','ar','ud','tz','p'],nuclei:['a','e','u','o'],codas:['','t','m','h'],endings:['t','m','at','ek','ur','esh']},
 {id:'island',onsets:['p','m','n','k','t','ah','oi','l','r','s'],nuclei:['o','a','i','ou'],codas:['','','m','k'],endings:['','a','ou','ik','am','ele']},
];
const MIDDLE=['','','','ra','ta','ni','ka','lu','hu','se'];
function mix(a:number,b:number){let n=(a^Math.imul(b+0x9e3779b9,0x85ebca6b))>>>0;n=Math.imul(n^(n>>>16),0x45d9f3b)>>>0;n=Math.imul(n^(n>>>15),0x2c1b3c6d)>>>0;return (n^(n>>>16))>>>0;}
/** Distinct cultures for the teams of one world: a seed-dependent offset, teams spaced by a step coprime to the family count. */
export function cultureIndex(seed:number,team:number){
 const n=NAMING_CULTURES.length,start=mix(seed,0xc17)%n,step=[1,2,3,4,5,6].find(s=>s%n!==0&&gcd(s,n)===1)!;
 return (start+team*step)%n;
}
function gcd(a:number,b:number):number{return b?gcd(b,a%b):a;}
/** The player's chosen people may bring its own sound inventory (src/game/peoples.ts). Registered per world seed from the saved skins record
 * (new game and load), never touched by default worlds. The culture the player takes is swapped with the rival that would have held it,
 * so every society keeps a distinct inventory; with no override every function below behaves exactly as before. */
const playerCulture=new Map<number,number>();
export function setPlayerCulture(seed:number,cultureId:string|null){
 const idx=cultureId===null?-1:NAMING_CULTURES.findIndex(c=>c.id===cultureId),had=playerCulture.get(seed);
 if(idx<0){if(had!==undefined){playerCulture.delete(seed);clearTables(seed);}return;}
 if(had!==idx){playerCulture.set(seed,idx);clearTables(seed);}
}
function clearTables(seed:number){for(const k of [...tables.keys()])if(k.startsWith(seed+':'))tables.delete(k);for(const k of [...params.keys()])if(k.startsWith(seed+':'))params.delete(k);}
/** The sound inventory a team really speaks with: the base spread, with the player's pick swapped in. */
export function effectiveCultureIndex(seed:number,team:number){
 const base=cultureIndex(seed,team),o=playerCulture.get(seed);
 if(o===undefined)return base;
 if(team===0)return o;
 return base===o?cultureIndex(seed,0):base;
}
/** peopleVersion 1: each society that has a people (a preset civ) takes that people's given-name phonology (peopleNaming.ts), built on its language stock.
 * Registered per world seed from the saved skins record (team id -> civ id), cleared when absent, so default worlds never see it. */
const societyPhonology=new Map<number,Map<number,string>>();
export function setSocietyPhonologies(seed:number,byTeam:Record<string,string>|null|undefined){
 const had=societyPhonology.get(seed),m=new Map<number,string>();
 if(byTeam)for(const [t,id] of Object.entries(byTeam))if(PEOPLE_PHONOLOGY[id]&&Number.isInteger(Number(t)))m.set(Number(t),id);
 if(!m.size){if(had){societyPhonology.delete(seed);clearTables(seed);}return;}
 const same=had&&had.size===m.size&&[...m].every(([t,id])=>had.get(t)===id);
 if(!same){societyPhonology.set(seed,m);clearTables(seed);}
}
/** The people whose names this team uses (undefined = the seeded culture inventories). */
export function societyPhonologyOf(seed:number,team:number){return societyPhonology.get(seed)?.get(team);}
const space=(c:Culture)=>c.onsets.length*c.nuclei.length*c.onsets.length*c.nuclei.length*c.codas.length*MIDDLE.length*c.endings.length;
export function nameSpaceSize(culture:number){return space(NAMING_CULTURES[culture%NAMING_CULTURES.length]);}
const cap=(s:string)=>s[0].toUpperCase()+s.slice(1);
function decode(c:Culture,index:number){
 let n=index;const take=(len:number)=>{const d=n%len;n=Math.floor(n/len);return d;};
 const o1=c.onsets[take(c.onsets.length)],n1=c.nuclei[take(c.nuclei.length)],o2=c.onsets[take(c.onsets.length)],n2=c.nuclei[take(c.nuclei.length)],
  coda=c.codas[take(c.codas.length)],mid=MIDDLE[take(MIDDLE.length)],end=c.endings[take(c.endings.length)];
 return cap(o1+n1+coda+mid+o2+n2+end);
}
/** Per-(seed,team) naming parameters: the stride and offset only depend on (seed, team, culture), so they are found once (the gcd walk and the hash were redone for every name and every spelling retry). */
type NameParams={m:number;a:number;b:number;phon?:string};
const params=new Map<string,NameParams>();
function nameParams(seed:number,team:number):NameParams{
 const key=seed+':'+team;let q=params.get(key);if(q)return q;
 const pid=societyPhonology.get(seed)?.get(team);
 const m=pid?phonologySpace(PEOPLE_PHONOLOGY[pid]):space(NAMING_CULTURES[effectiveCultureIndex(seed,team)]);
 // A stride near a seed-dependent fraction of the space makes consecutive ids differ in every digit, so one village's names do not share endings.
 let a=Math.floor(m*(0.38+(mix(seed,team+101)%1000)/1000*0.24))|1;while(gcd(a,m)!==1)a+=2;
 q=pid?{m,a,b:mix(seed,team*31+7)%m,phon:pid}:{m,a,b:mix(seed,team*31+7)%m};
 if(params.size>=64)params.delete(params.keys().next().value as string);params.set(key,q);return q;
}
/** One phonology's spellings, interned: index -> spelling id (decoded lazily, once per index), with a reserved flag per spelling. Distinct spellings are far fewer than indexes. */
type Spellings={ids:Int32Array;names:string[];reserved:boolean[];byName:Map<string,number>};
const spellingTables=new Map<string,Spellings>();
function spellingsOf(pid:string):Spellings{
 let sp=spellingTables.get(pid);if(sp)return sp;
 const p=PEOPLE_PHONOLOGY[pid];sp={ids:new Int32Array(phonologySpace(p)).fill(-1),names:[],reserved:[],byName:new Map()};spellingTables.set(pid,sp);return sp;
}
function spellingAt(pid:string,sp:Spellings,index:number){
 let id=sp.ids[index];if(id>=0)return id;
 const nm=decodePhonology(PEOPLE_PHONOLOGY[pid],index);id=sp.byName.get(nm)??-1;
 if(id<0){id=sp.names.length;sp.names.push(nm);sp.reserved.push(reservedName(nm));sp.byName.set(nm,id);}
 sp.ids[index]=id;return id;
}
function rawName(seed:number,id:number,team:number,bump:number){
 const {m,a,b,phon}=nameParams(seed,team);
 if(phon){
  const sp=spellingsOf(phon),base=(Math.max(0,id)*a)%m+b;
  let k=bump,sid=spellingAt(phon,sp,(base+k)%m);
  for(;sp.reserved[sid];)sid=spellingAt(phon,sp,(base+(++k)*7919)%m);
  return sp.names[sid];
 }
 return decode(NAMING_CULTURES[effectiveCultureIndex(seed,team)],((Math.max(0,id)*a)%m+b+bump)%m);
}
const roomOf=new Map<string,number>();
/** How many distinct, allowed spellings a people's phonology can make at all (a society with more people than this cannot all be told apart). Counted once per phonology. */
function distinctSpellings(pid:string){
 let n=roomOf.get(pid);if(n!==undefined)return n;
 const sp=spellingsOf(pid);for(let i=0;i<sp.ids.length;i++)spellingAt(pid,sp,i);
 n=sp.names.length-sp.reserved.filter(Boolean).length;roomOf.set(pid,n);return n;
}
/** Per-(seed,team) table resolved strictly in id order, so the answer for an id never depends on
 * which ids were asked for first. Distinct indexes can still spell the same string; the table
 * steps to the next index until the spelling is unused, so a society never repeats a name. */
const TABLE_LIMIT=20000;
type NameTable={names:string[];used:Set<string>;/** people tables only: spelling ids already taken, and the skip links over indexes whose spelling is taken */usedSid?:boolean[];skip?:Int32Array};
const tables=new Map<string,NameTable>();
/** A people's next unused spelling for this id: the same candidates in the same order as asking rawName for bump 0, 1, 2... (reserved names jump exactly as rawName does), but runs of indexes whose spelling is taken are skipped through path-compressed links, so a society that has used most of its spellings does not rescan them for every new person. */
function freshPeopleName(t:NameTable,seed:number,team:number,id:number,pid:string){
 const {m,a,b}=nameParams(seed,team),sp=spellingsOf(pid),base=(Math.max(0,id)*a)%m+b;
 const used=t.usedSid??=[],skip=t.skip??=new Int32Array(m).fill(-1);
 const find=(i:number)=>{let r=i;while(skip[r]>=0)r=skip[r];while(skip[i]>=0){const n=skip[i];skip[i]=r;i=n;}return r;};
 for(let j=0;j<=m;j++){
  const idx=(base+j)%m,sid=spellingAt(pid,sp,idx);
  if(sp.reserved[sid]){ // rawName's own jump for a reserved spelling
   let k=j,q=sid;for(;sp.reserved[q];)q=spellingAt(pid,sp,(base+(++k)*7919)%m);
   if(!used[q]){used[q]=true;return sp.names[q];}
   continue;
  }
  if(!used[sid]){used[sid]=true;return sp.names[sid];}
  skip[idx]=(idx+1)%m;const r=find(idx); // a free spelling exists (the caller checked), so the links never close a circle
  j+=((r-idx+m)%m)-1;
 }
 return rawName(seed,id,team,0);
}
/** One given name. Never contains a space, hyphen or surname. */
export function cultureGivenName(seed:number,id:number,team:number){
 if(!Number.isSafeInteger(id)||id<0||id>TABLE_LIMIT)return rawName(seed,id,team,0);
 const key=seed+':'+team;let t=tables.get(key);
 if(!t){if(tables.size>=32)tables.delete(tables.keys().next().value as string);t={names:[],used:new Set()};tables.set(key,t);}
 if(t.names.length<=id){
  const pid=nameParams(seed,team).phon,room=pid?distinctSpellings(pid):Infinity;
  while(t.names.length<=id){
   const next=t.names.length;let name:string;
   if(pid){
    // Once a people has used every spelling it can make, later people repeat a spelling (the earlier loop never ended there: a New game hung while naming its first settlers).
    name=t.used.size<room?freshPeopleName(t,seed,team,next,pid):rawName(seed,next,team,0);
   }else{let bump=0;name=rawName(seed,next,team,0);while(t.used.has(name)&&bump<4096)name=rawName(seed,next,team,++bump);}
   t.used.add(name);t.names.push(name);
  }
 }
 return t.names[id];
}
export function cultureLabel(seed:number,team:number){const pid=societyPhonology.get(seed)?.get(team);if(pid)return PEOPLE_PHONOLOGY[pid].stock;return NAMING_CULTURES[effectiveCultureIndex(seed,team)].id;}

/** Measurement: share of generated names that already appeared in another world
 * (seed) and the most common name's share. Used by tests and the handoff report. */
export function nameRepetition(seeds:number[],teams:number[],perTeam:number){
 const world=new Map<string,Set<number>>();let total=0;
 for(const seed of seeds)for(const team of teams)for(let id=1;id<=perTeam;id++){const name=cultureGivenName(seed,id,team);total++;let s=world.get(name);if(!s){s=new Set();world.set(name,s);}s.add(seed);}
 let repeated=0,worst=0;for(const s of world.values()){if(s.size>1)repeated+=s.size;worst=Math.max(worst,s.size);}
 return {total,distinct:world.size,repeatedShare:repeated/total,worstWorlds:worst,worldCount:seeds.length};
}
