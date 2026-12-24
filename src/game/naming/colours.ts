/** Colours a people can be given. Pure data and colour sums; no Game, no three.js.
 *  Two rules of the owner: no loud purple or lime anywhere the game picks for you, and a colour the player picks is shown as picked on flags and panels
 *  (cloth in the world still waits for its dye: src/game/palette, src/scene/eraPalette.ts). */
import {hexHsl,hslHex} from '../palette/rules';
import {deltaE,repairSkinData,type Palette} from '../../scene/tasteEnvelope';
import {CIVS,type CivMaterials,type RoofForm} from '../../scene/civStyles';
import type {CivSkin} from '../../scene/civSkin';

/** What the player picks from: earths, plant dyes and minerals people really ground, boiled or mined. */
export const SWATCHES:readonly {name:string;hex:string}[]=[
 {name:'Red ochre',hex:'#9c4a2e'},{name:'Madder',hex:'#a03a30'},{name:'Crimson',hex:'#7f2a35'},{name:'Yellow ochre',hex:'#c29a4a'},{name:'Weld',hex:'#c9ab4c'},{name:'Saffron',hex:'#bf7f33'},
 {name:'Umber',hex:'#6b4a2d'},{name:'Woad',hex:'#4c6a8a'},{name:'Indigo',hex:'#2f4668'},{name:'Verdigris',hex:'#5a8272'},{name:'Malachite',hex:'#456f58'},{name:'Olive',hex:'#6b6f3f'},
 {name:'Murex',hex:'#5c3850'},{name:'Charcoal',hex:'#2e2924'},{name:'Slate',hex:'#6b7075'},{name:'Chalk',hex:'#d8ccb0'},
];
/** Border and list colours the game deals to peoples: every one a dulled earth, dye or mineral, far enough apart to tell on a map. */
export const MAP_COLOURS=['#a4503a','#4f6f8c','#5a7a5c','#b88a3c','#7a4a52','#57807f','#8a6a45','#3f5570','#7b7a4a','#93705f','#6f6a78','#b06f42'] as const;

const within=(h:number,a:number,b:number)=>a<b?h>=a&&h<b:h>=a||h<b;
/** Strongest saturation and lightness a dulled dye reaches in each part of the wheel. Lime and purple are held lowest. */
const CAPS:readonly {from:number;to:number;sat:number;light:number}[]=[
 {from:345,to:20,sat:.56,light:.62},{from:20,to:50,sat:.62,light:.9},{from:50,to:66,sat:.5,light:.9},{from:66,to:170,sat:.24,light:.42},{from:170,to:262,sat:.4,light:.56},{from:262,to:345,sat:.26,light:.4},
];
const capOf=(h:number)=>CAPS.find(c=>within(h,c.from,c.to))??CAPS[1];
/** Pale and dark colours carry little hue, so their saturation number is let off: a cream at .7 is not loud. */
const quiet=(s:number,l:number)=>s*(1-Math.abs(2*l-1))<=.12;
export const isGarish=(hex:string)=>{const [h,s,l]=hexHsl(hex),c=capOf(h);return !quiet(s,l)&&(s>c.sat+.02||l>c.light+.02);};
/** The nearest colour a real dye or earth gives. Colours already believable come back unchanged. */
export function believable(hex:string):string{
 if(!isGarish(hex))return hex;const [h,s,l]=hexHsl(hex),c=capOf(h);return hslHex(h,Math.min(s,c.sat),Math.min(l,c.light));
}
const SLOTS=['wall','wall2','roof','trim','accent','cloth','ground'] as const;
/** A made-up people's look with every colour, cut and roof brought inside what its land and dyes allow. Presets and the player's own picks pass through. */
export function calmSkin(skin:CivSkin):CivSkin{
 if(!skin.palette||!skin.grammar||skin.mode==='preset'||skin.mode==='neutral')return skin;
 const pal={} as Palette;for(const k of SLOTS)pal[k]=skin.palette[k].hex;
 const fixed=repairSkinData({palette:pal,climate:CIVS[skin.grammar].climate,garb:skin.garb,roof:skin.roof as string},skin.id),palette={...skin.palette} as CivMaterials;
 for(const k of SLOTS)palette[k]={...skin.palette[k],hex:believable(fixed.palette[k])};
 return {...skin,palette,roof:fixed.roof as RoofForm,garb:{...skin.garb,...fixed.garb,body:believable(fixed.garb.body),trim:believable(fixed.garb.trim)} as CivSkin['garb']};
}
/** The wider set for crowded worlds: quiet steps of hue, strength and light between the twelve above. */
const MANY:string[]=(()=>{
 const out:string[]=[];for(let h=0;h<360;h+=10)for(const part of [.35,.65,.95])for(let l=.24;l<.7;l+=.05){const c=capOf(h);if(l<=c.light)out.push(hslHex(h,c.sat*part,l));}
 return [...new Set(out)].filter(c=>!isGarish(c));
})();
/** A map colour no other people wears: near the people's own cloth while there is room, then whatever stands furthest from every colour in use. */
export function mapColour(want:string,taken:readonly string[]):string{
 const used=taken.filter(t=>/^#[0-9a-f]{6}$/i.test(t)),room=(c:string)=>used.reduce((m,t)=>Math.min(m,deltaE(t,c)),1);
 const free=MAP_COLOURS.filter(c=>room(c)>=.06);
 if(free.length)return free.reduce((b,c)=>deltaE(c,want)<deltaE(b,want)?c:b);
 let best=MANY[0],most=-1;for(const c of MANY){const r=room(c);if(r>most){most=r;best=c;}}
 return best;
}
