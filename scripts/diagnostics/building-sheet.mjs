// Contact sheets of building models without a graphics card: the game's own specs, meshes and texture layers, drawn by a small software renderer.
// node --experimental-strip-types --no-warnings --import ./scripts/game-loader.mjs scripts/diagnostics/building-sheet.mjs <plan.json> <out.ppm>
// plan: {cols,cell,w,h,pitch,yaw,tier,night,snow,items:[{type,era,civ,habitat,id,storeys,prosperity,label,...}]}. Writes <out>.json with label places.
import {readFileSync,writeFileSync} from 'node:fs';
import {BUILDINGS} from '../../src/game/constants.ts';
import {presetSkin} from '../../src/scene/civSkin.ts';
import {carvedBuildingSpec} from '../../src/scene/buildingStyleMap.ts';
import {buildCarvedMesh} from '../../src/scene/carvedMesh.ts';
import {generateMaterialSet} from '../../src/scene/buildingTextures.ts';
import {samplePane,PANE_BASE,paneDecode} from '../../src/scene/build3d/panes.ts';
import {WonderLayer,wonderScaleOf} from '../../src/scene/wonderLayer.ts';
import {specTriangles} from '../../src/scene/buildingParts.ts';

const plan=JSON.parse(readFileSync(process.argv[2],'utf8')),out=process.argv[3];
const W=plan.w??1600,H=plan.h??1000,AA=plan.aa??2,cols=plan.cols??7,cell=plan.cell??14,cellZ=plan.cellZ??cell,tier=plan.tier??0,night=plan.night??0,snow=plan.snow??0;
const atlas=generateMaterialSet(128),S=atlas.size;
const tris=[];// flat arrays: 9 pos,3 n,3 col,6 uv,layer,glow
const flat=m=>{if(!m.index)return m;const n=m.index.length,pick=(a,k)=>{const o=new a.constructor(n*k);for(let i=0;i<n;i++)for(let j=0;j<k;j++)o[i*k+j]=a[m.index[i]*k+j];return o;};return {positions:pick(m.positions,3),normals:pick(m.normals,3),uvs:pick(m.uvs,2),colors:pick(m.colors,3),grain:pick(m.grain,1),bm:pick(m.bm,4)};};
const push=(m0,ox,oz,ry)=>{const m=flat(m0);const c=Math.cos(ry),s=Math.sin(ry);for(let i=0;i<m.positions.length/3;i+=3){const t=new Float32Array(25);
 for(let k=0;k<3;k++){const x=m.positions[(i+k)*3],y=m.positions[(i+k)*3+1],z=m.positions[(i+k)*3+2];t[k*3]=x*c+z*s+ox;t[k*3+1]=y;t[k*3+2]=-x*s+z*c+oz;t[15+k*2]=m.uvs[(i+k)*2];t[16+k*2]=m.uvs[(i+k)*2+1];}
 const n=m.normals,j=i*3;t[9]=n[j]*c+n[j+2]*s;t[10]=n[j+1];t[11]=-n[j]*s+n[j+2]*c;for(let k=0;k<3;k++)t[12+k]=m.colors[j+k];t[21]=m.bm[i*4]-1;t[22]=m.grain[i]>=PANE_BASE?m.grain[i]:0;t[23]=m.bm[i*4+3]/255+ox*.37+oz*.11;tris.push(t);}};
const personSpec={family:'p',variantKey:'p',footprint:{w:1,d:1},notes:{reference:''},parts:[
 {shape:'cylinder',mat:'clothBlue',size:[.5,.95,.36],pos:[0,.0,0],lod:2,sides:7},{shape:'cylinder',mat:'cloth',size:[.4,.55,.46],pos:[0,.85,0],lod:2,sides:7},{shape:'sphere',mat:'woodLight',size:[.26,.3,.26],pos:[0,1.42,0],lod:2}]};
