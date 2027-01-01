import * as T from 'three';
import type {Game} from '../game/sim';
import type {Unit} from '../game/types';
import {commandersState} from '../game/commanders';
import {FLAG} from '../game/fallenFlag';
import {markOf} from '../game/company/marks';
/** The leader of a company carries its standard: a tall pole, a cloth in the colour of the people, and on it a picture for each thing the company has learned.
 * Plain cloth is a young company. Seen from afar, it tells who leads and what to expect of them. */
/** how much larger a leader stands */export const CHIEF=1.32;
/** how high a rider sits */const RIDE=.75;
/** the plain device of a young company */const STAR='M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7-6-3.4-6 3.4 1.3-6.7-5-4.7 6.8-.8z';
const POLE=2.7,W=.8,H=.6,UP=2.35;
type Flag={group:T.Group;cloth:T.Mesh;dress:T.Group;cape:T.Mesh;crest:T.Mesh;key:string;fell?:number};
/** What a leader wears, for a body one metre tall that looks along +z. */
function capeGeometry(){
 const g=new T.PlaneGeometry(1,1,6,5),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),v=.5-p.getY(i),w=.4+.34*v;p.setXYZ(i,x*w,.81-.66*v,-.13-.2*v+.16*(x*2)**2*(1-.5*v)*.8);}
 g.computeVertexNormals();return g;
}
function crestGeometry(){const g=new T.TorusGeometry(.15,.06,6,12,Math.PI*1.02);g.rotateY(Math.PI/2);g.scale(1,1.15,1);g.translate(0,.985,-.02);return g;}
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
 private cape=capeGeometry();private crest=crestGeometry();private helm=new T.SphereGeometry(.118,10,6,0,Math.PI*2,0,Math.PI*.52).translate(0,.925,0);private hem=new T.BoxGeometry(.42,.05,.27).translate(0,.8,-.01);private tabard=new T.BoxGeometry(.25,.46,.03).translate(0,.52,.15);private plain=new Map<string,T.MeshLambertMaterial>();private chiefs=new Set<number>();
 private scene:T.Scene;
 constructor(scene:T.Scene){this.scene=scene;this.root.name='standards';scene.add(this.root);}
 isChief(id:number){return this.chiefs.has(id);}
 private cloth(color:string){let m=this.plain.get(color);if(!m)this.plain.set(color,m=new T.MeshLambertMaterial({color,side:T.DoubleSide}));return m;}
 private material(key:string,color:string,marks:readonly string[],rank:number){
  let m=this.mats.get(key);if(m)return m;
  m=new T.MeshLambertMaterial({map:paint(color,marks,rank),side:T.DoubleSide,...(typeof document==='undefined'?{color}:{})});
  m.onBeforeCompile=s=>{s.uniforms.uTime=this.time;s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float loose=(1.-uv.y)*.75+uv.x*.25;transformed.z+=sin(uTime*2.7+uv.x*4.+uv.y*3.+modelMatrix[3].x)*.13*loose;transformed.x+=sin(uTime*1.9+uv.y*2.+modelMatrix[3].z)*.05*loose;`);};
  m.customProgramCacheKey=()=>'standard-cloth';this.mats.set(key,m);return m;
 }
 sync(g:Game,seconds:number,camera:T.Camera,colour:(team:number)=>string,shadows:boolean){
  if(this.dead)return;this.time.value=seconds;this.chiefs.clear();const live=new Set<number>(),s=commandersState(g);
  if(s?.roster.length){
   const wanted=new Map(s.roster.filter(c=>c.status==='serving'&&c.kind==='army'&&(c.memberIds.length||c.packed!==undefined)).map(c=>[c.unitId,c]));
   if(wanted.size)for(const u of g.state.units as Unit[]){
    const c=wanted.get(u.id);if(!c||u.hp<=0||u.shelterId||u.boat||u.drill===undefined&&u.job&&u.type==='worker'&&!u.militia||u.team!==0&&!g.visibleAt(u.x,u.z))continue;
    live.add(c.id);this.chiefs.add(u.id);const marks=(c.promotions.length?c.promotions:['']).map(m=>m?markOf(m):STAR).filter((m):m is string=>!!m),color=colour(c.team),key=`${color}|${c.level}|${c.promotions.join()}`;let f=this.flags.get(c.id);
    if(!f){const group=new T.Group();group.add(new T.Mesh(this.pole,this.wood),new T.Mesh(this.bar,this.wood),new T.Mesh(this.tip,this.metal));const cloth=new T.Mesh(this.sheet);group.add(cloth);const dress=new T.Group(),cape=new T.Mesh(this.cape),crest=new T.Mesh(this.crest);dress.add(cape,crest,new T.Mesh(this.tabard,this.cloth('#f3ead2')),new T.Mesh(this.helm,this.metal),new T.Mesh(this.hem,this.metal));f={group,cloth,dress,cape,crest,key:''};this.flags.set(c.id,f);this.root.add(group,dress);}
    if(f.key!==key){f.key=key;f.cloth.material=this.material(key,color,marks,c.level);f.cape.material=this.cloth('#f3ead2');f.crest.material=this.cloth(color);}
    const tall=1.65*CHIEF*(u.stature||1),rides=u.type==='cavalry';f.dress.visible=true;f.dress.scale.setScalar(tall);f.dress.position.set(u.x,u.y+(rides?RIDE:0),u.z);f.dress.rotation.y=u.facing;f.fell=undefined;
    // From high up the standard grows with the distance, so that it can always be found.
    const far=Math.hypot(camera.position.x-u.x,camera.position.y-u.y,camera.position.z-u.z);f.group.scale.setScalar(Math.max(1,Math.min(1.8,far/32)));f.dress.visible=f.group.visible=far>3.6;if(u.posture||u.floored)f.dress.visible=false; // not before the eyes of the one who wears it
    // Beside the bearer, and always turned so that the cloth can be read.
    f.group.position.set(u.x-Math.cos(u.facing)*.34,u.y,u.z+Math.sin(u.facing)*.34);f.group.rotation.y=Math.atan2(camera.position.x-u.x,camera.position.z-u.z);f.group.rotation.x=0;f.group.rotation.z=u.rout?.5:0;
    for(const m of [...f.group.children,...f.dress.children])m.castShadow=shadows;
   }
  }
  // The standard of the fallen goes down and lies there until somebody takes it up.
  for(const [id,f] of this.flags)if(!live.has(id)){
   const c=s?.roster.find(c=>c.id===id);
   if(c?.status==='fallen'&&c.replacedBy===undefined&&!c.flagGone&&g.state.time-(c.fellAt??0)<FLAG.seconds){f.fell??=g.state.time;f.dress.visible=false;f.group.rotation.z=-Math.min(1.48,(g.state.time-f.fell)**2*1.3);continue;}
   this.root.remove(f.group,f.dress);this.flags.delete(id);}
 }
 dispose(){if(this.dead)return;this.dead=true;this.scene.remove(this.root);for(const m of this.plain.values())m.dispose();for(const g of [this.tabard,this.cape,this.crest,this.helm,this.hem,this.pole,this.bar,this.tip,this.sheet])g.dispose();for(const m of this.mats.values()){m.map?.dispose();m.dispose();}this.wood.dispose();this.metal.dispose();this.flags.clear();}
}
