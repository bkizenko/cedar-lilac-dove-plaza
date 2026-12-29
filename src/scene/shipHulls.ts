import * as THREE from'three';import{mergeGeometries}from'three/addons/utils/BufferGeometryUtils.js';
/**
 * Procedural hulls for the ship designs the dock offers (src/game/navalClasses.ts SHIP_DESIGNS).
 * One recipe per design: a lofted shell (stations along the keel, clinker strakes as stepped plank rows, a
 * sheer line, a bow and a stern shape, a deck or open trough) plus declarative deck structure (masts, yards,
 * castles, oar ports, shields, a ram). The recipes are plain data so a test can prove every design is distinct.
 * Convention: +z is the bow (matches boat facing and crew seating), the waterline is y=0, 1 unit = 1 metre.
 */
import {lateHulls} from './lateHulls';
import {SHIPYARD} from './shipyard';
import {Kit} from './shipKit';
export type HullFeature=({/** its own colour, for iron and paint */c?:string})&(
 |{k:'funnel';z:number;h:number;r:number;band?:string}
 |{k:'turret';z:number;r:number;h:number;/** barrels: how long, how many */len:number;n:number;back?:boolean}
 |{k:'mast';z:number;h:number;r:number}
 |{k:'yard';z:number;y:number;len:number;pitch?:number}
 |{k:'box';z:number;y:number;x?:number;w:number;h:number;d:number;mirror?:boolean;rz?:number}
 |{k:'row';span?:boolean;n:number;z0:number;z1:number;dx:number;dy:number;w:number;h:number;d:number;rz?:number}
 |{k:'barrels';n:number;z0:number;z1:number;r:number;h:number}
 |{k:'ram';len:number;r:number});
