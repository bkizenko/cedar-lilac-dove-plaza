/** From a people's look (CivSkin) to the look of their interface. One rule for every people, preset or generated. */
import type {CivSkin} from '@/scene/civSkin';
import type {Motif} from '@/scene/cultureGrammar';
import {PATTERN,type FrameDress,type FrameOutline,type FrameStuff} from './civFrame';
export type CivTheme={dress:FrameDress;text:string;quiet:string;title:string;accent:string;/** smoked glass, top and bottom */glass:[string,string];/** pale panels with dark writing, for peoples of plaster, paper and pale stone */pale:boolean;panelText:string;panelTitle:string;/** their metal: line, lit edge, shade */metal:string;metalHi:string;metalLo:string};
const STUFF:Record<string,FrameStuff>={log:'wood',plank:'wood',beam:'wood',timberPaper:'wood',timberFrame:'wood',bamboo:'wood',shingle:'wood',ashlar:'stone',rockcut:'stone',rubble:'stone',drystone:'stone',cyclopean:'stone',brick:'stone',tile:'stone',stone:'stone',cloth:'cloth',felt:'cloth',hide:'cloth',turf:'cloth',thatch:'cloth',reed:'cloth',wattle:'cloth',earth:'plaster',smooth:'plaster',plaster:'plaster',mud:'plaster',stucco:'plaster',rammed:'plaster',laterite:'stone',polygonal:'stone',weave:'cloth'};
const OUTLINE:Record<FrameStuff,FrameOutline>={wood:'log',stone:'step',cloth:'rect',plaster:'round'};
const rgb=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const hex=(c:number[])=>'#'+c.map(v=>Math.round(Math.min(1,Math.max(0,v))*255).toString(16).padStart(2,'0')).join('');
function hsl([r,g,b]:number[]){const a=Math.max(r,g,b),z=Math.min(r,g,b),l=(a+z)/2,d=a-z;if(!d)return[0,0,l];const s=d/(1-Math.abs(2*l-1)),h=a===r?((g-b)/d+6)%6:a===g?(b-r)/d+2:(r-g)/d+4;return[h/6,s,l];}
function from(h:number,s:number,l:number){const f=(n:number)=>{const k=(n+h*12)%12;return l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1));};return hex([f(0),f(8),f(4)]);}
/** Dyes and stones, not screens: colour kept inside what earth pigment and wool can hold. */
const dye=(c:string,l0:number,l1:number,sMax=.62)=>{const [h,s,l]=hsl(rgb(c));return from(h,Math.min(sMax,s),Math.min(l1,Math.max(l0,l)));};
const at=(c:string,l:number,sMax=.6)=>{const [h,s]=hsl(rgb(c));return from(h,Math.min(sMax,s),l);};
const lum=(c:string)=>{const [r,g,b]=rgb(c).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;};
export const contrast=(a:string,b:string)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
/** Lighter, step by step, until it reads against the other. */
const until=(c:string,against:string,want:number)=>{let l=hsl(rgb(c))[2],o=c;while(contrast(o,against)<want&&l<.92)o=at(c,l+=.03,.62);return o;};
const PLAIN:CivTheme={dress:{stuff:'wood',motif:'chevron',outline:'log',base:'#6b4a2c',raised:'#b98a4e',ground:'#38240f',field:'#2a1c12',metal:'#c98f3a',painted:false,relief:3.6,fringe:false},text:'#fbf3df',quiet:'#d9cba6',title:'#f3cf83',accent:'#e0a94a',glass:['#241a12','#130e0a'],pale:false,panelText:'#fbf3df',panelTitle:'#f0d49a',metal:'#b98f4e',metalHi:'#f0d49a',metalLo:'#6e4f25'};
/** Real metals and bone, never a screen colour: the one nearest the people's own trim. */
const METALS:[number,number,string,string,string][]=[[.12,.55,'#c2a05a','#f6e2ab','#765a28'],[.08,.5,'#b58550','#eec997','#6b4524'],[.04,.45,'#b87455','#efb796','#6b3b28'],[.6,.08,'#a9b0b4','#eef2f3','#5f676c'],[.12,.12,'#cdbf9f','#f7efda','#7d7259']];
function metalOf(c:string){const [h,s]=hsl(rgb(c));let best=METALS[0],d=9;for(const m of METALS){const dh=Math.min(Math.abs(h-m[0]),1-Math.abs(h-m[0])),v=dh*2.4*Math.min(1,s*2)+Math.abs(Math.min(.55,s)-m[1])*.8;if(v<d){d=v;best=m;}}return{metal:best[2],metalHi:best[3],metalLo:best[4]};}
/** Pale where they live among pale walls, smoked in their own dye elsewhere. The writing always reads: 7 to 1 for words, 4.5 to 1 for titles. */
function panelOf(wall:string,cloth:string,accent:string,stuff:FrameStuff){
 const [,s,l]=hsl(rgb(wall)),pale=stuff!=='wood'&&l>.66&&s<.75;
 if(!pale)return{pale,glass:[at(cloth,.105,.3),at(cloth,.055,.26)] as [string,string],panelText:'#fbf3df',panelTitle:until(metalOf(accent).metalHi,at(cloth,.105,.3),7)};
 const top=at(wall,.915,.3),low=at(wall,.845,.3);let title=at(accent,.3,.7);for(let k=.3;contrast(title,low)<4.5&&k>.08;)title=at(accent,k-=.02,.7);
 return{pale,glass:[top,low] as [string,string],panelText:'#241a12',panelTitle:title};
}
export function themeOf(skin:CivSkin|null|undefined):CivTheme{
 const p=skin?.palette;if(!skin||!p)return PLAIN;
 const course=(p.wall as {course?:string}).course??'',stuff=STUFF[course]??({stone:'stone',mudbrick:'plaster',timber:'wood',wattle:'cloth'} as const)[skin.garb.material],motif=(skin.garb.motif in PATTERN?skin.garb.motif:'zigzag') as Motif;
 const base=stuff==='cloth'?dye(p.cloth.hex,.22,.42):stuff==='wood'?dye(p.wall.hex,.22,.42,.5):dye(p.wall.hex,.42,.78,.42),painted=stuff!=='wood';
 // The pattern must read on its ground: the better of trim and accent against a dark dye of their cloth.
 const ground=at(stuff==='wood'?p.wall2.hex:p.cloth.hex,.19,.6),pick=[p.trim.hex,p.accent.hex,p.wall2.hex].map(c=>dye(c,.52,.84,.7)).sort((a,b)=>contrast(b,ground)-contrast(a,ground))[0];
 const field=at(stuff==='stone'||stuff==='plaster'?p.accent.hex:stuff==='wood'?p.wall2.hex:p.cloth.hex,.13,.45),title=at(p.trim.hex,.80,.75),metal=dye(contrast(p.accent.hex,base)>1.7?p.accent.hex:p.trim.hex,.44,.66,.62);
 return{dress:{stuff,motif,outline:OUTLINE[stuff],base,raised:stuff==='wood'?until(dye(p.wall2.hex,.42,.62,.5),base,1.6):until(pick,ground,3),ground,field,metal,painted,relief:stuff==='wood'?4.2:stuff==='stone'?3.4:2.4,fringe:stuff==='cloth'},text:at(p.trim.hex,.95,.5),quiet:at(p.trim.hex,.78,.35),title,accent:metal,...panelOf(p.wall.hex,p.cloth.hex,p.accent.hex,stuff),...metalOf(p.trim.hex)};
}
