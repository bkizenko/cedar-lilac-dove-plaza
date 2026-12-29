/** Where one stands on a ship: the height of her deck over the water, what is raised upon it, and where she is steered from. Measured from the hulls as they are drawn (scene/shipHulls.ts, scene/lateHulls.ts; a test compares them). Metres of the recipe, before the plan's own scale. */
import {planTemplate} from './sections';
import {boatClass} from '../boatClasses';
type B={id:number;planId?:string;facing:number};
export type DeckShape={length:number;/** gunwale amidships less how far the deck lies under it */deck:number;bow:number;stern:number;/** from, to, how high over the deck */up?:readonly (readonly [number,number,number])[];/** rowers sit this high over that deck, under the fighting deck */under?:number;/** benches: from, to, how far to the side, how many a side */row?:readonly [number,number,number,number];/** clear planks: from, to, and how far to the side; a fifth figure: how high over the deck, where it is not what lies highest there */stand?:readonly (readonly number[])[];/** along, to the side, how high over the deck; else the stern */helm?:readonly [number,number,number]};
export const DECKS:Readonly<Record<string,DeckShape>>={
 warCanoe:{length:5.2,deck:.12,bow:.3,stern:.22,row:[-1.6,1.45,.22,5],stand:[[-1.6,1.9,.24,.3]]},riverPatrol:{length:6.8,deck:.41,bow:.08,stern:.04,up:[[-3.05,-1.55,1.25]],stand:[[-1.3,2.3,.35,.85]]},
 longship:{length:6.4,deck:.33,bow:.6,stern:.55,row:[-1.8,1.5,.42,6],stand:[[-1.6,1.9,.12,.12],[-2.3,2.2,.35,.35]]},
 galley:{length:7.4,deck:.2,bow:.12,stern:.4,up:[[-2.95,2.35,.95]],under:.03,row:[-2.6,1.65,.42,8],stand:[[-2.2,2.1,.28,.62]],helm:[-2.75,0,.95]},
 sunCog:{length:11.5,deck:.95,bow:.1,stern:.2,up:[[-5.1,-2.25,2.07],[3.25,5.15,1.17]],stand:[[-4.8,-2.6,.3,1.35],[3.5,4.8,.25,.85],[.85,1.85,1.1,1.45],[-2.1,-1.75,.4,1.1]],helm:[-4.6,0,2.07]},
 greatGalley:{length:13,deck:.22,bow:.15,stern:.55,up:[[-5.3,4.6,1.13]],under:.03,row:[-4.9,3.6,.55,8],stand:[[-4.2,-.4,.35,.95],[3,4.2,.3,.6],[.95,1.4,.3,.95]],helm:[-4.95,0,1.13]},
 knarr:{length:6.6,deck:.3,bow:.4,stern:.3,up:[[1.55,2.65,.42],[-2.65,-1.55,.42]],stand:[[-2.4,-1.7,.25,.7],[1.75,2.4,.2,.55],[-.1,.75,.35,1]],helm:[-2.2,.5,.42]},
 oceanShip:{length:18,deck:1.15,bow:.7,stern:1.3,up:[[-8.45,-4.75,1.55],[5.1,7.5,.72]],stand:[[-8,-5.3,.35,1.35],[-3.2,3.6,1.75,2.1],[5.6,7,.3,.95],[-3,-2.2,.5,1.2]],helm:[-5.2,0,1.55]},
 shipOfLine:{length:20.5,deck:1.5,bow:.6,stern:1.5,up:[[-9.9,-5.85,1.91]],stand:[[-9.5,-6.3,.4,1.5],[-4.2,1.2,.6,1.2],[4.2,4.8,.4,1.6],[6,6.9,.4,1.5]],helm:[-6.4,0,1.91]},
 steamship:{length:20,deck:1.35,bow:.5,stern:.3,up:[[-4.35,1.55,1.6]],stand:[[-4,1.3,1.05,1.45],[1.9,3,.4,1.7],[-9,-7.3,.3,1.3],[6.5,7.4,.4,1.3]],helm:[-2.1,0,1.6]},
 freighter:{length:26,deck:1.95,bow:.8,stern:.4,stand:[[-4.2,8.6,2.5,2.9],[-4.4,-4.35,.3,1.8]],helm:[-5.4,2.4,2.37]},
 ironclad:{length:21,deck:.87,bow:.15,stern:.05,up:[[-2.7,2.7,1.22]],stand:[[-2.5,2.5,2.2,2.7,0],[-9.2,-7.7,.3,1],[7.5,8.2,.7,1.2],[-2.4,-2.2,.2,.7]],helm:[2.15,1.5,2.18]},
 destroyer:{length:23,deck:1.07,bow:.75,stern:0,up:[[2.2,6.2,.83],[-4.1,2.2,.77]],stand:[[-3.3,-.1,1.35,1.75,0],[2.9,4.4,.75,1.2,1.66],[-9.3,-9.1,1,1.5,0],[8.9,9.2,.15,.4]],helm:[4.6,.7,1.66]},
 battleship:{length:34,deck:1.82,bow:.8,stern:.1,up:[[-6.9,3.7,1.21]],stand:[[-4.1,-1.5,3.1,3.7,0],[.4,3.4,3.1,3.7,0],[4.6,8,2.8,3.3],[-16,-14,1.3,2.1],[-9.7,-9,2.6,3.2]],helm:[3.3,.5,3.44]},
 carrier:{length:38,deck:2.42,bow:.3,stern:.05,up:[[-19,18.8,.925]],stand:[[-10.4,-1.9,4.45,4.62],[8.6,13,4.1,4.2]],helm:[4.82,4.05,2.88]},
 trimaran:{length:27,deck:1.5,bow:.55,stern:0,up:[[-6.5,4.2,1.7]],stand:[[-12.2,-8.6,1.4,2.8,0],[5.4,7,.4,1],[-6,-1,1.65,1.9,0]],helm:[2.6,.6,3.05]},
 stealth:{length:36,deck:1.9,bow:.3,stern:.1,up:[[-7.5,3.5,2.3]],stand:[[-16.4,-13.4,.6,1.7],[-6.5,1,3,3.2,0],[13,14,.2,.7],[4.6,5.6,1.4,2.4]],helm:[2.2,.7,4.25]},
 deepSub:{length:28,deck:.62,bow:0,stern:-.25,up:[[2.2,5.6,1.9]],stand:[[-6,1.4,.1,.35],[7,9,.1,.3]],helm:[4.4,0,1.9]},
 submarine:{length:19,deck:.39,bow:.1,stern:-.1,up:[[-.5,3,1.3]],stand:[[-5,-1.2,.2,.3],[3.4,3.8,.2,.3],[6,7,.1,.25]],helm:[1.8,0,1.3]},
};
const shape=(b:B)=>{const p=planTemplate(b.planId??'');return p?.art?{s:DECKS[p.art],k:p.scale??1}:undefined;};
/** How high over the ship's own level (boat.y) the planks lie this far toward the bow. */
export function deckRise(b:B,along:number):number{const q=shape(b);if(!q?.s)return .05;const z=along/q.k,t=Math.max(0,Math.min(1,z/q.s.length+.5));let y=q.s.deck+q.s.stern*(1-t)**2.5+q.s.bow*t**2.5;for(const [a,c,h] of q.s.up??[])if(z>=a&&z<=c)y=Math.max(y,q.s.deck+h);return Math.max(.05,y*q.k-.28);}
export function helmOf(b:B):{along:number;side:number;rise:number}{const q=shape(b),c=boatClass(b as Parameters<typeof boatClass>[0]);if(!q?.s?.helm){const along=-c.length*.36;return{along,side:Math.min(.7,c.beam*.16),rise:deckRise(b,along)};}const [z,x,h]=q.s.helm;return{along:z*q.k,side:x*q.k,rise:(q.s.deck+h)*q.k-.28};}
export type Place={along:number;side:number;rise:number;/** sits at an oar */row:boolean};
const places=new Map<string,readonly Place[]>();
/** Where each of the crew has his place, the oarsmen on their benches first, then the clear planks of the deck: nobody stands in a mast, a gun or a wall. Null for a hull without a drawn deck. */
export function crewPlaces(b:B):readonly Place[]|null{const id=b.planId??'',q=shape(b);if(!q?.s?.stand)return null;let l=places.get(id);if(l)return l;const {s,k}=q,out:Place[]=[],base=(z:number)=>{const t=Math.max(0,Math.min(1,z/s.length+.5));return s.deck+s.stern*(1-t)**2.5+s.bow*t**2.5;};
 if(s.row){const [z0,z1,x,n]=s.row;for(let i=0;i<n;i++)for(const e of [-1,1]){const z=n>1?z1+(z0-z1)*i/(n-1):z0;out.push({along:z*k,side:e*x*k,rise:(base(z)+(s.under??0))*k-.28,row:true});}}
 const strips=s.stand!.map(([z0,z1,x0,x1,up])=>{const l:Place[]=[],nz=Math.max(1,Math.floor((z1-z0)*k/.95)+1),nx=Math.max(1,Math.floor((x1-x0)*k/.8)+1);for(let i=0;i<nz;i++)for(let j=0;j<nx;j++)for(const e of [-1,1]){const z=nz>1?z0+(z1-z0)*i/(nz-1):(z0+z1)/2,x=nx>1?x0+(x1-x0)*j/(nx-1):(x0+x1)/2;l.push({along:z*k,side:e*x*k,rise:up===undefined?deckRise(b,z*k):(base(z)+up)*k-.28,row:false});}
  // spread out: every third place first
  return l.map((p,i)=>({p,o:(i*7)%l.length})).sort((a,c)=>a.o-c.o).map(a=>a.p);});
 for(let i=0;strips.some(x=>x.length>i);i++)for(const x of strips)if(x[i])out.push(x[i]);places.set(id,l=out);return l;}