export type HullRecipe={
 id:string;length:number;beam:number;draft:number;freeboard:number;sheerBow:number;sheerStern:number;rocker:number;
 bowLen:number;bowPow:number;bowTip:number;sternLen:number;sternPow:number;sternTip:number;fullness:number;floor:number;
 strakes:number;lap:number;deckDrop:number;wall:number;stations:number;oarOut:number;tone:string;/** heights at which her paint changes: the plates are cut there, so the lines run level */lines?:readonly number[];/** hull paint by height over the water and by place along her (0 stern, 1 bow) */paint?:(y:number,t:number)=>string;/** colour of the planks or plates one walks on */deckTone?:string;/** 0..1: how hollow the sides are at the bow, wide above and sharp at the water */flare?:number;/** metres the stem leans out over the water */rake?:number;/** and the same aft */counter?:number;/** the stripe in her sails; none = plain *//** how high over the rail the lowest sail ends */foot?:number;/** staysails: head on the mast (z,y), tack out ahead (z,y) */jibs?:readonly (readonly [number,number,number,number])[];features:readonly HullFeature[];
};
/** Per-recipe budget in vertices of the merged non-indexed geometry (3 per triangle): raised from 6000 to 48000 (16000 triangles) on 28 December, when the owner asked twice for a much higher level of detail. Seen from afar a tenth of it is drawn. */
export const SHIP_HULL_BUDGET={maximumVertices:48000,maximumWidth:5,maximumLength:14}as const;
const base={draft:.22,rocker:.12,bowLen:.4,bowPow:1.8,bowTip:.05,sternLen:.35,sternPow:2,sternTip:.3,fullness:1.4,floor:.35,strakes:3,lap:0,deckDrop:.3,wall:.08,stations:14,oarOut:0};
const r=(x:Partial<HullRecipe>&Pick<HullRecipe,'id'|'length'|'beam'|'freeboard'|'sheerBow'|'sheerStern'|'tone'|'features'>):HullRecipe=>({...base,...x});
export const HULL_RECIPES:Readonly<Record<string,HullRecipe>>=Object.freeze({
 /** Dugout war canoe: open smooth trough, raised carved prow and stern, a row of paddlers' thwarts. */
 warCanoe:r({id:'warCanoe',length:5.2,beam:1.8,freeboard:.4,sheerBow:.3,sheerStern:.22,tone:'#a8855a',bowPow:1.6,bowTip:.04,sternTip:.08,strakes:2,deckDrop:.28,wall:.09,fullness:1.8,floor:.25,stations:12,oarOut:.14,
  features:[{k:'row',span:true,n:5,z0:-1.7,z1:1.5,dx:0,dy:.02,w:1.1,h:.06,d:.2},{k:'box',z:2.45,y:.35,w:.1,h:.7,d:.14},{k:'box',z:-2.4,y:.2,w:.08,h:.45,d:.12},{k:'row',n:4,z0:-.9,z1:1.1,dx:.0,dy:.02,w:.05,h:.07,d:.5}]}),
 /** River patrol: flat-bottomed, square-ended barge with high pavise screens, a cabin aft, one short mast. */
 riverPatrol:r({id:'riverPatrol',length:6.8,beam:2.8,freeboard:.75,sheerBow:.08,sheerStern:.04,tone:'#7e6446',bowLen:.22,bowPow:1.4,bowTip:.45,sternLen:.12,sternPow:1.5,sternTip:.7,fullness:2.4,floor:.7,strakes:4,lap:.03,deckDrop:.34,wall:.09,rocker:.06,stations:12,
  features:[{k:'row',n:6,z0:-1.2,z1:2.4,dx:-.04,dy:.3,w:.06,h:.55,d:.45,rz:0},{k:'box',z:-2.3,y:.7,w:1.5,h:.9,d:1.3},{k:'box',z:-2.3,y:1.2,w:1.7,h:.1,d:1.5},{k:'mast',z:.9,h:2.6,r:.06},{k:'box',z:2.75,y:.55,w:1.2,h:.6,d:.1,rz:0}]}),
 /** Longship: double-ended with strongly upswept stems, clinker strakes, shield rail and oars, one mast and yard. */
 longship:r({id:'longship',length:6.4,beam:2.4,freeboard:.55,sheerBow:.6,sheerStern:.55,tone:'#7d5a3a',bowLen:.5,bowPow:1.5,bowTip:.04,sternLen:.5,sternPow:1.5,sternTip:.04,fullness:1.3,floor:.2,strakes:5,lap:.045,deckDrop:.22,wall:.07,rocker:.2,oarOut:.42,stations:16,
  features:[{k:'row',n:6,z0:-1.8,z1:1.8,dx:.02,dy:.1,w:.05,h:.3,d:.4},{k:'mast',z:.2,h:3.6,r:.07},{k:'yard',z:.34,y:3.43,len:2.2},{k:'box',z:3.08,y:.62,w:.1,h:1.1,d:.18},{k:'box',z:2.99,y:1.2,w:.13,h:.2,d:.4},{k:'box',z:-3.05,y:.58,w:.1,h:1.0,d:.18},{k:'box',z:-3.0,y:1.1,w:.12,h:.16,d:.3}]}),
 /** Ram galley: long and narrow, smooth planking, ram at the bow, outrigger oar frame, a lateen mast and a small foremast. */
 galley:r({id:'galley',foot:1.05,length:7.4,beam:2.3,freeboard:.5,sheerBow:.12,sheerStern:.4,tone:'#6f5a44',bowLen:.34,bowPow:1.25,bowTip:.03,sternLen:.22,sternPow:1.8,sternTip:.2,fullness:1.1,floor:.2,strakes:5,lap:0,deckDrop:.3,wall:.06,rocker:.1,oarOut:.55,stations:14,
  features:[{k:'ram',len:.9,r:.16},{k:'row',n:2,z0:-2.4,z1:2.3,dx:0,dy:.12,w:.06,h:.1,d:4.4},{k:'box',z:-2.55,y:.55,w:1.0,h:.6,d:1.0},{k:'mast',z:.45,h:3.3,r:.06},{k:'yard',z:.57,y:3.27,len:2.2},{k:'yard',z:2.47,y:2.28,len:1.25},{k:'mast',z:2.3,h:2.0,r:.045}]}),
 /** Sea cog: bluff, tall clinker hull, aft castle, fore castle, one big mast, hatch and a stern rudder. */
 sunCog:r({id:'sunCog',foot:1.6,length:11.5,beam:4.2,freeboard:1.45,sheerBow:.1,sheerStern:.2,tone:'#8c6a45',draft:.45,rocker:.08,bowLen:.2,bowPow:2.6,bowTip:.28,sternLen:.22,sternPow:2.2,sternTip:.6,fullness:1.9,floor:.6,strakes:7,lap:.05,deckDrop:.5,wall:.12,stations:16,
  features:[{k:'box',z:-3.7,y:1.2,w:3.2,h:1.5,d:2.6},{k:'box',z:-3.7,y:2.0,w:3.4,h:.12,d:2.8},{k:'box',z:4.2,y:.65,w:2.9,h:.9,d:1.8},{k:'box',z:4.2,y:1.15,w:3.1,h:.1,d:2.0},{k:'mast',z:.6,h:6.6,r:.14},{k:'yard',z:.87,y:5.68,len:4.0},{k:'box',z:.4,y:-.05,w:1.7,h:.3,d:2.0},{k:'barrels',n:4,z0:-1.4,z1:2.3,r:.28,h:.5},{k:'box',z:-5.5,y:-.6,w:.1,h:1.6,d:.4},{k:'box',z:5.2,y:.2,w:.14,h:.14,d:1.0,rz:0}]}),
 /** Great galley: the longest, narrowest hull, two masts with lateen yards, double oar banks, stern castle, bronze ram. */
 greatGalley:r({id:'greatGalley',foot:1.1,length:13,beam:3,freeboard:.62,sheerBow:.15,sheerStern:.55,tone:'#5f4e3c',draft:.3,rocker:.1,bowLen:.3,bowPow:1.2,bowTip:.02,sternLen:.2,sternPow:1.7,sternTip:.32,fullness:1.15,floor:.2,strakes:6,lap:0,deckDrop:.4,wall:.07,oarOut:.55,stations:22,
  features:[{k:'ram',len:1.5,r:.22},{k:'row',n:2,z0:-4.6,z1:4.3,dx:0,dy:.14,w:.08,h:.12,d:8.9},{k:'box',z:-4.8,y:.9,w:1.7,h:1.0,d:2.0},{k:'box',z:-4.8,y:1.5,w:1.9,h:.1,d:2.2},{k:'box',z:-5.7,y:1.75,w:.1,h:1.0,d:.1},{k:'mast',z:-.8,h:4.6,r:.08},{k:'yard',z:-.48,y:4.98,len:2.8},{k:'mast',z:3.2,h:3.4,r:.06},{k:'yard',z:3.62,y:3.7,len:2.1},{k:'box',z:4.6,y:.55,w:1.0,h:.4,d:.9}]}),
 /** Cargo knarr: deep, beamy, both ends rising, an open cargo well with a half-deck forward, mast and steering oar. */
 knarr:r({id:'knarr',length:6.6,beam:3.1,freeboard:.8,sheerBow:.4,sheerStern:.3,tone:'#9a7b50',draft:.38,bowLen:.4,bowPow:2.1,bowTip:.08,sternLen:.35,sternPow:2.1,sternTip:.12,fullness:1.6,floor:.45,strakes:5,lap:.04,deckDrop:.5,wall:.1,rocker:.1,oarOut:.2,stations:14,
  features:[{k:'barrels',n:5,z0:-1.4,z1:1.0,r:.24,h:.5},{k:'box',z:2.2,y:.05,w:1.9,h:.1,d:1.2},{k:'box',z:-2.1,y:.05,w:1.6,h:.1,d:.9},{k:'mast',z:.4,h:3.6,r:.09},{k:'yard',z:.57,y:3.58,len:2.7},{k:'box',z:-2.4,y:.5,x:1.35,w:.1,h:.1,d:1.5,rz:0},{k:'box',z:-1.1,y:.2,w:1.4,h:.45,d:.9}]}),
 ...lateHulls(r),
});
/** Design ids that have their own recipe: every id in SHIP_DESIGNS must appear (a test enforces this). */
/** E2: oar banks are drawn by the animated oar layer (src/scene/boatOars.ts), pairs per side for each design. */
export const HULL_OAR_PAIRS:Readonly<Record<string,number>>=Object.freeze({warCanoe:4,longship:5,galley:8,greatGalley:8,knarr:2,riverPatrol:3,sunCog:0});
export const HULL_RECIPE_IDS=Object.freeze(Object.keys(HULL_RECIPES));
/** Colours of a hull come from its own timber: planks in two tones, a dark rail and keel, a pale deck. */
type RGB=readonly [number,number,number];
const shadeOf=(hex:string,k:number,warm=0):RGB=>{const c=new THREE.Color(hex);return [Math.min(1,c.r*k*(1+warm)),Math.min(1,c.g*k),Math.min(1,c.b*k*(1-warm))];};
export function paintGeometry(g:THREE.BufferGeometry,c:RGB){const n=g.getAttribute('position').count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set(c,i*3);g.setAttribute('color',new THREE.Float32BufferAttribute(a,3));return g;}
export const hexPaint=(g:THREE.BufferGeometry,hex:string,k=1)=>paintGeometry(g,shadeOf(hex,k));
const smooth=(x:number)=>x<=0?0:x>=1?1:x;
function profile(rc:HullRecipe){
 const hull=rc.length-((rc.features.find(f=>f.k==='ram')as Extract<HullFeature,{k:'ram'}>|undefined)?.len??0);
 const half=rc.beam/2-rc.lap-rc.oarOut,z0=-rc.length/2;
 const width=(t:number)=>{let v=1;if(t>1-rc.bowLen)v=1-(1-rc.bowTip)*Math.pow(smooth((t-(1-rc.bowLen))/rc.bowLen),rc.bowPow);if(t<rc.sternLen)v=Math.min(v,1-(1-rc.sternTip)*Math.pow(smooth((rc.sternLen-t)/rc.sternLen),rc.sternPow));return Math.max(.02,v)*half;};
 const gunwale=(t:number)=>rc.freeboard+rc.sheerStern*Math.pow(1-t,2.5)+rc.sheerBow*Math.pow(t,2.5);
 const deck=(t:number)=>gunwale(t)-rc.deckDrop;
 const keel=(t:number)=>Math.min(-rc.draft+rc.rocker*(Math.pow(1-t,3)+Math.pow(t,3)),deck(t)-.1);
 const tOf=(z:number)=>Math.max(0,Math.min(1,(z-z0)/hull));
 return{hull,half,z0,width,gunwale,deck,keel,tOf};
}
/** Half width of the hull at a share u of her height. */
function sideShape(rc:HullRecipe,t:number,w:number,u:number){const sharp=(rc.flare??0)*Math.max(0,1-(1-t)/rc.bowLen),low=rc.floor*(1-.95*sharp),full=rc.fullness+(1.5-rc.fullness)*sharp;return w*(low+(1-low)*Math.pow(Math.max(0,Math.min(1,u)),full));}
/** Cross-section loop (x,y) at station t, counter-clockwise seen from +z: keel, right strakes up, inner wall, deck, left mirrored. */
function section(rc:HullRecipe,p:ReturnType<typeof profile>,t:number){
 const w=p.width(t),yk=p.keel(t),yg=p.gunwale(t),yd=p.deck(t),L=rc.lines,R=L?L.length+1:Math.max(1,rc.strakes),xAt=(u:number)=>sideShape(rc,t,w,u),yOf=(k:number)=>!L?yk+(yg-yk)*k/R:k===0?yk:k===R?yg:Math.max(yk+(yg-yk)*.02*k,Math.min(yg-(yg-yk)*.02*(R-k),L[k-1])),right:[number,number][]=[];
 for(let k=0;k<R;k++){const ya=yOf(k),yb=yOf(k+1),h=Math.max(1e-6,yg-yk);if(k===0||rc.lap>0)right.push([xAt((ya-yk)/h),ya]);right.push([xAt((yb-yk)/h)+rc.lap,yb]);}
 const xg=right[right.length-1][0],xi=Math.max(.02,xg-rc.wall),pts:[number,number][]=[[0,yk],...right,[xi,yg],[xi,yd],[0,yd],[-xi,yd],[-xi,yg],...[...right].reverse().map(([x,y])=>[-x,y]as[number,number])];
 return pts;
}
function loft(rc:HullRecipe,p:ReturnType<typeof profile>){
 const S=rc.stations,stations:{z:number;t:number;pts:[number,number][]}[]=[];
 for(let i=0;i<=S;i++){const t=.5-.5*Math.cos(Math.PI*i/S);stations.push({z:p.z0+t*p.hull,t,pts:section(rc,p,t)});}
 const M=stations[0].pts.length,pos:number[]=[],uv:number[]=[],col:number[]=[],K=(M-6)/2,step=rc.lap>0?2:1,A=shadeOf(rc.tone,1.04),B=shadeOf(rc.tone,.84),low=shadeOf(rc.tone,.52),top=shadeOf(rc.tone,.66,.06),inner=shadeOf(rc.tone,.8),deck=shadeOf(rc.tone,1.42);
 const lean=(y:number,t:number)=>{const u=Math.max(0,Math.min(1,(y+rc.draft)/(rc.draft+rc.freeboard)));return -(rc.rake??0)*Math.max(0,1-(1-t)/.16)*(1-u)+(rc.counter??0)*Math.max(0,1-t/.14)*(1-u);};
 const colour=(j:number,a:{t:number;pts:[number,number][]}):RGB=>{const q=j<=K?j:M-1-j;if(rc.paint&&q<K)return shadeOf(rc.paint((a.pts[j][1]+a.pts[(j+1)%M][1])/2,a.t),1);if(rc.deckTone&&q>K+1)return shadeOf(rc.deckTone,1);if(q===0)return low;if(q<K){const strake=Math.floor((q-(rc.lap>0?0:0))/step);return q>=K-1?top:strake%2?B:A;}return q===K?top:q===K+1?inner:deck;};
 const push=(a:[number,number],z:number,j:number,s:number)=>{pos.push(a[0],a[1],z+lean(a[1],stations[s].t));uv.push(z*.5,j*.25+s*0);};
 for(let i=0;i<S;i++)for(let j=0;j<M;j++){const j2=(j+1)%M,a=stations[i],b=stations[i+1];
  push(a.pts[j],a.z,j,i);push(a.pts[j2],a.z,j2,i);push(b.pts[j2],b.z,j2,i+1);
  push(a.pts[j],a.z,j,i);push(b.pts[j2],b.z,j2,i+1);push(b.pts[j],b.z,j,i+1);const c=colour(j,a);for(let v=0;v<6;v++)col.push(...c);}
 const cap=(st:{z:number;t:number;pts:[number,number][]},toward:1|-1)=>{const c=st.pts.map(([x,y])=>new THREE.Vector2(x,y)),tris=THREE.ShapeUtils.triangulateShape(c,[]);for(const tri of tris){let[a,b,d]=tri;const area=(c[b].x-c[a].x)*(c[d].y-c[a].y)-(c[d].x-c[a].x)*(c[b].y-c[a].y);if(area*toward<0)[b,d]=[d,b];for(const i of[a,b,d]){pos.push(c[i].x,c[i].y,st.z+lean(c[i].y,st.t));uv.push(c[i].x*.5,c[i].y*.5);col.push(...top);}}};
 cap(stations[0],-1);cap(stations[S],1);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return g;
}
function plain(g:THREE.BufferGeometry){const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();for(const k of Object.keys(n.attributes))if(!['position','normal','uv','color'].includes(k))n.deleteAttribute(k);return n;}
function featureGeometries(rc:HullRecipe,p:ReturnType<typeof profile>){
 const fit=SHIPYARD[rc.id];if(fit){const k=new Kit({deck:z=>p.deck(p.tOf(z)),rail:z=>p.gunwale(p.tOf(z)),side:z=>p.width(p.tOf(z)),on:(z,y)=>{const t=p.tOf(z),k=p.keel(t),g=p.gunwale(t);return sideShape(rc,t,p.width(t),(y-k)/Math.max(1e-6,g-k))+rc.lap;}});fit(k);return k.parts;}
 const out:THREE.BufferGeometry[]=[],deckAt=(z:number)=>p.deck(p.tOf(z)),sideAt=(z:number)=>p.width(p.tOf(z))*1;
 const box=(w:number,h:number,d:number,x:number,y:number,z:number,rz=0)=>{const g=new THREE.BoxGeometry(w,h,d);if(rz)g.rotateZ(rz);g.translate(x,y,z);out.push(g);};
 const paint=(from:number,c:RGB)=>{for(let i=from;i<out.length;i++)paintGeometry(out[i],c);},SHIELD=['#a8452f','#d8b45a','#3f6a86'];
 for(const f of rc.features){const from=out.length;
  if(f.k==='box'){const y=deckAt(f.z)+f.y;for(const sx of f.mirror?[-1,1]:[1])box(f.w,f.h,f.d,sx*(f.x??0),y,f.z,f.rz??0);}
  else if(f.k==='funnel'){const y=deckAt(f.z),g=new THREE.CylinderGeometry(f.r*.92,f.r,f.h,8);g.translate(0,y+f.h/2,f.z);out.push(g);paint(from,shadeOf(f.c??'#2b2e31',1));if(f.band){const b=new THREE.CylinderGeometry(f.r*1.04,f.r*1.04,f.h*.16,8);b.translate(0,y+f.h*.8,f.z);out.push(paintGeometry(b,shadeOf(f.band,1)));}continue;}
  else if(f.k==='turret'){const y=deckAt(f.z),g=new THREE.CylinderGeometry(f.r*.86,f.r,f.h,8);g.translate(0,y+f.h/2,f.z);out.push(g);const s=f.back?-1:1;for(let i=0;i<f.n;i++){const b=new THREE.CylinderGeometry(f.r*.09+.03,f.r*.11+.04,f.len,5);b.rotateX(Math.PI/2);b.translate((i-(f.n-1)/2)*f.r*.55,y+f.h*.68,f.z+s*(f.r*.6+f.len/2));out.push(b);}paint(from,shadeOf(f.c??'#4b5156',1));continue;}
  else if(f.k==='mast'){const g=new THREE.CylinderGeometry(f.r*.75,f.r,f.h,6);g.translate(0,deckAt(f.z)+f.h/2,f.z);out.push(g);}
  else if(f.k==='yard'){const g=new THREE.BoxGeometry(f.pitch===undefined?f.len:.07,.07,f.pitch===undefined?.07:f.len);if(f.pitch!==undefined)g.rotateX(f.pitch);g.translate(0,deckAt(f.z)+f.y,f.z);out.push(g);}
  else if(f.k==='ram'){const g=new THREE.ConeGeometry(f.r,f.len,6);g.rotateX(Math.PI/2);g.translate(0,.12,rc.length/2-f.len/2);out.push(g);}
  else if(f.k==='barrels'){for(let i=0;i<f.n;i++){const z=f.n===1?f.z0:f.z0+(f.z1-f.z0)*i/(f.n-1),g=new THREE.CylinderGeometry(f.r,f.r,f.h,6);g.translate((i%2?.3:-.3)*(p.half/1.5),deckAt(z)+f.h/2,z);out.push(g);}}
  else{for(let i=0;i<f.n;i++){const z=f.n===1?f.z0:f.z0+(f.z1-f.z0)*i/(f.n-1),t=p.tOf(z);const wide=f.d>3;if(f.span){box(f.w,f.h,f.d,0,p.deck(t)+f.dy,z);continue;}for(const sx of[-1,1]){if(wide){box(f.w,f.h,f.d,sx*(p.width(.5)+f.dx),p.gunwale(.5)+f.dy,(f.z0+f.z1)/2);break;}box(f.w,f.h,f.d,sx*(p.width(t)+f.dx+(f.rz?f.w/2*Math.cos(f.rz):0)),p.gunwale(t)+f.dy,z,sx*(f.rz??0));}if(f.dx===0&&f.d<.3&&f.dy<0){/* thwart spans the trough */}}}
  if(f.c){paint(from,shadeOf(f.c,1));continue;}
  // shields along the rail in the colours of their owners; spars dark, castles and cabins lighter, cargo in its own staves
  if(f.k==='row'&&!f.span&&f.w<=.06&&f.h>=.3)for(let i=from;i<out.length;i++)paintGeometry(out[i],shadeOf(SHIELD[(i-from>>1)%3],1));
  else paint(from,f.k==='mast'||f.k==='yard'?shadeOf('#6d4c30',1):f.k==='ram'?shadeOf('#b08a4a',1):f.k==='barrels'?shadeOf('#a87c4a',1):f.k==='box'&&f.h<=.14&&f.w>1.4?shadeOf(rc.tone,1.35):f.k==='box'&&f.w>1?shadeOf(rc.tone,.98,.05):shadeOf(rc.tone,.7));
 }
 void sideAt;return out;
}
/** Merged non-indexed geometry for a design recipe. Disposes its parts; the caller owns the result. */
/** `far`: what is still seen of her from a long way off. Bolts, rungs, plates and rails are left out, and so is whatever hangs under water. */
export function shipHullGeometry(id:string,far=false){const rc=HULL_RECIPES[id];if(!rc)throw Error('No hull recipe for '+id);const p=profile(rc),parts=[loft(rc,p),...featureGeometries(rc,p)].map(plain);const least=Math.max(.75,rc.length*.045),some=far?parts.filter((g,i)=>{if(!i)return true;g.computeBoundingBox();const b=g.boundingBox!,w=b.max.x-b.min.x,h=b.max.y-b.min.y,d=b.max.z-b.min.z,l=[w,h,d].sort((p,q)=>q-p);return b.max.y>-.1&&l[0]>=least&&l[1]>=.09;}):parts;const merged=mergeGeometries(some);for(const g of parts)g.dispose();if(!merged)throw Error('Hull geometry failed');if(rc.length<=13){/* trimmings of the small ships never stand out past the length and beam she is berthed by */const q=merged.getAttribute('position'),X=rc.beam/2,Z=rc.length/2;for(let i=0;i<q.count;i++){if(Math.abs(q.getX(i))>X)q.setX(i,Math.sign(q.getX(i))*X);if(Math.abs(q.getZ(i))>Z)q.setZ(i,Math.sign(q.getZ(i))*Z);}}merged.computeBoundingBox();return merged;}

