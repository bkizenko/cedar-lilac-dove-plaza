/** What stands on another world, and what blows over it. Landmarks are worked out from the seed and the place alone, so they are the same after a load, on both sides of the worker, and need nothing in
 *  the save. People walk round them and nothing can be built on them. Worlds with air have storms, which take daylight from the panels. */
import type {Game} from '../../sim';
import type {GameState} from '../../types';
import type {WorldKind} from './system';

export type FormKind='boulder'|'mesa'|'arch'|'spire'|'pillar'|'cone'|'column'|'vent'|'cloud';
export type Landform={kind:FormKind;x:number;z:number;/** half its width, height, metres */r:number;h:number;turn:number;/** 0..1, for small differences */v:number};
type Row=readonly [FormKind,/** share */number,/** r */number,number,/** height for a metre of r */number,number];
/** What each kind of world is known by. */
export const FORMS:Readonly<Record<WorldKind,{/** share of 52 m squares that bear one */some:number;rows:readonly Row[]}>>={
 dustMoon:{some:.34,rows:[['boulder',1,1.6,6.5,.7,1.1]]},
 iceMoon:{some:.42,rows:[['spire',.75,2.5,6,1.6,2.8],['boulder',.25,1.5,4,.6,.9]]},
 fireMoon:{some:.4,rows:[['cone',.3,9,17,.55,.8],['column',.5,3,7,.9,1.7],['boulder',.2,1.5,4,.7,1]]},
 redDesert:{some:.4,rows:[['mesa',.42,8,17,.6,1],['arch',.14,6,10,.9,1.2],['pillar',.2,1.6,3,2.2,3.4],['boulder',.24,1.5,4.5,.6,1]]},
 furnace:{some:.4,rows:[['boulder',.55,2,7,.7,1.2],['mesa',.25,7,12,.5,.8],['column',.2,3,5,1,1.6]]},
 greenhouse:{some:.34,rows:[['cloud',1,12,26,.8,1.3]]},
 saltWorld:{some:.42,rows:[['pillar',.6,1.6,3.4,2,3.6],['mesa',.25,6,11,.35,.6],['arch',.15,5,8,.8,1.1]]},
 dwarf:{some:.36,rows:[['boulder',.8,2,8,.7,1.2],['vent',.2,5,9,.3,.45]]},
 frozenSea:{some:.38,rows:[['spire',.7,2.5,5,1.2,2.2],['vent',.3,4,8,.25,.4]]},
 hazeMoon:{some:.36,rows:[['boulder',.6,1.2,3.5,.6,.8],['mesa',.4,7,13,.4,.7]]},
 geyserMoon:{some:.44,rows:[['vent',.5,4,8,.3,.5],['spire',.5,2.5,6,1.4,2.6]]},
 dawnWorld:{some:.4,rows:[['spire',.5,2,6,1.8,3.2],['arch',.12,6,10,.9,1.2],['mesa',.18,7,13,.5,.9],['boulder',.2,1.5,4,.6,1]]},
 gasGiant:{some:.34,rows:[['cloud',1,14,30,.8,1.4]]},
 iceGiant:{some:.34,rows:[['cloud',1,14,30,.8,1.4]]},
};
export const GROUND={cell:52,/** no landmark nearer the ship than this */clear:36,/** and few within this */town:100,/** the deck on a world of cloud */deck:84,steep:.55} as const;
const AFLOAT:ReadonlySet<string>=new Set(['greenhouse','gasGiant','iceGiant']);
export const afloatKind=(k:string|undefined)=>!!k&&AFLOAT.has(k);
const hash=(a:number,b:number,c:number)=>{let h=Math.imul(a^0x9e3779b9,0x85ebca6b)^Math.imul(b+0x7f4a7c15,0xc2b2ae35)^Math.imul(c+0x165667b1,0x27d4eb2f);h=Math.imul(h^(h>>>15),0x2c1b3c6d);h=Math.imul(h^(h>>>12),0x297a2d39);return((h^(h>>>15))>>>0)/4294967296;};
const made=new WeakMap<object,{key:string;list:readonly Landform[]}>();
type Where=Pick<Game,'height'|'world'>&{state:Pick<GameState,'away'|'seed'>};
/** Every landmark of this map; none at home. */
export function landformsOf(g:Where):readonly Landform[]{
 const a=g.state.away,k=a?.kind,at=a?.at;if(!a||!k||!at||!FORMS[k])return [];
 const key=`${g.state.seed}/${k}/${at.x}/${at.z}`,hit=made.get(g.world);if(hit?.key===key)return hit.list;
 const {some,rows}=FORMS[k],size=g.world.size,n=Math.floor(size/GROUND.cell),list:Landform[]=[],s=g.state.seed|0;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const c=j*n+i;let u=hash(s,c,1);const x=-size/2+(i+.22+.56*hash(s,c,2))*GROUND.cell,z=-size/2+(j+.22+.56*hash(s,c,3))*GROUND.cell,d=Math.hypot(x-at.x,z-at.z);if(u>some*(d<GROUND.town?.55:1))continue;
  let p=hash(s,c,4),row=rows[0];for(const r of rows){row=r;p-=r[1];if(p<=0)break;}
  // small ones are common, great ones rare
  u=hash(s,c,5);const r=row[2]+(row[3]-row[2])*u*u,h=r*(row[4]+(row[5]-row[4])*hash(s,c,6));if(d<GROUND.clear+r||row[0]==='cloud'&&d<GROUND.deck+r*1.7||Math.max(Math.abs(x),Math.abs(z))+r>size/2-6)continue;
  const y=g.height(x,z);if(row[0]!=='boulder'&&row[0]!=='cloud'&&[0,1,2,3].some(q=>Math.abs(g.height(x+Math.cos(q*Math.PI/2)*r,z+Math.sin(q*Math.PI/2)*r)-y)>r*GROUND.steep))continue;
  list.push({kind:row[0],x,z,r,h,turn:hash(s,c,7)*Math.PI*2,v:hash(s,c,8)});
 }
 made.set(g.world,{key,list});return list;
}
/** The parts of a landmark nobody walks through: an arch is open in the middle. */
export function footOf(f:Landform):readonly {x:number;z:number;r:number}[]{
 if(f.kind==='cloud')return [];if(f.kind!=='arch')return [{x:f.x,z:f.z,r:f.r*(f.kind==='vent'?.8:.92)}];
 const dx=Math.cos(f.turn)*f.r*.8,dz=-Math.sin(f.turn)*f.r*.8,r=f.r*.3;return [{x:f.x+dx,z:f.z+dz,r},{x:f.x-dx,z:f.z-dz,r}];
}
/** Close the walk grid where a landmark stands, and beyond the deck on a world of cloud. */
export function closeStrangeGround(g:Game,walk:Uint8Array,cells:number){
 const a=g.state.away;if(!a?.kind||!a.at)return;const size=g.world.size,cell=size/cells,to=(v:number)=>Math.max(0,Math.min(cells-1,Math.floor((v+size/2)/cell)));
 for(const f of landformsOf(g))for(const p of footOf(f)){if(p.r<1)continue;for(let iz=to(p.z-p.r);iz<=to(p.z+p.r);iz++)for(let ix=to(p.x-p.r);ix<=to(p.x+p.r);ix++)if(Math.hypot(-size/2+(ix+.5)*cell-p.x,-size/2+(iz+.5)*cell-p.z)<p.r)walk[iz*cells+ix]=0;}
 if(afloatKind(a.kind))for(let iz=0;iz<cells;iz++)for(let ix=0;ix<cells;ix++)if(Math.hypot(-size/2+(ix+.5)*cell-a.at.x,-size/2+(iz+.5)*cell-a.at.z)>GROUND.deck-1.5)walk[iz*cells+ix]=0;
}
/** Why nothing can stand here, or null. */
export function strangeGroundIssue(g:Game,x:number,z:number,w:number,d:number):string|null{
 const a=g.state.away;if(!a?.kind||!a.at)return null;if(afloatKind(a.kind)&&Math.hypot(Math.abs(x-a.at.x)+w/2,Math.abs(z-a.at.z)+d/2)>GROUND.deck-2)return 'Only cloud there: stay on the deck';
 return landformsOf(g).some(f=>f.kind!=='cloud'&&Math.abs(f.x-x)<w/2+f.r+1&&Math.abs(f.z-z)<d/2+f.r+1)?'Solid rock stands there':null;
}

