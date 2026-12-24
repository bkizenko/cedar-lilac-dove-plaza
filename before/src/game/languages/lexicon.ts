/** The concept list and the word function (design 3.3). A word is a pure function of (stock, rule slots, concept). */
import type {LangGenome} from './schema';
import {root,applyShifts,lengthenVowels,pluralOf} from './phonology';

export const CONCEPTS:readonly string[]=[
 // goods
 'food','grain','bread','meat','fish','fruit','water','salt','wood','stone','copper','tin','iron','cloth','wool','hide','pot','tool','spear','bow','boat','gold','silver','seed','herd',
 // numbers
 'one','two','three','four','five','six','seven','eight','nine','ten','many','few','all','none',
 // kin
 'mother','father','child','son','daughter','brother','sister','elder','kin','spouse','friend','guest','stranger',
 // people and place words
 'people','man','woman','chief','healer','trader','warrior','village','house','hall','road','river','sea','hill','field','forest','mountain','island','land','home','border','tribe',
 // time and nature
 'sun','moon','star','day','night','winter','summer','rain','fire','wind',
 // peace and war
 'peace','war','ally','enemy','truce','oath','gift','tribute','raid','fear','trust','honour','debt',
 // verbs
 'give','take','want','need','come','go','stay','trade','fight','teach','learn','speak','listen','help','bring','send','make','eat','drink','live','die',
 // greetings and particles
 'hello','farewell','thanks','yes','no','good','bad','big','small','new','old','we','you','they',
];
const INDEX=new Map(CONCEPTS.map((c,i)=>[c,i]));
const BUCKETS=4;
const bucketOf=(c:string)=>Math.min(BUCKETS-1,Math.floor((INDEX.get(c)??0)*BUCKETS/CONCEPTS.length));
/** Which replacement slot (12..15 in zero-based feats) a listed concept belongs to; undefined for words outside the list. */
export const replacementSlot=(concept:string)=>INDEX.has(concept)?12+bucketOf(concept):undefined;

const memo=new Map<string,string>(),MEMO_CAP=4096;
type G=Pick<LangGenome,'stock'|'feats'>;
/** word(lang, concept): replacement (slots 13..16) then the eight shifts, then shape (slot 9). A word outside the list is a root from the hash of its spelling, so every line renders. */
export function word(lang:G,concept:string):string{
 const key=lang.stock+':'+lang.feats.join('')+':'+concept;
 const hit=memo.get(key);if(hit!==undefined)return hit;
 const slot=replacementSlot(concept),salt=slot===undefined?0:lang.feats[slot]|0;
 const base=root(lang.stock,slot===undefined?'~'+concept.toLowerCase():concept,salt);
 const w=lengthenVowels(applyShifts(base,lang.feats),lang.feats[8]|0);
 if(memo.size>=MEMO_CAP)memo.clear();
 memo.set(key,w);return w;
}
/** Plural marking (slot 10). */
export const plural=(lang:G,concept:string)=>pluralOf(lang.stock,lang.feats[9]|0,word(lang,concept));
/** Word order (slot 11): SVO, SOV, VSO, OVS. */
export const WORD_ORDERS=['SVO','SOV','VSO','OVS'] as const;
export const wordOrder=(lang:G)=>WORD_ORDERS[lang.feats[10]&3];
/** Titles (slot 12): odd values put the title after the name. */
export const titleAfterName=(lang:G)=>(lang.feats[11]&1)===1;
export const withTitle=(lang:G,title:string,name:string)=>titleAfterName(lang)?`${name} ${title}`:`${title} ${name}`;
/** Plain Levenshtein distance, for cognate comparisons in the glossary and tests. */
export function editDistance(a:string,b:string){
 const prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){let diag=prev[0];prev[0]=i;for(let j=1;j<=b.length;j++){const up=prev[j];prev[j]=Math.min(prev[j]+1,prev[j-1]+1,diag+(a[i-1]===b[j-1]?0:1));diag=up;}}
 return prev[b.length];
}
