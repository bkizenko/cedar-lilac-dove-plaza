import * as THREE from 'three';
import type {Game} from '../game/sim';
import type {Unit} from '../game/types';
import {hasShield} from '../game/arms/shields';
import {itemGeometry,itemMaterial} from './itemGeometry';
import {flameMaterial} from './flame';
import {itemEraForAge,modelIdFor,SHIELD_KIND_ERA} from './itemRegistry';
import {itemDef} from './itemModels';
import {sightAt,walkerGun} from './walkerGuns';
import {individualFor,skinColour,type PeopleLook} from './peopleLook';

/** What the player's own body does while they walk in it. hands: null when seen from outside. */
export type WalkerPose={unit:Unit;/** height above the ground in a leap */lift:number;hands:WalkerHandsPose|null};
export type WalkerHandsPose={/** the eye along the weapon, and how narrow the view is */aim:boolean;zoom:number;out:boolean;guard:boolean;/** 0..1 bow drawn, or heavy blow wound up */drawn:number;/** seconds since the last blow */swing:number;heavy:boolean;hold:boolean;item:string|null;bow:boolean;moved:number;travelled:number;lift:number;dip:number;work:boolean;/** 0..1 while the gun is loaded; a magazine goes in from below, or a ball is rammed down the barrel */loading?:number|null;magazine?:boolean;/** the torch is held to a roof */kindle?:boolean};
type V6=[number,number,number,number,number,number];
type Grip='blade'|'spear'|'axe'|'bow'|'fist'|'gun';
/** Two arms of the same plain blocks as the people themselves, and the real thing in the hand, before the eye. Metres before the camera: right, up, back; then turns about them.
 * Drawn small and near, so that nothing in the hand ever sticks into a wall. */
