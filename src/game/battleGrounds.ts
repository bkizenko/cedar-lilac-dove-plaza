/** More grounds for the battle page, each a land of its own with a reason to fight there. Pure data and heights; battleField.ts builds them and keeps the score.
 * North is -z, metres. A goal is won or lost by itself; the armies may also simply beat each other, as everywhere. */
import type {ProvinceKind} from './ecologicalProvinces';
type P={x:number;z:number};
export type Goal={kind:'hold'|'keep'|'through'|'escort'|'rescue';/** one plain sentence, before it begins */text:string;won:string;lost?:string;at:P;r:number;/** hold: until help comes; keep: how long nobody disputes it */seconds:number;/** through: how many of ours must get there */share?:number;/** those who do not fight: a wagon on its road, captives where they are kept */guests?:P[];road?:P[]};
export type Ground={height:(x:number,z:number)=>number;mine:P;theirs:P;look:P;dist:number;/** their people stand in so many bodies, each looking its own way (radians) */wings?:(P&{facing:number})[];
 /** narrow ground: blocks of so many, one behind the other, instead of one long line */blocks?:number;/** they lie still until somebody comes this near */lurk?:number;enemy:'attack'|'hold'|'still';odds:[number,number];goal:Goal;woods:(r:()=>number)=>P[];rocks?:P[];/** snow on the ground, 0..1 */snow?:number;/** what grows there */land?:ProvinceKind;night?:true;/** a village without walls, theirs */village?:true;bridges?:{ax:number;az:number;bx:number;bz:number}[]};
