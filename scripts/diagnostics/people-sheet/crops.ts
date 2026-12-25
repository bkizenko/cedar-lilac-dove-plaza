/** The studio for crops: a few rows of each crop at each stage; first way and cut way. */
import * as THREE from 'three';
import {cropCutGeometry,type CropStage} from '../../../src/scene/cropCut';
import {painterCropGeometry,painterCropColor,painterCropScale,PAINTER_CROP_SEGMENT,type PainterCrop} from '../../../src/scene/painterCrops';
const W=window as unknown as Record<string,unknown>,r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.toneMapping=THREE.NeutralToneMapping;document.body.append(r.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#b9c7cf');const sun=new THREE.DirectionalLight('#fff1d8',2.6);sun.position.set(3,5,4);scene.add(sun,new THREE.HemisphereLight('#cfe0f2','#7d7357',1.15));
const ground=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshStandardMaterial({color:'#7a5f42',roughness:1}));ground.rotation.x=-Math.PI/2;scene.add(ground);const cam=new THREE.PerspectiveCamera(30,1,.1,500);
const mk=(flatShading:boolean)=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide,flatShading}),cut=mk(true),old=mk(false),count:Record<string,number>={};
type Cell={kind:PainterCrop;stage:CropStage;old?:boolean;low?:boolean;dist?:number};const G={shoot:.3,leaf:.8,ripe:1,stubble:.11};
W.sheet=(cells:Cell[],cols:number,w:number,h:number)=>{const rows=Math.ceil(cells.length/cols);r.setPixelRatio(1);r.setSize(cols*w,rows*h);r.setScissorTest(true);cam.aspect=w/h;cam.updateProjectionMatrix();
 cells.forEach((c,i)=>{const g=c.old?painterCropGeometry(c.kind,c.low?'low':'full'):cropCutGeometry(c.kind,c.stage,c.low?'low':'full'),L=PAINTER_CROP_SEGMENT[c.kind],R=c.kind==='grain'?.95:c.kind==='pulses'?1.3:1.45,n=9,m=new THREE.InstancedMesh(g,c.old?old:cut,n*n),q=new THREE.Quaternion(),k=new THREE.Color(),sc=painterCropScale(G[c.stage]);count[`${c.kind}|${c.stage}${c.old?'|old':''}${c.low?'|low':''}`]=g.index!.count/3;
  for(let a=0;a<n;a++)for(let b=0;b<n;b++){const j=Math.abs(Math.sin(a*12.9+b*78.2)*43758.5)%1;q.setFromAxisAngle(new THREE.Vector3(0,1,0),(j-.5)*.2);m.setMatrixAt(a*n+b,new THREE.Matrix4().compose(new THREE.Vector3((a-n/2)*L,0,(b-n/2)*R),q,c.old?new THREE.Vector3(1,sc.y*(.86+.28*j),sc.xz):new THREE.Vector3(1,.86+.28*j,1)));painterCropColor(c.kind,{planted:1,tended:1,ripened:c.stage==='ripe'||c.stage==='stubble',remaining:c.stage==='ripe'?1:0},G[c.stage],j,k);m.setColorAt(a*n+b,k);}
  m.frustumCulled=false;scene.add(m);const d=c.dist??7;cam.position.set(d*.45,d*.45,d*.85);cam.lookAt(0,.2,0);const X=(i%cols)*w,Y=(rows-1-Math.floor(i/cols))*h;r.setViewport(X,Y,w,h);r.setScissor(X,Y,w,h);r.render(scene,cam);scene.remove(m);});};
W.counts=()=>[count];W.ready=true;
