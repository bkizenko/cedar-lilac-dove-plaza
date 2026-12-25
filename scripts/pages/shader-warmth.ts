import * as THREE from 'three';
import {ShaderWarmth} from '../../src/scene/shaderWarmth';
/** A new thing with a shader of its own is put into a running scene. Reports for every picture whether it is on the screen, and whether the browser was made to wait for a shader that was not ready. */
(window as unknown as {run:unknown}).run=async(warm:boolean)=>{
 const canvas=document.createElement('canvas'),r=new THREE.WebGLRenderer({canvas,preserveDrawingBuffer:true});r.setSize(200,120,false);const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,200/120,.1,100);cam.position.z=8;scene.add(new THREE.HemisphereLight('#fff','#888',2));
 const gl=r.getContext() as WebGL2RenderingContext,done=gl.getExtension('KHR_parallel_shader_compile'),ask=gl.getProgramParameter.bind(gl);let waits=0;
 gl.getProgramParameter=((p:WebGLProgram,k:number)=>{if(k===gl.ACTIVE_UNIFORMS&&done&&!ask(p,done.COMPLETION_STATUS_KHR))waits++;return ask(p,k);}) as typeof gl.getProgramParameter;
 const target=new THREE.WebGLRenderTarget(200,120),w=warm?new ShaderWarmth(r,scene):null,seen=(x:number)=>{const p=new Uint8Array(4);r.readRenderTargetPixels(target,x,60,1,1,p);return p[0]+p[1]+p[2];};
 const picture=()=>{w?.begin();r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null);w?.end(scene,cam,target);};
 const old=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),new THREE.MeshStandardMaterial({color:'#c84'}));old.position.x=-2;scene.add(old);picture();const first=seen(60);waits=0;
 const m=new THREE.MeshStandardMaterial({color:'#48c'});m.onBeforeCompile=s=>{let x='';for(let i=0;i<400;i++)x+=`diffuseColor.rgb+=sin(diffuseColor.gbr*${(i*1.37+1).toFixed(3)})*.0001;`;s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+x);};
 const fresh=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),m);fresh.position.x=2;scene.add(fresh);
 const shown:boolean[]=[],kept:boolean[]=[];let longest=0;
 for(let i=0;i<200;i++){const t=performance.now();picture();longest=Math.max(longest,performance.now()-t);shown.push(seen(140)>30);kept.push(seen(60)===first);if(shown.at(-1)&&i>3)break;await new Promise(f=>setTimeout(f,16));}
 const p=new Uint8Array(200*120*4);r.readRenderTargetPixels(target,0,0,200,120,p);let sum=0;for(let i=0;i<p.length;i++)sum=(sum*31+p[i])%1000003;
 const error=gl.getError(),pending=w?.pending??0;w?.dispose();r.dispose();return{parallel:!!done,waits,firstShown:shown.indexOf(true),kept:kept.every(Boolean),sum,longest,pending,error};
};
/** A world of several looks changes from drawing into a picture to drawing on the screen: how many shaders are built in the picture that changes over? */
(window as unknown as {change:unknown}).change=async(ahead:boolean)=>{
 const canvas=document.createElement('canvas'),r=new THREE.WebGLRenderer({canvas,preserveDrawingBuffer:true});r.setSize(200,120,false);r.toneMapping=THREE.NeutralToneMapping;const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,200/120,.1,100);cam.position.z=9;scene.add(new THREE.HemisphereLight('#fff','#888',2),new THREE.PointLight('#fa8',9));
 const box=new THREE.BoxGeometry(),mats=[new THREE.MeshStandardMaterial({color:'#c84'}),new THREE.MeshLambertMaterial({color:'#8c4'}),new THREE.MeshBasicMaterial({color:'#48c'}),new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.5,side:THREE.DoubleSide})],group=new THREE.Group();mats.forEach((m,i)=>{const a=new THREE.Mesh(box,m);a.position.x=i*2-3;group.add(a);const b=new THREE.InstancedMesh(box,m,2);for(let k=0;k<2;k++)b.setMatrixAt(k,new THREE.Matrix4().makeTranslation(i*2-3,k*3-1.5,0));group.add(b);});scene.add(group);
 const gl=r.getContext() as WebGL2RenderingContext,link=gl.linkProgram.bind(gl);let links=0;gl.linkProgram=p=>{links++;link(p);};const target=new THREE.WebGLRenderTarget(200,120,{type:THREE.HalfFloatType,samples:2}),w=new ShaderWarmth(r,scene);
 const old=()=>{w.begin();r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null);w.end(scene,cam,target);};old();old();const inUse=links;links=0;let pictures=0,most=0;
 if(ahead){w.prepare(scene,null);while(!w.prepared(scene,cam)&&pictures<400){most=Math.max(most,links);links=0;old();pictures++;await new Promise(f=>setTimeout(f,10));}}
 links=0;w.again();w.begin();r.render(scene,cam);w.end(scene,cam,null);const p=new Uint8Array(200*120*4);gl.readPixels(0,0,200,120,gl.RGBA,gl.UNSIGNED_BYTE,p);let sum=0;for(let i=0;i<p.length;i++)sum=(sum*31+p[i])%1000003;
 const error=gl.getError();w.dispose();r.dispose();return{inUse,atChange:links,pictures,sum,error};
};
