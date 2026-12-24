/** What a made-up name must never be: rude, silly, a real modern city, or hard to say. Pure data and tests on strings. */
import {reservedName} from '../peopleNaming';

/** Well-known modern cities and countries (letters only, lower case). A made name equal to one of these is thrown away. */
const REAL=new Set(('abidjan accra adana adelaide aden agra ahvaz aleppo algiers almaty amman amsterdam ankara antwerp asmara astana asuncion athens atlanta auckland austin baghdad baku bali baltimore bamako bandung bangalore bangkok bangui banjul barcelona bari basel basra beijing beirut belem belfast belgrade benghazi bergen berlin bern bilbao birmingham bishkek bissau bogota bologna bombay bonn bordeaux boston brasilia bremen brisbane bristol brno brussels bucharest budapest bursa busan cairo calgary cali canberra caracas cardiff chengdu chennai chicago cologne colombo conakry copenhagen cordoba cork dakar dallas damascus danang dalian delhi denver detroit dhaka dili djibouti dodoma doha douala dresden dubai dublin durban dushanbe edinburgh essen faro fez florence frankfurt freetown fukuoka gaborone galway gaza gdansk geneva genoa ghent giza glasgow goa gothenburg granada graz guangzhou hague haifa hamburg hanoi harare harbin havana helsinki herat hobart homs houston hyderabad ibadan incheon indore irbid isfahan islamabad istanbul izmir jaipur jakarta jeddah jerusalem jinan juba kabul kaduna kampala kano kanpur karachi kathmandu katowice kaunas kazan khartoum kiel kiev kigali kingston kinshasa kobe kochi kolkata konya kosice krakow kumasi kuwait kyiv kyoto lagos lahore lapaz leeds leipzig leon liege lille lima linz lisbon liverpool lodz lome london luanda lublin lucknow lusaka luxor lviv lyon macau madras madrid malabo malaga male malmo managua manama manaus manchester mandalay manila maputo marrakesh marseille maseru mashhad mecca medan medina melbourne memphis merida miami milan minsk mombasa monaco monrovia monterrey montreal moroni moscow mosul multan mumbai munich muscat nagoya nairobi nantes naples nashville nassau niamey nice nicosia nis nizwa odessa omsk oran orlando osaka oslo ottawa oxford palermo panama paris perm perth petra phoenix pisa porto prague pretoria pune quebec quito rabat rangoon recife reims rennes riga rimini rio riyadh rome rosario rostov rotterdam saigon salem salta samara samarkand sanaa santiago santos sarajevo seattle seoul seville shanghai sharjah shenzhen shiraz siena singapore skopje sofia split stockholm strasbourg stuttgart surat suva suzhou sydney tabriz taipei tallinn tampa tampere tangier tashkent tbilisi tehran telaviv thimphu tianjin tirana tokyo toronto toulouse tripoli trieste tromso trondheim tunis turin turku ulsan utrecht valencia valletta varanasi varna venice verona vienna vientiane vilnius wagadugu warsaw wellington winnipeg wuhan xian yaounde yangon yerevan york zagreb zurich '+
 'albania algeria andorra angola armenia austria bahrain belarus belgium benin bhutan bolivia bosnia botswana brazil brunei bulgaria burundi cambodia cameroon canada chad chile china comoros congo croatia cuba cyprus denmark ecuador egypt eritrea estonia ethiopia fiji finland france gabon gambia georgia germany ghana greece guinea guyana haiti honduras hungary iceland india indonesia iran iraq ireland israel italy jamaica japan jordan kenya kiribati korea kosovo laos latvia lebanon lesotho liberia libya lithuania malawi malaysia maldives mali malta mexico moldova mongolia morocco myanmar namibia nauru nepal niger nigeria norway oman pakistan palau peru poland qatar romania russia rwanda samoa senegal serbia somalia spain sudan suriname sweden syria taiwan thailand togo tonga tunisia turkey tuvalu uganda ukraine uruguay vanuatu vietnam wales yemen zambia zimbabwe').split(' '));

