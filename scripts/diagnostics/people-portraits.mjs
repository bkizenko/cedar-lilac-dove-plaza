// Offline thumbnail bake. Run with Node 22, --experimental-strip-types --import ./scripts/game-loader.mjs.
// Same geometry, procedural texture atlas and tints as live settlements. No runtime GPU or save needed.
import {mkdirSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {BUILDINGS} from '../../src/game/constants.ts';
import {presetSkin} from '../../src/scene/civSkin.ts';
import {CIV_IDS} from '../../src/scene/civStyles.ts';
import {carvedBuildingSpec} from '../../src/scene/buildingStyleMap.ts';
import {buildCarvedMesh} from '../../src/scene/carvedMesh.ts';
import {generateMaterialSet} from '../../src/scene/buildingTextures.ts';
import {seededRandom} from '../../src/scene/buildingParts.ts';

const {PNG}=createRequire(import.meta.url)('playwright-core/lib/utilsBundle');
const atlas=generateMaterialSet(192);
const add=(a,b)=>a.map((q,i)=>q+b[i]),mul=(a,k)=>a.map(q=>q*k);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>mul(a,1/Math.hypot(...a));
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const clamp=x=>Math.max(0,Math.min(1,x));
const light=unit([-.72,1,.58]);

function model(civ,type,id,era,offset){
 const {w,d}=BUILDINGS[type];
 const spec=carvedBuildingSpec({worldSeed:11,id,type,era,skin:presetSkin(civ),settlementSeed:1,footprint:{w,d},prosperity:.7});
 const {positions:p,normals:n,colors:c,uvs:t,bm}=buildCarvedMesh(spec,0),out=[];
 for(let i=0;i<p.length/3;i+=3){
  const v=[0,1,2].map(j=>add(offset,Array.from(p.subarray((i+j)*3,(i+j+1)*3))));
  out.push({v,n:n.slice(i*3,i*3+3),c:c.slice(i*3,i*3+3),uv:t.slice(i*2,i*2+6),layer:bm[i*4]-1});
 }
 return out;
}

// Orthographic stills with a depth buffer for each of the camera and the sun.
function view(tris,eye,w,h,pad){
 const x=unit(cross([0,1,0],eye)),y=cross(eye,x);
 const pts=tris.flatMap(t=>t.v),extent=a=>{
  let l=Infinity,r=-Infinity;
  for(const p of pts){const v=dot(a,p);l=Math.min(v,l);r=Math.max(v,r)}
  return [(l+r)/2,r-l];
 };
 const [cx,dx]=extent(x),[cy,dy]=extent(y),s=pad*Math.min(w/dx,h/dy),ox=w/2-cx*s,oy=h/2+cy*s;
 const X=p=>ox+s*dot(p,x),Y=p=>oy-s*dot(p,y);
 const depth=new Float32Array(w*h).fill(-Infinity);
 const face=new Int32Array(w*h).fill(-1),uv=new Float32Array(w*h*2);
 for(let k=0;k<tris.length;k++){
  const t=tris[k],[a,b,c]=t.v;
  const x0=X(a),y0=Y(a),ax=X(b)-x0,ay=Y(b)-y0,bx=X(c)-x0,by=Y(c)-y0,det=ax*by-bx*ay;
  if(Math.abs(det)<1e-6)continue;
  const z0=dot(a,eye),za=dot(b,eye)-z0,zb=dot(c,eye)-z0;
  const l=Math.max(0,Math.floor(x0+Math.min(0,ax,bx))),r=Math.min(w-1,Math.ceil(x0+Math.max(0,ax,bx)));
  const top=Math.max(0,Math.floor(y0+Math.min(0,ay,by))),end=Math.min(h-1,Math.ceil(y0+Math.max(0,ay,by)));
  for(let j=top;j<=end;j++)for(let i=l;i<=r;i++){
   const u=((i-x0)*by-(j-y0)*bx)/det,v=((j-y0)*ax-(i-x0)*ay)/det;
   if(u<0||v<0||u+v>1)continue;
   const pos=j*w+i,z=z0+u*za+v*zb;if(z<=depth[pos])continue;
   depth[pos]=z;face[pos]=k;
   for(let f=0;f<2;f++)uv[pos*2+f]=(1-u-v)*t.uv[f]+u*t.uv[f+2]+v*t.uv[f+4];
  }
 }
 return {s,depth,face,uv,at(i,j){
  const p=add(mul(x,(i-ox)/s),mul(y,(oy-j)/s)),z=depth[j*w+i];
  return add(p,mul(eye,isFinite(z)?z:-p[1]/eye[1]));
 },visibility(p){
  const i=Math.round(X(p)),j=Math.round(Y(p)),z=dot(eye,p)+.045;
  if(i<1||j<1||i>=w-1||j>=h-1)return 1;
  let n=0;for(let o=-1;o<=1;o++)for(let m=-1;m<=1;m++)if(depth[(j+o)*w+i+m]<=z)n++;
  return n/9;
 }};
}

function portrait(tris,file,width=480){
 const aa=2,w=width*aa,h=w*2/3,eye=unit([.54,.52,1]);
 const cam=view(tris,eye,w,h,.88),sun=view(tris,light,1024,1024,.94);
 const image=new PNG({width,height:h/aa}),acc=new Float32Array(width*h/aa*3),r=seededRandom(71);
 const {depth,face,uv,s}=cam;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const q=j*w+i,t=tris[face[q]],p=cam.at(i,j),lit=sun.visibility(p);
  const dest=(Math.floor(j/aa)*width+Math.floor(i/aa))*3;
  let ao=0;
  if(t){
   for(const rad of [s*.09,s*.31,s*.83])for(let d=0;d<8;d++){
    const u=i+Math.round(rad*Math.cos(d*.7854)),v=j+Math.round(rad*Math.sin(d*.7854));
    const dz=(depth[v*w+u]-depth[q])*s/rad;if(dz>.33&&dz<7)ao+=Math.min(1,dz-.33);
   }
  }
  const vignette=1-.14*((i/w-.5)**2+(j/h-.5)**2),fog=.25*clamp(1-j/h*1.65);
  const wrap=z=>Math.floor((z-Math.floor(z))*atlas.size);
  const m=((t?.layer*atlas.size+wrap(uv[2*q+1]))*atlas.size+wrap(uv[2*q]))*4;
  const grain=(r()-.5)*6+Math.sin(p[2]*2.6+Math.sin(p[0]*1.7))*1.7;
  for(let k=0;k<3;k++){
   let value;
   if(t){
    const tex=t.layer<0?1:Math.sqrt(1.14*atlas.a[m+k]/255*(.15+.85*atlas.b[m+1]/255));
    const diffuse=Math.max(0,dot(t.n,light))*lit;
    value=t.c[k]*255*tex*(.65+.045*k+.08*t.n[1]+(.64-.075*k)*diffuse)*(1-ao*.026)+grain*.35;
   }else{
    value=([208,177,136][k]+grain)*(1-.084*(j/h))*(.64+lit*.36);
   }
   acc[dest+k]+=(value*(1-fog)+[243,220,190][k]*fog)*vignette/(aa*aa);
  }
 }
 for(let i=0;i<acc.length/3;i++){
  for(let k=0;k<3;k++)image.data[4*i+k]=Math.round(255*clamp(acc[3*i+k]/255));
  image.data[i*4+3]=255;
 }
 writeFileSync(file,PNG.sync.write(image,{colorType:2}));
}

const folder=process.argv[2]??'public/peoples';
mkdirSync(folder,{recursive:true});
for(const civ of process.argv.slice(3).length?process.argv.slice(3):CIV_IDS){
 if(!CIV_IDS.includes(civ))throw Error('Unknown preset');
 const hall=model(civ,'townhall',3,3,[-2,0,-2]),home=model(civ,'house',5,3,[5.75,0,2]);
 portrait([...hall,...home],folder+'/'+civ+'.png');
 console.log(civ,hall.length,home.length);
}
