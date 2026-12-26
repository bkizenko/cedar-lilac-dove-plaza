import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {Game} from '../game/sim';
import {dawnLine,duskglass} from '../game/eras/solar/dawn';
import {landformsOf,stormNow,GROUND,type FormKind,type Landform} from '../game/eras/solar/ground';
import type {WorldKind} from '../game/eras/solar/system';

/** The landmarks, loose stones, plumes and blown stuff of another world. The landmarks themselves are decided in game/eras/solar/ground.ts; here they get a body. */
const noise=(x:number,y:number,z:number)=>{const s=Math.sin(x*12.9898+y*78.233+z*37.719)*43758.5453;return s-Math.floor(s);};
const soft=(x:number,y:number,z:number)=>Math.sin(x*2.1+z*1.3+1.7)*.5+Math.sin(y*2.7-x*1.9+.4)*.3+Math.sin(z*3.3+y*1.1+2.2)*.3;
const HOT=[9,2.4,.5] as const;
type Paint=(x:number,y:number,z:number)=>number|readonly [number,number,number];
/** Give a body its colours, a grain on every face, and flat faces. */
function body(g:THREE.BufferGeometry,paint:Paint,smooth=false){
 const out=g.index?g.toNonIndexed():g;for(const k of Object.keys(out.attributes))if(k!=='position')out.deleteAttribute(k);const p=out.getAttribute('position'),c=new Float32Array(p.count*3);
 for(let f=0;f<p.count;f+=3){const mx=(p.getX(f)+p.getX(f+1)+p.getX(f+2))/3,my=(p.getY(f)+p.getY(f+1)+p.getY(f+2))/3,mz=(p.getZ(f)+p.getZ(f+1)+p.getZ(f+2))/3;
  for(let i=f;i<f+3;i++){const t=smooth?paint(p.getX(i),p.getY(i),p.getZ(i)):paint(mx,my,mz);if(typeof t==='number'){const k=t*(smooth?1:.93+.14*noise(mx,my,mz));c[i*3]=c[i*3+1]=c[i*3+2]=k;}else c.set(t,i*3);}}
 out.setAttribute('color',new THREE.BufferAttribute(c,3));if(smooth){const n=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const v=new THREE.Vector3(p.getX(i),p.getY(i),p.getZ(i)).normalize();n.set([v.x,v.y*.7+.3,v.z],i*3);}out.setAttribute('normal',new THREE.BufferAttribute(n,3));}else out.computeVertexNormals();
 return out;
}
/** Rings stacked into a solid: [height, half width] from the foot up. */
function turned(rows:readonly (readonly [number,number])[],round:number,rough:number,paint:Paint,bump=3.1){
 const pos:number[]=[],idx:number[]=[];rows.forEach(([y,r],j)=>{for(let i=0;i<round;i++){const a=i/round*Math.PI*2,k=1+rough*(soft(Math.cos(a)*bump,y*1.4,Math.sin(a)*bump)+.35*(noise(i,j,3)-.5));pos.push(Math.cos(a)*r*k,y,Math.sin(a)*r*k);}});
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<round;i++){const a=j*round+i,b=j*round+(i+1)%round,c=a+round,d=b+round;idx.push(a,c,b,b,c,d);}
 const top=rows.length-1,y=rows[top][0];pos.push(0,y,0);const t=pos.length/3-1;for(let i=0;i<round;i++)idx.push(top*round+i,t,top*round+(i+1)%round);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);return body(g,paint);
}
function stone(detail:number,seed:number,paint:Paint=(_x,y)=>.82+.22*y){
 const g=new THREE.IcosahedronGeometry(1,detail),p=g.getAttribute('position');for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.82+.2*soft(x*1.6+seed,y*1.6,z*1.6-seed)+.1*soft(x*4+seed,y*4,z*4);p.setXYZ(i,x*k,Math.max(-.25,y*k*.55+.42),z*k);}
 return body(g,paint);
}
const bands=(y:number,n:number)=>[.78,1.08,.9,1.2,.84,1.02][Math.floor(y*n+.2*Math.sin(y*31))%6]??1;
/** Unit bodies: one metre in half width, one metre high. */
export const FORM_BODIES:Readonly<Record<FormKind,()=>THREE.BufferGeometry>>={
 boulder:()=>mergeGeometries([stone(2,1.3),stone(1,4.1).scale(.34,.4,.34).translate(.95,-.05,.35),stone(1,7.7).scale(.22,.3,.22).translate(-.8,-.05,.75)])!,
 mesa:()=>turned([[-.1,1.28],[.06,1.14],[.2,.98],[.34,.86],[.36,.8],[.5,.79],[.52,.74],[.66,.73],[.68,.78],[.8,.77],[.82,.71],[.95,.7],[1,.6]],26,.13,(x,y,z)=>y>.97?1.12:y<.3?.86:bands(y,9)*(.94+.1*soft(x*5,y,z*5)),2.2),
 arch:()=>{const g=new THREE.TorusGeometry(.8,.2,9,30,Math.PI),p=g.getAttribute('position');for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(y,x),cx=Math.cos(a)*.8,cy=Math.sin(a)*.8,k=1+.35*soft(x*3,y*3,z*3)+.55*(1-Math.sin(Math.max(0,a)))**2;p.setXYZ(i,cx+(x-cx)*k,(cy+(y-cy)*k)*1.02-.08,z*k*1.25);}return body(g,(_x,y)=>bands(Math.max(0,y),8));},
 spire:()=>mergeGeometries(([[0,0,.42,1,.06,.03],[.42,.18,.3,.7,.3,.1],[-.36,.3,.28,.6,-.28,.2],[.08,-.45,.3,.78,.04,-.3],[-.42,-.25,.22,.46,-.34,-.2],[.55,-.3,.18,.36,.4,-.22]] as const).map(([x,z,r,h,lx,lz],k)=>{
  const g=new THREE.ConeGeometry(r,h,5,3),p=g.getAttribute('position');for(let i=0;i<p.count;i++){const y=(p.getY(i)+h/2)/h,w=1+.18*(noise(i,k,1)-.5);p.setXYZ(i,p.getX(i)*w+lx*y*h*.6,y*h*1.02-.05,p.getZ(i)*w+lz*y*h*.6);}g.rotateY(k*1.3);g.translate(x,0,z);return body(g,(_x,y)=>.8+.5*y);}))!,
 pillar:()=>turned([[-.05,1.1],[.05,.78],[.16,.58],[.3,.5],[.42,.56],[.52,.46],[.64,.4],[.74,.5],[.8,.82],[.88,.88],[.95,.66],[1,.3]],11,.16,(_x,y)=>y>.77?1.15:bands(y,7),1.7),
 cone:()=>turned([[-.05,1.15],[.05,1],[.17,.82],[.32,.64],[.5,.47],[.7,.33],[.9,.24],[1,.22],[.98,.17],[.84,.13]],24,.1,(x,y,z)=>{const a=Math.atan2(z,x),run=Math.abs(Math.sin(a*2.5+Math.sin(y*7)*.35));return Math.hypot(x,z)<.17&&y>.8||run<.07+.05*y&&y>.12?HOT:.62+.4*y;},2.8),
 column:()=>{const l:THREE.BufferGeometry[]=[];for(let q=-3;q<=3;q++)for(let r=Math.max(-3,-q-3);r<=Math.min(3,-q+3);r++){const x=(q+r/2)*.3,z=r*.26,d=Math.hypot(x,z);if(d>.95)continue;const h=Math.max(.12,(1-d*.62)*(.62+.42*noise(q,r,5)));l.push(body(new THREE.CylinderGeometry(.172,.172,h+.1,6).translate(x,h/2-.05,z),(_x,y)=>y>h-.02?1.1:.72+.14*noise(q,r,9)));}return mergeGeometries(l)!;},
 vent:()=>turned([[-.1,1.15],[.12,.98],[.4,.74],[.7,.5],[.92,.3],[1,.2],[.9,.13],[.4,.08]],18,.12,(x,y,z)=>Math.hypot(x,z)<.16&&y>.35?.25:.95+.2*y,2.4),
 cloud:()=>{ // a tower of cloud, wide and flat below and heaped above; its edges melt away in the material
  const l:THREE.BufferGeometry[]=[];for(let i=0;i<18;i++){const t=(i%9)/8,a=i*2.4,w=(1-t*.75)*(.3+.6*noise(i,1,2)),r=(.46-.2*t)*(.75+.5*noise(i,5,6));
   const g=new THREE.IcosahedronGeometry(1,2);const n=g.getAttribute('position').clone();g.deleteAttribute('uv');g.setAttribute('normal',n);g.scale(r,r*.8,r);g.setAttribute('normal',n);g.translate(Math.cos(a)*w,.1+t*.82,Math.sin(a)*w);l.push(g);}
  return mergeGeometries(l)!;},
};
/** What drifts in the air: colour, how fast it falls and is blown, how big, how long drawn out, how much on a still day. */
type Drift={tint:string;fall:number;wind:number;size:number;long:number;calm:number;/** some of it glows */spark?:string};
const DRIFT:Partial<Record<WorldKind,Drift>>={
 redDesert:{tint:'#d9a27a',fall:.15,wind:9,size:.1,long:5,calm:.16},saltWorld:{tint:'#f4efe8',fall:.1,wind:8,size:.09,long:4,calm:.12},fireMoon:{tint:'#3a332e',fall:.9,wind:1.4,size:.13,long:1,calm:.7,spark:'#ff8a2a'},
 hazeMoon:{tint:'#e9b566',fall:2.2,wind:1,size:.13,long:2.4,calm:.2},geyserMoon:{tint:'#ffffff',fall:.35,wind:.3,size:.09,long:1,calm:.8},greenhouse:{tint:'#f0cf8a',fall:1.6,wind:6,size:.11,long:4,calm:.3},
 gasGiant:{tint:'#f2dfc0',fall:.2,wind:11,size:.12,long:7,calm:.3},dawnWorld:{tint:'#ffd9b8',fall:.12,wind:10,size:.09,long:5,calm:.2,spark:'#ffe9c4'},iceGiant:{tint:'#e9fbff',fall:.6,wind:12,size:.11,long:6,calm:.35},
};
const BOX=[150,46,150] as const,FLECKS=900,PUFFS=16;
const quad=()=>{const p=new THREE.PlaneGeometry(2,2),g=new THREE.InstancedBufferGeometry();g.index=p.index;g.setAttribute('position',p.getAttribute('position'));return g;};

