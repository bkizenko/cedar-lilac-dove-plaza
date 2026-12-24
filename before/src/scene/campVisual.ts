import * as THREE from 'three';
import type {Game} from '../game/sim';
import {survivalFireActive} from '../game/survivalNeeds';

/** Each bundle represents up to 20 stored units, maximum eight per resource.
 * These are inventory indicators at an unbuilt camp, never extra goods or fuel. */
export const CAMP_VISUAL_RULES={unitsPerBundle:20,maxBundles:8,refreshSeconds:.1,embersPerCamp:6,emberEmissiveIntensity:1.8} as const;
/** How a raider camp grows with its band. */
export const RAIDER_CAMP_LOOK={camps:12,tents:6,stakes:30,fenceFrom:7} as const;
export const raiderCampLook=(band:number)=>({tents:Math.max(1,Math.min(RAIDER_CAMP_LOOK.tents,Math.ceil(band/2))),stakes:band>=RAIDER_CAMP_LOOK.fenceFrom?RAIDER_CAMP_LOOK.stakes:0});
export function campStockBundles(amount:number){return Math.min(CAMP_VISUAL_RULES.maxBundles,Math.ceil(Math.max(0,amount)/CAMP_VISUAL_RULES.unitsPerBundle));}
export class CampVisual {
 private meshes:THREE.InstancedMesh[];
 private embers:THREE.InstancedMesh;private tents:THREE.InstancedMesh;private poles:THREE.InstancedMesh;
 private matrix=new THREE.Matrix4();private position=new THREE.Vector3();private rotation=new THREE.Quaternion();private scale=new THREE.Vector3();private euler=new THREE.Euler();
 private scene:THREE.Scene;
 constructor(scene:THREE.Scene,campCapacity:number){
  this.scene=scene;
  const geometry=new THREE.BoxGeometry(1,1,1);
  this.meshes=['#b39b64','#795438','#92938a'].map(color=>{
   const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({color,roughness:1}),Math.max(1,campCapacity+RAIDER_CAMP_LOOK.camps)*CAMP_VISUAL_RULES.maxBundles);
   mesh.count=0;mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;scene.add(mesh);return mesh;
  });
  this.embers=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({color:'#9d4220',emissive:'#f06b20',emissiveIntensity:CAMP_VISUAL_RULES.emberEmissiveIntensity,roughness:1}),Math.max(1,campCapacity+RAIDER_CAMP_LOOK.camps)*CAMP_VISUAL_RULES.embersPerCamp);
  this.embers.name='camp-embers';this.embers.count=0;this.embers.frustumCulled=false;scene.add(this.embers);
  // Hide tents and stakes: a four-sided cone and a pointed pole, many times over.
  const L=RAIDER_CAMP_LOOK,make=(geo:THREE.BufferGeometry,color:string,n:number,name:string)=>{const m=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({color,roughness:1,flatShading:true}),n);m.name=name;m.count=0;m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;scene.add(m);return m;};
  this.tents=make(new THREE.ConeGeometry(1,1,5),'#8a6a47',L.camps*L.tents,'raider-tents');this.poles=make(new THREE.CylinderGeometry(.03,.09,1,5),'#5c4128',L.camps*(L.stakes+L.tents*3),'raider-stakes');
 }
 sync(game:Game){
  const kinds=['food','wood','stone'] as const,counts=[0,0,0];let emberCount=0;
  for(const camp of game.world.camps){
   if(!game.tribe(camp.team).alive||!(camp.team===0?game.exploredAt(camp.x,camp.z):game.visibleAt(camp.x,camp.z))||game.state.buildings.some(b=>b.team===camp.team&&b.type==='townhall'&&game.finished(b)))continue;
   // Read actual combustion recorded by the last simulation tick. No wood use,
   // no glow; loading a save cannot invent an already burning fire.
   if(game.state.survivalVersion===1&&survivalFireActive(game,camp.team)){
    const home=game.campOf(camp.team);
    for(let i=0;i<CAMP_VISUAL_RULES.embersPerCamp&&emberCount<this.embers.instanceMatrix.count;i++){
     const a=i*Math.PI*2/CAMP_VISUAL_RULES.embersPerCamp,x=home.x+Math.cos(a)*.4,z=home.z-.8+Math.sin(a)*.4,y=game.height(x,z);
     if(y<game.world.waterY+.3||game.state.buildings.some(b=>game.solidBuilding(b)&&Math.abs(x-b.x)<b.w*.4&&Math.abs(z-b.z)<b.d*.4))continue;
     this.position.set(x,y+.1,z);this.scale.set(.28,.18,.28);this.matrix.compose(this.position,this.rotation,this.scale);
     this.embers.setMatrixAt(emberCount++,this.matrix);
    }
   }
   for(let kind=0;kind<kinds.length;kind++){
    const quantity=campStockBundles(game.tribe(camp.team)[kinds[kind]]),mesh=this.meshes[kind];
    for(let i=0;i<quantity&&counts[kind]<mesh.instanceMatrix.count;i++){
     const x=camp.x+(kind-1)*1.5+(i%2)*.48,z=camp.z+1.1+Math.floor(i/2)*.46;
     const y=game.height(x,z);if(y<game.world.waterY+.3)continue;
     this.position.set(x,y+.22,z);this.scale.set(kind===1?.75:.4,kind===2?.28:.42,.36);
     this.matrix.compose(this.position,this.rotation,this.scale);mesh.setMatrixAt(counts[kind]++,this.matrix);
    }
   }
  }
  for(let i=0;i<3;i++){this.meshes[i].count=counts[i];this.meshes[i].instanceMatrix.needsUpdate=true;}
  emberCount=this.raiders(game,counts,emberCount);
  for(let i=0;i<3;i++)this.meshes[i].count=counts[i];
  this.embers.count=emberCount;this.embers.instanceMatrix.needsUpdate=true;
 }
 /** Raider camps: tents by the size of the band, a fire, plunder in heaps, and a stake fence once the band is big. */
 private raiders(game:Game,counts:number[],embers:number){
  const L=RAIDER_CAMP_LOOK,put=(m:THREE.InstancedMesh,n:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,rx=0,ry=0,rz=0)=>{if(n>=m.instanceMatrix.count)return n;this.position.set(x,y,z);this.rotation.setFromEuler(this.euler.set(rx,ry,rz));this.scale.set(sx,sy,sz);this.matrix.compose(this.position,this.rotation,this.scale);m.setMatrixAt(n,this.matrix);return n+1;};
  const camps=game.state.buildings.filter(b=>b.team===3&&b.raiderCamp&&b.hp>0&&game.exploredAt(b.x,b.z)).slice(0,L.camps),t=game.tribe(3);let tents=0,poles=0;
  for(const c of camps){
   const band=game.state.units.filter(u=>u.team===3&&u.hp>0&&(u.homeCamp===c.id||u.campTrip?.campId===c.id)).length,look=raiderCampLook(band),at=(a:number,r:number)=>({x:c.x+Math.cos(a)*r,z:c.z+Math.sin(a)*r}),dry=(p:{x:number;z:number})=>game.height(p.x,p.z)>game.world.waterY+.3;
   for(let i=0;i<look.tents;i++){const a=c.id*.7+i*Math.PI*2/look.tents,p=at(a,6.2);if(!dry(p))continue;const y=game.height(p.x,p.z),s=1.5+((c.id+i*7)%5)*.12;tents=put(this.tents,tents,p.x,y+s*.62,p.z,s,s*1.3,s*.95,0,-a);for(let k=0;k<3;k++)poles=put(this.poles,poles,p.x+(k-1)*.12,y+s*1.32,p.z,.8,.5,.8,(k-1)*.35,0,(k%2?1:-1)*.3);}
   const f=at(c.id*.7+.5,3.4);if(dry(f)&&band>0){const y=game.height(f.x,f.z);for(let i=0;i<CAMP_VISUAL_RULES.embersPerCamp;i++){const a=i*Math.PI*2/CAMP_VISUAL_RULES.embersPerCamp;embers=put(this.embers,embers,f.x+Math.cos(a)*.35,y+.14,f.z+Math.sin(a)*.35,.3,.26,.3,0,a);}for(let i=0;i<5;i++){const a=i*Math.PI*2/5;poles=put(this.poles,poles,f.x+Math.cos(a)*.4,y+.12,f.z+Math.sin(a)*.4,1.6,1,1.6,Math.PI/2,-a+Math.PI/2);}}
   const h=at(c.id*.7+3.4,3.6);(['food','wood','stone'] as const).forEach((k,n)=>{const q=Math.min(6,campStockBundles((t[k]||0)/Math.max(1,camps.length)));for(let i=0;i<q;i++){const x=h.x+(n-1)*.9+(i%2)*.42,z=h.z+Math.floor(i/2)*.4;counts[n]=put(this.meshes[n],counts[n],x,game.height(x,z)+.22,z,n===1?.75:.42,.4,.36,0,i*.4);}});
   for(let i=0;i<look.stakes;i++){const a=i*Math.PI*2/L.stakes;if(i>=L.stakes-3)continue;const p=at(a,9.4);if(!dry(p))continue;poles=put(this.poles,poles,p.x,game.height(p.x,p.z)+.75,p.z,1.5,1.7,1.5,Math.sin(a)*.18,0,-Math.cos(a)*.18);}
  }
  // Season camps of every people: a tent for each pair, a drying line, a fire while the logs last.
  for(const c of game.state.foragers?.camps??[]){
   if(c.phase!=='working'||!(c.team===0||game.visibleAt(c.cx,c.cz)))continue;const n=Math.max(1,Math.ceil(c.members.length/2)),dry=(p:{x:number;z:number})=>game.height(p.x,p.z)>game.waterAt(p.x,p.z)+.2,at=(a:number,r:number)=>({x:c.cx+Math.cos(a)*r,z:c.cz+Math.sin(a)*r});
   for(let i=0;i<n;i++){const a=c.id*.9+i*1.25,p=at(a,4.2);if(!dry(p))continue;const y=game.height(p.x,p.z),s=1.25+((c.id+i*3)%4)*.1;tents=put(this.tents,tents,p.x,y+s*.62,p.z,s,s*1.25,s*.95,0,-a);}
   const l=at(c.id*.9+3.4,2.8);if(dry(l)){const y=game.height(l.x,l.z);for(const k of [-1,1])poles=put(this.poles,poles,l.x+k*1.1,y+.7,l.z,1,1.5,1);poles=put(this.poles,poles,l.x,y+1.3,l.z,.8,2.3,.8,0,0,Math.PI/2);const hung=Math.min(6,Math.ceil(Object.values(c.dried).reduce((a,v)=>a+(v||0),0)/20));for(let i=0;i<hung;i++)counts[0]=put(this.meshes[0],counts[0],l.x-.9+i*.36,y+1.02,l.z,.2,.44,.06);}
   if(c.wood>0){const y=game.height(c.cx,c.cz);for(let i=0;i<CAMP_VISUAL_RULES.embersPerCamp;i++){const a=i*Math.PI*2/CAMP_VISUAL_RULES.embersPerCamp;embers=put(this.embers,embers,c.cx+Math.cos(a)*.35,y+.14,c.cz+Math.sin(a)*.35,.3,.26,.3,0,a);}}
  }
  this.tents.count=tents;this.poles.count=poles;this.tents.instanceMatrix.needsUpdate=this.poles.instanceMatrix.needsUpdate=true;return embers;
 }
 dispose(){
  this.meshes[0].geometry.dispose();
  this.tents.geometry.dispose();this.poles.geometry.dispose();
  for(const mesh of [...this.meshes,this.embers,this.tents,this.poles]){this.scene.remove(mesh);(mesh.material as THREE.Material).dispose();mesh.dispose();}
 }
}
