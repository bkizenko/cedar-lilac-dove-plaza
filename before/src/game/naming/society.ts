/** Names, colours and flags of the peoples and towns in a running game (docs/NAMES.md). Reads state, writes only names, colours and flags; never uses
 *  Math.random, so the simulation stays the same. A name is stored when a town is founded and never worked out again. */
import type {Game} from '../sim';
import type {GameState} from '../types';
import {hash32} from '../rulerCore';
import {teamGenome} from '../languages/drift';
import {PEOPLE_PHONOLOGY} from '../peopleNaming';
import {civSpeech} from '../peoples';
import {emblemById,type CivSkin} from '../../scene/civSkin';
import {emblemInkFor} from '../../scene/civPeople';
import {flagContrast,type SocietyIdentity} from '../societyIdentity';
import {deltaE} from '../../scene/tasteEnvelope';
import {mapColour} from './colours';
import {nameIssue,tidyName} from './names';
import {placeName,rollName,type Kind,type Mark,type Named,type Tongue} from './toponyms';

type S=Pick<GameState,'seed'|'time'|'tribes'>&Partial<Pick<GameState,'skins'|'languages'|'communities'>>;
const RAIDERS=3;

/** Whose personal-name sounds this people uses. A breakaway keeps its mother people's. */
export function soundsOf(s:S,team:number,depth=0):string{
 const own=s.skins?.phonology?.[String(team)];if(own&&PEOPLE_PHONOLOGY[own])return own;
 const L=s.languages,id=L?.byTeam[String(team)],lang=id===undefined?undefined:L!.langs.find(l=>l.id===id);
 if(lang?.parent!==undefined&&depth<8){const kin=Object.entries(L!.byTeam).find(([t,l])=>l===lang.parent&&Number(t)!==team);if(kin)return soundsOf(s,Number(kin[0]),depth+1);}
 const skin=s.skins?.slots[String(team)],worn=skin?.preset??skin?.grammar??undefined;
 if(worn&&PEOPLE_PHONOLOGY[worn]&&(!lang||lang.stock>6||civSpeech(worn)?.stock===lang.stock))return worn;
 const all=Object.keys(PEOPLE_PHONOLOGY),kin=lang?all.filter(p=>civSpeech(p)?.stock===lang.stock):all,list=kin.length?kin:all;
 return list[hash32('sounds',s.seed,lang?.id??team)%list.length];
}
export function tongueOf(s:S,team:number):Tongue{
 const sounds=soundsOf(s,team),L=s.languages,lang=L&&teamGenome(L,team,s.seed,s.time);
 // games without languages: one set of sound habits for the world, so peoples of one stock still sound related
 return {sounds,lang:lang??{stock:civSpeech(sounds)?.stock??0,feats:Array.from({length:16},(_,i)=>hash32('habit',s.seed,i)&3)}};
}
export const takenNames=(s:S,except?:number):string[]=>[...(s.communities??[]).filter(c=>c.hall!==except).map(c=>c.name),...s.tribes.map(t=>t.name)];

/** What stands out at a place, read from the land itself: water, height, ore, wood, soil. Runs once, when a town is founded. */
export function readPlace(g:Game,x:number,z:number):{marks:Mark[];kinds:Kind[]}{
 const w=g.world,marks:Mark[]=[],kinds:Kind[]=[],here=g.height(x,z);
 const near=(list:readonly {x:number;z:number}[]|undefined,r:number)=>(list??[]).reduce((n,p)=>n+(Math.hypot(p.x-x,p.z-z)<r?1:0),0);
 let sea=0,river=false,ford=false,ring=0,high=-Infinity;
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8,dx=Math.cos(a),dz=Math.sin(a);let from=-1,deep=0;
  for(let d=9;d<=78;d+=3){
   const px=x+dx*d,pz=z+dz*d;if(!g.withinWorld(px,pz))break;const h=g.height(px,pz),level=g.waterAt(px,pz);high=Math.max(high,h);
   if(d===45)ring+=h;
   if(h<level){if(from<0){from=d;deep=0;}deep=Math.max(deep,level-h);if(d-from>=30&&Math.abs(level-w.waterY)<.1){sea++;break;}}
   else if(from>=0){river=true;if(d-from<=15&&deep<.8)ford=true;from=-1;}
  }
 }
 const lodes=g.state.lodes??[];
 if(near(lodes.filter(n=>n.kind==='brine'),70))marks.push('salt');
 if(near(lodes.filter(n=>n.kind==='gold'),70))marks.push('gold');
 if(sea>=2){marks.push('sea');kinds.push('shore');}
 if(river){marks.push('river');kinds.push(ford?'ford':'water');}
 if(here-ring/16>=2.5){marks.push('hill');kinds.push('hill');}
 if(near(w.copper,55))marks.push('copper');
 if(near(w.iron,55))marks.push('iron');
 if(high-here>=16)marks.push('mountain');
 if(near(w.trees,50)>=26){marks.push('forest');kinds.push('forest');}
 if(near(w.fish,70)>=3)marks.push('fish');
 if(near(w.stones,45)>=4){marks.push('stone');kinds.push('stone');}
 if(near(w.forage,50)>=5){marks.push('field');kinds.push('field');}
 if(!marks.length)marks.push(...(['wind','sun','herd','field'] as Mark[]));
 // turn the lists by place, so neighbours in the same country are not all named for the same thing
 const turn=<T,>(a:T[],k:number)=>{const cut=Math.min(k,Math.max(0,a.length-1));return [...a.slice(cut),...a.slice(0,cut)];};
 const h=hash32('turn',g.state.seed,Math.round(x),Math.round(z));
 return {marks:marks[0]==='salt'||marks[0]==='gold'?marks:turn(marks,h%3),kinds:[...turn(kinds,(h>>>4)%2),'village','home']};
}
/** The name of a town founded at this hall, in its founders' language. */
export function nameTown(g:Game,hall:{id:number;x:number;z:number;team:number}):Named{
 const s=g.state,mother=(s.communities??[]).filter(c=>c.team===hall.team&&c.hall!==hall.id&&c.status!=='abandoned').sort((a,b)=>a.founded-b.founded||a.hall-b.hall)[0]?.name;
 let founder:string|undefined;for(const u of s.units)if(u.team===hall.team&&u.homeHall===hall.id&&u.hp>0&&!u.originTribe&&u.name){founder=u.name;break;}
 return placeName(tongueOf(s,hall.team),{...readPlace(g,hall.x,hall.z),...(founder&&/^[A-Za-z]+$/.test(founder)?{founder}:{}),...(mother?{mother}:{})},s.seed,hall.x,hall.z,takenNames(s,hall.id));
}

