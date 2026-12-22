import * as THREE from 'three';
import type {Game} from '../game/sim';

type Point={x:number;z:number};
// Keep each pair's perpendicular bisector only where both halls are nearest.
export function boundaries(halls:Point[],extent:number){
 const edges:{a:Point;b:Point}[]=[];
 for(let i=0;i<halls.length;i++)for(let j=i+1;j<halls.length;j++){
  const a=halls[i],b=halls[j],d=Math.hypot(a.x-b.x,a.z-b.z);if(!d)continue;
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2,dx=(a.z-b.z)/d,dz=(b.x-a.x)/d;
  let lo=-3*extent,hi=3*extent;
  const clip=(k:number,v:number)=>{if(k>1e-8)hi=Math.min(hi,v/k);else if(k< -1e-8)lo=Math.max(lo,v/k);else if(v<0)hi=-Infinity;};
  clip(dx,extent-x);clip(-dx,extent+x);clip(dz,extent-z);clip(-dz,extent+z);
  for(const c of halls){
   if(c===a||c===b)continue;
   clip(2*((c.x-a.x)*dx+(c.z-a.z)*dz),(c.x-x)**2+(c.z-z)**2-d*d/4);
  }
  if(hi>lo)edges.push({a:{x:x+dx*lo,z:z+dz*lo},b:{x:x+dx*hi,z:z+dz*hi}});
 }
 return edges;
}

export class HallBorders{
 private next=-1;
 private lines=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xe7bc71,transparent:true,opacity:.78,depthWrite:false}));
 constructor(scene:THREE.Scene){this.lines.name='Town boundaries';scene.add(this.lines);}
 update(g:Game){
  if(this.next>g.state.time&&this.next-g.state.time<=10)return;
  this.next=g.state.time+10;
  const halls=g.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&g.finished(b));
  this.lines.visible=halls.length>=2;
  if(!this.lines.visible)return;
  const points:THREE.Vector3[]=[];
  for(const {a,b} of boundaries(halls,g.world.size/2-2)){
   const length=Math.hypot(a.x-b.x,a.z-b.z);
   for(let i=0;i+2<length;i+=3){
    const pair:THREE.Vector3[]=[];
    for(const s of [i,i+1,i+2]){
     const x=a.x+(b.x-a.x)*s/length,z=a.z+(b.z-a.z)*s/length,y=g.height(x,z);
     const gx=Math.floor((x/g.world.size+.5)*g.fowW),gz=Math.floor((z/g.world.size+.5)*g.fowW);
     // Internal borders must not continue through foreign or unclaimed land.
     if(!g.exploredAt(x,z)||y<=g.waterAt(x,z)||gx<0||gz<0||gx>=g.fowW||gz>=g.fowW||g.territory[gz*g.fowW+gx]!==0)break;
     pair.push(new THREE.Vector3(x,y+.25,z));
    }
    if(pair.length===3)points.push(pair[0],pair[1],pair[1],pair[2]);
   }
  }
  this.lines.geometry.dispose();this.lines.geometry=new THREE.BufferGeometry().setFromPoints(points);
 }
 dispose(){this.lines.removeFromParent();this.lines.geometry.dispose();this.lines.material.dispose();}
}