const person=buildCarvedMesh(personSpec,2),labels=[],stats=[];
plan.items.forEach((it,i)=>{const cx=(i%cols-(cols-1)/2)*cell,cz=(Math.floor(i/cols))*cellZ;
 if(it.blank)return;
 const base=BUILDINGS[it.type]??{w:it.w,d:it.d},fw=it.w??base.w,fd=it.d??base.d;let spec=null,err='';
 if(it.wonder){const k=wonderScaleOf(it.wonder);try{spec=WonderLayer.specFor({id:it.id??i+1,team:0,family:it.wonder,x:0,z:0,w:fw,d:fd,yaw:0,seed:it.seed??7,progress:1,era:it.era??6,wealth:.7},it.civ?presetSkin(it.civ):null,it.level??4);const m=buildCarvedMesh(spec,it.tier??tier);if(spec.family!=='late-wonder'){m.positions=m.positions.map((v,j)=>v*(j%3===1?k.y:k.xz));}push(m,cx,cz,it.yaw??plan.turn??.5);stats.push([it.label??it.wonder,...[0,1,2].map(t=>specTriangles(spec,t)),'-']);}catch(e){err=String(e.message);}
  labels.push({x:cx,z:cz+cellZ*.46,text:(it.label??it.wonder)+(err?' ERR '+err:'')});return;}
 try{spec=carvedBuildingSpec({worldSeed:it.seed??11,id:it.id??i+1,type:it.type,era:it.era??4,...(it.civ?{skin:presetSkin(it.civ)}:{}),...(it.habitat?{habitat:it.habitat}:{}),settlementSeed:it.town??1,footprint:{w:fw,d:fd},prosperity:it.prosperity??.7,...(it.storeys?{storeys:it.storeys}:{}),...(it.extra??{})});}catch(e){err=String(e.message);}
 if(spec){push(buildCarvedMesh(spec,it.tier??tier),cx,cz,it.yaw??plan.turn??.5);stats.push([it.label??it.type,specTriangles(spec,0),specTriangles(spec,1),specTriangles(spec,2),Math.max(...spec.parts.map(p=>p.pos[1]+p.size[1])).toFixed(1)]);}
 if(plan.people!==false)push(person,cx+fw/2+.5,cz+fd/2+.3,0);
 labels.push({x:cx,z:cz+cellZ*.46,text:(it.label??it.type)+(err?' ERR '+err:spec?'':' (none)')});});
const rows=Math.ceil(plan.items.length/cols),pitch=(plan.pitch??42)*Math.PI/180,yaw=(plan.yaw??0)*Math.PI/180;
const eye=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],norm=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const X=norm(cross([0,1,0],eye)),Y=cross(eye,X);
const gw=cols*cell,gd=rows*cellZ,corners=[];for(const x of[-gw/2,gw/2])for(const z of[-cellZ/2,gd-cellZ/2])corners.push([x,0,z]);
const dt=(a,x,y,z)=>a[0]*x+a[1]*y+a[2]*z;let lx=1e9,hx=-1e9,ly=1e9,hy=-1e9;for(const p of corners){const x=dt(X,...p),y=dt(Y,...p);lx=Math.min(lx,x);hx=Math.max(hx,x);ly=Math.min(ly,y);hy=Math.max(hy,y);}hy+=(plan.headroom??6);
const w=W*AA,h=H*AA,sc=Math.min(w/(hx-lx),h/(hy-ly)),ox=w/2-(lx+hx)/2*sc,oy=h/2+(ly+hy)/2*sc;
function raster(ax,ay,az,w,h,sc,ox,oy,keep){const depth=new Float32Array(w*h).fill(-1e9),face=keep?new Int32Array(w*h).fill(-1):null,uv=keep?new Float32Array(w*h*2):null;
 for(let k=0;k<tris.length;k++){const t=tris[k],p=[0,1,2].map(i=>[ox+sc*dt(ax,t[i*3],t[i*3+1],t[i*3+2]),oy-sc*dt(ay,t[i*3],t[i*3+1],t[i*3+2]),dt(az,t[i*3],t[i*3+1],t[i*3+2])]);
  const [a,b,c]=p,ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1],det=ux*vy-vx*uy;if(Math.abs(det)<1e-7)continue;
  const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5)),x1=Math.min(w-1,Math.floor(Math.max(a[0],b[0],c[0])+.5)),y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5)),y1=Math.min(h-1,Math.floor(Math.max(a[1],b[1],c[1])+.5));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const dx=x-a[0],dy=y-a[1],u=(dx*vy-vx*dy)/det,v=(ux*dy-dx*uy)/det;if(u<-1e-4||v<-1e-4||u+v>1.0002)continue;const z=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]),q=y*w+x;if(z<=depth[q])continue;depth[q]=z;if(keep){face[q]=k;const m=1-u-v;uv[q*2]=m*t[15]+u*t[17]+v*t[19];uv[q*2+1]=m*t[16]+u*t[18]+v*t[20];}}}
 return {depth,face,uv};}
