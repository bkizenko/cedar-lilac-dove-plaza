/** Where one stands on a ship: the height of her deck over the water, what is raised upon it, and where she is steered from. Measured from the hulls as they are drawn (scene/shipHulls.ts, scene/lateHulls.ts; a test compares them). Metres of the recipe, before the plan's own scale. */
import {planTemplate} from './sections';
import {boatClass} from '../boatClasses';
type B={id:number;planId?:string;facing:number};
export type DeckShape={length:number;/** gunwale amidships less how far the deck lies under it */deck:number;bow:number;stern:number;/** from, to, how high over the deck */up?:readonly (readonly [number,number,number])[];/** along, to the side, how high over the deck; else the stern */helm?:readonly [number,number,number]};
export const DECKS:Readonly<Record<string,DeckShape>>={
 warCanoe:{length:5.2,deck:.12,bow:.3,stern:.22},riverPatrol:{length:6.8,deck:.41,bow:.08,stern:.04,up:[[-3.05,-1.55,1.25]]},longship:{length:6.4,deck:.33,bow:.6,stern:.55},galley:{length:7.4,deck:.44,bow:.12,stern:.4,up:[[-3.05,-2.05,.85]]},
 sunCog:{length:11.5,deck:.95,bow:.1,stern:.2,up:[[-5.1,-2.3,2.06],[3.2,5.2,1.2]]},greatGalley:{length:13,deck:.57,bow:.15,stern:.55,up:[[-5.9,-3.7,1.55]]},knarr:{length:6.6,deck:.3,bow:.4,stern:.3},
 oceanShip:{length:18,deck:1.15,bow:.7,stern:1.3,up:[[-8.4,-4.8,1.56],[5.2,7.4,.75]]},shipOfLine:{length:20.5,deck:1.5,bow:.6,stern:1.5,up:[[-9.7,-5.9,1.91]]},steamship:{length:20,deck:1.35,bow:.5,stern:.3,up:[[-4.35,1.55,1.62]],helm:[-3.4,0,1.62]},
 freighter:{length:26,deck:1.95,bow:.8,stern:.4,helm:[-6.4,1.4,4.05]},ironclad:{length:21,deck:.87,bow:.15,stern:.05,up:[[-1.8,2.2,1.6]],helm:[1.9,.6,2.4]},destroyer:{length:23,deck:1.07,bow:.75,stern:0,up:[[2.6,5,2]],helm:[4.6,.6,2.65]},
 battleship:{length:34,deck:1.82,bow:.8,stern:.1,up:[[-4.7,4.7,2]],helm:[4,.7,4.5]},carrier:{length:38,deck:2.42,bow:.3,stern:.05,up:[[-19,18,.925]],helm:[3.7,4.1,4.45]},submarine:{length:19,deck:.39,bow:.1,stern:-.1,up:[[.1,2.7,1.8]],helm:[1.9,0,1.8]},
};
const shape=(b:B)=>{const p=planTemplate(b.planId??'');return p?.art?{s:DECKS[p.art],k:p.scale??1}:undefined;};
/** How high over the ship's own level (boat.y) the planks lie this far toward the bow. */
export function deckRise(b:B,along:number):number{const q=shape(b);if(!q?.s)return .05;const z=along/q.k,t=Math.max(0,Math.min(1,z/q.s.length+.5));let y=q.s.deck+q.s.stern*(1-t)**2.5+q.s.bow*t**2.5;for(const [a,c,h] of q.s.up??[])if(z>=a&&z<=c)y=Math.max(y,q.s.deck+h);return Math.max(.05,y*q.k-.28);}
export function helmOf(b:B):{along:number;side:number;rise:number}{const q=shape(b),c=boatClass(b as Parameters<typeof boatClass>[0]);if(!q?.s?.helm){const along=-c.length*.36;return{along,side:Math.min(.7,c.beam*.16),rise:deckRise(b,along)};}const [z,x,h]=q.s.helm;return{along:z*q.k,side:x*q.k,rise:(q.s.deck+h)*q.k-.28};}
/** How stoutly a ship is built: 0 dugout, 1 open oared ship, 2 tall timber, 3 ocean-going oak with guns, 4 iron plates, 5 armoured, 6 a great steel warship. What is far below another cannot hurt her hull at all. */
const BULK:Readonly<Record<string,number>>={warCanoe:0,scoutCanoe:0,longship:1,knarr:1,galley:1,riverPatrol:1,greatGalley:2,sunCog:2,oceanShip:3,shipOfLine:3,steamship:3,freighter:4,submarine:4,destroyer:5,ironclad:5,battleship:6,carrier:6};
export const bulkOf=(b:{planId?:string}):number=>BULK[planTemplate(b.planId??'')?.art??'']??0;
/** What is left of a ram's blow, or of a ball, against a hull so much stouter. */
export const ramAgainst=(a:{planId?:string},t:{planId?:string}):number=>{const d=bulkOf(t)-bulkOf(a);return d<=0?Math.min(1.7,1-d*.25):d===1?.6:d===2?.18:0;};
export const shotAgainst=(a:{planId?:string},t:{planId?:string}):number=>{const d=bulkOf(t)-bulkOf(a);return d<=0?1:d===1?.7:d===2?.25:.03;};
/** Boarders climb no higher than this from their own deck. */
export const CLIMB=1.9;
export const tooHighToBoard=(a:B,t:B):boolean=>bulkOf(t)-bulkOf(a)>=3||Math.min(deckRise(t,0),deckRise(t,-boatClass(t as Parameters<typeof boatClass>[0]).length*.2))-Math.max(deckRise(a,0),helmOf(a).rise)>CLIMB;
