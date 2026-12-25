/** What a people's defences look like, by age and by how they build. One answer for the player's Auto, every rival and the wall tool; when to build is the ruler's choice.
 *  Stone Age towns had a stockade, often with a ditch and bank; Bronze and Iron Age peoples of timber and turf kept the ditch and put towers by the gates, while peoples who
 *  build in dry stone, mud brick or cut stone went over to a heavy wall; Classical walls have towers along the line and a gate between two; Medieval towns add a keep and,
 *  where water is near, a moat. From the Industrial Age no new town wall is begun: guns had made them useless and towns pulled them down. */
import type {Game} from './sim';
import type {BldType,Building} from './types';
import {BUILDINGS} from './constants';
import {buildingEraIssue} from './methodGates';
import {configureExcavation,type ExcavationBuilding} from './excavation';
import {skinOfTeam} from './skinState';
import {CIV_FORMS} from '../scene/civSkinData';
import {RING_CELL,centroid,type P} from './mind/ring';
import {WALL_TYPES,cellKey,insideLoop,type LoopCell} from './wallRing';
export type FortStyle={wall:'palisade'|'stonewall';ditch:boolean;moat:boolean;/** metres of wall between towers; 0: only by the gates */towerEvery:number;/** towers at each gate */gateTowers:0|1|2;keep:boolean;/** no new wall is begun in this age */past:boolean;words:string};
type Form='log'|'drystone'|'mudbrick'|'ashlar';
export const FORT_RULES={/** ditch this far outside the line, so its banks do not reach the wall */ditchOffset:8,ditchDepth:.5,/** the way in stays level this far each side of a gate */gateGap:10,towerInset:6,pastAge:6,/** more towers than this no town mans */towers:12} as const;
export const wallForm=(g:Game,team:number):Form=>{const s=skinOfTeam(g.state,team),f=(s as {forms?:{wall?:Form}}|null)?.forms?.wall;return f??(s?CIV_FORMS[s.grammar as keyof typeof CIV_FORMS]?.wall as Form|undefined:undefined)??'drystone';};
export function fortStyle(g:Game,team:number):FortStyle{
 const age=g.tribe(team)?.age??0,form=wallForm(g,team),heavy=buildingEraIssue(g,'stonewall',team)===null&&(form!=='log'||age>=3);
 // timber and turf peoples dig, and so does anyone who has nothing better than stakes yet from the Bronze Age on
 const ditch=form==='log'||!heavy&&age>=1,tower=buildingEraIssue(g,'watchtower',team)===null,gateTowers=!tower?0:age>=3?2:1,keep=age>=4&&buildingEraIssue(g,'keep',team)===null;
 const s={wall:heavy?'stonewall' as const:'palisade' as const,ditch,moat:age>=4&&buildingEraIssue(g,'moat',team)===null,towerEvery:tower&&age>=3?form==='ashlar'?28:36:0,gateTowers:gateTowers as 0|1|2,keep,past:age>=FORT_RULES.pastAge};
 return{...s,words:[heavy?form==='mudbrick'?'thick earth wall':'stone wall':'stockade',s.moat?'ditch, wet where water is near':ditch?'ditch':'',s.towerEvery?'towers along the wall':gateTowers?'a tower by each gate':'',keep?'a keep':''].filter(Boolean).join(', ')};
}
export type FortPiece={type:BldType;x:number;z:number;why:'ditch'|'gate tower'|'wall tower'|'keep'};
/** Unit vector out of the town at a cell of a closed line. */
function outward(cells:readonly LoopCell[],k:number){const n=cells.length,a=cells[(k+n-1)%n],b=cells[(k+1)%n],d=Math.hypot(b.x-a.x,b.z-a.z)||1,x=-(b.z-a.z)/d,z=(b.x-a.x)/d,c=cells[k];return insideLoop(cells,c.x+x*2.5,c.z+z*2.5)?{x:-x,z:-z}:{x,z};}
/** Everything the style adds to a closed line, in the order it is worth building: gate towers, towers along the wall, the ditch outside it, the keep. Pure read; what already
 *  stands is left out. The same call serves a drawn wall and the line Auto and the rivals lay. */
