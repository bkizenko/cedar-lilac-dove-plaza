/** Given-name phonologies per people (peopleVersion 1). Each preset civ is one people with its own sound set for invented given names, built on the sound
 * inventory of its language stock (cultureNaming.ts NAMING_CULTURES, same ids as languages/phonology.ts STOCK_NAMES 0..6): every set keeps at least
 * `STOCK_SHARE` of the stock's onsets and nuclei, and adds the sounds, clusters and endings that make that people's names sound like kin of one family
 * (every set is invented, none modelled on a real language or people). Names are invented, never real saints', prophets' or gods' names; the tests hold a
 * blocklist. No imports: pure data and one decoder, safe to load anywhere. Used only when a game carries a people record (new games with peopleVersion 1). */
export type PeoplePhonology={
 /** the language stock (inventory id) these names agree with */stock:string;
 onsets:string[];nuclei:string[];codas:string[];
 /** optional middle syllable between the first syllable and the ending */mids:string[];endings:string[];
 /** inserted when a vowel would meet a vowel */glide:string;
};
export const STOCK_SHARE=3;
const P=(stock:string,onsets:string,nuclei:string,codas:string,mids:string,endings:string,glide:string):PeoplePhonology=>({stock,onsets:onsets.split(' '),nuclei:nuclei.split(' '),codas:codas.split(' ').map(x=>x==='-'?'':x),mids:mids.split(' ').map(x=>x==='-'?'':x),endings:endings.split(' ').map(x=>x==='-'?'':x),glide});
export const PEOPLE_PHONOLOGY:Record<string,PeoplePhonology>={
 // Every set is invented: its own consonant leanings, middles and endings, made so each people's names read as kin of one family and none echoes a real language.
 skoldar:P('upland','kr gr br v h g d st dr th kh t','o a u au e i','- - k rn th l','- - - - ga ru','orn eld ath ur ek ond ruk ith eg ora','r'),
 brythen:P('forest','w f d th n r p y sy ae v m l','e y i a o ae','- - l r w','- - - - ne ly','wyl lis ra yn el ith lye ine ane eth','r'),
 aureline:P('coast','l v h ny s w il al y m dr sel','a e ei ia o i ae','- - l s n','- - - ra li ne','ael el ae ine ys ua ire en ith or','n'),
 rusvolt:P('forest','f p d n r th y w v z br gr st m','e i a o y u','- - n r l','- - - - se lo','ume ast ine oth ele ur ake ond','v'),
 sandrill:P('desert','h n sh m th p k s r d b ar','a e u o i','- - m t h r','- - - - ra mo','ath eln ume iss oth arn ade ust ime ule','h'),
 tigrane:P('river','k t sh m n r l b z d v g','a u i e o','- - n sh r m','- - - - li vo','ane ire ulo eth ash avi ume ord ek ine','r'),
 nilemark:P('river','k t m n r b sh l z v s h','a e u i o','- - n r t m','- - - - ro la','ren avo ith ule ast eme ona ik ur ane','n'),
 sahelan:P('desert','m n sh h th d k t s p ar j','a e u o i','- - m n h t','- - - - ba mu','ola uma ene ali ode ain eru ime ask uro','n'),
 hanrei:P('river','k t sh m n l b z h r v d s','a e i u ei ia','- - n r l','- - - - ve ro','ine ael ume ira eth ond ale ori ash uen','n'),
 vedara:P('coast','v l s m n r d y h il al k t sh','a i u e o ia','- - n m sh r','- - - ra se vo','ethe ilda ura ense isa ame ove ine','y'),
 steppan:P('steppe','q kh gh t ch b d s j k m n','a ai u e o ei','- r n g l z','- - - - da ku','ud ach gai ark ant ugh az ose','r'),
 mekhari:P('island','p m n k t l r s h w f','a i o u e ai au ou','- - - - n k','- - - ha la ni mo','a o ene ila ume oru ika ale ou','h'),
 quillan:P('upland','kr gr tr th br v h g kh m n l s','a u o i au e','- - n y s','- - - ra ma na','ova ume ith ere ula ast ino ade eld ire','y'),
 kaaltun:P('forest','y w p n k th d f r m l t b','e i a o u y','- - l n k w','- - - ka ba la','ond ael ule irk ena ose ave ith ume','h'),
};
const V=/[aeiouy]/;
/** Radix size of one phonology's name space. */
export const phonologySpace=(p:PeoplePhonology)=>p.onsets.length*p.nuclei.length*p.codas.length*p.mids.length*p.endings.length;
/** Decode an index into a name: onset+nucleus+coda, optional middle, ending; consonant clusters at the joins are trimmed and vowel hiatus is bridged with the glide. */
export function decodePhonology(p:PeoplePhonology,index:number):string{
 let n=index;const take=(len:number)=>{const d=n%len;n=Math.floor(n/len);return d;};
 const o=p.onsets[take(p.onsets.length)],v=p.nuclei[take(p.nuclei.length)],coda0=p.codas[take(p.codas.length)],mid=p.mids[take(p.mids.length)],end=p.endings[take(p.endings.length)];
 const join=(a:string,b:string)=>{if(!a||!b)return a+b;const x=a[a.length-1],y=b[0];return V.test(x)&&V.test(y)?a+p.glide+b:a+b;};
 const next=mid||end;
 const coda=coda0&&!V.test(next[0]??'a')?'':coda0;
 let s=join(join(o+v+coda,mid),end);
 for(let i=2;i<s.length;i++)if(s[i]===s[i-1]&&s[i]===s[i-2]){s=s.replace(/(.)\1\1+/g,'$1$1');break;} // a run of three or more letters shrinks to two; scanning first skips the regex for nearly every name
 return s[0].toUpperCase()+s.slice(1);
}

/** Names that belong to a real religion's gods, prophets or saints (whole name, or a god's name as the start of a longer one): never generated. */
const RESERVED=/^(odin|thor|loki|freya|zeus|osiris|anubis|marduk|inanna|shiva|vishnu|krishna|ganesh|allah|jesus|christ)|^(hera|isis|amun|horus|ptah|thoth|brahma|muhammad|mohammed|mohamed|yeshua|mary|maria|moses|musa|abraham|ibrahim|david|dawud|peter|paul|john|yohan|jacob|yaqub|isaac|ishaq|yusuf|joseph|gabriel|michael|miriam|aisha|fatima|hasan|husayn|ali|omar|umar|rama|buddha|baldr|tyr|frey|mithra|apollo|athena|lakshmi|durga|kali|hanuman|laozi|confucius)$/i;
export const reservedName=(n:string)=>RESERVED.test(n);
