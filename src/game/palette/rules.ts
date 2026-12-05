/** ERA-TRUE LOOK, the pure rules (DESIGN-PRINCIPLES rule 5). No Game, no three.js: facts in, allowance out.
 *  `paletteFor(facts)` says which PIGMENTS and which FORMS a society may use at this moment; `earnedHex` turns any colour into the
 *  nearest colour that society can really make. The data lives in pigments.ts. */
import {EARTH_LIGHT,FORMS,HUE_FAMILIES,PIGMENTS,WHITE_RULE,type Clause,type EarnRule,type FormId,type HueFamily,type PaletteSystem,type PigmentId,type PigmentRow,type PigmentUse} from './pigments';

/** The real state of one society that the table reads. */
export type PaletteFacts={age:number;
 /** which world systems exist in this game; a row whose system is absent falls back to its legacyAge */
 systems:Record<PaletteSystem,boolean>;
 /** goods in store */items:Readonly<Record<string,number>>;
 /** finished batches per recipe */practice:Readonly<Record<string,number>>;
 /** ids of methods working among its people */methods:readonly string[];
 /** dyed cloths hung in its hall */hangings:readonly string[]};
export type PaletteAllowance={pigments:readonly PigmentId[];forms:readonly FormId[];
 /** stable cache key: changes exactly when the allowance changes */key:string};
export const NO_FACTS:PaletteFacts={age:0,systems:{methods:true,ladderC:true,ladderD:true},items:{},practice:{},methods:[],hangings:[]};

export const pigmentRow=(id:PigmentId):PigmentRow=>PIGMENTS.find(p=>p.id===id)!;
function clauseMet(c:Clause,f:PaletteFacts,have:ReadonlySet<string>):boolean{
 if('item' in c)return (f.items[c.item]??0)>=(c.min??1);
 if('practice' in c)return (f.practice[c.practice]??0)>=1;
 if('method' in c)return f.methods.includes(c.method);
 if('hanging' in c)return f.hangings.includes(c.hanging);
 return have.has(c.pigment);
}
function earned(row:{earn:EarnRule;system?:PaletteSystem;legacyAge?:number},f:PaletteFacts,have:ReadonlySet<string>):boolean{
 if(!row.earn.length)return true;
 if(row.system&&!f.systems[row.system]&&row.legacyAge!==undefined&&f.age>=row.legacyAge)return true; // the world (or this society) has no such system: the old age gate; real goods still count below
 return row.earn.some(group=>group.every(c=>clauseMet(c,f,have)));
}
/** Which pigments and forms this society may use now. Deterministic; rows that depend on other pigments resolve in a few passes. */
export function paletteFor(f:PaletteFacts):PaletteAllowance{
 const have=new Set<string>();
 for(let pass=0;pass<3;pass++)for(const p of PIGMENTS)if(!have.has(p.id)&&earned(p,f,have))have.add(p.id);
 const pigments=PIGMENTS.filter(p=>have.has(p.id)).map(p=>p.id),forms=FORMS.filter(r=>earned(r,f,have)).map(r=>r.id);
 return {pigments,forms,key:pigments.filter(id=>pigmentRow(id).earn.length).join('.')+'/'+forms.filter(id=>FORMS.find(r=>r.id===id)!.earn.length).join('.')};
}
/** Nothing earned: earths only, simple roofs. */
export const BASELINE:PaletteAllowance=paletteFor(NO_FACTS);
export const mayUse=(a:PaletteAllowance,id:PigmentId)=>a.pigments.includes(id);
export const mayBuild=(a:PaletteAllowance,id:FormId)=>a.forms.includes(id);
/** Pigments beyond the earths that the society shows, rarest first. */
export const shownPigments=(a:PaletteAllowance):PigmentRow[]=>a.pigments.map(pigmentRow).filter(p=>p.prestige>0).sort((x,y)=>y.prestige-x.prestige||x.id.localeCompare(y.id));
/** Prestige of the colours a society shows: the rarest counts in full, each further colour a little less (the same duplicate falloff idea as civic works). */
export const COLOUR_PRESTIGE_RULES={falloff:.8} as const;
export function colourPrestige(a:PaletteAllowance):{total:number;rows:{id:PigmentId;name:string;points:number}[]}{
 const rows=shownPigments(a).map((p,i)=>({id:p.id,name:p.name,points:Math.round(p.prestige*COLOUR_PRESTIGE_RULES.falloff**i*10)/10}));
 return {total:Math.round(rows.reduce((n,r)=>n+r.points,0)),rows};
}
/** 'Colours shown: red ochre, charcoal black, woad blue'. Earths first (two of them stand for all), then what was earned, commonest first. */
export function coloursShownLine(a:PaletteAllowance):string{
 const rare=shownPigments(a).reverse().map(p=>p.name);
 return 'Colours shown: '+['ochre','charcoal',...rare].join(', ');
}

