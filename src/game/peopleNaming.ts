/** Given-name phonologies per people (peopleVersion 1). Each preset civ is one people with its own sound set for invented given names, built on the sound
 * inventory of its language stock (cultureNaming.ts NAMING_CULTURES, same ids as languages/phonology.ts STOCK_NAMES 0..6): every set keeps at least
 * `STOCK_SHARE` of the stock's onsets and nuclei, and adds the sounds, clusters and endings that make that people's names sound like kin of one family
 * (Skoldar: Norse/Germanic-like; Brythen: Brythonic; Rusvolt: Slavic; and so on). Names are invented, never real saints', prophets' or gods' names; the tests hold a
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
 // Europe
 skoldar:P('upland','kr gr br v h g sk st sv hr f r s bj k t','o a u au i e ei','- - l n r rn ld rd nd','- - - - gu ri va','ar ulf vald rik dis run gunn nar gar ir mund dur vi','r'),
 brythen:P('forest','w f d th n r p y c gw br m l','e y i a o ae','- - l r n dd','- - - - ar el','wen wyn ric yn el ra wyr an lis dyn na','r'),
 aureline:P('coast','l v s m n al il y k t r d p ph','a e ia ei o i','- - l s n r','- - - ra li ne','is os ia ea us on ene ios el ae','n'),
 rusvolt:P('forest','f p d n r y v z b m sl gr vl st bo zh k','e i a o y u','- - n r l v','- - - - ya mi','slav mir ov ek ka sha ana ena imir ya bor','v'),
 // Mediterranean and Near East
 sandrill:P('desert','h n sh m kh tz p k s r z b d','a e u o i','- - m t h r n','- - - ra ha na','at ek ur esh im ar ush ah et an','h'),
 tigrane:P('river','k t sh m n r l b z ish d g ar ur','a u i e o','- - n sh r m','- - - ta ni ra zu','ak ash ul im un ar ush ib en at','r'),
 // Africa
 nilemark:P('river','k t m n r b sh h kh w s ip ni mer','a e u i o','- - n r t m','- - - ka ne ta','ka ten nub mes sen ret hen ab ut em','n'),
 sahelan:P('desert','m n sh h b d k t s mb nd ng j','a e u o i aa','- - m n h t','- - - ba da ma','ou ata ani ako ima ba da uma ene ay','n'),
 // Asia
 hanrei:P('river','k t sh m n l b z h zh ch j w y d','a e i u ao ei ui ia','- - n ng n ng','- - - - ye lin','an en in ang eng ao ui ei lan ling','n'),
 vedara:P('coast','v l s m n r d k t j bh dh pr sh y h','a i u e o','- - n m sh r','- - - ra ya ta ni','nesh shan ndra lika mala rani dita vati sena kesh','y'),
 steppan:P('steppe','q kh gh t ch b d s j k m n','a ai u e o ei','- r n g l - z','- - - - ta ga','bek tai ud ach dar gul sar uk ur ay bai','r'),
 mekhari:P('island','p m n k t l r s h w ng','a i o u e ai au','- - - - n k','- - - ha la ni ma ka','a i o ani ele ua iki ana oa ulu','h'),
 // The Americas
 quillan:P('upland','kh h g tr k ch p t m n s w y ll r q','a u i o au','- - n y q s','- - - ra ma na','ay pa mi ri naq yuq cha ku sa wa','y'),
 kaaltun:P('forest','y w p n k ch tz b h m l t ts','e i a o u','- - l n k w','- - - ka ba la','tun kan ik nal chan ol ul al uk pal lam','h'),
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
 s=s.replace(/(.)\1\1+/g,'$1$1');
 return s[0].toUpperCase()+s.slice(1);
}

/** Names that belong to a real religion's gods, prophets or saints (whole name, or a god's name as the start of a longer one): never generated. */
const RESERVED=/^(odin|thor|loki|freya|zeus|osiris|anubis|marduk|inanna|shiva|vishnu|krishna|ganesh|allah|jesus|christ)|^(hera|isis|amun|horus|ptah|thoth|brahma|muhammad|mohammed|mohamed|yeshua|mary|maria|moses|musa|abraham|ibrahim|david|dawud|peter|paul|john|yohan|jacob|yaqub|isaac|ishaq|yusuf|joseph|gabriel|michael|miriam|aisha|fatima|hasan|husayn|ali|omar|umar|rama|buddha|baldr|tyr|frey|mithra|apollo|athena|lakshmi|durga|kali|hanuman|laozi|confucius)$/i;
export const reservedName=(n:string)=>RESERVED.test(n);
