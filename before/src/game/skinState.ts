/** Per-game society skins (optional save field `state.skins`). Each society slot (team id) carries ONE CivSkin from the first frame to the last:
 * derived from civGenerator output (generateCiv / generateCast, the same cast the rulers lane uses) and stored here so it never changes mid-game.
 * Old saves have none: `ensureSkins` derives the same skins deterministically from the world seed and writes them back.
 * The player's slot may be chosen in WorldSetup (SkinRequest); every rival slot takes the cast default. Pure: no Game import. */
import {generateCast,generateCiv,type Mode} from './civGenerator';
import {hash32} from './rulerCore';
import {peopleBySkinId,peopleById} from './peoples';
import {calmSkin} from './naming/colours';
import {nameIssue,tidyName} from './naming/names';
import {EMBLEM_IDS,presetSkin} from '../scene/civSkin';
import {setPlayerCulture,setSocietyPhonologies} from './cultureNaming';
import {PEOPLE_PHONOLOGY} from './peopleNaming';
import {NEUTRAL_SKIN,isCivId,skinById,skinFromCiv,validSkin,type CivSkin} from '../scene/civSkin';

/** What the player asked for in WorldSetup: one registry skin ('preset'), a remix of a civ, a random generator draw, or the plain Village grammar. */
export type SkinRequest={mode:'preset';skinId:string}|{mode:'remix';preset?:string}|{mode:'random';/** the draw shown on the start screen; absent = drawn from the world seed */roll?:number}|{mode:'neutral'}|OwnPeople;
/** A people the player made: whose houses it builds, its name, two colours and an emblem. */
export type OwnPeople={mode:'own';base:string;name:string;primary:string;secondary:string;emblem:string};
const HEX=/^#[0-9a-f]{6}$/i;
export const validOwnPeople=(x:unknown):x is OwnPeople=>{const o=x as OwnPeople;return !!o&&typeof o==='object'&&o.mode==='own'&&typeof o.base==='string'&&!!peopleById(o.base)&&nameIssue(o.name)===null&&HEX.test(o.primary)&&HEX.test(o.secondary)&&EMBLEM_IDS().includes(o.emblem);};
/** The look of a made people: its base's houses, walls and roofs, with the picked colours on cloth and trim. In the world cloth shows them once the dyes are earned (scene/eraPalette.ts). */
export function ownSkin(o:OwnPeople):CivSkin{
 const base=presetSkin(o.base as never),p=base.palette!,primary=o.primary.toLowerCase(),secondary=o.secondary.toLowerCase();
 return {...base,id:`own:${o.base}:${primary}:${secondary}:${o.emblem}`,name:tidyName(o.name),palette:{...p,cloth:{...p.cloth,hex:primary},accent:{...p.accent,hex:secondary}},banner:{...base.banner,emblem:o.emblem},garb:{...base.garb,body:primary,trim:secondary}};
}
/** `people` (optional): the player's chosen people (src/game/peoples.ts) with its naming inventory and language stock; absent = the seeded default naming and languages. */
export type SkinsState={version:1;seed:number;/** team id -> skin */slots:Record<string,CivSkin>;request?:SkinRequest;people?:{id:string;naming:string;stock:number};/** peopleVersion 1: team id -> the people (civ id) whose given-name sounds that society uses (peopleNaming.ts); absent = the seeded culture inventories */phonology?:Record<string,string>};
type S={seed:number;tribes:unknown[];skins?:SkinsState};

