/** Names change with the times. Every people keeps its own sounds, but the names it gives its children drift from age to age: long old ones, then names with the ring of halls and guilds,
 *  then short ones that fit on a form, then clipped ones that fit on a screen. Invented, like all names here. A child is named once, for life. */
import {hash32} from '../rulerCore';
import {reservedName} from '../peopleNaming';
import {isRude} from './screen';
/** Three turns of fashion after the first names: from the Classical Age, from the Industrial Age, from the Atomic Age on. */
export const nameFashion=(age:number)=>age>=8?3:age>=6?2:age>=3?1:0;
const F=(a:string,b:string,c:string)=>[a.split(' '),b.split(' '),c.split(' ')] as const;
/** What the names of each people end in, fashion by fashion. */
const ENDINGS:Record<string,readonly (readonly string[])[]>={
 skoldar:F('gard vast hild mund rad stig','ek en ulf dra ne','ix o ka y'),brythen:F('wynne loth mere dwel rhos','ley ton wen by','ie o ys a'),aureline:F('andre istea orian elios anthe','ella ino ette aro','ia i o e'),rusvolt:F('oslav imira edan ovna ilko','ka ov ina ek','ya ik o ush'),
 sandrill:F('ezzar iyam ashti omeh uddan','im ra esh il','i az o eh'),tigrane:F('ishtu addan ukkal erim anshe','ak ir una esh','u ik a em'),nilemark:F('hotep-less','amen','ket'),sahelan:F('oumba adou issima akoro unde','ou ma ibo ane','i o ay u'),
 hanrei:F('wenlo shira enzhu akuro lianse','ko shi lan jun','i en o ki'),vedara:F('avanta ishmira endra ulaksh orani','esh ani ul ira','i ya ov a'),steppan:F('arkhan ugtai eldesh ongar yrim','bek tai gul er','a ek o ji'),mekhari:F('alani kahoa umeru inoka orangi','oa ani ulu ke','u i ao e'),
 quillan:F('amaru ichaq ullpa ayrani intiri','ayo cha illa ur','i o ay qi'),kaaltun:F('balem ixkan umatl ekchuh onal','ik al um et','a ix o en')};
ENDINGS.nilemark=F('arhet umose enkau ipten asheri','ut eka ani em','a is o ef');
const ANY=F('andor ellin orwen istan umar','en ia or el','o i a ex');
const V=/[aeiouy]/i;
/** The first syllable or two of a name, up to and with the consonant that opens the next. */
function stem(name:string,beats:number){let n=0,i=0,was=false;for(;i<name.length;i++){const v=V.test(name[i]);if(v&&!was)n++;if(!v&&was&&n>=beats){i++;break;}was=v;}return name.slice(0,Math.max(2,i));}
export function nameOfAge(base:string,people:string|undefined,age:number,seed:number,id:number):string{
 const f=nameFashion(age);if(!f)return base;const list=(people?ENDINGS[people]:undefined)??ANY,h=hash32('fashion',seed,id,f),ends=list[f-1];
 for(let k=0;k<4;k++){let s=stem(base,f===1&&base.length>7?2:1),e=ends[(h+k)%ends.length];if(V.test(s[s.length-1])===V.test(e[0]))s=V.test(e[0])?s.replace(/[aeiouy]+$/i,''):s;if(s.length<2)s=base.slice(0,3);if(s[s.length-1]===e[0])e=e.slice(1);const n=(s+e).replace(/(.)\1\1+/g,'$1$1').slice(0,13);if(n.length>=3&&!reservedName(n)&&!isRude(n))return n[0].toUpperCase()+n.slice(1).toLowerCase();}
 return base;
}
