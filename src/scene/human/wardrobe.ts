/** WHO WEARS WHAT (people v3): turns real facts (the garment a person owns and its state, armour, helmet, work, age, season, people, age of history) into the
 *  names of pieces and their colours. Nothing is invented: no armour, fine cloth or weapon is shown that the person does not have.
 *  Finds and pictures behind the cuts: docs/PEOPLE_SOURCES.md. Pure data. */
import {hashSeed,seededRandom} from '../buildingParts';
import {dressFor,type Culture,type Season} from '../cultureGrammar';
import {earthy,paletteFor,shade} from '../peopleKit';
import {eyeColourOf,fibreOf,warmthOf,type Cut,type Individual,type PeopleLook,type Role} from '../peopleLook';
import type {BodyClass,RigGear} from '../characterRig';
import {mix} from '../unitAppearance';
import {BUILD,type Build} from './skeleton';
import {FACES,MEN_FACES} from './body';
import {SLOT,type Q} from './mesh';

export type Sex='man'|'woman';
/** Stable by id until the simulation keeps the sex of a person (`Unit.sex`). */
export const sexOf=(u:{id:number;sex?:string}):Sex=>u.sex==='f'||u.sex==='female'||u.sex==='woman'?'woman':u.sex==='m'||u.sex==='male'||u.sex==='man'?'man':hashSeed(u.id,'sex')%2?'woman':'man';
export type DressInput={id:number;type:string;cls:BodyClass;sex:Sex;role:Role;look:PeopleLook;ind:Individual;culture:Culture;gear:RigGear;season:Season;/** 0 Stone, 1 Bronze, 2 Iron, 3 Classical, 4 Medieval, 5 Renaissance, 6 Industrial... */age:number;teamColor:string;uniform?:string;rich?:number};
export type Outfit={/** by detail: the far person needs fewer pieces */pieces:readonly (readonly string[])[];tints:Uint8Array;build:Build;female:number;/** what the head carries leaves no room for a load pad */hat:boolean};
const HAIR:Record<string,[string,string]>={crop:['crop','nape'],bob:['bob','bob'],long:['nape','long'],topknot:['topknot','topknot'],braids:['plait','braids'],bun:['bun','bun'],shaved:['shaved','crop'],crest:['crest','nape'],locks:['locks','locks'],sideplait:['plait','crownBraid'],curls:['curls','curls'],wrapped:['crop','bun']};
const COVERS=new Set(['turban','headcloth','feltcap','furcap','flapcap','cone','hood','kerchief','veilwrap','coif','flatcap','tricorn','tophat','hardhat','widebrim']);
/** Things that hide the crown but let the back of the hair show. */
const under=(hair:string,woman:boolean)=>hair==='long'||hair==='braids'||hair==='plait'||hair==='locks'?hair:woman?'bun':'crop';
const hex=(c:Uint8Array,i:number,h:string,a=255)=>{const n=parseInt(h.slice(1,7),16);c[i*4]=n>>16;c[i*4+1]=n>>8&255;c[i*4+2]=n&255;c[i*4+3]=a;};
const MOTIF=(k:string)=>hashSeed(k,'motif')%10;
const MARK:Record<string,number>={eyeBand:1,cheekDots:2,browStripe:3,foreheadDot:4,tickRows:5,spiralBrow:6};

