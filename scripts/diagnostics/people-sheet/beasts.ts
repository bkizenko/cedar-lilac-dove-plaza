/** The studio for animals: each cell one animal, pose and side. PAGE=beasts.ts node sheet.mjs cells.mjs out.jpg */
import * as THREE from 'three';
import {BeastStage} from '../../../src/scene/beast/stage';
import {QUADS,type QuadId} from '../../../src/scene/animalSpecs';
import type {BeastGait} from '../../../src/scene/beast/move';
const W=window as unknown as Record<string,unknown>,r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.toneMapping=THREE.NeutralToneMapping;document.body.append(r.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#a9b39a');const sun=new THREE.DirectionalLight('#fff1d8',2.6);sun.position.set(3,5,4);scene.add(sun,new THREE.HemisphereLight('#cfe0f2','#7d7357',1.15));
const ground=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshStandardMaterial({color:'#8f9a6c'}));ground.rotation.x=-Math.PI/2;scene.add(ground);const grid=new THREE.GridHelper(60,120,'#6f7a55','#7f8a62');grid.position.y=.002;scene.add(grid);
const st=new BeastStage();scene.add(st.root);const cam=new THREE.PerspectiveCamera(28,1,.05,300);
type Cell={sp:QuadId;sex?:'m'|'f';g?:BeastGait;ph?:number;v?:number;t?:number;yaw?:number;pitch?:number;zoom?:number;q?:0|1|2|3;age?:number;winter?:number;spots?:number;patch?:[string,number];seed?:number;horns?:boolean};
W.sheet=(cells:Cell[],cols:number,w:number,h:number)=>{const rows=Math.ceil(cells.length/cols);r.setPixelRatio(1);r.setSize(cols*w,rows*h);r.setScissorTest(true);cam.aspect=w/h;cam.updateProjectionMatrix();
 cells.forEach((c,i)=>{const sp=QUADS[c.sp],S=sp.real.shoulder,L=Math.max(sp.real.trunk*1.5,S*1.5)*(c.zoom??1)*(c.age!==undefined?.6:1);st.begin();
  st.beast({id:1,species:c.sp,sex:c.sex??'m',horns:c.horns??true,x:0,y:0,z:0,yaw:0,size:c.age!==undefined?.5+.5*c.age:1,age:c.age??1,q:c.q??0,gait:c.g??'idle',phase:c.ph??0,speed:c.v??(c.g==='walk'?sp.gait.walkMax*.7:c.g==='trot'?sp.gait.trotMax*.8:sp.gait.trotMax*1.7),t:c.t??1.3,seed:c.seed??5,tint:[1,1,1],winter:c.winter??0,spots:c.spots??0,patch:c.patch});st.end(false);
  const y=c.yaw??1.2,p=c.pitch??.12,d=L*2.1,ly=S*.6;cam.position.set(Math.sin(y)*Math.cos(p)*d,ly+Math.sin(p)*d,Math.cos(y)*Math.cos(p)*d);cam.lookAt(0,ly,0);const X=(i%cols)*w,Y=(rows-1-Math.floor(i/cols))*h;r.setViewport(X,Y,w,h);r.setScissor(X,Y,w,h);r.render(scene,cam);});};
W.counts=()=>[];W.ready=true;
