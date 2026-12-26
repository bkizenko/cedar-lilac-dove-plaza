/** What things are made of. Natural stuffs keep natural colours, bent a little by climate and by the single house; a people's own colours show on
 *  the plaster, the painted band, the door and the cloth. Keys are read by the texture set (course) and by the era palette (cloth/paint rules). */
import type {CivMaterials} from '../civStyles';
import {hexToRgb} from '../carvedPalette';
import {seededRandom,hashSeed} from '../buildingParts';
export type Sw={hex:string;roughness:number;course?:string;grain?:number};
export type MatTable=Record<string,Sw>;
const hexOf=(c:number[])=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');
export const blend=(a:string,b:string,t:number)=>{const p=hexToRgb(a),q=hexToRgb(b);return hexOf(p.map((v,i)=>v+(q[i]-v)*t));};
export const light=(a:string,k:number)=>hexOf(hexToRgb(a).map(v=>v*k));
/** Pull a colour toward what sun, rain and hand-made paint leave of it. */
export const weathered=(h:string,k=.35)=>{const c=hexToRgb(h),l=.3*c[0]+.59*c[1]+.11*c[2];return hexOf(c.map((v,i)=>v+(l*[1.04,1,.92][i]-v)*k));};
export type Ground='cold'|'temperate'|'wet'|'arid';
export type Local={/** mud and daub of the place */mud:string;stone:string;timber:string;thatch:string;turf?:string;reed?:string;clay?:string};
export const LOCAL:Record<Ground,Local>={
 cold:{mud:'#8c7a62',stone:'#84868a',timber:'#76604a',thatch:'#93825c',turf:'#6b7450'},
 temperate:{mud:'#b89a70',stone:'#a39d8c',timber:'#826245',thatch:'#a5916a',turf:'#737d55'},
 wet:{mud:'#a37b55',stone:'#8f8a7c',timber:'#75573c',thatch:'#8d7a56',turf:'#677650'},
 arid:{mud:'#c39c6c',stone:'#c2a57c',timber:'#8d6b49',thatch:'#b09c6e',turf:'#8a8a5c'},
};
export function matTable(ground:Ground,skin:CivMaterials|undefined,seed:number,era:number,wealth:number,own:Partial<Local>&{lime?:string;tile?:string;brick?:string}={},s0?:CivMaterials):MatTable{
 // a people that chose other colours than its kin (a remixed or invented one) shows them on daub, plaster and roof too
 const custom=!!s0&&!!skin&&s0!==skin,bent=(h:string,k:'wall'|'roof',t:number)=>custom&&skin![k].hex!==s0![k].hex?blend(h,weathered(skin![k].hex,.2),t):h;
 const L={...LOCAL[ground],...own},r=seededRandom(hashSeed(seed,'mats')),j=(h:string,k=.07)=>light(h,1+(r()-.5)*2*k),s=skin;
 const paint=weathered(s?.accent.hex??'#a8482e',era<2?.35:.2),trim=weathered(s?.trim.hex??'#6b4a2d',.25),cloth=weathered(s?.cloth.hex??'#c9b88e',era<2?.3:.12);
 const calm=(h:string)=>weathered(h,.16),thatch=blend(j(L.thatch,.1),r()<.5?'#7d776a':'#7a6242',r()*.55); // fresh straw goes grey or brown with the years
 const t:MatTable={
  'b.daub':{hex:bent(calm(j(L.mud)),'wall',.3),roughness:.97,course:'daub'},'b.mudbrick':{hex:calm(j(light(L.mud,.97))),roughness:.98,course:'brick'},
  'b.lime':{hex:bent(j(own.lime??blend(s?.wall.hex??'#e6dcc4','#e9e0cb',.45),.035),'wall',.6),roughness:.93,course:'stucco'},
  'b.brick':{hex:calm(j(own.brick??'#a8664a')),roughness:.93,course:'brick'},
  'b.stone':{hex:j(L.stone,.05),roughness:.95,course:'polygonal'},'b.block':{hex:j(blend(L.stone,s?.wall2.hex??L.stone,.25),.04),roughness:.92,course:'ashlar'},
  'b.timber':{hex:j(L.timber),roughness:.9,course:'log'},'b.logs':{hex:j(blend(L.timber,'#8b7c66',.25)),roughness:.92,course:'logwall'},'b.plank':{hex:j(blend(L.timber,'#8d8068',.3)),roughness:.9,course:'plank'},
  'b.thatch':{hex:bent(thatch,'roof',.25),roughness:.97,course:'thatch'},'b.reed':{hex:j(own.reed??'#a89a6e'),roughness:.95,course:'weave'},'b.weave':{hex:j('#9c8562'),roughness:.96,course:'mat'},'b.straw':{hex:j('#bda56c'),roughness:.97,course:'thatch'},
  'b.turf':{hex:j(L.turf??'#6f8244'),roughness:1,course:'turf'},'b.bark':{hex:j('#7a6b58'),roughness:.95,course:'bark'},
  'b.tile':{hex:bent(calm(j(own.tile??'#ac6248',.09)),'roof',.6),roughness:.86,course:'tile'},'b.slate':{hex:'#6a7078',roughness:.8,course:'plank'},
  'b.hide':{hex:j('#a5845f',.1),roughness:.92,course:'felt'},'b.felt':{hex:j(blend('#d9d0ba',s?.roof.hex??'#d9d0ba',.25),.05),roughness:1,course:'earth'},'b.fur':{hex:'#6b5641',roughness:1,course:'felt'},
  'b.cloth':{hex:cloth,roughness:.95,course:'earth'},'b.cloth2':{hex:blend(cloth,'#d8ccb0',.65),roughness:.95,course:'earth'},'b.pale':{hex:'#cbbd9c',roughness:.95,course:'earth'},
  'b.paint':{hex:paint,roughness:.85,course:'stucco'},'b.trim':{hex:trim,roughness:.8,course:'log'},'b.door':{hex:j(blend(L.timber,paint,era<2?.08:.12+.25*wealth)),roughness:.85,course:'plank'},
  'b.clay':{hex:calm(j(L.clay??'#a8704f')),roughness:.88,course:'earth'},'b.oven':{hex:calm(j(blend(L.mud,'#a8704f',.3))),roughness:.95,course:'daub'},'b.earth':{hex:j(light(L.mud,.9)),roughness:1,course:'earth'},'b.ash':{hex:'#77726a',roughness:1,course:'earth'},'b.char':{hex:'#2c2723',roughness:1},
  'b.herb':{hex:'#6f8646',roughness:.9},'b.liquor':{hex:'#4a3220',roughness:.35},'b.leaf':{hex:ground==='cold'?'#4e6440':ground==='arid'?'#7f8a5a':'#64793f',roughness:.98,course:'turf'},'b.brush':{hex:'#7d6b48',roughness:.98,course:'thatch'},'b.salt':{hex:'#e4e2da',roughness:.8,course:'earth'},'b.ore':{hex:'#7f4a34',roughness:.95,course:'polygonal'},'b.coin':{hex:'#c39a4a',roughness:.4},'b.fruit':{hex:'#a4552f',roughness:.8},'b.meat':{hex:'#7d3f31',roughness:.8},'b.bone':{hex:'#d8cdb2',roughness:.85},'b.metal':{hex:era>=2?'#5b5c60':'#a8743c',roughness:.45},'b.slag':{hex:'#3b3430',roughness:.7,course:'polygonal'},
 };
 // the textures take a good third of the light away; dark things stay dark
 for(const k in t)if(!DARK.has(k))t[k]={...t[k],hex:light(t[k].hex,1.22)};
 return t;
}
const DARK=new Set(['b.char','b.liquor','b.slag','b.ash','b.meat','b.lime','b.bone','b.metal','b.salt']);
