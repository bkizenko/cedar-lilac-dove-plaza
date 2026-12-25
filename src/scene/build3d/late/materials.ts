/** Paints the shared palette slots with a people's late style: its own walls and roof, its own cloth and accent. */
import {earnedHex,type PaletteAllowance} from '../../../game/palette/rules';
import {mixHex,type CivSkin} from '../../civSkin';
import type {LateStyle,LateLook} from './styles';
import type {Rng} from '../../buildingParts';
export type Table=Record<string,{hex:string;roughness:number;grain?:number;course?:string;/** how much finer the pattern is laid than in the early ages */fine?:number}>;
const one=<T,>(a:readonly T[],r:Rng)=>a[Math.min(a.length-1,Math.floor(r()*a.length))];
const COURSE:Record<string,string>={bands:'ashlar',turf:'stucco'};
/** Fired bricks and machine-made tiles are smaller than mud bricks and hand-made ones. */
const FINE:Record<string,number>={brick:2,ashlar:1.35};
export function lateMaterials(s:LateStyle,look:LateLook,skin:CivSkin|null|undefined,earned:PaletteAllowance|undefined,r:Rng,wear:number):Table{
 const p=skin?.palette,own=!!p&&!skin!.id.startsWith('civ:'),pull=(hex:string,to:string|undefined,k:number)=>to&&own?mixHex(hex,to,k):hex;
 const paint=(hex:string,use:'paint'|'cloth')=>earned?earnedHex(hex,use,earned):hex;
 const jitter=(hex:string)=>mixHex(hex,r()<.5?'#3a3026':'#fff4e0',r()*.10),dull=(hex:string)=>mixHex(hex,'#6f675a',wear*.22);
 const w=(hex:string,course:string,roughness=.92)=>({hex:dull(hex),roughness,grain:0,course:COURSE[course]??course,...(FINE[course]?{fine:FINE[course]}:{})});
 const painted=s.course==='stucco'||s.course==='smooth'&&look!=='medieval'||s.course==='plank'&&look!=='daylight';
 const wall0=pull(jitter(one(s.walls,r)),p?.wall.hex,.35),wall=painted?paint(wall0,'paint'):wall0,next0=jitter(one(s.walls,r)),/* a second wall colour of the same people: the neighbour's front, the room on the roof */upper0=s.upper?jitter(one(s.upper,r)):painted?paint(next0,'paint'):next0;
 const roof=pull(jitter(one(s.roof,r)),p?.roof.hex,.3),accent=paint(p?mixHex(s.accent,p.accent.hex,own?.7:.25):s.accent,'paint'),cloth=paint(p?p.cloth.hex:s.accent,'cloth');
 return {plaster:w(wall,s.course),stone:w(pull(upper0,p?.wall2.hex,.25),s.upperCourse??s.course),stoneDark:w(s.base,s.baseCourse??'ashlar'),
  tile:w(roof,s.roofCourse,s.roofCourse==='bare'?.6:.9),woodLight:w(mixHex(s.trim,'#8a7f6c',.12),'bare'),woodDark:w(s.timber,'beam'),woodMid:w(mixHex(s.timber,'#c9a06a',.32),'plank'),
  clothRed:w(accent,'bare',.8),cloth:{hex:cloth,roughness:.9,grain:0,course:'cloth'},iron:{hex:'#4d5157',roughness:.5,grain:0,course:'bare'},slate:w('#8d9296','bare',.55),
  woodInlay:w('#d9d6cc','bare',.6),straw:w('#96543f','brick'),shingle:w('#aaa598','smooth'),moss:w('#5f8a78','bare',.6),mud:w('#8a7a62','earth',1),
  foliage:{hex:'#6d8a48',roughness:.95,grain:0,course:'bare'},foliageDark:{hex:'#4f6f3c',roughness:.95,grain:0,course:'bare'},trunk:{hex:'#6b4a2d',roughness:.9,grain:1},clothBlue:{hex:'#1c2a4a',roughness:.25,grain:0,course:'bare'},
  recess:{hex:'#1f1a16',roughness:.95,grain:0,course:'bare'},fire:{hex:'#f0a03a',roughness:.6,grain:0,course:'bare'},water:{hex:'#5f8fa0',roughness:.15,grain:0,course:'bare'}};
}