const W=.42,LAND=150,clamp=(v:number)=>Math.max(0,Math.min(1,v)),smooth=(v:number)=>{const k=clamp(v);return k*k*(3-2*k);};
/** All land falls to the sea at its edge. */
const shore=(y:number,x:number,z:number)=>y+(W-5-y)*clamp((Math.max(Math.abs(x),Math.abs(z))-LAND)/22);
const rough=(x:number,z:number)=>.35*Math.sin(x/17)*Math.cos(z/21)+.2*Math.sin(x/7+z/11);
const scatter=(r:()=>number,n:number,ok:(x:number,z:number)=>boolean)=>{const out:P[]=[];for(let i=0;i<n*4&&out.length<n;i++){const x=(r()-.5)*270,z=(r()-.5)*270;if(ok(x,z))out.push({x,z});}return out;};
const road=(z:number)=>7*Math.sin(z/34),valley=(z:number)=>8*Math.sin(z/38),stream=(x:number)=>5*Math.sin(x/28);
const beach=(z:number)=>-10-z; // metres above the tide line grow inland
export const GROUND_KEYS=['forest','pass','bridge','beach','desert','street','night'] as const;
export type GroundKey=typeof GROUND_KEYS[number];
export const GROUNDS_MORE:Readonly<Record<Exclude<GroundKey,'street'|'night'>,Ground>>={
 /** A road through a deep wood, with people behind the trees on both sides of it. */
 forest:{height:(x,z)=>shore(W+3.2+rough(x,z)+1.7*smooth((Math.abs(x-road(z))-9)/15),x,z),mine:{x:road(52),z:52},theirs:{x:road(0),z:-2},look:{x:0,z:24},dist:80,
  wings:[{x:-25,z:-6,facing:Math.PI/2},{x:25,z:-14,facing:-Math.PI/2}],lurk:27,enemy:'attack',odds:[1.2,1],land:'mixed-woodland',
  goal:{kind:'through',text:'Bring half of your people through the wood.',won:'You are through the wood.',at:{x:road(-86),z:-86},r:30,seconds:0,share:.5},
  woods:r=>scatter(r,300,(x,z)=>z>-88&&z<62&&Math.abs(x-road(z))>12&&Math.abs(x)<92&&!(Math.abs(Math.abs(x)-25)<4&&z>-34&&z<14))},
 /** One way through the mountains, thirty paces wide, with snow on it. */
 pass:{height:(x,z)=>{const off=Math.abs(x-valley(z)),in_=1-smooth((Math.abs(z)-46)/26),wide=14+Math.max(0,Math.abs(z)-14)*.16;return shore(W+3.4+rough(x,z)*.6+3*in_*(1-Math.min(1,Math.abs(z)/60))+in_*17*smooth((off-wide)/13)+in_*3*Math.sin(x/9)*Math.sin(z/8)*smooth((off-wide-8)/10),x,z);},
  mine:{x:valley(14),z:14},theirs:{x:valley(-44),z:-44},look:{x:0,z:-12},dist:78,enemy:'attack',odds:[1,1.7],snow:1,land:'alpine',blocks:20,
  goal:{kind:'hold',text:'Hold the pass until help comes.',won:'Help has come. The pass is held.',lost:'They are through the pass.',at:{x:valley(18),z:18},r:34,seconds:110},
  woods:r=>scatter(r,90,(x,z)=>Math.abs(z)>58&&Math.abs(x-valley(z))>24),rocks:[{x:valley(-8)-9,z:-8},{x:valley(4)+10,z:4},{x:valley(-26)+11,z:-26},{x:valley(30)-13,z:30}]},
 /** A deep river, two narrow bridges, and a ford a long way round. */
 bridge:{height:(x,z)=>{const away=Math.abs(z-stream(x)),y=W+3+rough(x,z)*.7,ford=1-smooth((Math.abs(x-82)-9)/7),bed=W-2.6+3.05*ford;return shore(bed+(y-bed)*smooth((away-5)/(3+7*ford)),x,z);},
  mine:{x:0,z:38},theirs:{x:0,z:-30},look:{x:0,z:4},dist:80,enemy:'hold',odds:[1.5,1],
  goal:{kind:'keep',text:'Cross the river and hold the far bank.',won:'The far bank is yours.',at:{x:0,z:-24},r:21,seconds:15},
  woods:r=>scatter(r,110,(x,z)=>Math.abs(z-stream(x))>17&&Math.abs(x)>50&&Math.abs(x-82)>20),
  bridges:[-9,9].map(x=>({ax:x,az:stream(x)+10.5,bx:x,bz:stream(x)-10.5}))},
 /** Off the water, over open sand, up the dunes where they wait. */
 beach:{height:(x,z)=>{const in_=beach(z-62+4*Math.sin(x/31)),dune=6.5*smooth((in_-26)/16)*(.75+.25*Math.sin(x/12)*Math.cos(z/15));return shore(W-3.2+3.7*smooth((in_+14)/16)+1.6*smooth(in_/30)+dune+rough(x,z)*.4*smooth(in_/10),x,z);},
  mine:{x:0,z:36},theirs:{x:0,z:-20},look:{x:0,z:8},dist:80,enemy:'hold',odds:[1.6,1],land:'warm-coast',
  goal:{kind:'keep',text:'Take the dunes above the beach.',won:'The beach is yours.',at:{x:0,z:-20},r:24,seconds:15},
  woods:r=>scatter(r,90,(x,z)=>z<-52)},
 /** A wagon on its road through the sand hills, and riders behind them. */
 desert:{height:(x,z)=>{const off=Math.abs(x-road(z));return shore(W+3.2+rough(x,z)*.5+smooth((off-13)/14)*(3.4+2.6*Math.sin(x/13+z/29)+1.5*Math.sin(z/17-x/23)),x,z);},
  mine:{x:road(46),z:46},theirs:{x:road(-6),z:-8},look:{x:0,z:20},dist:80,wings:[{x:-33,z:-12,facing:Math.PI/2},{x:33,z:-2,facing:-Math.PI/2}],lurk:30,enemy:'attack',odds:[1.1,1],land:'arid',
  goal:{kind:'escort',text:'Bring the wagon through.',won:'The wagon is through.',lost:'They have the wagon.',at:{x:road(-80),z:-80},r:8,seconds:0,guests:[{x:road(58),z:58}],road:[40,20,0,-20,-40,-60,-80].map(z=>({x:road(z),z}))},
  woods:r=>scatter(r,16,(x,z)=>Math.abs(x-road(z))>18)},
};
/** The two village fights stand on the common field, where the village is. */
export const VILLAGE_GROUNDS:Readonly<Record<'street'|'night',Omit<Ground,'height'>>>={
 street:{mine:{x:100,z:32},theirs:{x:100,z:-6},look:{x:100,z:4},dist:78,wings:[{x:100,z:-9,facing:0},{x:92,z:-37,facing:0},{x:108,z:-38,facing:0}],enemy:'hold',odds:[1.5,1],village:true,
  goal:{kind:'keep',text:'Clear the village, street by street.',won:'The village is yours.',at:{x:100,z:-28},r:27,seconds:12},woods:()=>[]},
 night:{mine:{x:100,z:34},theirs:{x:100,z:-8},look:{x:100,z:4},dist:78,wings:[{x:88,z:-8,facing:0},{x:112,z:-12,facing:0},{x:100,z:-47,facing:Math.PI}],lurk:22,enemy:'attack',odds:[1.3,1],village:true,night:true,
  goal:{kind:'rescue',text:'Bring your captive people home.',won:'Your people are free.',at:{x:100,z:46},r:16,seconds:0,share:.6,guests:[-6,-4,-2,0,2,4,6,8].map(d=>({x:99+d*.8,z:-37.5}))},woods:()=>[]},
};
export const groundOf=(place:string):(Omit<Ground,'height'>&{height?:Ground['height']})|undefined=>Object.hasOwn(GROUNDS_MORE,place)?GROUNDS_MORE[place as keyof typeof GROUNDS_MORE]:Object.hasOwn(VILLAGE_GROUNDS,place)?VILLAGE_GROUNDS[place as keyof typeof VILLAGE_GROUNDS]:undefined;