// ---------------------------------------------------------------- peoples
/** The flag of a look: its cloth, its second colour and its emblem, inked so it can be read. */
export function flagOf(skin:CivSkin):SocietyIdentity|undefined{
 if(!skin.palette)return undefined;const em=emblemById(skin.banner.emblem),primary=skin.palette.cloth.hex,want=emblemInkFor(skin.palette,em);
 const ink=[want,'#f4ecd8','#1e1a17'].filter(c=>flagContrast(primary,c)>=3)[0]??'#1e1a17';
 // two colours that can be told apart; what the player picked is never changed
 const {accent,trim,wall}=skin.palette,second=skin.id.startsWith('own:')?accent.hex:[accent,trim,wall].map(s=>s.hex).find(h=>deltaE(h,primary)>=.14)??accent.hex;
 return {version:1,symbol:'sun',pattern:'plain',primary:primary.toLowerCase(),secondary:second.toLowerCase(),emblem:ink.toLowerCase(),crest:em.id};
}
/** Give a people the flag and map colour of its look. For peoples made now; those in a save keep theirs. */
export function dressPeople(s:S,team:number,own=false){
 const t=s.tribes[team],skin=s.skins?.slots[String(team)];if(!t||!skin?.palette)return;
 const flag=flagOf(skin);if(flag)t.identity=flag;
 t.color=own?skin.palette.cloth.hex:mapColour(skin.palette.cloth.hex,s.tribes.filter(o=>o.id!==team&&o.alive).map(o=>o.color));
}
/** Name a people, and call its language after it. */
export function callPeople(s:S,team:number,name:string){
 const t=s.tribes[team];if(!t)return;if(t.short===t.name)t.short=name;t.name=name;
 const L=s.languages,g=L?.langs.find(l=>l.id===L.byTeam[String(team)]);if(g){const cut=g.name.indexOf(' speech of the ');if(cut>0)g.name=g.name.slice(0,cut)+' speech of the '+name;}
}
/** New games: every people is named in its own language and flies its own flag. The player's name is the one chosen on the start screen. */
export function nameSocieties(s:S,player?:string){
 if(!s.skins?.phonology)return;
 const taken:string[]=[];
 for(const t of s.tribes){
  if(t.id===RAIDERS)continue;
  const name=t.id===0&&player?player:rollName(soundsOf(s,t.id),hash32('people',s.seed,t.id),taken);
  taken.push(name);callPeople(s,t.id,name);
 }
 const mode=s.skins.request?.mode;dressPeople(s,0,mode==='own'||mode==='preset');
 for(const t of s.tribes)if(t.id!==0&&t.id!==RAIDERS)dressPeople(s,t.id);
}
/** A newcomer's name, in its own sounds, unlike any name already in the world. */
export const newcomerName=(s:S,sounds:string,seed:number)=>rollName(sounds,seed,takenNames(s));

// ---------------------------------------------------------------- the player's own names
export type RenameReply={accepted:boolean;reason:string};
const same=(a:string,b:string)=>a.toLocaleLowerCase()===b.toLocaleLowerCase();
export function renameTown(g:Game,hall:number,name:unknown):RenameReply{
 const c=g.state.communities?.find(c=>c.hall===hall&&c.team===0&&c.status!=='abandoned');if(!c)return {accepted:false,reason:'Not your town'};
 const issue=nameIssue(name),n=tidyName(name);if(issue)return {accepted:false,reason:issue};
 if(g.state.communities!.some(o=>o!==c&&same(o.name,n)))return {accepted:false,reason:'Another town has that name'};
 if(c.name!==n){c.name=n;delete c.why;}
 return {accepted:true,reason:n};
}
export function renamePeople(g:Game,name:unknown):RenameReply{
 const issue=nameIssue(name),n=tidyName(name);if(issue)return {accepted:false,reason:issue};
 if(g.state.tribes.some(t=>t.id!==0&&same(t.name,n)))return {accepted:false,reason:'Another people has that name'};
 callPeople(g.state,0,n);return {accepted:true,reason:n};
}
/** A fresh suggestion for the dice on the town card. */
export const rollTownName=(g:Game,seed:number)=>rollName(soundsOf(g.state,0),hash32('dice',g.state.seed,seed),takenNames(g.state));
