/** What the later ages lay between their buildings, as plain triangles: iron rails, street lamps, the poles and wires of the current, and the upper
 *  works of long bridges. Pure: the same world gives the same lines. Everything shown is there in the game: rail that is laid, buildings that are
 *  wired, bridges that stand. */
import type {Game} from '../../../game/sim';
import type {Building} from '../../../game/types';
import {routeCorridors,corridorLine,roadSurfaced} from '../../../game/routeWear';
import {roadFromFarEnd} from '../../../game/forces/roadCrews';
import {gridOf} from '../../../game/ladder/power';
import {bridgeKindOf} from '../../../game/bridgeSpans';
import {BRIDGE_WIDTH,type BridgeSpan} from '../../../game/transport';
import {bridgeDeckPose} from '../../bridgeDeckPose';
import {roadRows} from '../../roadLayer';
export const WAYS={gauge:.72,sleeper:1.25,lampStep:15,lampReach:26,lamps:120,pole:17,poleHigh:7.2,/** longer lines are carried on tall lattice masts */longLine:62,mastHigh:12,poles:260,triangles:60000} as const;
type C=readonly [number,number,number];
const c=(h:string):C=>{const n=parseInt(h.slice(1),16),f=(v:number)=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};return [f(n>>16&255),f(n>>8&255),f(n&255)];};
const IRON=c('#6d6f72'),WORN=c('#a3a19b'),SLEEPER=c('#5a4431'),BED=c('#8b857a'),POLE=c('#6b5138'),STEEL=c('#8d9498'),STONE=c('#a39d90'),TIMBER=c('#7a5a3c'),ROPE=c('#b89b66'),CLAY=c('#d8d2c4'),LAMP=c('#ffd9a0'),DARK=c('#2f3236');
/** Triangles with a normal and a colour, and thin wires as line pieces. */
export class WayGeo{
 p:number[]=[];n:number[]=[];c:number[]=[];glow:number[]=[];wires:number[]=[];
 quad(a:number[],b:number[],d:number[],e:number[],col:C,shade=1){const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[e[0]-a[0],e[1]-a[1],e[2]-a[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(n[0],n[1],n[2])||1;
  for(const q of [a,b,d,a,d,e]){this.p.push(q[0],q[1],q[2]);this.n.push(n[0]/l,n[1]/l,n[2]/l);this.c.push(col[0]*shade,col[1]*shade,col[2]*shade);}}
 /** A square bar from one point to another; its ends are open where nothing sees them. */
 bar(a:number[],b:number[],t:number,col:C,tall=t,cap=true){
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(d[0],d[1],d[2]);if(l<1e-4)return;const w=[d[0]/l,d[1]/l,d[2]/l];let s=Math.abs(w[1])>.98?[1,0,0]:[w[2],0,-w[0]];const sl=Math.hypot(s[0],s[1],s[2]);s=[s[0]/sl,s[1]/sl,s[2]/sl];
  const up=[w[1]*s[2]-w[2]*s[1],w[2]*s[0]-w[0]*s[2],w[0]*s[1]-w[1]*s[0]],at=(q:number[],i:number,j:number)=>[0,1,2].map(k=>q[k]+s[k]*i*t/2+up[k]*j*tall/2),A=[at(a,-1,-1),at(a,1,-1),at(a,1,1),at(a,-1,1)],B=[at(b,-1,-1),at(b,1,-1),at(b,1,1),at(b,-1,1)];
  for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(A[i],A[j],B[j],B[i],col,.92+.08*(i%2));}if(cap){this.quad(B[0],B[1],B[2],B[3],col);this.quad(A[3],A[2],A[1],A[0],col);}
 }
 lamp(x:number,y:number,z:number,r:number){for(let i=0;i<4;i++){const a=i*Math.PI/2+.785,b=a+Math.PI/2,q=(u:number,h:number)=>[x+Math.cos(u)*r,y+h,z+Math.sin(u)*r],v=[q(a,0),q(b,0),q(b,r*2.2),q(a,r*2.2)];for(const k of [0,2,1,0,3,2])this.glow.push(...v[k]);}}
 wire(a:number[],b:number[],sag:number,parts=5){let last=a;for(let i=1;i<=parts;i++){const t=i/parts,q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t),a[2]+(b[2]-a[2])*t];this.wires.push(...last,...q);last=q;}}
 get triangles(){return (this.p.length+this.glow.length)/9;}
}
const seen=(g:Game,team:number,x:number,z:number)=>team===0||g.exploredAt(x,z);
const age=(g:Game,team:number)=>g.tribe(team)?.age??0;
const standingAt=(g:Game)=>g.state.buildings.filter(b=>b.hp>0&&g.finished(b));
/** Iron on wood on broken stone, as far as the gang has come. */
export function rails(g:Game,o:WayGeo){
 for(const r of routeCorridors(g)){const rail=r.surface?.rail;if(!rail||rail.progress<=0)continue;const rows=roadRows(corridorLine(r,g.state.seed,1.25,false),WAYS.sleeper);if(roadFromFarEnd(g,r)){rows.reverse();for(const q of rows){q.nx=-q.nx;q.nz=-q.nz;}}
  const done=Math.floor((rows.length-1)*Math.min(1,rail.progress/rail.need)),y=(x:number,z:number)=>g.height(x,z)+.12,at=(i:number,s:number,h:number)=>{const q=rows[i],x=q.x+q.nx*s,z=q.z+q.nz*s;return [x,y(q.x,q.z)+h,z];};
  for(let i=1;i<=done;i++){if(o.triangles>WAYS.triangles)return;const q=rows[i];if(!seen(g,rail.team,q.x,q.z)||g.height(q.x,q.z)<g.waterAt(q.x,q.z)+.15)continue;
   o.quad(at(i-1,-1.05,.0),at(i,-1.05,.0),at(i,1.05,.0),at(i-1,1.05,.0),BED,.9+.1*(i%3)/2);
   const m=.14;for(const [k,s] of [[i,1]] as const){const q0=rows[k],dx=-q0.nz,dz=q0.nx,p=(a:number,b:number)=>{const x=q0.x+q0.nx*a+dx*b,z=q0.z+q0.nz*a+dz*b;return [x,y(q0.x,q0.z)+.05,z];};void s;o.quad(p(-.95,m),p(-.95,-m),p(.95,-m),p(.95,m),SLEEPER,.85+.15*((k*7)%5)/4);}
   for(const s of [-WAYS.gauge,WAYS.gauge]){o.quad(at(i-1,s-.05,.17),at(i,s-.05,.17),at(i,s+.05,.17),at(i-1,s+.05,.17),WORN);o.quad(at(i-1,s+.05,.17),at(i,s+.05,.17),at(i,s+.07,.04),at(i-1,s+.07,.04),IRON);o.quad(at(i-1,s-.07,.04),at(i,s-.07,.04),at(i,s-.05,.17),at(i-1,s-.05,.17),IRON,.8);}}
  if(rail.progress>=rail.need)for(const i of [0,rows.length-1]){const a=at(i,-.95,.75),b=at(i,.95,.75);o.bar(a,b,.22,DARK,.3);for(const s of [-.7,.7])o.bar(at(i,s,0),at(i,s,.75),.16,SLEEPER);}
 }
}
/** Gas, later electric, on alternate sides of a finished road, where people live. */
export function lamps(g:Game,o:WayGeo,near:readonly Building[]){
 let n=0;for(const r of routeCorridors(g)){const team=r.surface?.team??0,a=age(g,team);if(!roadSurfaced(r)||r.surface?.rail||a<6)continue;
  const rows=roadRows(corridorLine(r,g.state.seed,1.5,false),WAYS.lampStep/2),homes=near.filter(b=>b.team===team);
  for(let i=1;i<rows.length;i+=2){if(n>=WAYS.lamps)return;const q=rows[i],s=(i>>1)%2?1:-1,x=q.x+q.nx*s*2.35,z=q.z+q.nz*s*2.35;if(!seen(g,team,x,z)||g.height(x,z)<g.waterAt(x,z)+.2||!homes.some(b=>Math.hypot(b.x-x,b.z-z)<WAYS.lampReach)||near.some(b=>Math.abs(b.x-x)<b.w/2+.3&&Math.abs(b.z-z)<b.d/2+.3))continue;
   n++;const y=g.height(x,z);if(a===6){o.bar([x,y,z],[x,y+2.9,z],.11,DARK);o.bar([x-.22,y+2.55,z],[x+.22,y+2.55,z],.05,DARK);o.lamp(x,y+2.92,z,.17);o.bar([x,y+3.3,z],[x,y+3.42,z],.42,DARK);}
   else{const ex=x-q.nx*s*1.1,ez=z-q.nz*s*1.1;o.bar([x,y,z],[x,y+5.2,z],.12,STEEL);o.bar([x,y+5.15,z],[ex,y+5.35,ez],.09,STEEL);o.bar([ex,y+5.42,ez],[ex-q.nx*s*.5,y+5.42,ez-q.nz*s*.5],.24,STEEL,.1);o.lamp(ex-q.nx*s*.2,y+5.2,ez-q.nz*s*.2,.13);}}
 }
}
type Spot={x:number;z:number;w:number;d:number;id:number};
const hits=(a:Spot,b:Spot,all:readonly Building[],path:readonly number[][])=>{let n=0;for(let i=1;i<path.length;i++){const [x0,z0]=path[i-1],[x1,z1]=path[i],l=Math.hypot(x1-x0,z1-z0),k=Math.ceil(l/2);for(let j=0;j<=k;j++){const x=x0+(x1-x0)*j/k,z=z0+(z1-z0)*j/k;if(all.some(q=>q.id!==a.id&&q.id!==b.id&&Math.abs(q.x-x)<q.w/2+.6&&Math.abs(q.z-z)<q.d/2+.6))n++;}}return n;};
/** From every station and switch house to the buildings that are on the wire: each joins the line at the nearest place already reached. */
export function wires(g:Game,o:WayGeo,all:readonly Building[]){
 let poles=0;for(const t of g.state.tribes){if(t.age<7)continue;const grid=gridOf(g,t.id);if(!grid.stations.length)continue;
  const src=new Set(grid.stations.map(s=>s.id)),own=all.filter(b=>b.team===t.id),lit=new Set(grid.lamps.map(l=>l.x+','+l.z)),on:Spot[]=own.filter(b=>src.has(b.id)),todo:Spot[]=own.filter(b=>!src.has(b.id)&&(grid.wired.has(b.id)||b.type==='substation'||lit.has(b.x+','+b.z)));if(!on.length)continue;const start=on.shift()!,line:Spot[]=[start];todo.push(...on);
  while(todo.length){let best=Infinity,a=line[0],bi=0;for(const s of line)for(let i=0;i<todo.length;i++){const l=Math.hypot(s.x-todo[i].x,s.z-todo[i].z);if(l<best){best=l;a=s;bi=i;}}const b=todo.splice(bi,1)[0];line.push(b);if(best>200)continue;
   const ways=[[[a.x,a.z],[b.x,b.z]],[[a.x,a.z],[b.x,a.z],[b.x,b.z]],[[a.x,a.z],[a.x,b.z],[b.x,b.z]]],path=ways.map((w,i)=>({w,n:hits(a,b,all,w)+i*.4})).sort((p,q)=>p.n-q.n)[0].w,long=best>WAYS.longLine,high=long?WAYS.mastHigh:WAYS.poleHigh,step=long?34:WAYS.pole;
   let prev:{x:number;z:number;y:number;nx:number;nz:number}|null=null;const hold=(p:{x:number;z:number;y:number;nx:number;nz:number})=>{if(prev){const gap=Math.hypot(p.x-prev.x,p.z-prev.z);if(gap>.5)for(const s of long?[-1,0,1]:[-1,1])o.wire([prev.x+prev.nx*s*(long?1.5:.75),prev.y,prev.z+prev.nz*s*(long?1.5:.75)],[p.x+p.nx*s*(long?1.5:.75),p.y,p.z+p.nz*s*(long?1.5:.75)],gap*.035);}prev=p;};
   for(let i=1;i<path.length;i++){const [x0,z0]=path[i-1],[x1,z1]=path[i],l=Math.hypot(x1-x0,z1-z0);if(l<1)continue;const ux=(x1-x0)/l,uz=(z1-z0)/l,n=Math.max(1,Math.round(l/step)),edge=(q:Spot)=>Math.min(q.w,q.d)/2;
    if(i===1)hold({x:x0+ux*edge(a),z:z0+uz*edge(a),y:g.height(x0,z0)+Math.min(high-1,5.2),nx:-uz,nz:ux});
    for(let j=1;j<=n;j++){const end=j===n;if(end&&i===path.length-1){hold({x:x1-ux*edge(b),z:z1-uz*edge(b),y:g.height(x1,z1)+Math.min(high-1,5.2),nx:-uz,nz:ux});break;}
     const x=x0+ux*l*j/n,z=z0+uz*l*j/n;if(all.some(q=>Math.abs(q.x-x)<q.w/2+.25&&Math.abs(q.z-z)<q.d/2+.25)||g.height(x,z)<g.waterAt(x,z)+.1||poles>=WAYS.poles)continue;poles++;const y=g.height(x,z);if(!seen(g,t.id,x,z)){prev=null;continue;}
     if(long){// a lattice mast: four legs that lean together, braces, three arms
      const f=.85,top=y+WAYS.mastHigh+1;for(const [p,q] of [[-1,-1],[1,-1],[1,1],[-1,1]])o.bar([x+p*f,y-.1,z+q*f],[x+p*.12,top,z+q*.12],.13,STEEL,.13,false);for(let k=0;k<4;k++){const h0=WAYS.mastHigh*k/4,h1=WAYS.mastHigh*(k+1)/4,r0=f*(1-k/4)+.1,r1=f*(1-(k+1)/4)+.1;for(const s of [-1,1]){o.bar([x-r0,y+h0,z+s*r0],[x+r1,y+h1,z+s*r1],.07,STEEL,.07,false);o.bar([x+s*r0,y+h0,z-r0],[x+s*r1,y+h1,z+r1],.07,STEEL,.07,false);}}
      o.bar([x+uz*1.7,y+high+.35,z-ux*1.7],[x-uz*1.7,y+high+.35,z+ux*1.7],.14,STEEL);}
     else{const metal=t.age>=9;o.bar([x,y-.1,z],[x,y+high+.35,z],metal?.13:.17,metal?STEEL:POLE);o.bar([x+uz*.95,y+high-.12,z-ux*.95],[x-uz*.95,y+high-.12,z+ux*.95],.1,metal?STEEL:POLE);for(const s of [-1,1])o.bar([x+uz*.75*s,y+high-.08,z-ux*.75*s],[x+uz*.75*s,y+high+.1,z-ux*.75*s],.1,CLAY);}
     hold({x,z,y:y+high+.08,nx:-uz,nz:ux});}
   }}
 }
}
/** Trusses, hanging cables and stone parapets over the deck. */
export function bridgeWorks(g:Game,o:WayGeo){
 for(const b of g.state.buildings){const s=b.bridge as BridgeSpan|undefined;if(!s||b.hp<=0||b.build<1||!seen(g,b.team,b.x,b.z))continue;const kind=bridgeKindOf(s);if(kind!=='truss'&&kind!=='suspension'&&kind!=='arch')continue;
  const p=bridgeDeckPose(g,s),dx=s.bx-s.ax,dz=s.bz-s.az,L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L,y0=p.y-Math.tan(-p.pitch)*L/2,rise=Math.tan(-p.pitch)*L,at=(t:number,side:number,h:number)=>[s.ax+ux*t+uz*side,y0+rise*t/L+h,s.az+uz*t-ux*side],iron=age(g,b.team)>=6,W=BRIDGE_WIDTH/2-.08,beam=iron?IRON:TIMBER;
  if(kind==='arch'||iron)for(const [w0,w1,col] of (kind==='arch'?[[-W,W,STONE]]:[[-W,W,BED]]) as [number,number,C][])for(let i=0,n=Math.max(2,Math.round(L/6));i<n;i++)o.quad(at(L*i/n,w0,.13),at(L*(i+1)/n,w0,.13),at(L*(i+1)/n,w1,.13),at(L*i/n,w1,.13),col,.94+.06*(i%2)); // paved over the planks
  for(const e of [-W,W]){
   if(kind==='arch'){const n=Math.max(1,Math.round(L/8));for(let i=0;i<n;i++)o.bar(at(L*i/n,e,.45),at(L*(i+1)/n,e,.45),.34,STONE,.9);continue;}
   if(kind==='truss'){const n=Math.max(2,Math.round(L/4.2)),H=2.7;o.bar(at(L/n*.5,e,H),at(L-L/n*.5,e,H),.24,beam);o.bar(at(0,e,.1),at(L,e,.1),.24,beam);for(let i=0;i<n;i++){const a=L*i/n,m=L*(i+.5)/n,c1=L*(i+1)/n;o.bar(at(a,e,.1),at(m,e,H),.17,beam,.17,false);o.bar(at(m,e,H),at(c1,e,.1),.17,beam,.17,false);if(i)o.bar(at(a,e,.1),at(a,e,H),.12,beam,.12,false);}continue;}
   // hung: a tower at each end, one long cable a side, hangers to the deck
   const H=Math.min(11,3+L*.09),in0=Math.min(2.4,L*.08),n=Math.max(6,Math.round(L/4)),cable=(t:number)=>{const q=(t-in0)/(L-2*in0)*2-1;return .9+(H-.9)*q*q;};
   for(const t of [in0,L-in0])o.bar(at(t,e*1.04,-1.2),at(t,e*1.04,H+.5),iron?.42:.4,iron?IRON:TIMBER);
   let last=at(in0,e,H);for(let i=1;i<=n;i++){const t=in0+(L-2*in0)*i/n,q=at(t,e,cable(t));o.bar(last,q,.13,iron?DARK:ROPE,.13,false);if(i<n)o.wires.push(...q,...at(t,e,0));last=q;}
   o.bar(at(in0,e,H),at(-1.6,e,-.2),.13,iron?DARK:ROPE,.13,false);o.bar(at(L-in0,e,H),at(L+1.6,e,-.2),.13,iron?DARK:ROPE,.13,false);o.bar(at(0,e,.95),at(L,e,.95),.09,iron?DARK:ROPE);
  }
  if(kind==='suspension'){const H=Math.min(11,3+L*.09),in0=Math.min(2.4,L*.08);for(const t of [in0,L-in0])for(const h of [H+.2,H*.62])if(h>2.6)o.bar(at(t,-W*1.04,h),at(t,W*1.04,h),.32,iron?IRON:TIMBER);}
  if(kind==='truss'){const n=Math.max(2,Math.round(L/8.4));for(let i=1;i<n;i++)o.bar(at(L*i/n,-W,2.75),at(L*i/n,W,2.75),.14,beam);}
 }
}
/** Changes when anything drawn here would. */
export function waysKey(g:Game):string{
 let h=g.state.buildings.length;for(const b of g.state.buildings){const k=b.hp>0&&g.finished(b)?1:0;h=(h*31+b.id*2+k)|0;if(b.bridge)h=(h*31+Math.round((b.build??0)*4)+(g.exploredAt(b.x,b.z)?7:0))|0;}
 const r=routeCorridors(g).filter(q=>q.surface).map(q=>`${q.id}:${roadSurfaced(q)?1:0}:${q.surface!.rail?Math.floor(q.surface!.rail.progress/q.surface!.rail.need*q.len/2.5):-1}:${q.pts.length}:${g.exploredAt(q.ax,q.az)?1:0}${g.exploredAt(q.bx,q.bz)?1:0}`).join();
 const e=g.state.tribes.map(t=>t.age<6?'':t.age<7?'6':(()=>{const q=gridOf(g,t.id);return `${t.age}/${[...q.wired].join('.')}/${q.lamps.length}/${q.stations.map(s=>s.id).join('.')}`;})()).join('|');
 return h+'#'+r+'#'+e+'#'+g.world.waterY;
}
export function buildWays(g:Game):WayGeo{const o=new WayGeo(),all=standingAt(g).filter(b=>!b.bridge);rails(g,o);lamps(g,o,all);wires(g,o,all);bridgeWorks(g,o);return o;}
export const WAY_LAMP=LAMP;
