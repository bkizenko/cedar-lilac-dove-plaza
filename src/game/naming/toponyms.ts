/** Place names in a people's own language (docs/NAMES.md). Pure: no Game, no state, no Math.random.
 *
 * A name is built the way real ones are: a SPECIFIC (what marks this place: its river, its salt, a founder, the mother town) and a GENERIC
 * (what kind of place it is: village, ford, hill). The specific is the people's own word for that thing, worn down as old names are, so it
 * matches the glossary. The generic is one of the endings that people's personal names already use, so towns and folk sound alike.
 * Some peoples put the generic first as its own word. Peoples who share a stock share roots, so their names come out as cousins. */
import {hash32,makeRng} from '../rulerCore';
import type {LangGenome} from '../languages/schema';
import {word} from '../languages/lexicon';
import {PEOPLE_PHONOLOGY,decodePhonology,phonologySpace} from '../peopleNaming';
import {goodName,tooAlike} from './screen';

/** A people's language as names need it: its words, and the personal-name sounds it is spoken with. */
export type Tongue={lang:Pick<LangGenome,'stock'|'feats'>;/** PEOPLE_PHONOLOGY id */sounds:string};
/** What a place can be named for. Each is a word of the languages' concept list. */
export type Mark='salt'|'copper'|'iron'|'gold'|'stone'|'river'|'sea'|'hill'|'mountain'|'forest'|'field'|'fish'|'herd'|'wind'|'sun'|'star'|'winter'|'fire'|'grain';
export type Kind='village'|'ford'|'hill'|'forest'|'field'|'water'|'shore'|'home'|'stone'|'new';
const KINDS:Kind[]=['village','home','ford','hill','water','shore','forest','field','stone','new'];
/** Peoples who say "town of the river" rather than "river-town", and write it as two words. */
const GENERIC_FIRST=new Set(['nilemark','sandrill','mekhari']);

const cap=(s:string)=>s?s[0].toUpperCase()+s.slice(1):s;
const V=/[aeiouy]/;
/** Wear a dictionary word down: long vowels shorten, piled consonants thin out, and only the first one or two syllables survive. */
export function worn(w:string,syllables=1):string{
 let x=w.toLowerCase().replace(/([a-z])\1+/g,'$1').replace(/[aeiouy]{2,}/g,m=>m.length>2||!/^(ai|au|ei|ia|oi|ou)$/.test(m)?m[0]:m).replace(/^(sh|ch|th|kh|gh|ph|dh)[^aeiouylr]+/,'$1');
 x=x.replace(/^([^aeiouy])([^aeiouyhrl])/,'$2').replace(/^y(?=[aeiou])/,'y');
 const m=new RegExp(`^[^aeiouy]*(?:[aeiouy]+(?:sh|ch|th|kh|gh|ph|dh|[^aeiouy])?){1,${syllables}}`).exec(x);
 return m?m[0]:x.slice(0,4);
}
const rootOf=(t:Tongue,concept:string,syllables=1)=>worn(word(t.lang,concept),syllables);
/** The ending this people uses for a kind of place. Fixed per people, a different one for each kind while its endings last. */
export function ending(t:Tongue,kind:Kind):string{
 const all=[...new Set(PEOPLE_PHONOLOGY[t.sounds].endings.filter(e=>e.length>1))].sort((a,b)=>hash32('gen',t.sounds,a)-hash32('gen',t.sounds,b));
 return all[KINDS.indexOf(kind)%all.length];
}
function join(t:Tongue,a:string,b:string){
 const glide=PEOPLE_PHONOLOGY[t.sounds].glide,x=a[a.length-1],y=b[0];
 return V.test(x)&&V.test(y)?(x===y?a+b.slice(1):a+glide+b):x===y?a+b.slice(1):a+b;
}
/** Specific + generic, in this people's order. */
export function compound(t:Tongue,specific:string,kind:Kind):string{
 if(GENERIC_FIRST.has(t.sounds)&&kind!=='new'){const g=rootOf(t,kind==='water'?'water':kind==='shore'?'sea':kind==='ford'?'road':kind);return cap(g)+' '+cap(join(t,specific,ending(t,kind)));}
 return cap(join(t,specific,ending(t,kind)));
}
export type Place={/** what stands out here, most telling first */marks:readonly Mark[];/** what kind of place it is, best first */kinds:readonly Kind[];/** the founder's given name */founder?:string;/** the town its founders came from */mother?:string};
/** `why` is the name in plain words, for the town card. */
export type Named={name:string;why:string};
const SAY:Record<Kind,string>={village:'town',home:'home',ford:'ford',hill:'hill',water:'water',shore:'shore',forest:'wood',field:'field',stone:'rock',new:'new'};
const MANY=new Set(['two','three','seven']);
const QUALITY=['big','small','old','good','winter','sun','moon','star','wind','two','three','seven'] as const;

