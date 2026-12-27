import * as T from 'three';
import type {Game} from '../game/sim';
import type {FallenArm} from '../game/arms/spoils';
import {itemGeometry,itemMaterial} from './itemGeometry';
import {itemEraForAge} from './itemRegistry';
import {walkerGun} from './walkerGuns';
/** Weapons of the fallen, lying where they fell. Only the nearest are drawn. */
const MODEL:Record<string,string>={spearman:'spear',swordsman:'bladeSword',archer:'bow',pikeman:'spear',warden:'handAxe'};
const MOST=28,FAR=70;
export class FallenArmsLayer{
 readonly root=new T.Group();private shown=new Map<FallenArm,T.Group>();private at=-1e9;
 private scene:T.Scene;constructor(scene:T.Scene){this.scene=scene;this.root.name='fallen-arms';scene.add(this.root);}
 sync(g:Game,look:{x:number;z:number},now:number){
  if(now-this.at<.25&&now>=this.at)return;this.at=now;
  const l=(g.state as {fallenArms?:FallenArm[]}).fallenArms??[],near=l.length?l.map(a=>({a,d:Math.hypot(a.x-look.x,a.z-look.z)})).filter(o=>o.d<FAR&&g.visibleAt(o.a.x,o.a.z)).sort((p,q)=>p.d-q.d).slice(0,MOST).map(o=>o.a):[],keep=new Set(near);
  for(const [a,m] of this.shown)if(!keep.has(a)){this.root.remove(m);this.shown.delete(a);}
  for(const a of near)if(!this.shown.has(a)){
   const m=new T.Group(),turn=(a.x*7.1+a.z*3.3)%6.283,era=itemEraForAge(g.state.age??0);
   if(a.gun||a.type==='arquebusier'||a.type==='rifleman'){for(const p of walkerGun(a.gun??'matchlock'))m.add(p);m.rotation.set(0,turn,Math.PI/2);}
   else{const geo=itemGeometry({id:MODEL[a.type],era,skin:null,condition:.7,seed:7,lod:0});if(!geo)continue;const o=new T.Mesh(geo,itemMaterial());geo.computeBoundingBox();const s=geo.boundingBox!.getSize(new T.Vector3());if(s.y>=s.x&&s.y>=s.z)o.rotation.x=Math.PI/2;m.add(o);m.rotation.y=turn;}
   m.position.set(a.x,g.height(a.x,a.z)+.09,a.z);this.root.add(m);this.shown.set(a,m);
  }
 }
 dispose(){this.scene.remove(this.root);this.shown.clear();}
}
