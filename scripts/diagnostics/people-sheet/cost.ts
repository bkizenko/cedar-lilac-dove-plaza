/** What a crowd costs to draw, old bodies against new, on whatever renders this page. */
import * as THREE from 'three';
import {PeopleAdapter} from '../../../src/scene/peopleAdapter';
import {Game} from '../../../src/game/sim';
const W=window as unknown as Record<string,unknown>,r=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});r.setSize(1440,900);document.body.append(r.domElement);const g=new Game();g.reset(42);g.enterIsland();const base=g.state.units.slice(),c=base[0];
const run=(set:string,n:number,dist:number)=>{const scene=new THREE.Scene();scene.background=new THREE.Color('#a9b39a');const sun=new THREE.DirectionalLight('#fff1d8',2.6);sun.position.set(3,5,4);scene.add(sun,new THREE.HemisphereLight('#cfe0f2','#7d7357',1.15));
 g.state.units=[];for(let i=0;i<n;i++){const a=i*2.4,q=1.25*Math.sqrt(i);g.state.units.push({...base[i%base.length],id:90000+i,type:i%6?'worker':'spearman',x:c.x+Math.cos(a)*q,y:0,z:c.z+Math.sin(a)*q,vx:3,vz:0,facing:a,order:'move',garment:{item:['lightClothes','skinClothes','woolCoat','leatherClothes'][i%4],condition:.9},...(i%5?{}:{carry:8,carryType:'food'})} as never);}
 const ad=new PeopleAdapter(scene,set as never),cam=new THREE.PerspectiveCamera(50,1.6,.5,2000);cam.position.set(c.x,dist*.52,c.z+dist*.85);cam.lookAt(c.x,1,c.z);const gl=r.getContext(),px=new Uint8Array(4),ts:number[]=[];
 for(let f=0;f<34;f++){g.state.time+=1/60;for(const u of g.state.units)(u as {x:number}).x+=.04;ad.begin(g,cam.position,'high',false,g.state.units);for(const u of g.state.units)ad.write(u,[1.65,1.65,1.65],0,u.facing,1);ad.end(g);const t=performance.now();r.render(scene,cam);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);if(f>=22)ts.push(performance.now()-t);}
 ts.sort((a,b)=>a-b);const o={set,n,dist,active:ad.active,renderMs:+ts[4].toFixed(1),calls:r.info.render.calls,tris:r.info.render.triangles};if(dist<20)W.shot=r.domElement.toDataURL('image/jpeg',.85);ad.dispose();return o;};
W.cost=()=>[['rig',100,58],['human',100,58],['rig',100,16],['human',100,16],['human',400,58]].map(a=>JSON.stringify(run(a[0] as string,a[1] as number,a[2] as number)));
W.sheet=()=>{};W.counts=()=>(W.cost as ()=>string[])();W.ready=true;