/** Rude, bodily, drug, insult and joke words. Matched anywhere in the letters of the name, spaces ignored. */
const RUDE=/anal|anus|arse|bitch|boob|bong|bum|butt|cock|coon|crap|cum|cunt|dago|damn|dick|dildo|dong|drug|dung|dyke|fag|fart|fat|feces|fuck|fuk|gook|homo|horny|hoe|hore|hitler|idiot|incel|jap|jizz|kike|kkk|kinky|kunt|lesb|loser|meth|moron|muff|nazi|negr|nig|nude|orgy|panty|penis|perv|piss|poo|porn|prick|pube|puke|puss|queer|rape|rectum|retard|satan|scum|semen|sex|shat|shit|shag|slag|slave|slut|smeg|snot|sperm|spic|stupid|suck|suk|tard|teat|testi|thot|tit|toilet|tranny|turd|twat|ugly|urin|uterus|vag|vomit|vulv|wank|weed|whor|wog/;
/** Common English words that would read as a joke on a map (whole name, or one word of it). */
const SILLY=new Set('bad bath bed beef beer bell bone boring bran burger cake cheese dead die died dies dire dog dolt doom drone duke dull dumb evil fail fake fan fish foul fun goat goblin gore grin ham hat hell hen hire hog hole hop horn hot hut ill iron joke junk kid kill lame lard late leg liar lid like lime lip loan lone loon lose lost lunatic lure mad male man mate mean meat menu mice mine moan mole moo moose mop mud mule mum mute nail nan nap nerd none nope nose noun nun nut odd oven pan pants pate pee pet phone pie pig pill pine pity poor pope pork pot rat rent rot rude rum rune sad sale salon same shame shark sheep ship shoe shore sire sin sit slim slime smell sock sold sole sore soup spam stink taco tail talon tax tent these thin tin tire tired toad toe torture toy trash tune tuna turnip user vile vine vole vote war wart weird wine woe wolf womb wore worm yam yawn zit nazgul mordor gondor rohan sauron narnia winterfell'.split(' '));

const flat=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[^a-z]/g,'');
export const isRude=(name:string)=>RUDE.test(flat(name));
export const isRealPlace=(name:string)=>REAL.has(flat(name))||name.toLowerCase().split(/[^a-z]+/).some(w=>w.length>4&&REAL.has(w));
const DIGRAPH=/sh|ch|th|kh|gh|ph|dh/g;
/** Two to four syllables, no pile of consonants, no run of vowels, short enough for a map label. */
export function sayable(name:string,maxLetters=13):boolean{
 const words=name.toLowerCase().split(' ');if(words.length>2||flat(name).length>maxLetters)return false;
 let syllables=0;
 for(const w of words){
  if(!/^[a-z]{2,}$/.test(w))return false;
  const x=w.replace(DIGRAPH,'q');
  if(/([a-z])\1\1/.test(w)||/[aeiou]{3}/.test(x)||/[^aeiouy]{3}/.test(x))return false;
  if(/([a-z]{2,})\1/.test(w))return false; // Hisethethe
  if(/^([^aeiouy])\1/.test(x)||/^[^aeiouy]{2}/.test(x)&&!/^([bdfgkptqvs][rl]|s[ptkmnlw]|[dtk]w)/.test(x))return false;
  if(/[^aeiouy]{2}$/.test(x)&&!/([rln][a-z]|s[tk]|([a-z])\2)$/.test(x))return false;
  if(/(sh|ch|th|kh|gh|ph|dh){2}/.test(w)||/[jqvw]$/.test(w)||/uu|ii|aa|yy|iy|yi|uw|wu/.test(w))return false;
  syllables+=(w.match(/[aeiouy]+/g)??[]).length;
 }
 return syllables>=2&&syllables<=5;
}
/** A name the game may invent. */
export function goodName(name:string,maxLetters=13):boolean{
 return flat(name).length>=4&&sayable(name,maxLetters)&&!isRude(name)&&!isRealPlace(name)&&!reservedName(name.replace(/ /g,''))&&!name.toLowerCase().split(' ').some(w=>SILLY.has(w));
}
/** Letters that differ between two names; under two they are too easily mixed up on one map. */
export function tooAlike(a:string,b:string):boolean{
 const x=flat(a),y=flat(b);if(x===y)return true;if(Math.abs(x.length-y.length)>1)return false;
 let i=0,j=x.length-1,k=y.length-1;while(i<x.length&&i<y.length&&x[i]===y[i])i++;while(j>=i&&k>=i&&x[j]===y[k]){j--;k--;}
 return j-i<=0&&k-i<=0;
}