export function fortPieces(g:Game,team:number,cells:readonly LoopCell[],style:FortStyle=fortStyle(g,team)):FortPiece[]{
 if(cells.length<12||style.past)return[];
 const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0),towers:P[]=own.filter(b=>b.type==='watchtower'||b.type==='keep').map(b=>({x:b.x,z:b.z})),out:FortPiece[]=[],R=FORT_RULES,snap=(v:number)=>Math.round(v/2)*2;
 const near=(p:P,l:readonly P[],d:number)=>l.filter(o=>Math.hypot(o.x-p.x,o.z-p.z)<d).length,gates=cells.filter(c=>c.k==='g');
 // a tower keeps off sections that are still to be built, or the line would have to bend round it
 const waiting=cells.filter(c=>c.k!=='n'&&!own.some(b=>WALL_TYPES.has(b.type)&&cellKey(b.x,b.z)===cellKey(c.x,c.z))),room=BUILDINGS.watchtower.w/2+RING_CELL/2+.6,clear=(x:number,z:number)=>!waiting.some(c=>Math.abs(c.x-x)<room&&Math.abs(c.z-z)<room);
 const tower=(spots:P[],why:FortPiece['why'])=>{if(towers.length>=R.towers)return;for(const s of spots){const p={x:snap(s.x),z:snap(s.z)};if(!insideLoop(cells,p.x,p.z)||!clear(p.x,p.z)||g.placementIssue('watchtower',p.x,p.z,team)!==null)continue;towers.push(p);out.push({type:'watchtower',...p,why});return;}};
 const inside=(k:number,along:number,deep:number):P=>{const o=outward(cells,k),c=cells[k];return{x:c.x-o.x*deep-o.z*along,z:c.z-o.z*deep+o.x*along};};
 cells.forEach((c,k)=>{if(c.k!=='g')return;for(let have=near(c,towers,18);have<style.gateTowers;have++)tower((have%2?[-1,1]:[1,-1]).flatMap(s=>[[7,7],[8,8],[9,7],[7,10],[11,8]].map(([a,d])=>inside(k,s*a,d))),'gate tower');});
 if(style.towerEvery)for(let k=0;k<cells.length;k++){const c=cells[k];if(c.k!=='w'||near(c,towers,style.towerEvery*.8))continue;tower([[0,6],[0,8],[4,7],[-4,7],[0,10]].map(([a,d])=>inside(k,a,d)),'wall tower');}
 if(style.ditch||style.moat){
  const dug=new Set(own.filter(b=>b.type==='trench'||b.type==='moat').map(b=>cellKey(b.x,b.z)));
  // the first row of ground, all the way round, that lies far enough out: one unbroken ditch, corners and slants too
  const C=RING_CELL,far=(x:number,z:number)=>{let d=Infinity,k=-1;cells.forEach((c,i)=>{const e=Math.hypot(c.x-x,c.z-z);if(e<d){d=e;k=i;}});return{d,k};},seen=new Set<string>(),row:(P&{k:number})[]=[],out0=R.ditchOffset-.1;
  for(const c of cells)for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const x=Math.round(c.x/C)*C+i*C,z=Math.round(c.z/C)*C+j*C,id=cellKey(x,z);if(seen.has(id))continue;seen.add(id);if(insideLoop(cells,x,z))continue;
   const f=far(x,z);if(f.d<out0||cells[f.k].k!=='w'||![[C,0],[-C,0],[0,C],[0,-C]].some(([a,b])=>far(x+a,z+b).d<out0))continue;row.push({x,z,k:f.k});}
  for(const {x,z} of row.sort((a,b)=>a.k-b.k||a.x-b.x||a.z-b.z)){if(dug.has(cellKey(x,z))||near({x,z},gates,R.gateGap))continue;
   const type=style.moat&&g.placementIssue('moat',x,z,team)===null?'moat':style.ditch&&g.placementIssue('trench',x,z,team)===null?'trench':null;if(type)out.push({type,x,z,why:'ditch'});}
 }
 if(style.keep&&!own.some(b=>b.type==='keep')){const m=centroid(cells);let best:P|null=null;for(let r=0;r<=40&&!best;r+=4)for(let i=0;i<(r?12:1)&&!best;i++){const p={x:snap(m.x+Math.cos(i*Math.PI/6)*r),z:snap(m.z+Math.sin(i*Math.PI/6)*r)};if(insideLoop(cells,p.x,p.z)&&g.placementIssue('keep',p.x,p.z,team)===null)best=p;}if(best)out.push({type:'keep',...best,why:'keep'});}
 return out;
}
/** Lay one piece through the ordinary placement path; `quiet`: the caller sends the hands. Fort ditches are shallow: half a metre and its bank breaks a charge, and a town can dig it. */
export function layFortPiece(g:Game,team:number,p:FortPiece,quiet=false):Building|null{
 const n=g.state.buildings.length;if(!g.placeBuilding(p.type,p.x,p.z,team,undefined,undefined,false,0,undefined,quiet)||g.state.buildings.length===n)return null;
 const b=g.state.buildings[n] as ExcavationBuilding;if(b.type==='trench'){b.excavationDepth=FORT_RULES.ditchDepth;delete b.excavationVolume;delete b.excavationWorkSeconds;configureExcavation(g,b);}
 return b;
}