const canvasOnly=(g:THREE.BufferGeometry)=>{const n=g.getAttribute('position').count,u=new Float32Array(n*2);for(let i=0;i<n;i++){u[i*2]=.77;u[i*2+1]=.12;}g.setAttribute('uv',new THREE.BufferAttribute(u,2));return g;};
/** The canvas of a hull with yards: set and filled, or rolled up along the yard. Null for ships without one. Same frame as the hull. The picture on it is shipColours.ts: the largest sail of each mast row carries the people's sign, the rest are plain canvas. */
export function shipSailGeometry(id:string,set:boolean,cloth='#fffaf0'):THREE.BufferGeometry|null{
 const rc=HULL_RECIPES[id];if(!rc)return null;const p=profile(rc),parts:THREE.BufferGeometry[]=[],yards=rc.features.filter((f):f is Extract<HullFeature,{k:'yard'}>=>f.k==='yard');
 const chief=[...yards].sort((a,b)=>b.len-a.len||b.y-a.y)[0];
 for(const y of yards){const top=p.deck(p.tOf(y.z))+y.y,signed=y===chief||y.len>chief.len*.93&&Math.abs(y.z-chief.z)>.3,U=(u:number,v:number)=>signed?[u*.5,v]:[.5+u*.5,v*.49];
  if(!set){const g=new THREE.CylinderGeometry(.15,.15,y.len*.94,5);if(y.pitch===undefined)g.rotateZ(Math.PI/2);else{g.rotateX(Math.PI/2);g.rotateX(y.pitch);}g.translate(0,top-.13,y.z);parts.push(canvasOnly(paintGeometry(plain(g),shadeOf(cloth,.86))));continue;}
  const pos:number[]=[],col:number[]=[],uv:number[]=[],tri=(a:number[],b:number[],c:number[],k:RGB,ua:number[],ub:number[],uc:number[])=>{pos.push(...a,...b,...c);uv.push(...ua,...ub,...uc);for(let i=0;i<3;i++)col.push(...k);};
  if(y.pitch===undefined){const under=yards.filter(o=>o!==y&&o.pitch===undefined&&Math.abs(o.z-y.z)<.3&&o.y<y.y).sort((a,b)=>b.y-a.y)[0],N=6,R=4,foot=under?p.deck(p.tOf(under.z))+under.y+.08:p.gunwale(p.tOf(y.z))+(rc.foot??.5),h=Math.max(.6,top-foot),at=(i:number,j:number)=>{const u=i/N-.5,v=j/R;return [u*y.len*(.94-.08*Math.sin(v*Math.PI)),top-.05-v*h+.12*Math.cos(u*Math.PI)*v,y.z+.06+.42*Math.min(1,h/2.4)*Math.sin(Math.min(1,v*.9+.05)*Math.PI*.8)*(1-1.6*u*u)];};
   for(let i=0;i<N;i++)for(let j=0;j<R;j++){const k=shadeOf(cloth,1-.04*j-.03*(i%2)),q=(a:number,b:number)=>U(1-a/N,b/R)/* read from astern, where the eye mostly is */;tri(at(i,j),at(i,j+1),at(i+1,j+1),k,q(i,j),q(i,j+1),q(i+1,j+1));tri(at(i,j),at(i+1,j+1),at(i+1,j),k,q(i,j),q(i+1,j+1),q(i+1,j));}}
  else{const c=Math.cos(y.pitch),s=Math.sin(y.pitch),L=y.len*.47,fore=[.05,top-s*L,y.z+c*L],aft=[.05,top+s*L,y.z-c*L],clew=[.32,Math.max(p.deck(p.tOf(y.z))+.7,top-s*L*1.05),y.z-c*L*.86],N=6,uvOf=(q:number[])=>U((fore[2]-q[2])/(fore[2]-aft[2]),Math.min(1,(aft[1]-q[1])/Math.max(.1,aft[1]-clew[1])*.98));let a0=fore,b0=fore;
   for(let i=1;i<=N;i++){const t=i/N,a=[.05,fore[1]+(aft[1]-fore[1])*t,fore[2]+(aft[2]-fore[2])*t],b=[.05+(clew[0]-.05)*t+.22*Math.sin(t*Math.PI),fore[1]+(clew[1]-fore[1])*t,fore[2]+(clew[2]-fore[2])*t],k=shadeOf(cloth,1-.04*(i%2));tri(a0,b0,b,k,uvOf(a0),uvOf(b0),uvOf(b));tri(a0,b,a,k,uvOf(a0),uvOf(b),uvOf(a));a0=a;b0=b;}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();parts.push(g);}
 if(set)for(const [hz,hy,tz,ty] of rc.jibs??[]){const pos:number[]=[],col:number[]=[],c=shadeOf(cloth,.97),cy=Math.min(ty,hy)+(hy-ty)*.12,A=[0,hy,hz],B=[0,ty,tz],C=[.3,cy,hz+(tz-hz)*.18],m=(p:number[],q:number[],b:number)=>[(p[0]+q[0])/2+b,(p[1]+q[1])/2,(p[2]+q[2])/2],AB=m(A,B,.06),BC=m(B,C,.12),CA=m(C,A,.12);for(const t of[[A,AB,CA],[AB,B,BC],[CA,BC,C],[AB,BC,CA]])for(const v of t){pos.push(...v);col.push(...c);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();parts.push(canvasOnly(g));}
 if(!parts.length)return null;const out=mergeGeometries(parts);for(const g of parts)g.dispose();return out;
}
/** Any recipe as a painted hull (trade ships bring their own). */
export function hullFromRecipe(rc:HullRecipe){const p=profile(rc),parts=[loft(rc,p),...featureGeometries(rc,p)].map(plain),m=mergeGeometries(parts);for(const g of parts)g.dispose();if(!m)throw Error('Hull geometry failed');m.computeBoundingSphere();return m;}
export const hullRecipe=r;