/** How stoutly a ship is built: 0 dugout, 1 open oared ship, 2 tall timber, 3 ocean-going oak with guns, 4 iron plates, 5 armoured, 6 a great steel warship. What is far below another cannot hurt her hull at all. */
const BULK:Readonly<Record<string,number>>={warCanoe:0,scoutCanoe:0,longship:1,knarr:1,galley:1,riverPatrol:1,greatGalley:2,sunCog:2,oceanShip:3,shipOfLine:3,steamship:3,freighter:4,submarine:4,destroyer:5,ironclad:5,battleship:6,carrier:6,trimaran:5,stealth:6,deepSub:5};
export const bulkOf=(b:{planId?:string}):number=>BULK[planTemplate(b.planId??'')?.art??'']??0;
/** What is left of a ram's blow, or of a ball, against a hull so much stouter. */
export const ramAgainst=(a:{planId?:string},t:{planId?:string}):number=>{const d=bulkOf(t)-bulkOf(a);return d<=0?Math.min(1.7,1-d*.25):d===1?.6:d===2?.18:0;};
export const shotAgainst=(a:{planId?:string},t:{planId?:string}):number=>{const d=bulkOf(t)-bulkOf(a);return d<=0?1:d===1?.7:d===2?.25:.03;};
/** What an arrow or a bullet still does to somebody aboard: from the iron ships on the crew fights inside the plates, and under water nobody stands on deck. */
export const behindPlates=(b:{planId?:string}):number=>planTemplate(b.planId??'')?.art==='submarine'?.004:[1,1,.85,.6,.12,.004,.002][bulkOf(b)]??1;
/** A ship's own guns reach inside; set while their harm is dealt out. */
export const heavyShot={on:false};
/** Boarders climb no higher than this from their own deck. */
export const CLIMB=1.9;
export const tooHighToBoard=(a:B,t:B):boolean=>bulkOf(t)-bulkOf(a)>=3||Math.min(deckRise(t,0),deckRise(t,-boatClass(t as Parameters<typeof boatClass>[0]).length*.2))-Math.max(deckRise(a,0),helmOf(a).rise)>CLIMB;
/** Is this one on the benches? They sit with their backs to the bow. */
export const atOar=(b:B,_rise:number,turned:number):boolean=>!!shape(b)?.s?.row&&Math.cos(turned)<-.9;
/** Sits at an oar under the fighting deck, where nobody sees him from a distance. */
export const belowPlanks=(b:B,turned:number):boolean=>shape(b)?.s?.under!==undefined&&Math.cos(turned)<-.9;