export function validSkinRequest(x:unknown):x is SkinRequest{
 const r=x as SkinRequest;if(!r||typeof r!=='object')return false;
 return r.mode==='random'&&(r.roll===undefined||Number.isSafeInteger(r.roll))||r.mode==='neutral'||validOwnPeople(r)||(r.mode==='remix'&&(r.preset===undefined||isCivId(r.preset)))||(r.mode==='preset'&&typeof r.skinId==='string'&&!!skinById(r.skinId));
}
/** Skin for one slot with no request: the game's cast (preset / remix / free, deterministic per seed and slot). */
function castSkins(seed:number,n:number):CivSkin[]{
 const cast=generateCast(seed,n),out:CivSkin[]=[];
 for(let i=0;i<n;i++)out.push(skinFromCiv(cast[i]??generateCiv(seed,i,'free')));
 return out;
}
export function requestedSkin(seed:number,req:SkinRequest):CivSkin{
 if(req.mode==='neutral')return NEUTRAL_SKIN;
 if(req.mode==='preset')return skinById(req.skinId)??NEUTRAL_SKIN;
 if(req.mode==='own')return validOwnPeople(req)?ownSkin(req):presetSkin('skoldar');
 if(req.mode==='remix')return skinFromCiv(generateCiv(seed,0,'remix',req.preset&&isCivId(req.preset)?req.preset:undefined));
 const modes:Mode[]=['preset','remix','free'],from=req.roll??seed;return skinFromCiv(generateCiv(from,0,modes[hash32('skin-random',from)%3]));
}
/** Build every slot's skin for a new game. Societies never share a skin: a rival that would wear the same preset as another is remixed from it instead. */
export function buildSkins(seed:number,teams:number,req?:SkinRequest,people=false):SkinsState{
 const cast=castSkins(seed,teams),slots:Record<string,CivSkin>={},used=new Set<string>();
 for(let i=0;i<teams;i++){
  let s=i===0&&req?requestedSkin(seed,req):cast[i];
  if(i>0&&s.mode!=='neutral'&&used.has(s.id)&&s.preset)s=skinFromCiv(generateCiv(seed,i,'remix',s.preset));
  if(i>0&&used.has(s.id))s=skinFromCiv(generateCiv(seed,i+100,'free'));
  used.add(s.id);slots[String(i)]=people?calmSkin(s):s; // new games: no loud colour the player did not pick
 }
 const chosen=!people?undefined:req?.mode==='preset'?peopleBySkinId(req.skinId):req?.mode==='own'&&validOwnPeople(req)?peopleById(req.base):undefined;
 setPlayerCulture(seed,chosen?.naming??null);
 // every society names its people from its own people's phonology (peopleVersion 1 only); a neutral skin keeps the seeded inventory
 const phonology:Record<string,string>={};
 if(people)for(let i=0;i<teams;i++){const sk=slots[String(i)],id=i===0&&chosen?chosen.id:(sk.preset??sk.grammar);if(id&&PEOPLE_PHONOLOGY[id])phonology[String(i)]=id;}
 const hasPhon=Object.keys(phonology).length>0;
 setSocietyPhonologies(seed,hasPhon?phonology:null);
 return {version:1,seed,slots,...(hasPhon?{phonology}:{}),...(req?{request:req}:{}),...(chosen?{people:{id:chosen.id,naming:chosen.naming,stock:chosen.stock}}:{})};
}
export function validSkinsState(x:unknown,teams?:number):boolean{
 const s=x as SkinsState;if(!s||s.version!==1||typeof s.seed!=='number'||!s.slots||typeof s.slots!=='object')return false;
 const ids=Object.keys(s.slots);if(!ids.length||(teams!==undefined&&ids.length<teams))return false;
 return ids.every(k=>validSkin(s.slots[k]));
}
/** Make sure the game carries valid skins for all its societies (new games, old saves, damaged field). Returns the state's skins. */
export function ensureSkins(state:S):SkinsState{
 const n=state.tribes.length;
 const prior=state.skins as SkinsState|undefined;
 if(validSkinsState(prior)){
  // Growing the society array must not redraw any existing civilisation.
  const used=new Set(Object.values(prior!.slots).map(s=>s.id));
  for(let i=0;i<n;i++)if(!prior!.slots[String(i)]){
   let slot=i,skin=skinFromCiv(generateCiv(state.seed,slot,'free'));
   while(used.has(skin.id)){slot+=n+1;skin=skinFromCiv(generateCiv(state.seed,slot,'free'));}
   prior!.slots[String(i)]=calmSkin(skin);used.add(skin.id);
  }
 }else state.skins=buildSkins(state.seed,n,prior&&validSkinRequest(prior.request)?prior.request:undefined);
 const pp=state.skins!.people;setPlayerCulture(state.seed,pp&&typeof pp.naming==='string'?pp.naming:null);setSocietyPhonologies(state.seed,state.skins!.phonology); // a saved people's naming applies on load; none = the seeded default
 return state.skins!;
}
/** The skin a team wears (null = the plain Village grammar). Read-only: never mutates state. */
export function skinOfTeam(state:{skins?:SkinsState},team:number):CivSkin|null{
 const s=state.skins?.slots[String(team)];return s&&s.grammar?s:null;
}