export class StrangeLand{
 readonly group=new THREE.Group();private drift:THREE.ShaderMaterial|null=null;private plume:THREE.ShaderMaterial|null=null;private mist:THREE.ShaderMaterial|null=null;private clock=0;private own:{dispose():void}[]=[];private scene:THREE.Scene;
 constructor(scene:THREE.Scene,game:Game){
  this.scene=scene;this.group.name='strange-land';scene.add(this.group);const a=game.state.away,k=a?.kind,look=a?.look;if(!a||!k||!look||!a.at)return;
  const low=new THREE.Color(look.low),high=new THREE.Color(look.high),list=landformsOf(game),m=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),at=new THREE.Vector3(),by=new THREE.Vector3(),tone=new THREE.Color();
  const rock=new THREE.MeshStandardMaterial({vertexColors:true,roughness:k==='iceMoon'||k==='geyserMoon'||k==='frozenSea'?.38:.95,metalness:0}),mist=this.mist=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,uniforms:{uLow:{value:low.clone()},uHigh:{value:high.clone()},uSky:{value:new THREE.Color(look.sky)},uSun:{value:new THREE.Vector3(.4,.6,.3)},uLight:{value:1},uTime:{value:0}},
   vertexShader:`varying vec3 vN;varying vec3 vP;varying float vUp;varying float vFar;varying vec3 vE;void main(){mat4 m=modelMatrix*instanceMatrix;vec4 w=m*vec4(position,1.);vN=normalize(mat3(m)*normal);vP=w.xyz;vUp=position.y;vE=normalize(cameraPosition-w.xyz);vec4 c=viewMatrix*w;vFar=-c.z;gl_Position=projectionMatrix*c;}`,
   fragmentShader:`uniform vec3 uLow,uHigh,uSky,uSun;uniform float uLight,uTime;varying vec3 vN;varying vec3 vP;varying float vUp;varying float vFar;varying vec3 vE;float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
    void main(){vec3 q=vP*.22+vec3(uTime*.05,0.,0.);float w=n(q)*.6+n(q*2.3)*.4,e=max(0.,dot(normalize(vN),vE));float k=smoothstep(.12,.85,e-.28*(1.-w))*(.55+.35*w)*smoothstep(-.02,.22,vUp);if(k<.01)discard;
     float s=.5+.5*dot(normalize(vN+(w-.5)*.9),normalize(uSun));vec3 c=mix(mix(uLow,uSky,.5),uHigh*1.25+.06,clamp(s*.75+vUp*.35,0.,1.))*uLight;c=mix(c,uSky*uLight,smoothstep(120.,620.,vFar)*.7);gl_FragColor=vec4(c,k*(1.-smoothstep(480.,700.,vFar)));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`});this.own.push(rock,mist);
  const put=(kind:FormKind,rows:readonly Landform[],make=FORM_BODIES[kind])=>{const cloud=kind==='cloud';
   if(!rows.length)return;const g=make(),mesh=new THREE.InstancedMesh(g,cloud?mist:rock,rows.length);this.own.push(g);rows.forEach((f,i)=>{at.set(f.x,game.height(f.x,f.z)-(cloud?f.h*.35:.12),f.z);q.setFromAxisAngle(up,f.turn);by.set(f.r,f.h,f.r);mesh.setMatrixAt(i,m.compose(at,q,by));if(!cloud)mesh.setColorAt(i,tone.copy(low).lerp(high,cloud?1.05+.35*f.v:.3+.45*f.v));});
   mesh.name='strange-'+kind;mesh.castShadow=!cloud;mesh.receiveShadow=!cloud;if(cloud)mesh.renderOrder=2;mesh.raycast=()=>{};mesh.computeBoundingSphere();this.group.add(mesh);
  };
  for(const kind of Object.keys(FORM_BODIES) as FormKind[])put(kind,list.filter(f=>f.kind===kind));
  if(k!=='greenhouse'&&k!=='gasGiant'&&k!=='iceGiant'){ // loose stones, thick where people walk and thrown about the great rocks
   const loose:Landform[]=[],r=(i:number,c:number)=>noise(i*1.37+game.state.seed%97,c*7.1,i*.013),half=game.world.size/2-4;
   for(let i=0;i<1500;i++){const near=list.length&&i%3===0?list[Math.floor(r(i,9)*list.length)]:null,d=near?near.r*(1+r(i,1)*1.4):6+260*Math.sqrt(r(i,1)),b=r(i,2)*Math.PI*2,x=(near?near.x:a.at.x)+Math.cos(b)*d,z=(near?near.z:a.at.z)+Math.sin(b)*d;if(Math.max(Math.abs(x),Math.abs(z))>half)continue;const s=.1+.55*r(i,3)**4;loose.push({kind:'boulder',x,z,r:s,h:s*(.7+.5*r(i,5)),turn:r(i,4)*7,v:r(i,6)});}
   put('boulder',loose,()=>stone(0,2.6));
  }
  const vents=list.filter(f=>f.kind==='vent'||f.kind==='cone');if(vents.length){
   const g=quad(),n=vents.length*PUFFS,from=new Float32Array(n*4),what=new Float32Array(n*3);vents.forEach((f,i)=>{for(let j=0;j<PUFFS;j++){from.set([f.x,game.height(f.x,f.z)+f.h*.96,f.z,f.r],(i*PUFFS+j)*4);what.set([j/PUFFS,f.v,f.kind==='cone'?1:0],(i*PUFFS+j)*3);}});
   g.setAttribute('iFrom',new THREE.InstancedBufferAttribute(from,4));g.setAttribute('iWhat',new THREE.InstancedBufferAttribute(what,3));g.instanceCount=n;
   this.plume=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:{value:0},uLight:{value:1},uSnow:{value:new THREE.Color('#f4fbff')},uSmoke:{value:new THREE.Color(k==='fireMoon'?'#5a4a3e':'#8a8a8a')}},
    vertexShader:`attribute vec4 iFrom;attribute vec3 iWhat;uniform float uTime;varying vec2 vAt;varying float vA;varying float vSmoke;varying float vHot;void main(){vAt=position.xy;vSmoke=iWhat.z;float t=fract(iWhat.x+uTime*mix(.16,.05,vSmoke)+iWhat.y),w=iWhat.x*39.+iWhat.y*17.;
     float burst=mix(smoothstep(-.1,.5,sin(uTime*.12+iWhat.y*40.)),1.,vSmoke);float tall=mix(iFrom.w*5.5,iFrom.w*2.6,vSmoke),up=mix(1.-(1.-t)*(1.-t),t,vSmoke);vec3 p=iFrom.xyz+vec3(sin(w)*t*iFrom.w*.35+t*t*iFrom.w*vSmoke*1.4,up*tall,cos(w)*t*iFrom.w*.35);
     vec4 c=viewMatrix*vec4(p,1.);float s=iFrom.w*mix(.12+.75*t,.2+.85*t,vSmoke);c.xy+=position.xy*s;vA=burst*smoothstep(0.,.08,t)*(1.-t)*mix(.5,.62,vSmoke);vHot=vSmoke*(1.-smoothstep(0.,.16,t));gl_Position=projectionMatrix*c;}`,
    fragmentShader:`uniform vec3 uSnow;uniform vec3 uSmoke;uniform float uLight;varying vec2 vAt;varying float vA;varying float vSmoke;varying float vHot;void main(){float r=length(vAt),k=(1.-smoothstep(.15,1.,r))*vA;if(k<.01)discard;vec3 c=mix(uSnow,uSmoke,vSmoke)*(.75+.25*vAt.y)*uLight;gl_FragColor=vec4(mix(c,vec3(2.6,.7,.12),vHot),k);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`});
   const mesh=new THREE.Mesh(g,this.plume);mesh.frustumCulled=false;mesh.renderOrder=3;mesh.raycast=()=>{};this.own.push(g,this.plume);this.group.add(mesh);
  }
  const d=DRIFT[k];if(d){
   const g=quad(),seed=new Float32Array(FLECKS*4);for(let i=0;i<FLECKS;i++)seed.set([noise(i,1,1),noise(i,2,1),noise(i,3,1),noise(i,4,1)],i*4);g.setAttribute('iSeed',new THREE.InstancedBufferAttribute(seed,4));g.instanceCount=FLECKS;
   this.drift=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:{value:0},uMid:{value:new THREE.Vector3()},uVel:{value:new THREE.Vector3()},uMuch:{value:0},uLight:{value:1},uSize:{value:d.size},uLong:{value:d.long},uTint:{value:new THREE.Color(d.tint)},uSpark:{value:new THREE.Color(d.spark??d.tint)},uGlow:{value:d.spark?1:0}},
    vertexShader:`attribute vec4 iSeed;uniform float uTime;uniform vec3 uMid;uniform vec3 uVel;uniform float uMuch;uniform float uSize;uniform float uLong;varying vec2 vAt;varying float vA;varying float vS;
     void main(){vAt=position.xy;vS=step(.86,iSeed.w);vec3 b=vec3(${BOX.map(n=>n.toFixed(1)).join(',')}),v=uVel*(.7+.6*iSeed.w),p=mod(iSeed.xyz*b+v*uTime-uMid+b*.5,b)-b*.5+uMid+vec3(0.,sin(uTime*1.3+iSeed.x*30.)*.4,0.);
     vec4 c=viewMatrix*vec4(p,1.);vec3 d=(viewMatrix*vec4(uVel,0.)).xyz;vec2 a=length(d.xy)>.01?normalize(d.xy):vec2(0.,1.);float far=-c.z,s=max(uSize*(.6+.8*iSeed.w),far*.0011);c.xy+=a*position.y*s*uLong+vec2(-a.y,a.x)*position.x*s;
     vec3 e=abs(p-uMid)/(b*.5);vA=step(iSeed.x,uMuch)*(1.-smoothstep(.75,1.,max(e.x,max(e.y,e.z))))*smoothstep(1.,4.,far);gl_Position=projectionMatrix*c;}`,
    fragmentShader:`uniform vec3 uTint;uniform vec3 uSpark;uniform float uGlow;uniform float uLight;varying vec2 vAt;varying float vA;varying float vS;void main(){float k=(1.-smoothstep(.2,1.,length(vAt)))*vA*.62;if(k<.01)discard;gl_FragColor=vec4(mix(uTint*uLight,uSpark*2.4,vS*uGlow),k);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`});
   const mesh=new THREE.Mesh(g,this.drift);mesh.frustumCulled=false;mesh.renderOrder=4;mesh.raycast=()=>{};this.own.push(g,this.drift);this.group.add(mesh);this.drift.uniforms.uVel.value.set(d.wind*.92,-d.fall,d.wind*.38);
  }
 }
 /** Returns how hard it blows, 0..1. */
 /** The line of dawn, and what grows along it. */
 private glass:{mesh:THREE.InstancedMesh;halo:THREE.Mesh;at:number}|null=null;
 private dawn(game:Game){
  if(game.state.away?.kind!=='dawnWorld')return;
  if(!this.glass){const g=mergeGeometries([0,1,2,3,4].map(i=>{const h=i?.55+.14*i:1.7,c=new THREE.ConeGeometry(i?.13:.24,h,5).translate(0,h/2,0);c.rotateZ(i?.38+.05*i:.06);c.rotateY(i*1.4);return c;}))!,mat=new THREE.MeshStandardMaterial({color:'#ffd2a0',emissive:'#ff9a5c',emissiveIntensity:.9,roughness:.12,metalness:.05,transparent:true,opacity:.88});
   const mesh=new THREE.InstancedMesh(g,mat,900);mesh.frustumCulled=false;mesh.count=0;mesh.raycast=()=>{};const wall=new THREE.PlaneGeometry(game.world.size*1.2,46).rotateY(Math.PI/2).translate(0,20,0),hm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{uT:{value:0}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float uT;varying vec2 v;void main(){float w=.6+.4*sin(v.x*60.+uT*.7)*sin(v.x*23.-uT*.4);gl_FragColor=vec4(vec3(1.,.62,.34)*w,.34*pow(1.-v.y,2.2)*smoothstep(0.,.05,v.y)*smoothstep(0.,.06,v.x)*smoothstep(1.,.94,v.x));}'});
   const halo=new THREE.Mesh(wall,hm);halo.frustumCulled=false;halo.renderOrder=3;halo.raycast=()=>{};this.group.add(mesh,halo);this.own.push(g,mat,wall,hm);this.glass={mesh,halo,at:-1};}
  const G=this.glass,x=dawnLine(game).x;G.halo.position.set(x,game.height(Math.max(-game.world.size/2+2,Math.min(game.world.size/2-2,x)),0)-3,0);(G.halo.material as THREE.ShaderMaterial).uniforms.uT.value=this.clock;if(Math.abs(this.clock-G.at)<.3)return;G.at=this.clock;
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),s=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);let n=0;for(const c of duskglass(game)){if(n>=900)break;q.setFromAxisAngle(up,c.cell%7);s.setScalar(.25+1.05*c.grown);G.mesh.setMatrixAt(n++,m.compose(p.set(c.x,game.height(c.x,c.z)-.08,c.z),q,s));}G.mesh.count=n;G.mesh.instanceMatrix.needsUpdate=true;
 }
 sync(game:Game,mid:{x:number;y:number;z:number},dt:number,light:number,sun?:THREE.Vector3){
  this.dawn(game);
  const storm=stormNow(game.state),d=game.state.away?.kind&&DRIFT[game.state.away.kind];if(!game.state.paused)this.clock+=dt*(1+storm*1.2);
  if(this.mist){const u=this.mist.uniforms;u.uTime.value=this.clock;u.uLight.value=light;if(sun)u.uSun.value.copy(sun);}
  if(this.plume){this.plume.uniforms.uTime.value=this.clock;this.plume.uniforms.uLight.value=light;}
  if(this.drift&&d){const u=this.drift.uniforms;u.uTime.value=this.clock;u.uLight.value=light;u.uMuch.value=Math.min(1,d.calm+storm);u.uMid.value.set(mid.x,mid.y+BOX[1]*.3,mid.z);}
  return storm;
 }
 dispose(){this.scene.remove(this.group);for(const o of this.own)o.dispose();this.own=[];this.group.clear();}
}
export const DECK_RADIUS=GROUND.deck;

