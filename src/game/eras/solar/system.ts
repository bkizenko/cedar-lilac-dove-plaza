/** The other worlds of this game: one Sun, one to three moons over the home world, rocky worlds near the Sun and great worlds of gas far from it, some with moons of their own. Every game has other ones,
 *  made from its seed, and none is like home. A kind of world is one row of KINDS, so a new kind is a new row.
 *  True to nature: rock near the Sun and gas far out, because ices freeze only far from it; a trip is the least-fuel half orbit between two circles, half of ((1 + a) / 2) to the power 1.5 years;
 *  daylight falls with the square of the distance, so far ships carry a reactor. Which gases and ices a kind has is taken from worlds that are known (docs/eras/solar.md). Amounts are game units. */
import type {MapPreset} from '../../mapgen/presets';
export type WorldKind='dustMoon'|'iceMoon'|'fireMoon'|'redDesert'|'furnace'|'greenhouse'|'saltWorld'|'dwarf'|'frozenSea'|'hazeMoon'|'geyserMoon'|'gasGiant'|'iceGiant'|'dawnWorld';
export type OtherWorld={id:string;name:string;kind:WorldKind;/** what it circles, for the words */of:string;/** distance from the Sun, home = 1 */a:number;/** years a ship takes */trip:number;/** seconds a word takes, shortened to fit play */word:number;
 air:number;water:number;nitrogen:number;ice:string;afloat?:true;after?:'any'|'near'|'far';also?:Readonly<Record<string,number>>;/** pull of the ground, home = 1 */pull:number};