type Wear={trunk:string[];/** where bare arms begin */arms:'arms'|'forearms'|'wrists'|null;lower:string[];/** where bare legs begin */legs:'legs'|'shins'|'calves'|null};
/** The society's cut on a man or a woman. */
function cutPieces(c:Cut,woman:boolean,child:boolean,loose:boolean,plain:boolean):Wear{
 const w:Wear={trunk:[],arms:'arms',lower:[],legs:'legs'},sleeve=(s:Cut['sleeve'],k='')=>{if(s==='none')return;w.trunk.push(s==='short'?'sleeve:short':s==='wide'?'sleeve:wide':k||'sleeve:long');w.arms=s==='short'?'forearms':null;};
 switch(c.torso){
  case 'tunic':w.trunk.push(woman?(c.hem<.25?'gown':'tunic:long'):child?'tunic:plain':c.hem<.2?'tunic:long':c.hem<.27?'tunic:knee':'tunic:short');if(woman&&!plain&&c.hem<.25)w.trunk.push('bodice');sleeve(c.sleeve);break;
  case 'robe':w.trunk.push(child?'tunic:knee':'robe');sleeve(c.sleeve);break;
  case 'deel':w.trunk.push(child?'tunic:knee':'coat');sleeve(c.sleeve,'sleeve:coat');break;
  case 'poncho':w.trunk.push(woman?'shift':'shirt','mantle:poncho','sleeve:shirt');w.arms=null;break;
  case 'vest':w.trunk.push('trunk','vest');if(woman)w.trunk.push('chestwrap');break;
  case 'wrapchest':w.trunk.push('trunk','chestwrap');if(!woman)w.trunk[1]='drape';break;
  case 'drape':w.trunk.push(woman?'trunk':'trunk',woman?'chestwrap':'drape');if(woman)w.trunk.push('drape2');break;
  default:w.trunk.push('trunk');if(woman)w.trunk.push('chestwrap');
 }
 const full=w.trunk[0]!=='trunk';
 switch(c.lower){
  case 'kilt':if(!full)w.lower.push(woman?'skirt:mid':'kilt');break;case 'skirt':if(!full)w.lower.push('skirt');break;
  case 'trousers':w.lower.push(loose?'trousers:loose':'trousers');w.legs='calves';break;case 'leggings':w.lower.push('leggings');w.legs='calves';break;
  case 'dhoti':w.lower.push(woman?'skirt':'dhoti');w.legs=woman?'legs':'shins';break;case 'wrapped':w.lower.push('skirt:mid');break;
  default:if(!full)w.lower.push(woman?'skirt:mid':'loincloth');}
 if(woman&&full&&(w.trunk[0]==='shift'||w.trunk[0]==='gown'||w.trunk[0]==='tunic:long'||w.trunk[0]==='robe')){w.lower=[];w.legs='shins';}
 else if(full&&w.legs==='legs')w.legs=c.hem<.2?'shins':'legs';
 if(w.trunk[0]==='shirt'&&!w.lower.length){w.lower=['kilt'];w.legs='legs';}
 if(full&&(w.trunk[0]==='robe'||w.trunk[0]==='coat')){w.lower=[];w.legs='shins';}
 return w;
}
/** Dress of the later ages, over the same body; the people keep their colours and bands. */
function laterWear(age:number,woman:boolean,role:Role,cold:boolean,rich:number,n:number):{w:Wear;hat:string;shoes:string;mantle?:string;belt:string|null}{
 if(age===4)return woman?{w:{trunk:['gown',n%2?'sleeve:long':'sleeve:shirt',...(rich?['bodice']:[])],arms:null,lower:[],legs:'shins'},hat:n%3?'coif':'headcloth',shoes:'shoe',mantle:cold?'capelet':undefined,belt:'cord'}
  :{w:{trunk:[rich?'tunic:knee':'tunic:short','sleeve:long'],arms:null,lower:['hose'],legs:null},hat:cold||n%3===0?'hood':n%3===1?'coif':'widebrim',shoes:'shoe',mantle:rich&&cold?'cape':undefined,belt:'wide'};
 if(age===5)return woman?{w:{trunk:['shift','bodice','sleeve:shirt'],arms:null,lower:['skirt:full'],legs:'calves'},hat:n%2?'coif':'kerchief',shoes:'shoe',mantle:cold?'shawl':undefined,belt:null}
  :{w:{trunk:['shirt','sleeve:shirt',rich||cold?'coat:open':'vest'],arms:null,lower:['breeches','leggings'],legs:null},hat:rich?'tricorn':n%2?'widebrim':'flatcap',shoes:'shoe',belt:null};
 if(age>=10)return{w:{trunk:[woman&&n%3?'tunic:knee':'tunic:short',cold||n%2?'sleeve:shirt':'sleeve:short'],arms:cold||n%2?null:'forearms',lower:['leggings'],legs:null},hat:cold&&n%3===0?'hood':'none',shoes:'boot',mantle:rich||cold&&n%2?'capelet':undefined,belt:'wide'};
 if(age===9)return{w:{trunk:['shirt',cold?'sleeve:shirt':'sleeve:short',...(cold||rich>1?['coat:open']:[])],arms:cold?null:'forearms',lower:['trousers'],legs:woman&&n%3===0?'calves':null},hat:cold&&n%4===0?'feltcap':'none',shoes:'shoe',belt:n%2?'cord':null};
 if(age>=7&&woman)return{w:{trunk:n%3===0?['shirt','sleeve:shirt']:['tunic:knee',cold?'sleeve:shirt':'sleeve:short',...(cold?['coat:open']:[])],arms:cold||n%3===0?null:'forearms',lower:n%3===0?['trousers']:[],legs:n%3===0?'calves':'shins'},hat:n%4===0?'kerchief':'none',shoes:'shoe',belt:n%3===0?null:'cord'};
 return woman?{w:{trunk:['shirt',cold?'coat:open':'bodice','sleeve:shirt'],arms:null,lower:['skirt:full'],legs:'calves'},hat:n%3===0?'kerchief':'none',shoes:'shoe',mantle:cold&&n%2?'shawl':undefined,belt:null}
  :{w:{trunk:['shirt','sleeve:shirt',cold||rich?'coat:open':'vest'],arms:null,lower:['trousers'],legs:null},hat:role==='smith'?'none':age>=8&&n%4===0?'hardhat':rich?age>=7?'widebrim':'tophat':age>=7&&n%3===0?'none':'flatcap',shoes:'boot',belt:null};
}
const ARMOUR:Record<string,string>={paddedTorso:'padded',hideCuirass:'hide',scaleCuirass:'scale',lamellar:'lamellar',mail:'mail',plate:'plate',vest:'vest',shell:'shell'};
export function dress(i:DressInput):Outfit{
 const {look,ind,cls,role,gear}=i,woman=i.sex==='woman',child=cls==='child',r=seededRandom(hashSeed(i.id,'dress')),n=Math.floor(r()*12),g=gear.garment&&gear.garment.condition>0?gear.garment:undefined,item=g?.item,warmth=item?warmthOf(item):'light',fibre=item?fibreOf(look,item):null,seasonCold=i.season==='winter'||i.season==='autumn',cold=warmth==='cold'||(warmth==='mild'&&i.season==='winter');
 const rich=role==='ruler'||gear.fine?2:role==='merchant'||role==='priest'?1:i.rich??0,plain=i.age<1&&!rich,later=i.age>=4&&!!g&&!child;
 // whoever fights is girded for it, man or woman
 const fighter=role==='soldier'||i.type==='archer'||i.type==='ranger'||i.type==='warden';
 const P:string[]=[];let w:Wear,shoes:string=cold?look.foot.cold:look.foot.warm,belt:string|null,mantle:string|undefined,hat:string=cold?look.head.cold:look.head.light;
 const cut:Cut={...look.cuts[warmth]};
 if(role==='smith'){cut.sleeve='none';cut.mantle='none';}if((role==='farmer'||role==='worker')&&cut.sleeve==='wide')cut.sleeve='long';if((role==='farmer'||role==='worker')&&warmth!=='cold'&&cut.sleeve==='long'&&n%3)cut.sleeve='short';
 if(fighter&&(cut.torso==='robe'||cut.torso==='deel'&&warmth!=='cold')){cut.torso='tunic';cut.hem=.26;if(cut.sleeve==='wide')cut.sleeve='short';if(cut.lower==='skirt')cut.lower='trousers';}
 if(role==='priest'){cut.torso='robe';cut.sleeve='wide';}
 belt=cut.belt==='none'?null:cut.belt;mantle=cut.mantle==='none'||cut.mantle==='hood'?undefined:cut.mantle;
 if(!g){w={trunk:['trunk',...(woman?['chestwrap']:[])],arms:'arms',lower:[woman?'skirt:hide':'loincloth:hide'],legs:'legs'};belt=null;mantle=undefined;shoes='bare';hat='none';}
 else if(item==='skinClothes'||(item==='leatherClothes'&&i.age<2)){ // hides, sewn
  w={trunk:[woman?'hide:dress':'hide:shirt',...(item==='leatherClothes'||seasonCold?['sleeve:hide']:[])],arms:item==='leatherClothes'||seasonCold?null:'arms',lower:woman?[]:['leggings'],legs:woman?'legs':'calves'};if(woman&&seasonCold){w.lower=['leggings'];w.legs='calves';}
  if(!seasonCold&&n%3===0&&!woman){w={trunk:['trunk','hide:drape'],arms:'arms',lower:['skirt:hide'],legs:'legs'};}mantle=seasonCold&&n%2?'fur':undefined;belt='cord';if(shoes==='sandal'||shoes==='clog')shoes='moccasin';}
 else if(item==='hideCoat'){w={trunk:['fur:coat','sleeve:fur'],arms:null,lower:[i.age<2?'leggings':'trousers'],legs:'calves'};mantle=undefined;belt='wide';shoes=shoes==='tallboot'?'tallboot':'boot';}
 else if(later){const l=laterWear(i.age,woman&&!fighter,role,cold,rich,n);w=l.w;hat=l.hat;shoes=cold&&l.shoes==='shoe'?'boot':l.shoes;belt=l.belt;mantle=l.mantle;}
 else w=cutPieces(cut,woman&&!fighter,child,hashSeed(look.id,'cut')%3===0||look.body.waist>1,plain);
 if(!later){if(role!=='ruler'&&mantle&&!cold&&!seasonCold&&mantle!=='feather')mantle=undefined;if(role==='ruler')mantle=mantle&&mantle!=='shawl'?mantle:i.age<1?'fur':'cape';if(role==='ruler'||role==='priest')hat=look.head.rank;else if(role==='farmer'&&!cold)hat=look.head.light==='none'?(woman?'kerchief':'widebrim'):look.head.light;else if(role==='smith')hat='none';else if(g&&cut.mantle==='hood'&&cold)hat='hood';else if(!cold&&hat!=='none'&&n%3===0)hat='none';else if(hat==='none'&&woman&&g&&i.age>0&&n%4===1)hat='kerchief';}
 if(child){mantle=cold?mantle&&'shawl':undefined;if(!cold)hat='none';if(belt==='wide')belt='cord';if(!cold&&shoes!=='boot')shoes='bare';}
 if(i.age<1&&hat==='circlet')hat='plume';
 // armour takes the place of the trunk cloth
 const a=gear.armor&&gear.armor.condition>0?ARMOUR[gear.armor.kind as string]:undefined;
 if(a){const id=a==='padded'?look.armor.padded:a;w={trunk:['neck2','armour:'+id,...(w.arms===null||w.arms==='forearms'?[w.trunk.find(t=>t.startsWith('sleeve:'))??'sleeve:short']:[])],arms:w.arms,lower:[...(w.lower.length?w.lower:[]),...(w.lower.some(l=>l.startsWith('trousers')||l==='hose'||l==='leggings')?[]:['kilt'])],legs:w.legs};belt=null;if(mantle!=='cape'&&mantle!=='fur')mantle=undefined;}
 const helm:string|null=gear.armor?.kind==='plate'&&i.type==='cavalry'&&i.age<5?'great':gear.armor?.kind==='vest'?'field':gear.armor?.kind==='helmet'?'kettle':gear.armor?.kind==='shell'?'visor':!gear.helmet&&(gear.armor?.kind==='mail'||gear.armor?.kind==='scaleCuirass'||gear.armor?.kind==='plate')?(i.age>=3?'nasal':'crested'):gear.helmet&&gear.helmet.condition>0?gear.helmet.kind==='leatherCap'?'leather':i.age>=4?(i.age>=5?'kettle':look.helm==='rounded'||look.helm==='feltcap'?'nasal':look.helm):look.helm==='feltcap'?'rounded':look.helm:null;if(helm)hat='none';
 // assemble
 const fr=hashSeed(i.id,'face'),face=woman||child?MEN_FACES+fr%(FACES.length-MEN_FACES):fr%MEN_FACES,hs=HAIR[ind.hair]??HAIR.crop;let hair:string=hs[woman?1:0];if(!woman&&!child&&ind.age>.62&&n%4===0)hair='bald';if(child&&hair==='bald')hair='crop';const covered=!!helm||COVERS.has(hat);
 const head=['head'+face];if(helm==='great'||helm==='visor'){/* nothing shows */}else if(!covered)head.push('hair:'+hair);else{const h=under(hair,woman);if(!(hat==='headcloth'||hat==='veilwrap'||hat==='hood'||hat==='flapcap'||hat==='coif'))head.push('hair:'+h);}
 const beard=woman||child?null:({none:null,stubble:'stubble',short:'short',full:'full',braided:'long',moustache:'moustache'} as Record<string,string|null>)[ind.beard];if(beard&&hat!=='veilwrap'&&helm!=='great'&&helm!=='visor')head.push('beard:'+beard);
 if(helm)head.push('helm:'+helm);else if(hat!=='none')head.push('on:'+hat);
 if(woman&&w.trunk[0]==='trunk'&&!w.trunk.includes('chestwrap'))w.trunk.push('chestwrap');const bare=w.trunk[0]==='trunk';const body=[...(bare?[]:['neck']),...w.trunk.filter(t=>t!=='neck2'),...w.lower,...(w.arms?[w.arms]:[]),'hands'];
 let legs:string|null=w.legs;if(shoes==='tallboot'||shoes==='wraps')legs=legs==='calves'?null:legs;else if(shoes==='boot'&&legs==='calves')legs=null;if(legs)body.push(legs);
 P.push(...body,...head,shoes==='bare'?'feet':'shoes:'+shoes);if(belt&&!bare)P.push('belt:'+belt);else if(belt&&bare&&w.lower.length)P.push('belt:'+(belt==='wide'?'wide':'cord'));if(mantle&&mantle!=='poncho'&&!P.includes('mantle:poncho'))P.push('mantle:'+mantle);
 if(i.type==='archer'||i.type==='ranger')P.push('quiver');
 if(role==='smith')P.push('apron:bib');else if(woman&&g&&!a&&i.age>0&&(role==='farmer'||role==='worker')&&n%3===0&&!bare)P.push('apron');
 const near=[...P];if(!child&&g)for(const j of ind.jewel){const k:string=j==='earspool'?'earring':j;if(k!=='browband'&&!(a&&(k==='collar'||k==='beads'||k==='amulet'||k==='shells'||k==='brooch'))&&(rich||i.age>0||k==='beads'||k==='shells'||k==='amulet'||k==='anklet'))near.push('jewel:'+k);}
 if(role==='ruler'&&!near.some(p=>p==='jewel:torc'||p==='jewel:collar'))near.push(i.age<1?'jewel:shells':'jewel:torc');
 const mid=near.filter(p=>!p.startsWith('jewel:')||p==='jewel:collar'||p==='jewel:torc').map(p=>/^head\d$/.test(p)?(woman||child?'head5':'head0'):p),far=mid.filter(p=>!p.startsWith('jewel:')&&!p.startsWith('belt:')&&!p.startsWith('beard:stubble')&&p!=='hands').map(p=>p.startsWith('hair:')?(['hair:long','hair:bun','hair:shaved','hair:bald'].includes(p)?p:p==='hair:braids'||p==='hair:plait'||p==='hair:locks'?'hair:long':p==='hair:topknot'?'hair:bun':'hair:crop'):p);
 // colours
 const dyed=dressFor(i.culture,i.season,item),pal=paletteFor(look,ind,cls,fibre,look.dyes.cloth[0]||dyed.body,dyed.trim||look.dyes.trim,role);
 if(gear.fine){pal.cloth=gear.fine;pal.trim=mix(gear.fine,'#e8d8a8',.55);pal.sleeve=mix(gear.fine,pal.under,.25);}
 if(i.uniform){pal.cloth=i.uniform;pal.cloth2=mix(i.uniform,'#000000',.25);pal.trim=mix(i.uniform,'#ffffff',.35);pal.under=mix(i.uniform,'#efe6d0',.55);}
 const soldier=role==='soldier'||i.type==='archer'||role==='ruler',team=i.uniform??earthy(i.teamColor,.62,1,.2,.62);
 // grey hair is cool, undyed linen is warm: head and headcloth must not run together
 if(cls==='elder'||ind.age>.62)pal.hair=mix(pal.hair,'#8f9298',.55);pal.under=mix(pal.under,'#f3e7c6',.45);const gap=(a:string,b:string)=>[1,3,5].reduce((n,k)=>n+Math.abs(parseInt(a.slice(k,k+2),16)-parseInt(b.slice(k,k+2),16)),0);if(gap(pal.cloth2,pal.hair)<150||gap(pal.cloth2,'#c9c4b8')<110)pal.cloth2=mix(pal.cloth2,gap(look.dyes.accent,pal.cloth)>90?look.dyes.accent:look.dyes.trim,.62);pal.apron=role==='smith'?pal.leather:n%2?'#d8c69c':mix(pal.leather,'#b98f5e',.35);if(gap(pal.apron,pal.cloth)<120)pal.apron=mix(pal.cloth,'#2f261d',.55);
 if(fighter&&!i.uniform&&!gear.fine)pal.cloth=mix(team,pal.cloth,.32);
 // whose person this is: the sash or cord, a soldier's mantle and crest
 const accent=i.uniform?mix(team,'#ffffff',.2):mix(team,pal.accent,soldier?.0:.35),t=new Uint8Array(17*4),lift=(h:string,k:number)=>shade(h,k);
 if(!g)pal.cloth=mix(pal.leather,pal.skin,.2);
 if(plain){pal.trim=mix(pal.cloth,pal.leather,.35);}
 hex(t,SLOT.skin,pal.skin,Math.round(Math.min(1,ind.dirt*4+(role==='farmer'||role==='smith'?.3:role==='worker'?.2:0)+(g?1-g.condition:.4)*.5)*255));hex(t,SLOT.hair,pal.hair);hex(t,SLOT.cloth,pal.cloth,woman?230:140);hex(t,SLOT.cloth2,soldier&&!i.uniform?mix(team,pal.cloth2,.3):pal.cloth2);hex(t,SLOT.under,pal.under);hex(t,SLOT.trim,pal.trim,MOTIF(look.id));hex(t,SLOT.accent,accent);hex(t,SLOT.leather,pal.leather);
 hex(t,SLOT.metal,i.age>=4?'#a9abae':i.age>=2&&!rich?'#8f8c86':'#b98a45',a==='hide'||a==='padded'?0:255);hex(t,SLOT.fur,pal.fur);hex(t,SLOT.legs,item==='skinClothes'?lift(pal.leather,1.1):pal.legs);hex(t,SLOT.sleeve,pal.sleeve);hex(t,SLOT.wood,'#c9a85a');hex(t,SLOT.apron,pal.apron);hex(t,SLOT.eye,eyeColourOf(look,ind));hex(t,SLOT.flag,team);
 hex(t,16,pal.paint,!child&&ind.mark?MARK[ind.mark.pattern]??0:0);
 const b0=child?BUILD.child:cls==='elder'?(woman?BUILD.oldWoman:BUILD.oldMan):woman?BUILD.woman:BUILD.man,L=look.body,k=ind.build,girth=1+(rich?.08*r():0)-(cls==='elder'?.02:0);
 const build:Build={...b0,shoulder:b0.shoulder*(.5+.5*L.shoulder)*(cls==='soldier'?1.03:1),chest:b0.chest*(.5+.5*L.chest)*k*girth,waist:b0.waist*(.5+.5*L.waist)*k*girth*girth,hip:b0.hip*(.6+.4*L.hip),limb:b0.limb*(.5+.5*L.limb)*(.5+.5*k),torso:b0.torso*(1+L.torso*.6),leg:b0.leg*(1-L.torso*.5),head:b0.head*(.6+.4*L.head),stoop:b0.stoop*(.7+.6*r())};
 return {pieces:[near,near.filter(p=>!p.startsWith('jewel:')||p==='jewel:collar'||p==='jewel:torc'),mid,far],tints:t,build,female:woman?1:child?.1:0,hat:covered||hat!=='none'};
}
export type {Q};
