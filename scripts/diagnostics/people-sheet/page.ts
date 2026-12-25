/** A plain studio for looking at people: each cell of the sheet is one person in one pose from one side. Driven by sheet.mjs. */
import * as THREE from 'three';
import {HumanCrowd} from '../../../src/scene/human/crowd';
import * as SK from '../../../src/scene/human/skeleton';
import {PIECES} from '../../../src/scene/human/pieces';
import {pieceMesh} from '../../../src/scene/human/crowd';
const W=window as unknown as Record<string,unknown>;
const r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.toneMapping=THREE.NeutralToneMapping;document.body.style.margin='0';document.body.append(r.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#a9b39a');
const sun=new THREE.DirectionalLight('#fff1d8',2.6);sun.position.set(3,5,4);scene.add(sun,new THREE.HemisphereLight('#cfe0f2','#7d7357',1.15));
const ground=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshStandardMaterial({color:'#8f9a6c',roughness:1}));ground.rotation.x=-Math.PI/2;scene.add(ground);
const grid=new THREE.GridHelper(60,240,'#6f7a55','#7f8a62');grid.position.y=.002;scene.add(grid);
const crowd=new HumanCrowd();scene.add(crowd.root);const cam=new THREE.PerspectiveCamera(30,1,.05,300);
export type Cell={pieces:string[];tints?:Record<number,string>;build?:string;pose?:Partial<Record<number,number>>;q?:0|1|2|3;yaw?:number;look?:[number,number,number];dist?:number;pitch?:number;motif?:number;mark?:number};
const hex=(c:Uint8Array,i:number,h:string,a=0)=>{const n=parseInt(h.slice(1),16);c[i*4]=n>>16;c[i*4+1]=n>>8&255;c[i*4+2]=n&255;c[i*4+3]=a;};
export const DEFAULT=['#c08963','#3a2a20','#8a5a3a','#5f6f58','#d8cba8','#b0442f','#d9c489','#6a4630','#b08a3a','#6e5440','#6b5a44','#d8cba8','#c9a85a','#cbbf9d','#4a2f1e','#8a3a2e','#b8402a'];
W.sheet=(cells:Cell[],cols:number,w:number,h:number)=>{
 const rows=Math.ceil(cells.length/cols);r.setPixelRatio(1);r.setSize(cols*w,rows*h);r.setScissorTest(true);cam.aspect=w/h;cam.updateProjectionMatrix();
 cells.forEach((c,i)=>{
  crowd.begin();const {row}=crowd.row(1),p=SK.newPose();for(const [k,v] of Object.entries(c.pose??{}))p[+k]=v as number;const b=SK.BUILD[(c.build??'man') as keyof typeof SK.BUILD];SK.solve(p,b,crowd.poseArray,crowd.skinAt(row));
  crowd.place(row,0,0,0,0,1,1,1,b.female);const t=new Uint8Array(17*4);DEFAULT.forEach((d,k)=>hex(t,k,c.tints?.[k]??d));t[5*4+3]=c.motif??0;t[16*4+3]=c.mark??0;t[8*4+3]=255;t[2*4+3]=200;crowd.tints(row,t);
  for(const id of c.pieces)crowd.wear(row,id,c.q??0);crowd.end(false);
  const L=c.look??[0,.9,0],d=c.dist??4.4,y=c.yaw??.5,pi=c.pitch??.12;cam.position.set(L[0]+Math.sin(y)*Math.cos(pi)*d,L[1]+Math.sin(pi)*d,L[2]+Math.cos(y)*Math.cos(pi)*d);cam.lookAt(...L);
  const X=(i%cols)*w,Y=(rows-1-Math.floor(i/cols))*h;r.setViewport(X,Y,w,h);r.setScissor(X,Y,w,h);r.render(scene,cam);
 });
};
W.counts=()=>Object.keys(PIECES).map(id=>[id,...([0,1,2,3] as const).map(q=>pieceMesh(id,q).triangles)]);
W.ready=true;