/* ---------- storms ---------- */
export type Storm={name:string;/** part of the daylight it takes */dims:number;/** share of the time */some:number};
export const STORMS:Partial<Record<WorldKind,Storm>>={
 redDesert:{name:'dust storm',dims:.8,some:.3},saltWorld:{name:'salt storm',dims:.6,some:.25},hazeMoon:{name:'rain of methane',dims:.5,some:.35},
 greenhouse:{name:'acid storm',dims:.6,some:.35},gasGiant:{name:'storm in the clouds',dims:.6,some:.35},iceGiant:{name:'gale',dims:.5,some:.4},dawnWorld:{name:'glass storm',dims:.7,some:.35},
};
export const STORM={every:700,lasts:300,rise:40} as const;
/** 0 clear to 1 in the thick of it. The same moment always has the same weather. */
export function stormNow(s:Pick<GameState,'away'|'seed'|'time'>):number{
 const k=s.away?.kind,w=k&&STORMS[k];if(!w)return 0;const n=Math.floor(s.time/STORM.every),t=s.time-n*STORM.every;if(n<1||hash(s.seed|0,n,11)>w.some)return 0;
 const from=hash(s.seed|0,n,12)*(STORM.every-STORM.lasts);return Math.max(0,Math.min(1,(t-from)/STORM.rise,(from+STORM.lasts-t)/STORM.rise));
}
/** What is left of the daylight. */
export const throughStorm=(s:Pick<GameState,'away'|'seed'|'time'>)=>1-stormNow(s)*(s.away?.kind?STORMS[s.away.kind]?.dims??0:0);

