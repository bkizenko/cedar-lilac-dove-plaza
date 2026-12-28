import * as T from 'three';
import type {Game} from '../game/sim';
import {boatClass} from '../game/boatClasses';
import {windNow} from '../game/wind';
/** Fire and smoke over what was hit: guns, tanks and ships. Only for the eye; nothing is saved, and a loaded game starts with a clear sky. */
export type Wreck={x:number;y:number;z:number;at:number;lasts:number;size:number};
const lists=new WeakMap<object,Wreck[]>();
export const wrecksOf=(g:Game)=>{let l=lists.get(g);if(!l)lists.set(g,l=[]);return l;};
export function burnHere(g:Game,x:number,y:number,z:number,lasts:number,size:number){const l=wrecksOf(g);l.push({x,y,z,at:g.state.time,lasts,size});if(l.length>40)l.shift();}
export const WRECK_FIRES={/** a gun burns this long, a tank, the oil on the water over a ship */gun:45,tank:75,ship:30,/** a hull this badly hurt smokes */hurt:.4,puffs:420,flames:160,rise:7} as const;
const R=WRECK_FIRES,part=(n:number)=>{const v=Math.sin(n*127.1)*43758.5453;return v-Math.floor(v);};
export class WreckFires{
 private smoke:T.InstancedMesh;private fire:T.InstancedMesh;private scene:T.Scene;private game:Game|null=null;private guns=new Map<number,number>();private s=0;private f=0;
 private m=new T.Matrix4();private p=new T.Vector3();private q=new T.Quaternion();private v=new T.Vector3();private c=new T.Color();
 constructor(scene:T.Scene){this.scene=scene;
  this.smoke=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshLambertMaterial({transparent:true,opacity:.4,depthWrite:false}),R.puffs);
  this.fire=new T.InstancedMesh(new T.ConeGeometry(.5,1.8,5,1,true).translate(0,.9,0),new T.MeshBasicMaterial({transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide}),R.flames);
  this.smoke.name='wreck-smoke';this.fire.name='wreck-fire';this.smoke.setColorAt(0,this.c.set('#333333'));this.fire.setColorAt(0,this.c.set('#ff9a3a'));
  for(const m of [this.smoke,this.fire]){m.count=0;m.visible=false;m.frustumCulled=false;m.raycast=()=>{};m.renderOrder=4/* over the water, which is clear too and would hide it */;m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);}}
 /** One burning thing: a column that rises, spreads and leans with the wind, and flames at its foot while it burns hard. */
 private column(x:number,y:number,z:number,now:number,own:number,size:number,heat:number,wx:number,wz:number){
  const n=Math.round(5+5*Math.min(1.4,size));for(let i=0;i<n&&this.s<R.puffs;i++){const k=(now*.17+i/n+own*.37)%1,r=size*(.35+1.5*k)*Math.min(1,k*7)*(k>.72?(1-k)/.28:1)*(.5+.5*Math.min(1,heat+.35)),h=k*R.rise*(.7+.5*size),a=part(i+own)*6.28,o=size*.45*k;
   this.smoke.setMatrixAt(this.s,this.m.compose(this.p.set(x+wx*k*k*6+Math.cos(a)*o,y+.3+h,z+wz*k*k*6+Math.sin(a)*o),this.q.identity(),this.v.setScalar(Math.max(.01,r))));const t=.13+.3*k;this.smoke.setColorAt(this.s++,this.c.setRGB(t,t*.97,t*.93));}
  if(heat<=.05)return;const m=Math.round(2+3*size);for(let i=0;i<m&&this.f<R.flames;i++){const a=i*2.4+own,o=size*.55*Math.sqrt(i/m),w=size*heat*(.75+.35*Math.sin(now*11+i*2.3+own));this.fire.setMatrixAt(this.f,this.m.compose(this.p.set(x+Math.cos(a)*o,y,z+Math.sin(a)*o),this.q.identity(),this.v.set(Math.max(.01,w*.8),Math.max(.01,w*(1+.35*Math.sin(now*8+i))),Math.max(.01,w*.8))));this.fire.setColorAt(this.f++,this.c.set(i%2?'#ff7a26':'#ffc04a'));}
 }
 sync(g:Game,look:{x:number;z:number}){
  if(this.game!==g){this.game=g;this.guns.clear();for(const q of g.state.guns?.list??[])if(q.phase==='wreck')this.guns.set(q.id,-1e9);}
  const now=g.state.time,wind=windNow(g.state),wx=Math.sin(wind.toward)*wind.strength,wz=Math.cos(wind.toward)*wind.strength;this.s=this.f=0;
  const near=(x:number,z:number)=>Math.hypot(x-look.x,z-look.z)<260;
  for(const q of g.state.guns?.list??[])if(q.phase==='wreck'){let at=this.guns.get(q.id);if(at===undefined)this.guns.set(q.id,at=now);const t=(now-at)/R.gun;if(t<0||t>1||!near(q.x,q.z)||q.team!==0&&!g.visibleAt(q.x,q.z))continue;this.column(q.x,g.height(q.x,q.z)+.3,q.z,now,q.id%97,.8,1-t*1.5,wx,wz);}
  const l=wrecksOf(g);for(let i=l.length-1;i>=0;i--){const w=l[i],t=(now-w.at)/w.lasts;if(t<0||t>1){l.splice(i,1);continue;}if(near(w.x,w.z)&&g.visibleAt(w.x,w.z))this.column(w.x,w.y,w.z,now,w.at%97,w.size,1-t*1.4,wx,wz);}
  for(const b of g.state.boats??[]){if(b.hp<=0||!near(b.x,b.z)||b.team!==0&&!g.visibleAt(b.x,b.z))continue;const k=boatClass(b),hurt=b.hp/k.maxHp;if(!b.burning&&hurt>R.hurt)continue;const size=Math.min(2.8,.5+k.length*.07),deck=g.waterAt(b.x,b.z)+Math.min(2.6,.8+k.length*.07);for(const o of k.length>14?[-.24,.2]:[-.1])this.column(b.x+Math.sin(b.facing)*k.length*o,deck,b.z+Math.cos(b.facing)*k.length*o,now,b.id%97+o*9,size*(o>0?.7:1),b.burning?.7:Math.max(0,.9-hurt*2),wx,wz);}
  this.smoke.count=this.s;this.fire.count=this.f;this.smoke.visible=this.s>0;this.fire.visible=this.f>0;
  for(const m of [this.smoke,this.fire])if(m.count){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
 }
 dispose(){for(const m of [this.smoke,this.fire]){this.scene.remove(m);m.geometry.dispose();(m.material as T.Material).dispose();m.dispose();}}
}
