/** The studio for boats: every design, sails set and furled, and the trade ships. */
import * as THREE from 'three';
import {HULL_RECIPES,shipSailGeometry} from '../../../src/scene/shipHulls';
import {hullClassGeometry} from '../../../src/scene/hullFleet';
import {TradeVisualLayer} from '../../../src/scene/tradeVisualLayer';
const W=window as unknown as Record<string,unknown>,r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.toneMapping=THREE.NeutralToneMapping;document.body.append(r.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#b9c7cf');const sun=new THREE.DirectionalLight('#fff1d8',2.6);sun.position.set(3,5,4);scene.add(sun,new THREE.HemisphereLight('#cfe0f2','#7d7357',1.15));
const sea=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshStandardMaterial({color:'#4f8f9c',roughness:.5}));sea.rotation.x=-Math.PI/2;scene.add(sea);const cam=new THREE.PerspectiveCamera(30,1,.1,500);
const wood=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.88}),cloth=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1,side:THREE.DoubleSide}),count:Record<string,number>={},trade=new TradeVisualLayer(scene) as unknown as {boats:Map<string,THREE.InstancedMesh>};
type Cell={id:string;set?:boolean;trade?:boolean;yaw?:number};
W.sheet=(cells:Cell[],cols:number,w:number,h:number)=>{const rows=Math.ceil(cells.length/cols);r.setPixelRatio(1);r.setSize(cols*w,rows*h);r.setScissorTest(true);cam.aspect=w/h;cam.updateProjectionMatrix();
 cells.forEach((c,i)=>{const G=new THREE.Group(),g=c.trade?trade.boats.get(c.id)!.geometry:hullClassGeometry(c.id);G.add(new THREE.Mesh(g,wood));if(!c.trade&&HULL_RECIPES[c.id]){const s=shipSailGeometry(c.id,!!c.set);if(s)G.add(new THREE.Mesh(s,cloth));}scene.add(G);count[c.id]=g.attributes.position.count/3;g.computeBoundingBox();const b=g.boundingBox!,L=Math.max(b.max.z-b.min.z,b.max.y*1.15),d=L*2.1,y=c.yaw??.9;cam.position.set(Math.sin(y)*d,d*.35,Math.cos(y)*d);cam.lookAt(0,b.max.y*.4,0);const X=(i%cols)*w,Y=(rows-1-Math.floor(i/cols))*h;r.setViewport(X,Y,w,h);r.setScissor(X,Y,w,h);r.render(scene,cam);scene.remove(G);});};
W.counts=()=>[count];W.ready=true;