const L=norm(plan.sun??[-.75,.95,.55]),LX=norm(cross([0,1,0],L)),LY=cross(L,LX);
let sl=1e9,sh=-1e9,tl=1e9,th=-1e9;for(const t of tris)for(let i=0;i<3;i++){const x=dt(LX,t[i*3],t[i*3+1],t[i*3+2]),y=dt(LY,t[i*3],t[i*3+1],t[i*3+2]);sl=Math.min(sl,x);sh=Math.max(sh,x);tl=Math.min(tl,y);th=Math.max(th,y);}
const sm=3000,ss=(sm-20)/Math.max(sh-sl,th-tl),sox=10-sl*ss,soy=sm-10+tl*ss,sun=raster(LX,LY,L,sm,sm,ss,sox,soy,false),cam=raster(X,Y,eye,w,h,sc,ox,oy,true);
const vis=(x,y,z)=>{const i=Math.round(sox+ss*dt(LX,x,y,z)),j=Math.round(soy-ss*dt(LY,x,y,z)),d=dt(L,x,y,z)+.09;if(i<1||j<1||i>=sm-1||j>=sm-1)return 1;let n=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(sun.depth[(j+a)*sm+i+b]<=d)n++;return n/9;};
const acc=new Float32Array(W*H*3),ground=plan.ground??[.43,.47,.29],fr=v=>v-Math.floor(v);
for(let j=0;j<h;j++)for(let i=0;i<w;i++){const q=j*w+i,f=cam.face[q],sx=(i-ox)/sc,sy=(oy-j)/sc;let nx=0,ny=1,nz=0,r,g,b,z=cam.depth[q],layer=-1,glow=0,ao=1,code=0,gloss=0,tone=0,seed=0;
 if(f>=0){const t=tris[f];nx=t[9];ny=t[10];nz=t[11];r=t[12];g=t[13];b=t[14];layer=t[21];code=t[22];seed=t[23];}
 else{z=-(X[1]*sx+Y[1]*sy)/eye[1];r=ground[0];g=ground[1];b=ground[2];}
 const px=X[0]*sx+Y[0]*sy+eye[0]*z,py=X[1]*sx+Y[1]*sy+eye[1]*z,pz=X[2]*sx+Y[2]*sy+eye[2]*z;
 r=r*r;g=g*g;b=b*b;
 let tu=cam.uv[q*2],tv=cam.uv[q*2+1];if(code){const d=paneDecode(code);tu*=d.bw/1.8;tv*=d.bh/1.8;}
 if(layer>=0&&layer<atlas.layers){const o=((layer*S+Math.floor(fr(tv)*S))*S+Math.floor(fr(tu)*S))*4,cv=1.14*(.15+.85*atlas.b[o+1]/255);r*=atlas.a[o]/255*cv;g*=atlas.a[o+1]/255*cv;b*=atlas.a[o+2]/255*cv;}
 else if(f<0){const n=.94+.12*fr(Math.sin(Math.floor(px*3)*12.9+Math.floor(pz*3)*78.2)*43758.5);r*=n;g*=n;b*=n;}
 if(code){const p=samplePane(code,cam.uv[q*2],cam.uv[q*2+1],seed,[r,g,b],1.2/sc);r=p.r;g=p.g;b=p.b;gloss=p.gloss;glow=p.glow;tone=p.tone;}
 if(snow>0&&ny>.35){const k=snow*Math.min(1,(ny-.35)*3);r+=(.86-r)*k;g+=(.9-g)*k;b+=(.96-b)*k;}
 const lam=Math.max(0,nx*L[0]+ny*L[1]+nz*L[2]),lit=lam>0?lam*vis(px+nx*.05,py+ny*.05,pz+nz*.05):0;
 if(j>2&&i>2&&j<h-3&&i<w-3){let o=0;for(const [a,c] of [[7,0],[-7,0],[0,7],[0,-7],[14,14],[-14,14],[14,-14],[-14,-14]]){const qq=Math.min(h-1,Math.max(0,j+c))*w+Math.min(w-1,Math.max(0,i+a)),dz=cam.depth[qq]-z;if(dz>.25&&dz<5)o++;}ao=1-o*.045;}
 const up=.5+.5*ny;let R,G,B;
 if(night){R=r*(.055+.05*up+.06*lit)*ao;G=g*(.07+.06*up+.075*lit)*ao;B=b*(.12+.1*up+.12*lit)*ao;if(glow>0){R+=glow*1.15;G+=glow*(.66+.3*tone);B+=glow*(.22+.62*tone);}}
 else{R=r*((.34+.2*up)*ao+1.5*lit);G=g*((.37+.24*up)*ao+1.38*lit);B=b*((.42+.32*up)*ao+1.16*lit);if(gloss>0){const k=gloss*(.35+.4*Math.max(0,nx*.5+nz*.3));R+=.10*k;G+=.14*k;B+=.19*k;}}
 const o=(Math.floor(j/AA)*W+Math.floor(i/AA))*3;acc[o]+=R;acc[o+1]+=G;acc[o+2]+=B;}
const px=Buffer.alloc(W*H*3);for(let i=0;i<px.length;i++){const v=acc[i]/(AA*AA);px[i]=Math.max(0,Math.min(255,Math.round(255*Math.pow(v/(1+v*.18),1/2.2))));}
writeFileSync(out,Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`),px]));
writeFileSync(out+'.json',JSON.stringify(labels.map(l=>({text:l.text,x:Math.round((ox+sc*dt(X,l.x,0,l.z))/AA),y:Math.round((oy-sc*dt(Y,l.x,0,l.z))/AA)}))));
if(plan.stats!==false){const m=k=>Math.round(stats.reduce((s,r)=>s+r[k],0)/Math.max(1,stats.length));console.log(`models ${stats.length} mean triangles near ${m(1)} mid ${m(2)} far ${m(3)}`);if(plan.stats==='all')for(const s of stats)console.log(s.join(' '));}
