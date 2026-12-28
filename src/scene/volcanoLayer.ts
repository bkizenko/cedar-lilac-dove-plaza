/** A burning mountain: the column of smoke, the lava on its way down, and the grey ground it leaves. All of it follows from the saved eruptions (game/volcano.ts). */
import * as THREE from 'three';
import type {Game} from '../game/sim';
import {VOLCANO,ashAt,eruptionsOf,type Eruption} from '../game/volcano';
import {yearSecondsOf} from '../game/calendarPacing';
import {cardGeometry,flameClock,smokeMaterial} from './flame';
const PUFFS=150,GRID=84;
type Drawn={lava:THREE.Mesh;ash:THREE.Mesh;red:THREE.ShaderMaterial;grey:THREE.ShaderMaterial};
const NOISE='float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h2(i),h2(i+vec2(1.0,0.0)),f.x),mix(h2(i+vec2(0.0,1.0)),h2(i+1.0),f.x),f.y);}';
export class VolcanoLayer{
 private scene:THREE.Scene;private drawn=new Map<string,Drawn>();private smoke:THREE.InstancedMesh|null=null;private m=new THREE.Matrix4();private c=new THREE.Color();
 constructor(scene:THREE.Scene){this.scene=scene;}
 private make(g:Game,e:Eruption):Drawn{
  // the lava: a strip laid on the ground, wider lower down
  const n=e.way.length/2,p:number[]=[],a:number[]=[],ix:number[]=[];
  for(let i=0;i<n;i++){const x=e.way[i*2],z=e.way[i*2+1],j=Math.min(n-1,i+1),k=Math.max(0,i-1),dx=e.way[j*2]-e.way[k*2],dz=e.way[j*2+1]-e.way[k*2+1],l=Math.hypot(dx,dz)||1,w=VOLCANO.wide*(.45+.55*Math.min(1,i/14))*(1+.25*Math.sin(i*1.7));
   for(const s of [-1,-.5,0,.5,1]){const X=x-dz/l*w*s,Z=z+dx/l*w*s;p.push(X,g.height(X,Z)+.22+.5*(1-s*s),Z);a.push(i,s);}if(i)for(let q=0;q<4;q++){const b=i*5+q,o=b-5;ix.push(o,b,o+1,b,b+1,o+1);}}
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(p,3));lg.setAttribute('at',new THREE.Float32BufferAttribute(a,2));lg.setIndex(ix);
  const red=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{uHead:{value:0},uAge:{value:0},uT:{value:0},uLight:{value:1},uPace:{value:VOLCANO.pace/VOLCANO.step},uHot:{value:VOLCANO.hot}},
   vertexShader:'attribute vec2 at;varying vec2 vAt;varying vec3 vP;void main(){vAt=at;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);}',
   fragmentShader:`uniform float uHead,uAge,uT,uLight,uPace,uHot;varying vec2 vAt;varying vec3 vP;${NOISE}void main(){float head=uHead-vAt.x;if(head<0.0||abs(vAt.y)>0.78+0.3*n2(vP.xz*0.7))discard;
 float age=max(0.0,uAge-vAt.x/uPace),cold=smoothstep(uHot*0.25,uHot*1.6,age);float crust=n2(vP.xz*1.3-vec2(uT*0.25))*0.6+n2(vP.xz*4.0)*0.4;
 float glow=smoothstep(0.52+0.5*cold,0.95+0.5*cold,1.0-crust+0.2*(1.0-abs(vAt.y)));glow=max(glow,(1.0-smoothstep(0.0,2.5,head))*(1.0-cold));
 vec3 rock=mix(vec3(0.05,0.045,0.045),vec3(0.13,0.12,0.115),n2(vP.xz*2.2))*max(0.12,uLight);vec3 fire=mix(vec3(0.5,0.03,0.004),vec3(1.0,0.3,0.03),glow*glow);float seep=(1.0-smoothstep(0.42,0.62,crust))*(1.0-cold);gl_FragColor=vec4(mix(rock,fire,clamp(max(glow,seep*0.75)*(1.0-cold),0.0,1.0)),1.0);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
  const lava=new THREE.Mesh(lg,red);lava.frustumCulled=false;lava.raycast=()=>{};lava.name='lava';lava.renderOrder=1;
  // the ash: a cloth over the land, thick near by
  const r=VOLCANO.ash+e.R*.5,q:number[]=[],k:number[]=[],jx:number[]=[];for(let zi=0;zi<=GRID;zi++)for(let xi=0;xi<=GRID;xi++){const x=e.x+(xi/GRID*2-1)*r,z=e.z+(zi/GRID*2-1)*r,wet=g.height(x,z)<g.waterAt(x,z)+.1;q.push(x,g.height(x,z)+.12,z);k.push(wet?0:ashAt(e,x,z)*(.5+.5*e.size));if(xi&&zi){const b=zi*(GRID+1)+xi;jx.push(b-GRID-2,b-1,b,b-GRID-2,b,b-GRID-1);}}
  const ag=new THREE.BufferGeometry();ag.setAttribute('position',new THREE.Float32BufferAttribute(q,3));ag.setAttribute('k',new THREE.Float32BufferAttribute(k,1));ag.setIndex(jx);
  const grey=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,uniforms:{uShow:{value:0},uLight:{value:1}},
   vertexShader:'attribute float k;varying float vK;varying vec3 vP;void main(){vK=k;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);}',
   fragmentShader:`uniform float uShow,uLight;varying float vK;varying vec3 vP;${NOISE}void main(){float n=n2(vP.xz*0.22)*0.6+n2(vP.xz*1.1)*0.4;float a=smoothstep(0.12,0.75,vK+0.35*(n-0.5))*uShow*0.86;if(a<0.01)discard;gl_FragColor=vec4(vec3(0.21,0.205,0.2)*(0.85+0.3*n)*max(0.1,uLight),a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
  const ash=new THREE.Mesh(ag,grey);ash.frustumCulled=false;ash.raycast=()=>{};ash.name='ash';this.scene.add(lava,ash);return{lava,ash,red,grey};
 }
 private drop(d:Drawn){for(const o of [d.lava,d.ash]){this.scene.remove(o);o.geometry.dispose();}d.red.dispose();d.grey.dispose();}
 sync(g:Game,t:number,daylight:number){
  const list=eruptionsOf(g),now=g.state.time,Y=yearSecondsOf(g.state),want=new Set<string>();let puffs=0;
  for(const e of list){if(now<e.at)continue;const key=`${e.x}:${e.z}:${e.at}`,years=(now-e.out)/Y;if(years>3)continue;want.add(key);
   let d=this.drawn.get(key);if(!d)this.drawn.set(key,d=this.make(g,e));
   d.red.uniforms.uHead.value=now<e.out?-1:(now-e.out)*VOLCANO.pace/VOLCANO.step;d.red.uniforms.uAge.value=now-e.out;d.red.uniforms.uT.value=t;d.red.uniforms.uLight.value=daylight;d.lava.visible=now>e.out;
   d.grey.uniforms.uShow.value=now<e.out?0:Math.min(1,(now-e.out)/25)*Math.max(0,1-Math.max(0,years-.4)/1.6);d.grey.uniforms.uLight.value=daylight;d.ash.visible=d.grey.uniforms.uShow.value>.01;
   if(now>e.until+20)continue;const strong=now<e.out?.35:now>e.until?.3:1;
   const s=this.smoke??=this.newSmoke(),top=g.height(e.x,e.z),count=Math.floor(PUFFS*(strong<1?.35:1));
   for(let i=0;i<count&&puffs<PUFFS;i++){const k=(t*.035+i/count)%1,a=i*2.4+k*1.5,lean=k*k*95*(.5+.5*e.size),spread=(5+k*34)*strong,h=(8+90*Math.sqrt(k)*(.6+.4*e.size))*(.35+.65*strong),size=(11+k*42)*(.45+.55*strong);
    this.m.makeScale(size,size,1).setPosition(e.x+Math.sin(a)*spread*.5+Math.sin(e.to)*lean,top+h-6-size*.5,e.z+Math.cos(a)*spread*.5+Math.cos(e.to)*lean);s.setMatrixAt(puffs,this.m);this.c.setRGB((strong<1?.3:.05+.2*k)*Math.max(.3,daylight),(1-k)**.7*Math.min(1,k*8)*(strong<1?.5:.95),i*.37);s.setColorAt(puffs++,this.c);}}
  for(const [k,d] of this.drawn)if(!want.has(k)){this.drop(d);this.drawn.delete(k);}
  if(puffs)flameClock.value=t%4096;
  if(this.smoke){this.smoke.count=puffs;this.smoke.visible=puffs>0;if(puffs){this.smoke.instanceMatrix.needsUpdate=true;this.smoke.instanceColor!.needsUpdate=true;}}
 }
 private newSmoke(){const s=new THREE.InstancedMesh(cardGeometry(),smokeMaterial(),PUFFS);s.renderOrder=11;s.frustumCulled=false;s.raycast=()=>{};s.name='volcano-smoke';this.scene.add(s);return s;}
 dispose(){for(const d of this.drawn.values())this.drop(d);this.drawn.clear();if(this.smoke){this.scene.remove(this.smoke);this.smoke.geometry.dispose();(this.smoke.material as THREE.Material).dispose();this.smoke.dispose();this.smoke=null;}}
}
