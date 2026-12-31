/** EVERY PIECE A PERSON CAN BE MADE OF (people v3), by name. A piece is built once for each level of detail and shared by everybody who wears it. */
import {PAT,SLOT,type Surface} from './mesh';
import * as B from './body';
import * as C from './clothes';
import {PROPS} from './props';
import {armour,helmet,jewel,quiver} from './armour';
import {load,loadFromKey} from './loads';

const S=SLOT,T=PAT;
export const PIECES:Record<string,(s:Surface)=>void>={
 // the body, in parts, so that nothing hidden is drawn
 trunk:s=>B.trunk(s),neck:s=>B.neck(s),arms:s=>B.arms(s),forearms:s=>B.arms(s,1.22),wrists:s=>B.arms(s,.99),legs:s=>B.legs(s),shins:s=>B.legs(s,.6),calves:s=>B.legs(s,.34),hands:s=>B.hands(s),feet:s=>B.bareFeet(s),
 ...Object.fromEntries(B.FACES.map((f,i)=>['head'+i,(s:Surface)=>B.head(s,f)])),
 ...Object.fromEntries(B.HAIRS.map(h=>['hair:'+h,(s:Surface)=>B.hairDo(s,h)])),
 ...Object.fromEntries((['stubble','short','full','long','moustache'] as const).map(h=>['beard:'+h,(s:Surface)=>B.beard(s,h)])),
 // trunk clothes
 'tunic:short':s=>C.gown(s,{hem:.64,flare:.055,folds:.6,belted:1,hemBand:.035,neckBand:true}),'tunic:knee':s=>C.gown(s,{hem:.5,flare:.085,folds:.75,belted:1,hemBand:.04,neckBand:true}),'tunic:long':s=>C.gown(s,{hem:.2,flare:.11,folds:.8,belted:1,hemBand:.05,neckBand:true,n:11}),
 'tunic:plain':s=>C.gown(s,{hem:.6,flare:.06,folds:.6,belted:.8}),'gown':s=>C.gown(s,{hem:.12,flare:.15,folds:1,belted:.7,hemBand:.045,neck:'wide',neckBand:true,n:13}),'shift':s=>C.gown(s,{hem:.17,flare:.055,folds:.35,neck:'wide',hemBand:.03,n:7}),
 'robe':s=>C.gown(s,{hem:.1,flare:.12,folds:.6,belted:.8,cross:true,neck:'round',hemBand:.05,n:9}),'coat':s=>C.gown(s,{hem:.34,flare:.1,folds:.45,belted:1,cross:true,neck:'high',hemBand:.05,neckBand:true,pat:T.wool,off:.02}),'coat:open':s=>C.gown(s,{hem:.42,flare:.11,folds:.4,open:true,neck:'high',pat:T.wool,off:.026,slot:S.cloth2,band:S.trim}),
 'hide:dress':s=>C.gown(s,{hem:.44,flare:.05,folds:.25,pat:T.hide,ragged:.03,belted:.8,neck:'wide',n:5}),'hide:shirt':s=>C.gown(s,{hem:.7,flare:.045,folds:.2,pat:T.hide,ragged:.03,belted:.5,n:5}),'fur:coat':s=>C.gown(s,{hem:.52,flare:.07,folds:.15,pat:T.fur,slot:S.fur,off:.03,belted:.9,ragged:.02,n:5}),
 'shirt':s=>C.gown(s,{hem:.8,flare:.02,folds:.4,slot:S.sleeve}),'vest':s=>C.gown(s,{hem:.86,flare:.02,folds:.15,open:true,off:.031,slot:S.cloth2,neck:'wide',pat:T.wool}),
 'chestwrap':s=>C.chestWrap(s,{from:1.17,to:1.33}),'bodice':s=>C.chestWrap(s,{from:1.04,to:1.36,slot:S.cloth2,off:.04}),
 'drape':s=>C.drape(s,{slot:S.cloth,pat:T.weave,width:.17,tail:true}),'drape2':s=>C.drape(s,{slot:S.cloth2,pat:T.pleat,width:.21,tail:true,off:.036}),'hide:drape':s=>C.drape(s,{slot:S.fur,pat:T.fur,width:.2,off:.024}),
 // lower body
 'kilt':s=>C.skirt(s,{hem:.52,flare:.07,folds:.7,hemBand:.03,n:12}),'kilt:pleat':s=>C.skirt(s,{hem:.5,flare:.06,folds:.3,pat:T.pleat,slot:S.under}),'skirt':s=>C.skirt(s,{hem:.16,flare:.12,folds:1,hemBand:.05,n:12}),'skirt:mid':s=>C.skirt(s,{hem:.38,flare:.09,folds:.9,hemBand:.04,n:11}),'skirt:hide':s=>C.skirt(s,{hem:.46,flare:.04,folds:.2,pat:T.hide,ragged:.03}),'skirt:grass':s=>C.skirt(s,{hem:.44,flare:.1,folds:.9,pat:T.feather,slot:S.wood,ragged:.02,n:23}),'skirt:full':s=>C.skirt(s,{hem:.09,flare:.24,folds:1.1,hemBand:.03,n:15,slot:S.cloth}),
 'loincloth':s=>C.loincloth(s,S.cloth,T.weave),'loincloth:hide':s=>C.loincloth(s,S.leather,T.hide),
 'trousers':s=>C.trousers(s,{to:.13,loose:.016}),'trousers:loose':s=>C.trousers(s,{to:.17,loose:.045,gather:true}),'hose':s=>C.trousers(s,{to:.1,off:.005}),'leggings':s=>C.trousers(s,{to:.11,off:.01,pat:T.hide,slot:S.leather}),'breeches':s=>C.trousers(s,{to:.46,loose:.03,gather:true}),'dhoti':s=>C.trousers(s,{to:.3,loose:.05,slot:S.under,pat:T.pleat}),'trousers:fur':s=>C.trousers(s,{to:.12,loose:.02,pat:T.fur,slot:S.fur}),
 // sleeves
 'sleeve:short':s=>C.sleeves(s,{end:1.24,wide:.018,cuff:.026}),'sleeve:elbow':s=>C.sleeves(s,{end:1.12,wide:.02,cuff:.028}),'sleeve:long':s=>C.sleeves(s,{end:.905,cuff:.03}),'sleeve:wide':s=>C.sleeves(s,{end:.93,wide:.085,cuff:.034}),'sleeve:shirt':s=>C.sleeves(s,{end:.905,slot:S.sleeve,wide:.008}),'sleeve:hide':s=>C.sleeves(s,{end:.92,pat:T.hide}),'sleeve:fur':s=>C.sleeves(s,{end:.91,pat:T.fur,slot:S.fur,off:.026}),'sleeve:coat':s=>C.sleeves(s,{end:.905,cuff:.036,off:.018,pat:T.wool}),
 ...Object.fromEntries((['cord','sash','wide'] as const).map(k=>['belt:'+k,(s:Surface)=>C.belt(s,k)])),quiver:s=>quiver(s),apron:s=>C.apron(s,false),'apron:bib':s=>C.apron(s,true),
 ...Object.fromEntries((['cape','fur','shawl','blanket','feather','capelet','poncho'] as const).map(k=>['mantle:'+k,(s:Surface)=>C.mantle(s,k)])),
 ...Object.fromEntries((['sandal','moccasin','boot','tallboot','wraps','clog','shoe'] as const).map(k=>['shoes:'+k,(s:Surface)=>C.shoes(s,k)])),
 ...Object.fromEntries((['turban','headcloth','feltcap','furcap','flapcap','cone','widebrim','plume','circlet','hood','fillet','kerchief','veilwrap','coif','flatcap','tricorn','tophat','hardhat'] as const).map(k=>['on:'+k,(s:Surface)=>C.headwear(s,k)])),
 ...Object.fromEntries(Object.entries(PROPS).map(([k,f])=>['prop:'+k,f])),
 ...Object.fromEntries((['quilted','felt','hide','wicker','bark','linen','scale','lamellar','mail','plate','vest','shell'] as const).map(k=>['armour:'+k,(s:Surface)=>armour(s,k)])),
 ...Object.fromEntries((['leather','rounded','conical','kettle','crested','nasal','plumed','horsehair','great','field','visor'] as const).map(k=>['helm:'+k,(s:Surface)=>helmet(s,k)])),
 ...Object.fromEntries((['beads','collar','torc','earring','bangles','armlet','brooch','amulet','anklet','shells'] as const).map(k=>['jewel:'+k,(s:Surface)=>jewel(s,k)])),
};
/** The maker of a piece; loads are made from their own name. */
export const pieceOf=(id:string):((s:Surface)=>void)|undefined=>PIECES[id]??(id.startsWith('load:')?(s:Surface)=>load(s,loadFromKey(id)):undefined);
