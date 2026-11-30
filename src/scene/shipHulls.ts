import * as THREE from'three';import{mergeGeometries}from'three/addons/utils/BufferGeometryUtils.js';
/**
 * Procedural hulls for the ship designs the dock offers (src/game/navalClasses.ts SHIP_DESIGNS).
 * One recipe per design: a lofted shell (stations along the keel, clinker strakes as stepped plank rows, a
 * sheer line, a bow and a stern shape, a deck or open trough) plus declarative deck structure (masts, yards,
 * castles, oar ports, shields, a ram). The recipes are plain data so a test can prove every design is distinct.
 * Convention: +z is the bow (matches boat facing and crew seating), the waterline is y=0, 1 unit = 1 metre.
 */
export type HullFeature=
 |{k:'mast';z:number;h:number;r:number}
 |{k:'yard';z:number;y:number;len:number;pitch?:number}
 |{k:'box';z:number;y:number;x?:number;w:number;h:number;d:number;mirror?:boolean;rz?:number}
 |{k:'row';span?:boolean;n:number;z0:number;z1:number;dx:number;dy:number;w:number;h:number;d:number;rz?:number}
 |{k:'barrels';n:number;z0:number;z1:number;r:number;h:number}
 |{k:'ram';len:number;r:number};
export type HullRecipe={
 id:string;length:number;beam:number;draft:number;freeboard:number;sheerBow:number;sheerStern:number;rocker:number;
 bowLen:number;bowPow:number;bowTip:number;sternLen:number;sternPow:number;sternTip:number;fullness:number;floor:number;
 strakes:number;lap:number;deckDrop:number;wall:number;stations:number;oarOut:number;tone:string;features:readonly HullFeature[];
};
/** Per-recipe budget in vertices of the merged non-indexed geometry (3 per triangle): 6000 is 2000 triangles. */
export const SHIP_HULL_BUDGET={maximumVertices:6000,maximumWidth:5,maximumLength:14}as const;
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
  features:[{k:'row',n:6,z0:-1.8,z1:1.8,dx:.02,dy:.1,w:.05,h:.3,d:.4},{k:'row',n:5,z0:-1.5,z1:1.5,dx:.02,dy:-.02,w:.38,h:.05,d:.06,rz:-.45},{k:'mast',z:.2,h:3.6,r:.07},{k:'yard',z:.2,y:3.3,len:2.2},{k:'box',z:3.0,y:1.15,w:.1,h:.35,d:.34},{k:'box',z:-2.95,y:1.0,w:.1,h:.3,d:.26}]}),
 /** Ram galley: long and narrow, smooth planking, ram at the bow, outrigger oar frame, a lateen mast and a small foremast. */
 galley:r({id:'galley',length:7.4,beam:2.3,freeboard:.5,sheerBow:.12,sheerStern:.4,tone:'#6f5a44',bowLen:.34,bowPow:1.25,bowTip:.03,sternLen:.22,sternPow:1.8,sternTip:.35,fullness:1.1,floor:.2,strakes:3,lap:0,deckDrop:.06,wall:.06,rocker:.1,oarOut:.55,stations:14,
  features:[{k:'ram',len:.9,r:.16},{k:'row',n:8,z0:-2.1,z1:2.1,dx:.02,dy:.02,w:.5,h:.045,d:.07,rz:-.35},{k:'row',n:2,z0:-2.4,z1:2.3,dx:0,dy:.12,w:.06,h:.1,d:4.4},{k:'box',z:-2.55,y:.55,w:1.0,h:.6,d:1.0},{k:'mast',z:.4,h:3.1,r:.06},{k:'yard',z:.4,y:2.9,len:3.6,pitch:.5},{k:'mast',z:2.3,h:2.0,r:.045}]}),
 /** Sea cog: bluff, tall clinker hull, aft castle, fore castle, one big mast, hatch and a stern rudder. */
 sunCog:r({id:'sunCog',length:11.5,beam:4.2,freeboard:1.45,sheerBow:.1,sheerStern:.2,tone:'#8c6a45',draft:.45,rocker:.08,bowLen:.2,bowPow:2.6,bowTip:.28,sternLen:.22,sternPow:2.2,sternTip:.6,fullness:1.9,floor:.6,strakes:7,lap:.05,deckDrop:.5,wall:.12,stations:16,
  features:[{k:'box',z:-3.7,y:1.2,w:3.2,h:1.5,d:2.6},{k:'box',z:-3.7,y:2.0,w:3.4,h:.12,d:2.8},{k:'box',z:4.2,y:.65,w:2.9,h:.9,d:1.8},{k:'box',z:4.2,y:1.15,w:3.1,h:.1,d:2.0},{k:'mast',z:.6,h:6.6,r:.14},{k:'yard',z:.6,y:5.6,len:4.0},{k:'box',z:.4,y:-.05,w:1.7,h:.3,d:2.0},{k:'barrels',n:4,z0:-1.4,z1:2.3,r:.28,h:.5},{k:'box',z:-5.5,y:-.6,w:.1,h:1.6,d:.4},{k:'box',z:5.2,y:.2,w:.14,h:.14,d:1.0,rz:0}]}),
 /** Great galley: the longest, narrowest hull, two masts with lateen yards, double oar banks, stern castle, bronze ram. */
 greatGalley:r({id:'greatGalley',length:13,beam:3,freeboard:.62,sheerBow:.15,sheerStern:.55,tone:'#5f4e3c',draft:.3,rocker:.1,bowLen:.3,bowPow:1.2,bowTip:.02,sternLen:.2,sternPow:1.7,sternTip:.32,fullness:1.15,floor:.2,strakes:4,lap:.02,deckDrop:.05,wall:.07,oarOut:.55,stations:18,
  features:[{k:'ram',len:1.5,r:.22},{k:'row',n:12,z0:-4.3,z1:4.0,dx:.02,dy:.04,w:.5,h:.05,d:.08,rz:-.35},{k:'row',n:12,z0:-4.1,z1:3.8,dx:.02,dy:.24,w:.5,h:.05,d:.08,rz:-.35},{k:'row',n:2,z0:-4.6,z1:4.3,dx:0,dy:.14,w:.08,h:.12,d:8.9},{k:'box',z:-4.8,y:.9,w:1.7,h:1.0,d:2.0},{k:'box',z:-4.8,y:1.5,w:1.9,h:.1,d:2.2},{k:'box',z:-5.7,y:2.0,w:.1,h:.5,d:.1},{k:'mast',z:-.8,h:4.6,r:.08},{k:'yard',z:-.8,y:4.2,len:5.4,pitch:.5},{k:'mast',z:3.2,h:3.4,r:.06},{k:'yard',z:3.2,y:3.1,len:3.8,pitch:.5},{k:'box',z:4.6,y:.55,w:1.0,h:.4,d:.9}]}),
 /** Cargo knarr: deep, beamy, both ends rising, an open cargo well with a half-deck forward, mast and steering oar. */
 knarr:r({id:'knarr',length:6.6,beam:3.1,freeboard:.8,sheerBow:.4,sheerStern:.3,tone:'#9a7b50',draft:.38,bowLen:.4,bowPow:2.1,bowTip:.08,sternLen:.35,sternPow:2.1,sternTip:.12,fullness:1.6,floor:.45,strakes:5,lap:.04,deckDrop:.5,wall:.1,rocker:.1,oarOut:.2,stations:14,
  features:[{k:'barrels',n:5,z0:-1.4,z1:1.0,r:.24,h:.5},{k:'box',z:2.2,y:.05,w:1.9,h:.1,d:1.2},{k:'box',z:-2.1,y:.05,w:1.6,h:.1,d:.9},{k:'mast',z:.4,h:3.6,r:.09},{k:'yard',z:.4,y:3.2,len:2.6},{k:'box',z:-2.4,y:.5,x:1.35,w:.1,h:.1,d:1.5,rz:0},{k:'box',z:-1.1,y:.2,w:1.4,h:.45,d:.9}]}),
});
/** Design ids that have their own recipe: every id in SHIP_DESIGNS must appear (a test enforces this). */
export const HULL_RECIPE_IDS=Object.freeze(Object.keys(HULL_RECIPES));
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
/** Cross-section loop (x,y) at station t, counter-clockwise seen from +z: keel, right strakes up, inner wall, deck, left mirrored. */
function section(rc:HullRecipe,p:ReturnType<typeof profile>,t:number){
 const w=p.width(t),yk=p.keel(t),yg=p.gunwale(t),yd=p.deck(t),R=Math.max(1,rc.strakes),xAt=(u:number)=>w*(rc.floor+(1-rc.floor)*Math.pow(u,rc.fullness)),right:[number,number][]=[];
 for(let k=0;k<R;k++){const ya=yk+(yg-yk)*k/R,yb=yk+(yg-yk)*(k+1)/R;if(k===0||rc.lap>0)right.push([xAt(k/R),ya]);right.push([xAt((k+1)/R)+rc.lap,yb]);}
 const xg=right[right.length-1][0],xi=Math.max(.02,xg-rc.wall),pts:[number,number][]=[[0,yk],...right,[xi,yg],[xi,yd],[0,yd],[-xi,yd],[-xi,yg],...[...right].reverse().map(([x,y])=>[-x,y]as[number,number])];
 return pts;
}
function loft(rc:HullRecipe,p:ReturnType<typeof profile>){
 const S=rc.stations,stations:{z:number;pts:[number,number][]}[]=[];
 for(let i=0;i<=S;i++){const t=.5-.5*Math.cos(Math.PI*i/S);stations.push({z:p.z0+t*p.hull,pts:section(rc,p,t)});}
 const M=stations[0].pts.length,pos:number[]=[],uv:number[]=[];
 const push=(a:[number,number],z:number,j:number,s:number)=>{pos.push(a[0],a[1],z);uv.push(z*.5,j*.25+s*0);};
 for(let i=0;i<S;i++)for(let j=0;j<M;j++){const j2=(j+1)%M,a=stations[i],b=stations[i+1];
  push(a.pts[j],a.z,j,i);push(a.pts[j2],a.z,j2,i);push(b.pts[j2],b.z,j2,i+1);
  push(a.pts[j],a.z,j,i);push(b.pts[j2],b.z,j2,i+1);push(b.pts[j],b.z,j,i+1);}
 const cap=(st:{z:number;pts:[number,number][]},toward:1|-1)=>{const c=st.pts.map(([x,y])=>new THREE.Vector2(x,y)),tris=THREE.ShapeUtils.triangulateShape(c,[]);for(const tri of tris){let[a,b,d]=tri;const area=(c[b].x-c[a].x)*(c[d].y-c[a].y)-(c[d].x-c[a].x)*(c[b].y-c[a].y);if(area*toward<0)[b,d]=[d,b];for(const i of[a,b,d]){pos.push(c[i].x,c[i].y,st.z);uv.push(c[i].x*.5,c[i].y*.5);}}};
 cap(stations[0],-1);cap(stations[S],1);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}
