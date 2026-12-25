import * as T from 'three';
import type {Game} from '../game/sim';
import type {Unit} from '../game/types';
import {commandersState} from '../game/commanders';
import {markOf} from '../game/company/marks';
/** The leader of a company carries its standard: a tall pole, a cloth in the colour of the people, and on it a picture for each thing the company has learned.
 * Plain cloth is a young company. Seen from afar, it tells who leads and what to expect of them. */
const POLE=3.5,W=1.25,H=.95,UP=2.92;
type Flag={group:T.Group;cloth:T.Mesh;key:string;phase:number};
/** Drawn once for every colour and set of marks. */
function paint(color:string,marks:readonly string[],rank:number):T.Texture|null{
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=256;c.height=192;const x=c.getContext('2d');if(!x)return null;
 x.fillStyle=color;x.fillRect(0,0,256,192);
 // a woven border, broader with rank
 const b=7+rank*2;x.strokeStyle='#ecd9a6';x.lineWidth=b;x.strokeRect(b/2,b/2,256-b,192-b);
 x.strokeStyle='rgba(20,14,8,.18)';x.lineWidth=2;for(let i=0;i<192;i+=8){x.beginPath();x.moveTo(0,i);x.lineTo(256,i);x.stroke();}
 const n=marks.length,cols=n<=1?1:2,rows=Math.max(1,Math.ceil(n/cols)),size=n<=1?128:n<=2?96:78;
 x.strokeStyle='#fff3d2';x.lineJoin='round';x.lineCap='round';
 marks.forEach((d,i)=>{const cx=256*((i%cols)+.5+(i===n-1&&n%2&&cols>1?.5:0))/cols,cy=192*(Math.floor(i/cols)+.5)/rows;x.save();x.translate(cx-size/2,cy-size/2);x.scale(size/24,size/24);const p=new Path2D(d);x.lineWidth=4.2;x.strokeStyle='rgba(24,15,8,.55)';x.stroke(p);x.lineWidth=2.3;x.strokeStyle='#fff3d2';x.stroke(p);x.restore();});
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
export class StandardLayer{
 readonly root=new T.Group();private flags=new Map<number,Flag>();private mats=new Map<string,T.MeshLambertMaterial>();private dead=false;
 private pole=new T.CylinderGeometry(.035,.045,POLE,6).translate(0,POLE/2,0);private bar=new T.CylinderGeometry(.028,.028,W+.1,5).rotateZ(Math.PI/2).translate(W/2,UP+H/2+.02,0);private tip=new T.ConeGeometry(.075,.26,6).translate(0,POLE+.12,0);
 private sheet=new T.PlaneGeometry(W,H,8,3).translate(W/2,UP,0);private wood=new T.MeshLambertMaterial({color:'#5b3d22'});private metal=new T.MeshLambertMaterial({color:'#d9b25a'});private time={value:0};
 private scene:T.Scene;
 constructor(scene:T.Scene){this.scene=scene;this.root.name='standards';scene.add(this.root);}
 private material(key:string,color:string,marks:readonly string[],rank:number){
  let m=this.mats.get(key);if(m)return m;
  m=new T.MeshLambertMaterial({map:paint(color,marks,rank),side:T.DoubleSide,...(typeof document==='undefined'?{color}:{})});
  m.onBeforeCompile=s=>{s.uniforms.uTime=this.time;s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float loose=(1.-uv.y)*.75+uv.x*.25;transformed.z+=sin(uTime*2.7+uv.x*4.+uv.y*3.+modelMatrix[3].x)*.13*loose;transformed.x+=sin(uTime*1.9+uv.y*2.+modelMatrix[3].z)*.05*loose;`);};
  m.customProgramCacheKey=()=>'standard-cloth';this.mats.set(key,m);return m;
 }
 sync(g:Game,seconds:number,camera:T.Camera,colour:(team:number)=>string,shadows:boolean){
  if(this.dead)return;this.time.value=seconds;const live=new Set<number>(),s=commandersState(g);
  if(s?.roster.length){
   const wanted=new Map(s.roster.filter(c=>c.status==='serving'&&c.kind==='army'&&(c.memberIds.length||c.packed!==undefined)).map(c=>[c.unitId,c]));
   if(wanted.size)for(const u of g.state.units as Unit[]){
    const c=wanted.get(u.id);if(!c||u.hp<=0||u.shelterId||u.boat||u.drill===undefined&&u.job&&u.type==='worker'&&!u.militia||u.team!==0&&!g.visibleAt(u.x,u.z))continue;
    live.add(c.id);const marks=c.promotions.map(markOf).filter((m):m is string=>!!m),color=colour(c.team),key=`${color}|${c.level}|${c.promotions.join()}`;let f=this.flags.get(c.id);
    if(!f){const group=new T.Group();group.add(new T.Mesh(this.pole,this.wood),new T.Mesh(this.bar,this.wood),new T.Mesh(this.tip,this.metal));const cloth=new T.Mesh(this.sheet);group.add(cloth);f={group,cloth,key:'',phase:c.id%7};this.flags.set(c.id,f);this.root.add(group);}
    if(f.key!==key){f.key=key;f.cloth.material=this.material(key,color,marks,c.level);}
    // Beside the bearer, and always turned so that the cloth can be read.
    f.group.position.set(u.x-Math.cos(u.facing)*.34,u.y,u.z+Math.sin(u.facing)*.34);f.group.rotation.y=Math.atan2(camera.position.x-u.x,camera.position.z-u.z);f.group.rotation.x=u.rout?-.5:0;
    for(const m of f.group.children)m.castShadow=shadows;
   }
  }
  for(const [id,f] of this.flags)if(!live.has(id)){this.root.remove(f.group);this.flags.delete(id);}
 }
 dispose(){if(this.dead)return;this.dead=true;this.scene.remove(this.root);for(const g of [this.pole,this.bar,this.tip,this.sheet])g.dispose();for(const m of this.mats.values()){m.map?.dispose();m.dispose();}this.wood.dispose();this.metal.dispose();this.flags.clear();}
}