export const HAND_POSES:Record<Grip,{rest:V6;away:V6;wind:V6;/** the blow: seconds after it falls and where the hand is then */cut:[number,V6][];heavyWind:V6;heavy:[number,V6][];guard:V6}>={
 blade:{rest:[.36,-.4,-.72,-.5,.12,.1],away:[.42,-.95,-.5,-1.2,0,0],wind:[.5,-.12,-.58,.35,-.3,-.75],cut:[[0,[.46,-.08,-.66,.1,-.2,-.6]],[.07,[.1,-.14,-.86,-1.15,.2,.5]],[.14,[-.24,-.4,-.76,-1.6,.6,1.35]],[.3,[-.2,-.5,-.7,-1.3,.5,1.1]]],heavyWind:[.3,.14,-.5,.75,0,-.2],heavy:[[0,[.28,.12,-.6,.4,0,-.15]],[.08,[.14,-.1,-.92,-1.2,0,.05]],[.17,[.08,-.52,-.84,-2.1,0,.1]],[.42,[.12,-.56,-.76,-1.9,0,.1]]],guard:[.2,-.24,-.62,-.2,.25,1.05]},
 axe:{rest:[.36,-.44,-.7,-.45,.1,.08],away:[.42,-.95,-.5,-1.2,0,0],wind:[.48,-.06,-.52,.5,-.15,-.5],cut:[[0,[.44,0,-.6,.2,-.1,-.4]],[.08,[.12,-.14,-.88,-1.25,.1,.4]],[.16,[-.16,-.46,-.78,-1.9,.3,.95]],[.34,[-.12,-.54,-.7,-1.6,.3,.8]]],heavyWind:[.26,.2,-.46,.95,0,-.1],heavy:[[0,[.24,.16,-.56,.5,0,-.1]],[.09,[.12,-.08,-.92,-1.2,0,0]],[.19,[.08,-.56,-.82,-2.2,0,.05]],[.46,[.1,-.6,-.74,-2,0,.05]]],guard:[.16,-.28,-.6,-.15,.2,1.15]},
 spear:{rest:[.34,-.4,-.56,-1.28,.05,.02],away:[.46,-.8,-.5,-.15,0,.1],wind:[.36,-.34,-.28,-1.42,.04,.02],cut:[[0,[.34,-.32,-.44,-1.45,.04,.02]],[.07,[.2,-.26,-1.12,-1.5,.08,.02]],[.15,[.2,-.27,-1.1,-1.5,.08,.02]],[.32,[.32,-.36,-.66,-1.36,.05,.02]]],heavyWind:[.38,-.2,-.08,-1.5,.03,.02],heavy:[[0,[.36,-.2,-.3,-1.5,.03,.02]],[.08,[.14,-.18,-1.34,-1.54,.07,.02]],[.2,[.14,-.2,-1.3,-1.54,.07,.02]],[.46,[.3,-.36,-.66,-1.36,.05,.02]]],guard:[.2,-.3,-.6,-.9,.5,.75]},
 fist:{rest:[.27,-.29,-.68,-.3,0,0],away:[.38,-.92,-.5,0,0,0],wind:[.4,-.3,-.4,-.3,0,0],cut:[[0,[.34,-.26,-.5,-.3,0,0]],[.06,[.08,-.12,-1,-.2,.1,0]],[.13,[.08,-.14,-.98,-.2,.1,0]],[.28,[.28,-.4,-.66,-.3,0,0]]],heavyWind:[.44,-.24,-.24,-.4,0,0],heavy:[[0,[.4,-.2,-.4,-.4,0,0]],[.07,[.04,-.08,-1.12,-.2,.1,0]],[.18,[.04,-.1,-1.08,-.2,.1,0]],[.38,[.28,-.4,-.66,-.3,0,0]]],guard:[.16,-.18,-.56,-.2,0,.2]},
 bow:{rest:[.3,-.62,-.55,-.4,0,0],away:[.4,-.95,-.5,0,0,0],wind:[.3,-.62,-.55,-.4,0,0],cut:[],heavyWind:[.3,-.62,-.55,-.4,0,0],heavy:[],guard:[.3,-.62,-.55,-.4,0,0]},
 gun:{rest:[.26,-.36,-.5,-1.5,.06,0],away:[.42,-.95,-.5,-.6,0,0],wind:[.14,-.26,-.46,-1.57,0,0],cut:[[0,[.14,-.24,-.34,-1.4,0,0]],[.12,[.18,-.28,-.44,-1.5,0,0]]],heavyWind:[.14,-.26,-.46,-1.57,0,0],heavy:[[0,[.14,-.24,-.34,-1.4,0,0]]],guard:[.26,-.36,-.5,-1.5,.06,0]},
};
const GRIP:Record<string,Grip>={blade:'blade',sunBlade:'blade',spear:'spear',pike:'spear',axe:'axe',pick:'axe',hoe:'axe',sickle:'blade',knife:'blade',hammer:'axe',mallet:'axe',staff:'axe',club:'axe',bow:'bow',gun:'gun'};
const LEFT:{rest:V6;away:V6;fists:V6;shield:V6;shieldUp:V6;bow:V6;bowUp:V6;haft:V6}={rest:[-.4,-.85,-.55,-.2,0,0],away:[-.42,-.95,-.5,0,0,0],fists:[-.22,-.27,-.74,-.3,0,0],shield:[-.44,-.5,-.62,.1,.35,0],shieldUp:[-.12,-.2,-.6,.02,.08,0],bow:[-.2,-.46,-.72,-.25,0,-.55],bowUp:[-.07,-.13,-1,0,0,-.2],haft:[-.08,-.44,-.92,-.2,0,0]};
const mixV=(a:V6,b:V6,k:number):V6=>a.map((v,i)=>v+(b[i]-v)*k) as V6;
const soft=(t:number)=>t*t*(3-2*t);
/** Where the hand is this long after a blow; past the end it comes back to rest. */
export function alongCut(cut:readonly [number,V6][],t:number,rest:V6,back:number):V6{
 if(!cut.length||t<0)return rest;for(let i=1;i<cut.length;i++)if(t<cut[i][0])return mixV(cut[i-1][1],cut[i][1],(t-cut[i-1][0])/(cut[i][0]-cut[i-1][0]));
 const [end,last]=cut[cut.length-1];return mixV(last,rest,soft(Math.min(1,(t-end)/back)));
}
let sun:[THREE.BufferGeometry,THREE.Material][]|null=null;
/** The light blade from its holder's own eyes: a dark hilt, a white core, a glow round it. */
function sunBlade():THREE.Mesh[]{
 sun??=([[.017,.017,.24,-.02,new THREE.MeshStandardMaterial({color:'#2d3338',roughness:.4,metalness:.4})],[.045,.045,.025,.11,new THREE.MeshStandardMaterial({color:'#b9a05a',roughness:.4,metalness:.4})],[.006,.011,.86,.55,new THREE.MeshBasicMaterial({color:'#fffbe6'})],[.016,.026,.88,.55,new THREE.MeshBasicMaterial({color:'#ffc45a',transparent:true,opacity:.42,depthWrite:false})]] as [number,number,number,number,THREE.Material][]).map(([a,b,l,y,m])=>{const g=new THREE.CylinderGeometry(a,b,l,10);g.translate(0,y,0);return[g,m] as [THREE.BufferGeometry,THREE.Material];});
 return sun.map(([g,m])=>{const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.castShadow=o.receiveShadow=false;return o;});
}
const NEAR=.35;/** held in one hand */const SIDE_ARM:ReadonlySet<string>=new Set(['pistol','revolver','autoPistol']);
export class WalkerHands{
 private root=new THREE.Group();private right=new THREE.Group();private left=new THREE.Group();private held=new THREE.Group();private skin=new THREE.MeshStandardMaterial({roughness:.85});private cloth=new THREE.MeshStandardMaterial({roughness:.95});private cord=new THREE.MeshStandardMaterial({color:'#e9dfc6',roughness:.9});
 private iron=new THREE.MeshStandardMaterial({color:'#3a3d42',roughness:.5,metalness:.6});private box=new THREE.BoxGeometry(1,1,1);private arms:[THREE.Group,THREE.Group];private strings:[THREE.Mesh,THREE.Mesh];private clip:THREE.Mesh;private rod:THREE.Mesh;private palm:THREE.Mesh;private arrow:THREE.Mesh|null=null;private key='';private shieldKey='';private shield:THREE.Mesh|null=null;private at:V6=[...HAND_POSES.fist.away];private atL:V6=[...LEFT.away];private drawn=0;private scene:THREE.Scene;
 constructor(scene:THREE.Scene){
  this.scene=scene;this.root.name='walker-hands';this.root.scale.setScalar(NEAR);this.arms=[this.arm(),this.arm()];this.strings=[this.block(this.cord,.004,1,.004),this.block(this.cord,.004,1,.004)];
  for(const g of [this.right,this.left])g.add(this.block(this.skin,.066,.062,.095));this.palm=this.right.children[0] as THREE.Mesh;
  this.clip=this.block(this.iron,.045,.17,.075);this.rod=this.block(this.iron,.016,.95,.016);this.clip.visible=this.rod.visible=false;
  this.right.add(this.held);this.root.add(this.right,this.left,...this.arms,...this.strings,this.clip,this.rod);this.root.visible=false;scene.add(this.root);
 }
 private block(m:THREE.Material,x:number,y:number,z:number){const b=new THREE.Mesh(this.box,m);b.scale.set(x,y,z);b.frustumCulled=false;b.castShadow=false;b.receiveShadow=false;return b;}
 private arm(){const g=new THREE.Group(),fore=this.block(this.skin,.046,.046,.24),sleeve=this.block(this.cloth,.07,.07,.42);fore.position.z=.13;sleeve.position.z=.42;g.add(fore,sleeve);return g;}
 private gun(kind:string){for(const m of walkerGun(kind))this.held.add(m);}
 /** Stick, wrapped head, and a fire that lives on it. */
 private torch(){
  const add=(g:THREE.BufferGeometry,color:string,glow=false)=>{const m=new THREE.Mesh(g,glow?new THREE.MeshBasicMaterial({color}):new THREE.MeshStandardMaterial({color,roughness:.95}));m.frustumCulled=false;this.held.add(m);return m;};
  const stick=new THREE.CylinderGeometry(.021,.017,.72,8);stick.translate(0,.16,0);add(stick,'#6d4a2b');
  const head=new THREE.LatheGeometry([[0,.4],[.03,.41],[.05,.45],[.055,.53],[.043,.6],[.015,.63],[0,.63]].map(([x,y])=>new THREE.Vector2(x,y)),10);add(head,'#2a1c13');
  for(const [y,t] of [[.44,.2],[.5,-.15],[.56,.12]]){const r=new THREE.TorusGeometry(.053,.007,5,12);r.rotateX(Math.PI/2+t);r.translate(0,y,0);add(r,'#8a7450');}
  const embers=new THREE.SphereGeometry(.036,8,6);embers.translate(0,.6,0);add(embers,'#ff8a2c',true);
  const plane=new THREE.PlaneGeometry(1,1);plane.translate(0,.5,0);const fire=new THREE.InstancedMesh(plane,flameMaterial(),2);fire.frustumCulled=false;fire.renderOrder=6;
  const put=(i:number,w:number,h:number,y:number)=>fire.setMatrixAt(i,new THREE.Matrix4().compose(new THREE.Vector3(0,y,0),new THREE.Quaternion(),new THREE.Vector3(w,h,w)));put(0,.24,.46,.54);put(1,.15,.3,.55);fire.instanceMatrix.needsUpdate=true;this.held.add(fire);
 }
 private item(id:string|null,era:number,skin:string|null,variant?:string):THREE.Mesh|null{
  const model=id&&modelIdFor(id);if(!model||!itemDef(model))return null;const geo=itemGeometry({id:model,era,skin,condition:.88,seed:7,lod:0,variant});if(!geo)return null;
  const m=new THREE.Mesh(geo,itemMaterial());m.frustumCulled=false;m.rotation.y=Math.PI;return m;
 }
 private dress(g:Game,u:Unit,p:WalkerHandsPose,look:PeopleLook|undefined,uniform:string|undefined){
  const era=itemEraForAge(g.tribe(u.team)?.age??0),skin=look?.id??null,key=[u.id,p.item,p.bow,era,skin,uniform].join('|');
  if(key!==this.key){
   this.key=key;this.held.clear();for(const o of [...this.left.children].slice(1))if(o!==this.shield)this.left.remove(o);this.arrow=null;
   if(look){const who=individualFor(look,look.id,u.id,'adult',u.stature||1);this.skin.color.set(skinColour(look,who.skinTone));}else this.skin.color.set('#a9744f');
   this.cloth.color.set(uniform??(u.garment?look?.dyes.cloth[0]??'#8d7a58':u.type==='worker'?'#8d7a58':look?.dyes.cloth[0]??'#7a5c46'));
   if(p.item&&/^(gun|bayonet)/.test(p.item))this.gun(p.item.split(':')[1]||'matchlock');
   else if(p.item==='bow'){const b=this.item('bow',era,skin,'bare');if(b)this.left.add(b);this.arrow=this.item('arrow',era,skin);if(this.arrow)this.held.add(this.arrow);}
   else if(p.item==='torch')this.torch();
   else if(p.item==='sunBlade')for(const m of sunBlade())this.held.add(m);
   else{const m=this.item(p.item,era,skin);if(m)this.held.add(m);}
  }
  const s=hasShield(u)&&!p.bow?u.shield!.kind:'',sk=s+era+skin;if(sk!==this.shieldKey){this.shieldKey=sk;if(this.shield)this.left.remove(this.shield);this.shield=s?this.item('shield',SHIELD_KIND_ERA[s]??1,skin):null;if(this.shield){this.shield.position.z=-.09;this.left.add(this.shield);}}
 }
 /** Before every picture, after the camera has its place. */
 show(g:Game,camera:THREE.Camera,walker:WalkerPose|null,dt:number,look?:PeopleLook,uniform?:string){
  const p=walker?.hands;this.root.visible=!!p;if(!p||!walker)return;this.dress(g,walker.unit,p,look,uniform);
  const grip:Grip=p.item?p.item.startsWith('gun')?'gun':p.item.startsWith('bayonet')?'spear':GRIP[p.item]??'axe':'fist',H=HAND_POSES[grip],shield=!!this.shield,away=!p.kindle&&(!p.out&&!p.work||p.work);
  // where both hands want to be
  let want:V6=H.rest,wantL:V6=grip==='bow'?LEFT.bow:shield?LEFT.shield:grip==='fist'?LEFT.fists:grip==='spear'||grip==='gun'?LEFT.haft:LEFT.rest,fast=16;
  const cut=p.heavy?H.heavy:H.cut,end=cut.length?cut[cut.length-1][0]:0,cutting=cut.length>0&&p.swing>=0&&p.swing<end+.28;
  if(p.kindle){const w=performance.now()/1000;want=[.16+.1*Math.sin(w*1.1),-.12+.04*Math.sin(w*2.3),-1.02,-.75,.1*Math.sin(w*1.1),0];wantL=LEFT.rest;fast=7;}
  else if(away){want=H.away;wantL=LEFT.away;fast=9;}
  else if(cutting){want=alongCut(cut,p.swing,H.rest,.28);fast=70;}
  else if(p.guard){want=shield?mixV(H.rest,H.away,.25):H.guard;wantL=shield?LEFT.shieldUp:grip==='spear'?mixV(LEFT.haft,H.guard,.3):LEFT.fists;fast=22;}
  else if(p.hold&&grip!=='bow'){const k=soft(Math.min(1,p.drawn));want=p.drawn>.35?mixV(H.wind,H.heavyWind,k):H.wind;fast=24;}
  if(grip==='bow'&&!away){const up=p.hold||p.aim?1:0;wantL=up?LEFT.bowUp:LEFT.bow;this.drawn+=((p.hold?p.drawn:0)-this.drawn)*(1-Math.exp(-dt*(p.hold?30:60)));want=up?[wantL[0]+.05+.15*this.drawn,wantL[1]+.02-.12*this.drawn,wantL[2]+.12+.36*this.drawn,0,0,0]:H.rest;fast=p.hold?26:14;}
  // the other hand holds the shaft farther up, wherever the spear goes
  if(p.aim&&grip==='gun'&&!cutting&&p.loading==null){want=[0,-sightAt(p.item?.split(':')[1]??''),-.5,-Math.PI/2,0,0];fast=18;}
  const oneHand=grip==='gun'&&SIDE_ARM.has(p.item?.split(':')[1]??'');
  if(oneHand)wantL=LEFT.rest;else if(grip==='gun'&&!away){const a=this.at,r=.44;wantL=[a[0]-.02+Math.sin(a[4])*Math.sin(a[3])*r,a[1]+Math.cos(a[3])*r-.055,a[2]+Math.sin(a[3])*Math.cos(a[4])*r,a[3]+1.4,0,.15];}
  // Loading is seen: the gun comes down from the eye, one hand holds it, the other does the work.
  const load=grip==='gun'&&!away&&p.loading!=null?p.loading:null;this.clip.visible=this.rod.visible=false;
  if(load!==null){const wave=(a:number,b:number)=>soft(Math.max(0,Math.min(1,(load-a)/(b-a)))),down=wave(0,.14)*(1-wave(.88,1));fast=14;
   if(p.magazine){want=mixV(H.rest,[.17,-.33,-.52,-1.2,.42,.5],down);const at:V6=[this.at[0]-.03,this.at[1]-.02,this.at[2]-.16,-.3,0,.2],pocket:V6=[-.3,-.86,-.42,-.5,0,.3];
    // out with the empty one, down to the belt, up with the full one, a slap, and the bolt
    wantL=load<.18?mixV(LEFT.haft,at,wave(.05,.18)):load<.42?mixV(at,pocket,wave(.18,.36)):load<.7?mixV(pocket,at,wave(.42,.62)):load<.78?mixV(at,[at[0],at[1]+.05,at[2],-.3,0,.2],Math.sin(wave(.7,.78)*Math.PI)):mixV(at,[this.at[0]-.02,this.at[1]+.07,this.at[2]-.05+.12*Math.sin(wave(.8,.92)*Math.PI),-.2,0,0],wave(.78,.82));
    this.clip.visible=load>.12&&load<.64;
   }else{want=mixV(H.rest,[.3,-.8,-1.05,-.3,.05,.1],down);const top=this.at[1]+.62,ram=load>.42&&load<.84?Math.abs(Math.sin((load-.42)/.42*Math.PI*3)):0;
    // powder and ball at the muzzle, then the rod goes down three times
    wantL=load<.4?[this.at[0]+.02,top+.05-.45*(1-wave(.1,.3)),this.at[2]-.22,-.2,0,.2]:[this.at[0]+.02,top+.22-.26*ram,this.at[2]-.22,-.2,0,.1];
    this.rod.visible=load>.4&&load<.87;}
  }
  if(grip==='spear'&&!shield&&!away){const c=Math.cos(this.at[4]);wantL=[this.at[0]-.05+Math.sin(this.at[4])*Math.sin(this.at[3])*.4,this.at[1]+Math.cos(this.at[3])*.4-.02,this.at[2]+Math.sin(this.at[3])*c*.4,this.at[3]+1.3,0,.25];}
  const k=1-Math.exp(-dt*fast),kl=1-Math.exp(-dt*(grip==='bow'?26:load!==null?20:grip==='spear'||grip==='gun'?80:18));this.at=mixV(this.at,want,k);this.atL=mixV(this.atL,wantL,kl);
  // the whole body moves the hands: steps, breath, a leap
  const step=Math.min(1,p.moved/4),t=performance.now()/1000,sx=Math.sin(p.travelled*2.2)*.022*step,sy=-Math.abs(Math.cos(p.travelled*2.2))*.026*step+Math.sin(t*1.5)*.004-p.dip*.35+Math.min(.05,p.lift*.06);
  this.put(this.right,this.at,sx,sy);this.put(this.left,this.atL,sx*.7,sy);
  // with the eye along the barrel the fingers are under it, not before it
  {const k=p.aim&&grip==='gun'&&load===null?1:0;this.palm.position.z+=(-.07*k-this.palm.position.z)*.3;this.palm.scale.set(.066-.018*k,.062,.095-.035*k);}
  if(this.clip.visible){this.clip.position.copy(this.left.position).y+=.09;this.clip.rotation.set(-.25,.42,.4);}if(this.rod.visible){this.rod.position.copy(this.left.position).y-=.42;this.rod.rotation.set(-.1,0,.04);}
  this.reach(this.arms[0],this.right,.42);this.reach(this.arms[1],this.left,-.42);
  const bow=grip==='bow';for(const s of this.strings)s.visible=bow&&!away;if(this.arrow)this.arrow.visible=bow&&!away&&p.hold;
  if(bow&&!away){
   // the string runs from both tips to the fingers, or straight across
   this.left.updateMatrix();const tip=(s:number)=>new THREE.Vector3(0,s*.7,.03).applyMatrix4(this.left.matrix),a=tip(1),b=tip(-1),mid=p.hold?this.right.position.clone():a.clone().lerp(b,.5);
   this.line(this.strings[0],a,mid);this.line(this.strings[1],mid,b);
   if(this.arrow){const to=this.left.position.clone().add(new THREE.Vector3(.03,.05,0)).sub(this.right.position).normalize();this.arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),to);this.arrow.position.set(0,.02,-.04);}
  }
  this.root.position.copy(camera.position);this.root.quaternion.copy(camera.quaternion);const z=Math.tan(p.zoom*Math.PI/360)/Math.tan(62*Math.PI/360);this.root.scale.set(NEAR*z,NEAR*z,NEAR);
 }
 private put(g:THREE.Group,v:V6,x:number,y:number){g.position.set(v[0]+x,v[1]+y,v[2]);g.rotation.set(v[3],v[4],v[5],'YXZ');}
 /** The forearm runs from the hand to an elbow below the picture. */
 private reach(arm:THREE.Group,hand:THREE.Group,x:number){arm.position.copy(hand.position);arm.lookAt(0,0,0);const to=new THREE.Vector3(x,-1,.05).sub(hand.position).normalize();arm.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),to);}
 private line(m:THREE.Mesh,a:THREE.Vector3,b:THREE.Vector3){const d=b.clone().sub(a),l=d.length()||.001;m.position.copy(a).addScaledVector(d,.5);m.scale.set(.004,l,.004);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.multiplyScalar(1/l));}
 dispose(){this.scene.remove(this.root);this.box.dispose();for(const m of [this.skin,this.cloth,this.cord,this.iron])m.dispose();}
}