// ---------------------------------------------------------------- colour
/** Chroma below which a colour reads as grey, soot or bone and needs no pigment. */
export const NEAR_GREY=.12;
const clamp=(v:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
export function hexHsl(hex:string):[number,number,number]{
 const n=parseInt(hex.slice(1),16),r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;if(!d)return [0,0,l];
 const s=d/(1-Math.abs(2*l-1)),h=mx===r?((g-b)/d+(g<b?6:0)):mx===g?(b-r)/d+2:(r-g)/d+4;return [h*60,Math.min(1,s),l];
}
export function hslHex(h:number,s:number,l:number):string{
 h=((h%360)+360)%360;s=clamp(s);l=clamp(l);const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
 const [r,g,b]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
 return '#'+[r,g,b].map(v=>Math.round(clamp(v+m)*255).toString(16).padStart(2,'0')).join('');
}
export function hueFamily(h:number):HueFamily{
 h=((h%360)+360)%360;return HUE_FAMILIES.find(f=>f.from<f.to?h>=f.from&&h<f.to:h>=f.from||h<f.to)??HUE_FAMILIES[1];
}
/** The pigment a colour needs for this use, or null when the earths and raw materials already give it. */
export function pigmentNeeded(hex:string,use:PigmentUse):{family:HueFamily;any:readonly PigmentId[]}|{white:true}|null{
 const [h,s,l]=hexHsl(hex);
 if(l>=WHITE_RULE.minLight&&use==='paint')return {white:true};
 const fam=hueFamily(h),need=use==='cloth'?fam.cloth:fam.paint;
 if(!need.length)return null;
 // chroma, not HSL saturation alone: a near-black or near-white colour carries almost no hue whatever its saturation says
 if(s*(1-Math.abs(2*l-1))<=NEAR_GREY)return null;
 if(s<=fam.free&&(fam.freeLight===undefined||l<=fam.freeLight))return null;
 return {family:fam,any:need};
}
/** True when this society can really make this colour. */
export function colourEarned(hex:string,use:PigmentUse,a:PaletteAllowance):boolean{
 const need=pigmentNeeded(hex,use);if(!need)return true;
 if('white' in need)return mayUse(a,WHITE_RULE.pigment);
 return need.any.some(id=>mayUse(a,id));
}
const memo=new Map<string,string>();
/** The colour a society really shows where a design asks for `hex`:
 *  - earned (or an earth to begin with): unchanged;
 *  - dyed cloth whose own dye is not earned: the rarest dye the society DOES own (so a new dye shows on its banners at once), else an earth;
 *  - paint that is not earned: the earth tone of its family at the same lightness, so dark trim stays dark wood and pale stays pale.
 *  Different unearned hues fall to different earths (red ochre, yellow ochre, umber, soot), which keeps societies apart without dye. */
export function earnedHex(hex:string,use:PigmentUse,a:PaletteAllowance):string{
 const k=hex+use+a.key,hit=memo.get(k);if(hit)return hit;
 let out=hex;const need=pigmentNeeded(hex,use);
 if(need&&!colourEarned(hex,use,a)){
  const [,s,l]=hexHsl(hex);
  if('white' in need)out=hslHex(40,Math.min(.34,Math.max(.18,s)),WHITE_RULE.chalkLight);
  else{
   const best=use==='cloth'?shownPigments(a).find(p=>p.uses.includes('cloth')):undefined;
   out=best?best.hex:hslHex(need.family.earth.hue,Math.min(need.family.earth.sat,Math.max(.12,s)),clamp(l,EARTH_LIGHT.min,EARTH_LIGHT.max));
  }
 }
 if(memo.size>4000)memo.clear();memo.set(k,out);return out;
}