/* ---------- ores ---------- */
type Ores={/** part of the iron, copper and loose stone a rocky world would have */iron:number;copper:number;stone:number;/** what the other seams hold, in turn */seams:readonly string[]};
const NONE:Ores={iron:0,copper:0,stone:0,seams:[]};
/** Each ground holds what such worlds are known to hold, as near as the game's own goods come to it (docs/eras/solar.md). */
export const ORES:Readonly<Record<WorldKind,Ores>>={
 dustMoon:{iron:.8,copper:.15,stone:1,seams:['sand','uranium','sand']},iceMoon:{iron:.25,copper:0,stone:.35,seams:['sand']},fireMoon:{iron:1,copper:.6,stone:.8,seams:['sulphur','sulphur','silverLead']},
 redDesert:{iron:1,copper:.6,stone:1,seams:['sand','uranium','alum','sulphur']},furnace:{iron:1,copper:.3,stone:1,seams:['sulphur','uranium','sulphur','tin']},saltWorld:{iron:.6,copper:.6,stone:.8,seams:['alum','marble','sand','alum']},
 dwarf:{iron:.5,copper:.15,stone:.9,seams:['alum','sand']},frozenSea:{iron:.15,copper:0,stone:.2,seams:['alum']},hazeMoon:{iron:.15,copper:0,stone:.4,seams:['oil','oil','sand']},geyserMoon:{iron:.15,copper:0,stone:.2,seams:['sand']},
 dawnWorld:{iron:.7,copper:.4,stone:.9,seams:['sand','silverLead','sand','alum']},greenhouse:NONE,gasGiant:NONE,iceGiant:NONE,
};
/** Give the made map the ores of its kind, and take away what lies under a landmark. */
export function layOres(g:Game){
 const a=g.state.away;if(!a?.kind)return;const o=ORES[a.kind],s=g.state,feet=landformsOf(g).flatMap(f=>[...footOf(f)]),free=(n:{x:number;z:number})=>!feet.some(f=>Math.hypot(f.x-n.x,f.z-n.z)<f.r+2);
 const keep=<T extends {x:number;z:number}>(l:T[],part:number)=>l.filter((n,i)=>hash(s.seed|0,i,21)<part&&free(n));
 s.iron=keep(s.iron,o.iron);s.copper=keep(s.copper,o.copper);s.stones=keep(s.stones,o.stone);s.lodes=o.seams.length?(s.lodes??[]).filter(free).map((n,i)=>({...n,kind:o.seams[i%o.seams.length] as typeof n.kind})):[];
}