function plain(g:THREE.BufferGeometry){const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();for(const k of Object.keys(n.attributes))if(!['position','normal','uv'].includes(k))n.deleteAttribute(k);return n;}
function featureGeometries(rc:HullRecipe,p:ReturnType<typeof profile>){
 const out:THREE.BufferGeometry[]=[],deckAt=(z:number)=>p.deck(p.tOf(z)),sideAt=(z:number)=>p.width(p.tOf(z))*1;
 const box=(w:number,h:number,d:number,x:number,y:number,z:number,rz=0)=>{const g=new THREE.BoxGeometry(w,h,d);if(rz)g.rotateZ(rz);g.translate(x,y,z);out.push(g);};
 for(const f of rc.features){
  if(f.k==='box'){const y=deckAt(f.z)+f.y;for(const sx of f.mirror?[-1,1]:[1])box(f.w,f.h,f.d,sx*(f.x??0),y,f.z,f.rz??0);}
  else if(f.k==='mast'){const g=new THREE.CylinderGeometry(f.r*.75,f.r,f.h,6);g.translate(0,deckAt(f.z)+f.h/2,f.z);out.push(g);}
  else if(f.k==='yard'){const g=new THREE.BoxGeometry(f.pitch===undefined?f.len:.07,.07,f.pitch===undefined?.07:f.len);if(f.pitch!==undefined)g.rotateX(f.pitch);g.translate(0,deckAt(f.z)+f.y,f.z);out.push(g);}
  else if(f.k==='ram'){const g=new THREE.ConeGeometry(f.r,f.len,6);g.rotateX(Math.PI/2);g.translate(0,.12,rc.length/2-f.len/2);out.push(g);}
  else if(f.k==='barrels'){for(let i=0;i<f.n;i++){const z=f.n===1?f.z0:f.z0+(f.z1-f.z0)*i/(f.n-1),g=new THREE.CylinderGeometry(f.r,f.r,f.h,6);g.translate((i%2?.3:-.3)*(p.half/1.5),deckAt(z)+f.h/2,z);out.push(g);}}
  else{for(let i=0;i<f.n;i++){const z=f.n===1?f.z0:f.z0+(f.z1-f.z0)*i/(f.n-1),t=p.tOf(z);const wide=f.d>3;if(f.span){box(f.w,f.h,f.d,0,p.deck(t)+f.dy,z);continue;}for(const sx of[-1,1]){if(wide){box(f.w,f.h,f.d,sx*(p.width(.5)+f.dx),p.gunwale(.5)+f.dy,(f.z0+f.z1)/2);break;}box(f.w,f.h,f.d,sx*(p.width(t)+f.dx+(f.rz?f.w/2*Math.cos(f.rz):0)),p.gunwale(t)+f.dy,z,sx*(f.rz??0));}if(f.dx===0&&f.d<.3&&f.dy<0){/* thwart spans the trough */}}}
 }
 void sideAt;return out;
}
/** Merged non-indexed geometry for a design recipe. Disposes its parts; the caller owns the result. */
export function shipHullGeometry(id:string){const rc=HULL_RECIPES[id];if(!rc)throw Error('No hull recipe for '+id);const p=profile(rc),parts=[loft(rc,p),...featureGeometries(rc,p)].map(plain);const merged=mergeGeometries(parts);for(const g of parts)g.dispose();if(!merged)throw Error('Hull geometry failed');merged.computeBoundingBox();return merged;}
