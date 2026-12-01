/** Sound stocks, roots and the sixteen rule slots (design 3.2 and 3.3). Pure string functions; no state, no clock, no Math.random. */
import {hash32,makeRng} from '../rulerCore';
import {NAMING_CULTURES} from '../cultureNaming';
import {STOCK_COUNT,MAP_STOCKS} from './schema';

type Inv={id:string;onsets:string[];nuclei:string[];codas:string[]};
/** Stocks 0..6 are the seven inventories of cultureNaming.ts (read only); 7..9 are outland stocks. */
const OUTLAND:Inv[]=[
 {id:'outland-sea',onsets:['x','zh','ts','c','vr','hw','kw','nz','ph','tl'],nuclei:['aa','o','i','ue'],codas:['','','x','ts']},
 {id:'outland-ice',onsets:['qu','sk','ng','tj','fj','j','hr','vh','pj','yk'],nuclei:['i','oi','a','y'],codas:['','','sk','rj']},
 {id:'outland-dune',onsets:['zz','gw','ll','dz','rh','cw','bh','xh','ny','kp'],nuclei:['e','ou','a','ai'],codas:['','','zz','ng']},
];
export const STOCK_NAMES=['river','upland','coast','steppe','forest','desert','island','sea-folk','ice-folk','dune-folk'];
export function inventory(stock:number):Inv{
 const s=Math.min(STOCK_COUNT-1,Math.max(0,Math.floor(stock)));
 return s<MAP_STOCKS?NAMING_CULTURES[s]:OUTLAND[s-MAP_STOCKS];
}
const V='aeiouy';
/** Base root for a key (a concept or a spelling): two or three syllables decoded from the stock's inventory by hash. salt>0 makes an unrelated root for the same key. */
export function root(stock:number,key:string,salt=0):string{
 const inv=inventory(stock),r=makeRng(hash32('root',stock,key,salt)),pick=(xs:string[])=>xs[Math.floor(r()*xs.length)%xs.length];
 const n=r()<0.35?3:2;let w='';
 for(let i=0;i<n;i++){w+=pick(inv.onsets)+pick(inv.nuclei);if(i===n-1)w+=pick(inv.codas);}
 return w;
}
type Shift=(w:string,v:number)=>string;
const lengthen=(g:string)=>g+g.slice(-1);
/** Slots 1..8, applied in order. Value 0 is always "unchanged". */
export const SHIFTS:Shift[]=[
 // 1 first stop: kept, breathed, softened, dropped
 (w,v)=>v===1?w.replace(/^([ptk])(?!h)/,'$1h'):v===2?w.replace(/^([ptk])(?!h)/,(_,c)=>c==='k'?'h':c==='t'?'s':'f'):v===3?w.replace(/^[ptk]/,''):w,
 // 2 last vowel: kept, dropped, turned to e, turned to i
 (w,v)=>v===1?(w.length>3?w.replace(/[aeiouy]$/,''):w):v===2?w.replace(/[aeiouy]$/,'e'):v===3?w.replace(/[aeiouy]$/,'i'):w,
 // 3 s: kept, sh, h, z
 (w,v)=>v===1?w.replace(/s(?!h)/g,'sh'):v===2?w.replace(/s(?!h)/g,'h'):v===3?w.replace(/s(?!h)/g,'z'):w,
 // 4 r and l: kept, merged to l, merged to r, r lost outside a vowel
 (w,v)=>v===1?w.replace(/r/g,'l'):v===2?w.replace(/l/g,'r'):v===3?w.replace(/r(?![aeiouy])/g,''):w,
 // 5 between vowels: kept, voiced, spirant, weakened
 (w,v)=>v===1?w.replace(/(?<=[aeiouy])[ptk](?=[aeiouy])/g,c=>c==='p'?'b':c==='t'?'d':'g')
  :v===2?w.replace(/(?<=[aeiouy])[ptk](?=[aeiouy])/g,c=>c==='p'?'f':c==='t'?'th':'kh')
  :v===3?w.replace(/(?<=[aeiouy])[ptk](?=[aeiouy])/g,c=>c==='p'?'w':c==='t'?'r':'h'):w,
 // 6 vowel raising
 (w,v)=>v===1?w.replace(/a/g,'e'):v===2?w.replace(/o/g,'u').replace(/e/g,'i'):v===3?w.replace(/a/g,'o'):w,
 // 7 cluster trimming: none, initial, medial, both
 (w,v)=>{let x=w;if(v===1||v===3)x=x.replace(/^([^aeiouy])[^aeiouy]+/,'$1');if(v===2||v===3)x=x.replace(/([aeiouy])([^aeiouy])[^aeiouy]+/g,'$1$2');return x;},
 // 8 nasal ending on vowel-final words: none, n, m, ng
 (w,v)=>v>=1&&/[aeiouy]$/.test(w)?w+(v===1?'n':v===2?'m':'ng'):w,
];
/** Slot 9: long vowels: none, first, last, both. */
export function lengthenVowels(w:string,v:number){
 const groups=[...w.matchAll(/[aeiouy]+/g)];if(!v||!groups.length)return w;
 const fix=(s:string,m:RegExpMatchArray)=>s.slice(0,m.index!)+lengthen(m[0])+s.slice(m.index!+m[0].length);
 let x=w;
 if(v===2||v===3)x=fix(x,groups[groups.length-1]);
 if(v===1||v===3)x=fix(x,groups[0]);
 return x;
}
const SUFFIX=[['an','i','ar','u','el','oi','ek'],['a','is','en','ur','ou','ath','im']],PREFIX=['a','e','u','i','o','en','um'];
/** Slot 10: plural marking: reduplicated first syllable, suffix, prefix, second suffix set. */
export function pluralOf(stock:number,v:number,w:string){
 const k=((stock%7)+7)%7;
 if(v===0){const m=/^[^aeiouy]*[aeiouy]+/.exec(w);return m?m[0]+w:w;}
 if(v===1)return w+SUFFIX[0][k];
 if(v===2)return PREFIX[k]+w;
 return w+SUFFIX[1][k];
}
export function applyShifts(w:string,feats:readonly number[]){let x=w;for(let i=0;i<SHIFTS.length;i++){x=SHIFTS[i](x,feats[i]|0);if(!x)return w[0]??'a';}return x;}