const say=(q:string,kind:Kind)=>`${q} ${SAY[kind]}${MANY.has(q)&&kind!=='water'?'s':''}`;

/** Every name this place could carry, the likeliest first. Same inputs, same list. */
export function placeCandidates(t:Tongue,p:Place,seed:number,x:number,z:number):Named[]{
 const r=makeRng(hash32('place',seed,Math.round(x),Math.round(z))),out:Named[]=[],kinds=p.kinds.length?p.kinds:(['village'] as Kind[]);
 const add=(name:string,why:string)=>out.push({name,why});
 const site=()=>{for(const mark of p.marks.slice(0,4))for(const kind of kinds.slice(0,3)){if(SAY[kind]===mark||kind==='water'&&(mark==='river'||mark==='sea')||kind==='shore'&&mark==='sea'||kind==='forest'&&mark==='forest'||kind==='hill'&&mark==='mountain')continue;
  add(compound(t,rootOf(t,mark),kind),`${mark} ${SAY[kind]}`);}};
 const founder=()=>{if(!p.founder)return;const f=worn(p.founder,2);add(compound(t,f,'home'),`${p.founder}'s home`);add(compound(t,worn(p.founder,1),'village'),`${p.founder}'s town`);};
 const mother=()=>{if(p.mother&&!p.mother.includes(' ')&&p.mother.length<=8)add(cap(rootOf(t,'new'))+' '+p.mother,`new ${p.mother}`);};
 const quality=(n:number)=>{const from=Math.floor(r()*QUALITY.length);for(let i=0;i<n;i++){const q=QUALITY[(from+i*5)%QUALITY.length];for(const kind of kinds.slice(0,2))add(compound(t,rootOf(t,q),kind),say(q,kind));}};
 const roll=r();
 if(roll<.16)mother();else if(roll<.34)founder();else if(roll<.5)quality(1);
 site();quality(4);founder();mother();
 // still nothing free: the same words less worn, then plain names of the people's own making
 for(const mark of p.marks)for(const kind of KINDS)if(kind!=='new')add(compound(t,rootOf(t,mark,2),kind),`${mark} ${SAY[kind]}`);
 for(const q of QUALITY)for(const kind of KINDS)if(kind!=='new')add(compound(t,rootOf(t,q,2),kind),say(q,kind));
 return out;
}
/** The name of a place: the first candidate that is sayable, clean and free. `taken` is every name already on the map. */
export function placeName(t:Tongue,p:Place,seed:number,x:number,z:number,taken:Iterable<string>=[]):Named{
 const used=[...taken],free=(n:string)=>goodName(n)&&!used.some(u=>tooAlike(u,n));
 for(const c of placeCandidates(t,p,seed,x,z))if(free(c.name))return c;
 return {name:rollName(t.sounds,hash32('spare',seed,Math.round(x),Math.round(z)),used),why:''};
}
/** A name out of a people's own sounds: what the dice roll. Peoples and towns both use it. */
export function rollName(sounds:string,seed:number,taken:Iterable<string>=[],maxLetters=9):string{
 const p=PEOPLE_PHONOLOGY[sounds]??PEOPLE_PHONOLOGY.skoldar,n=phonologySpace(p),used=[...taken],r=makeRng(hash32('roll',seed,sounds));
 for(let i=0;i<400;i++){const name=decodePhonology(p,Math.floor(r()*n)%n);if(goodName(name,maxLetters)&&!used.some(u=>tooAlike(u,name)))return name;}
 for(let i=0;i<n;i++){const name=decodePhonology(p,i);if(goodName(name,13)&&!used.includes(name))return name;}
 return 'Hearthfolk';
}
