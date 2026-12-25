/** The studio for trees and the forest floor: every species, cut or with leaf cards, in summer, autumn, winter. */
import * as THREE from 'three';
import {botanicalTree,setTreeCut} from '../../../src/scene/treeBotany';
import {understoryGeometry,instanceGeometry} from '../../../src/scene/botanicalUnderstory';
import {makeBotanicalMaterial} from '../../../src/scene/botanicalMaterial';
import {SPECIES_BY_ID} from '../../../src/scene/botanicalSpecies';
import {painterSway} from '../../../src/scene/painterVegetationMaterial';
const W=window as unknown as Record<string,unknown>,r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.toneMapping=THREE.NeutralToneMapping;document.body.append(r.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#b9c7cf');const sun=new THREE.DirectionalLight('#fff1d8',2.6);sun.position.set(3,5,4);scene.add(sun,new THREE.HemisphereLight('#cfe0f2','#7d7357',1.15));
const ground=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshStandardMaterial({color:'#7f9a55',roughness:1}));ground.rotation.x=-Math.PI/2;scene.add(ground);const cam=new THREE.PerspectiveCamera(30,1,.1,500),sway=painterSway();
const mats={cut:makeBotanicalMaterial(sway,{cut:true}),card:makeBotanicalMaterial(sway)},count:Record<string,number>={};
type Cell={sp?:string;v?:number;old?:boolean;floor?:string;season?:'summer'|'autumn'|'winter';lod?:0|1|2;fit?:number};
W.sheet=(cells:Cell[],cols:number,w:number,h:number)=>{const rows=Math.ceil(cells.length/cols);r.setPixelRatio(1);r.setSize(cols*w,rows*h);r.setScissorTest(true);cam.aspect=w/h;cam.updateProjectionMatrix();
 cells.forEach((c,i)=>{setTreeCut(!c.old);const g=instanceGeometry(c.floor?understoryGeometry(c.floor as never):botanicalTree(c.sp!,c.v??0,c.lod??(c.old?0:1)).geometry,1),sp=c.sp?SPECIES_BY_ID[c.sp]:null,m=new THREE.InstancedMesh(g,c.old?mats.card:mats.cut,1);m.setMatrixAt(0,new THREE.Matrix4());
  const col=new THREE.Color(c.season==='autumn'&&sp?.autumn.length?sp.autumn[0]:sp?.leaf??'#5a8838').multiplyScalar(1.24);m.setColorAt(0,col);const st=g.getAttribute('iState') as THREE.BufferAttribute;st.setXY(0,c.season==='winter'&&sp&&!sp.evergreen?0:c.season==='autumn'?.6:1,c.season==='winter'?.7:0);m.frustumCulled=false;scene.add(m);count[(c.sp??c.floor)+(c.old?'|old':'')]=g.index!.count/3;
  g.computeBoundingBox();const H=c.fit??Math.max(1,g.boundingBox!.max.y,(g.boundingBox!.max.x-g.boundingBox!.min.x)*.9),d=H*2.2;cam.position.set(d*.5,H*.75,d*.86);cam.lookAt(0,H*.46,0);const X=(i%cols)*w,Y=(rows-1-Math.floor(i/cols))*h;r.setViewport(X,Y,w,h);r.setScissor(X,Y,w,h);r.render(scene,cam);scene.remove(m);});};
W.counts=()=>[count];W.ready=true;