/** What the ground bears (src/scene/strangeGround.ts), 0..1 each. */
export type GroundMarks={craters?:number;cracks?:number;crack?:string;glow?:number;plates?:number;ripples?:number;clouds?:true};
type Kind={what:string;/** air, water, nitrogen one panel makes in a look */make:readonly [number,number,number];ice:string;pull:readonly [number,number];afloat?:true;/** the ground and the sky, and how much the ground keeps of its own */look:{low:string;high:string;sky:string;land:readonly MapPreset[]}&GroundMarks;/** degrees by day where people live */warm:number};
export const KINDS:Readonly<Record<WorldKind,Kind>>={
 dustMoon:{what:'a grey moon of dust',make:[.14,.12,0],ice:'ice in the dark craters',pull:[.1,.2],look:{low:'#6f6d6a',high:'#b9b6b0',sky:'#07080c',land:['desert','steppe'],craters:1},warm:105},
 iceMoon:{what:'a white moon of ice',make:[.15,.28,.01],ice:'ice for ground',pull:[.08,.18],look:{low:'#8fa9ba',high:'#eef5fa',sky:'#0a0f18',land:['highland','desert'],craters:.55,cracks:.7,crack:'#5f8fb0'},warm:-140},
 fireMoon:{what:'a moon that burns inside',make:[.12,.06,.02],ice:'frost of sulphur, and little water',pull:[.12,.2],look:{low:'#7d3f2a',high:'#eec795',sky:'#120b08',land:['highland','desert'],craters:.25,cracks:1,crack:'#ff5a14',glow:1.5},warm:-110},
 redDesert:{what:'a cold red desert',make:[.24,.2,.02],ice:'ice under the ground',pull:[.3,.5],look:{low:'#7a3b22',high:'#c9794a',sky:'#c79a78',land:['desert','highland'],craters:.45,ripples:1},warm:-55},
 furnace:{what:'a scorched world close to the Sun',make:[.14,.12,0],ice:'ice in the shadow at the poles',pull:[.3,.45],look:{low:'#3d3632',high:'#8d7a68',sky:'#0b0908',land:['desert','steppe'],craters:.9,cracks:.35,crack:'#2a2320'},warm:420},
 greenhouse:{what:'a world under crushing hot clouds',make:[.24,.07,.08],ice:'acid mist to wring water from',pull:[.8,1],afloat:true,look:{low:'#8a5a22',high:'#d9a24a',sky:'#e0b060',land:['desert'],clouds:true},warm:70},
 saltWorld:{what:'a world whose seas dried long ago',make:[.2,.16,.04],ice:'brine under the salt',pull:[.4,.8],look:{low:'#a58f86',high:'#f1e9e2',sky:'#a9b3c4',land:['steppe','desert'],plates:1,ripples:.3},warm:-20},
 dwarf:{what:'a small dark world',make:[.16,.26,.02],ice:'ice wherever one digs',pull:[.02,.05],look:{low:'#35342f',high:'#7d7a70',sky:'#05060a',land:['highland','steppe'],craters:1},warm:-120},
 frozenSea:{what:'a moon with a sea under its ice',make:[.16,.3,.01],ice:'a whole sea under the ice',pull:[.12,.15],look:{low:'#9db4bd',high:'#f4efe6',sky:'#06080f',land:['steppe'],cracks:1,crack:'#9a5a3c',plates:.35},warm:-160},
 hazeMoon:{what:'a moon in thick orange air',make:[.18,.24,.5],ice:'ice for ground and a thick air of nitrogen',pull:[.13,.16],look:{low:'#4b321c',high:'#a87432',sky:'#c98a3a',land:['desert','steppe'],ripples:1,plates:.3},warm:-179},
 geyserMoon:{what:'a bright moon that throws ice into the sky',make:[.15,.32,.04],ice:'fresh snow from below',pull:[.01,.03],look:{low:'#b9d2dd',high:'#ffffff',sky:'#0a1220',land:['highland'],cracks:1,crack:'#4fa3c8',craters:.2},warm:-195},
 dawnWorld:{what:'a world that hardly turns, one half burning and one half frozen',make:[.18,.14,.05],ice:'ice on the dark side',pull:[.5,.8],look:{low:'#2c2536',high:'#c98f7a',sky:'#4a2f4f',land:['desert','steppe'],ripples:.8,plates:.5,cracks:.4,crack:'#f0c08a'},warm:10},
 gasGiant:{what:'a giant of gas',make:[.1,.05,.1],ice:'nothing to stand on, only clouds',pull:[1,2.5],afloat:true,look:{low:'#a7794f',high:'#e2c49a',sky:'#d9b688',land:['steppe'],clouds:true},warm:-20},
 iceGiant:{what:'a blue giant of gas and ice',make:[.1,.12,.12],ice:'nothing to stand on, only cold clouds',pull:[.8,1.2],afloat:true,look:{low:'#3f7f9d',high:'#a8dbe6',sky:'#6fb4cc',land:['steppe'],clouds:true},warm:-60},
};
export const MAX_WORLDS=16;
const A=['Ar','Bel','Cor','Dra','El','Fen','Ge','Hal','Is','Ke','Lu','Mor','Ny','Or','Pel','Quo','Ras','Sel','Tor','Ul','Vey','Wen','Yr','Zan'],B=['a','e','i','o','u','ae','ia','ou'],C=['dis','lon','mar','neth','ra','ris','sca','thun','ven','x','lis','gor','dara','mis'];
const tripTo=(a:number)=>Math.round(.5*((1+a)/2)**1.5*100)/100,wordTo=(a:number)=>Math.round(30+15*Math.abs(a-1)**.8);
const systems=new Map<number,readonly OtherWorld[]>();
export function solarSystem(seed:number):readonly OtherWorld[]{
 const hit=systems.get(seed);if(hit)return hit;let s=(seed^0x5bd1e995)>>>0;const rnd=()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;},of=(a:number,b:number)=>a+(b-a)*rnd(),pick=<T>(l:readonly T[])=>l[Math.floor(rnd()*l.length)];
 const names=new Set<string>(),name=()=>{for(;;){const n=pick(A)+(rnd()<.45?pick(B):'')+pick(C);if(n.length>3&&n.length<9&&!names.has(n)){names.add(n);return n;}}};
 const out:OtherWorld[]=[],add=(id:string,kind:WorldKind,a:number,circles:string,o:Partial<OtherWorld>={})=>{const K=KINDS[kind],v=()=>of(.85,1.15);out.push({id,name:name(),kind,of:circles,a:Math.round(a*100)/100,trip:tripTo(a),word:wordTo(a),air:K.make[0]*v(),water:K.make[1]*v(),nitrogen:K.make[2]*v(),ice:K.ice,pull:Math.round(of(...K.pull)*100)/100,...(K.afloat?{afloat:true as const}:{}),...o});return out.at(-1)!;};
 const moons=1+Math.floor(rnd()*3);for(let i=0;i<moons;i++)add(i?`moon${i+1}`:'moon',i?pick(['iceMoon','fireMoon','dustMoon'] as const):'dustMoon',1,'home',{trip:Math.round(of(.05,.12)*100)/100,word:2+i,...(i?{after:'any' as const}:{})});
 // the first way out is always a world one can stand on
 add('mars',pick(['redDesert','redDesert','saltWorld'] as const),of(1.35,1.75),'the Sun');
 const inner=1+Math.floor(rnd()*2),far=rnd()<.45;for(let i=0;i<inner;i++)add(`rock${i+1}`,i?'greenhouse':pick(['furnace','greenhouse'] as const),i?of(.65,.82):of(.32,.55),'the Sun',{after:'any'});
 if(far)add('rock9',pick(['saltWorld','redDesert'] as const),of(1.95,2.3),'the Sun',{after:'near'});if(rnd()<.75)add('dwarf','dwarf',of(2.5,3.3),'the Sun',{after:'near',also:{fuelRod:2}});
 let a=of(4.2,6);const giants=1+Math.floor(rnd()*3);for(let i=0;i<giants;i++){const big=add(`giant${i+1}`,i<2?'gasGiant':'iceGiant',a,'the Sun',{after:'far',also:{fuelRod:3+i}}),n=1+Math.floor(rnd()*2),kinds:WorldKind[]=['frozenSea','hazeMoon','geyserMoon','iceMoon','fireMoon'];
  for(let k=0;k<n;k++){const kind=kinds.splice(Math.floor(rnd()*kinds.length),1)[0];add(`moon${i+1}${k+1}`,kind,a,big.name,{after:'near',also:{fuelRod:3+i}});}a*=of(1.65,2.1);}
 const list=out.slice(0,MAX_WORLDS-1);
 // One world in every game hardly turns, and only along its dawn does duskglass grow (dawn.ts). Drawn apart, so that the others stay as they always were.
 {const v=(n:number)=>{let h=Math.imul(seed^(n*0x9e3779b1),0x85ebca6b)>>>0;h=Math.imul(h^(h>>>13),0xc2b2ae35)>>>0;return((h^(h>>>16))>>>0)/4294967296;},K=KINDS.dawnWorld;let n='';for(let i=5;!n||names.has(n);i++)n=A[Math.floor(v(i)*A.length)]+B[Math.floor(v(i+40)*B.length)]+C[Math.floor(v(i+80)*C.length)];
  const a=Math.round((.72+.2*v(1))*100)/100;list.push({id:'dawn',name:n,kind:'dawnWorld',of:'the Sun',a,trip:tripTo(a),word:wordTo(a),air:K.make[0],water:K.make[1],nitrogen:K.make[2],ice:K.ice,pull:Math.round((K.pull[0]+(K.pull[1]-K.pull[0])*v(2))*100)/100,after:'near',also:{fuelRod:2}});}
 systems.set(seed,list);if(systems.size>32)systems.delete(systems.keys().next().value!);return list;
}
export const isWorldId=(v:unknown):v is string=>typeof v==='string'&&/^(mars|moon\d{0,2}|rock\d|dwarf|dawn|giant\d)$/.test(v);
/** The world of that name in this game. One a changed list no longer has is the first cold desert. */
export const worldOf=(seed:number,id:string):OtherWorld=>{const l=solarSystem(seed);return l.find(w=>w.id===id)??l.find(w=>w.id==='mars')!;};
export const whereIs=(w:OtherWorld)=>w.of==='home'?`${w.name}, our moon`:w.of==='the Sun'?w.name:`${w.name}, moon of ${w.of}`;