/* ---------- the sky ---------- */
const PARENT:Partial<Record<WorldKind|'home',{a:string;b:string;c:string;bands:number;size:number;ring?:true}>>={
 home:{a:'#1f4f8c',b:'#5b7f4a',c:'#f2f6fa',bands:0,size:.09},gasGiant:{a:'#b88a5e',b:'#ead2ab',c:'#fff1d8',bands:9,size:.17,ring:true},iceGiant:{a:'#4b93b4',b:'#a9dfe8',c:'#e6fbff',bands:4,size:.14},
};
/** A dome for a world of its own: black and full of stars where there is no air, thick and coloured where there is, and in it whatever the world circles. */
export function strangeSky(a:NonNullable<Game['state']['away']>){
 const sky=new THREE.Color(a.look?.sky??'#07080c'),thin=sky.r+sky.g+sky.b<.06,p=a.sky?.over?PARENT[a.sky.over]:undefined,far=a.sky?.a??1,c=(h:string)=>new THREE.Color(h);
 return new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{uSky:{value:sky},uSunDir:{value:new THREE.Vector3(.4,.6,.3).normalize()},uDay:{value:1},uTime:{value:0},uStorm:{value:0},uThin:{value:thin?1:0},uSunR:{value:Math.max(.0035,.016/Math.sqrt(far))},
  uAt:{value:new THREE.Vector3(-.36,.2,-.91).normalize()},uR:{value:p?.size??0},uA:{value:c(p?.a??'#000')},uB:{value:c(p?.b??'#000')},uC:{value:c(p?.c??'#000')},uBands:{value:p?.bands??0},uRing:{value:p?.ring?1:0}},
  vertexShader:`varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.9999;}`,
  fragmentShader:`uniform vec3 uSky,uSunDir,uAt,uA,uB,uC;uniform float uDay,uTime,uStorm,uThin,uSunR,uR,uBands,uRing;varying vec3 vDir;
   float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
   float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
   float f3(vec3 p){return n3(p)*.5+n3(p*2.1+3.)*.28+n3(p*4.3+9.)*.15+n3(p*9.)*.07;}
   void main(){vec3 d=normalize(vDir),s=normalize(uSunDir);float y=max(d.y,0.),sd=dot(d,s);float day=mix(.12,1.,uDay);
    vec3 air=uSky*day,col=mix(air*mix(1.12,1.,uThin),air*mix(.52,.55,uThin),smoothstep(0.,.75,y));
    float cl=0.;if(uThin<.5){cl=smoothstep(.42,.75,f3(vec3(d.xz/(y+.25)*1.6+uTime*vec2(.012,.004),uTime*.004)))*smoothstep(0.,.18,y);col=mix(col,air*1.35+.02,cl*.55);}
    float star=0.;{vec3 q=d*150.,c=floor(q);float r=h3(c);vec3 o=fract(q)-.5-(vec3(h3(c+1.3),h3(c+4.7),h3(c+8.1))-.5)*.6;star=step(.985,r)*smoothstep(.17,.0,length(o))*(.35+.65*fract(r*777.));star+=pow(max(0.,1.-abs(dot(d,normalize(vec3(.3,.55,-.78))))*3.2),3.)*f3(d*5.)*.09;}
    float seen=mix(max(0.,1.-uDay*1.6)*.8,1.,uThin)*(1.-cl)*(1.-uStorm);
    float hid=0.;if(uR>0.){vec3 x=normalize(cross(vec3(0.,1.,0.),uAt)),z=cross(uAt,x);vec2 p=vec2(dot(d,x),dot(d,z))/uR;float r=length(p),front=step(0.,dot(d,uAt));
     if(front>.5&&r<1.){vec3 n=normalize(x*p.x+z*p.y-uAt*sqrt(max(0.,1.-r*r)));float w=f3(n*2.4+vec3(uTime*.002,0.,0.));vec3 pc;
      if(uBands>0.){float l=dot(n,normalize(z+x*.18));float b=.5+.5*sin(l*uBands*3.+w*2.4);pc=mix(uA,uB,b);pc=mix(pc,uC,smoothstep(.62,.8,f3(vec3(l*11.,w*4.,2.)))*.5);}
      else{pc=mix(uA,uB,smoothstep(.5,.56,f3(n*2.1+4.)));pc=mix(pc,uC,smoothstep(.5,.68,f3(n*3.4+11.))*.9);}
      float lit=smoothstep(-.12,.35,dot(n,s));pc*=.03+1.05*lit;float edge=smoothstep(1.,.985,r);hid=edge;vec3 on=mix(pc,air*1.05,(1.-uThin)*.62);col=mix(col,on+(1.-uThin)*pc*.15,edge*(1.-uStorm*.8));}
     if(uRing>.5&&front>.5){vec2 e=vec2(p.x*.96+p.y*.28,(p.y*.96-p.x*.28)*4.2);float q=length(e),behind=step(0.,e.y)*step(r,1.);float ring=smoothstep(1.3,1.36,q)*(1.-smoothstep(2.05,2.12,q))*(.35+.65*n3(vec3(q*24.,1.,1.)))*(1.-behind);col=mix(col,uB*(.2+.7*uDay),ring*.62*mix(.4,1.,uThin)*(1.-uStorm));hid=max(hid,ring*.7);}
     float halo=front*smoothstep(1.12,1.,r)*step(1.,r);col+=uB*halo*.10*uThin;}
    col+=vec3(1.,.98,.94)*star*seen*(1.-hid);
    float disc=smoothstep(cos(uSunR*1.15),cos(uSunR),sd)*(1.-hid);vec3 sun=vec3(1.,.95,.84);col+=sun*(pow(max(sd,0.),mix(10.,900.,uThin))*mix(.4,.7,uThin)+pow(max(sd,0.),60.)*.35*(1.-uThin))*uDay*(1.-uStorm*.7)*(1.-hid*.8);col=mix(col,sun*7.,disc*(1.-uStorm*.85));
    col=mix(col,air*.92,uStorm*.75*(1.-smoothstep(.0,.9,y)*.4));if(d.y<0.)col=mix(col,air,smoothstep(0.,-.08,d.y));
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
}
