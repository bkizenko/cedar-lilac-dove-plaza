import * as THREE from 'three';
import {installLampLight} from '../../src/scene/lampLight';
/** The same lit field drawn by three.js as it comes and with dark lamps skipped: by day (lamps out) and by night (lamps lit, with an edge to their reach). */
(window as unknown as {compare:unknown}).compare=(W:number,H:number,frames:number)=>{
 const shots=(lit:boolean)=>{
  const canvas=document.createElement('canvas'),r=new THREE.WebGLRenderer({canvas,preserveDrawingBuffer:true});r.setSize(W,H,false);const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,W/H,.1,200);cam.position.set(0,24,40);cam.lookAt(0,0,0);
  scene.add(new THREE.HemisphereLight('#dcebf8','#5a6651',.7));const sun=new THREE.DirectionalLight('#fff1c4',2);sun.position.set(20,30,10);scene.add(sun);
  for(let i=0;i<3;i++){const l=new THREE.PointLight('#ff9944',lit?60:0,14,1.6);l.position.set(i*12-12,2,i*3);scene.add(l);}
  const mat=(rough:number)=>new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL(rough,.5,.5),roughness:.3+rough*.7,metalness:rough>.7?.6:0});
  const field=new THREE.Mesh(new THREE.PlaneGeometry(90,90,8,8),mat(.3));field.rotation.x=-Math.PI/2;scene.add(field);for(let i=0;i<24;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(1.4,20,14),i%3?mat(i/24):new THREE.MeshLambertMaterial({color:'#88aa55'}));m.position.set((i%8)*5-18,1.4,Math.floor(i/8)*8-10);scene.add(m);}
  const gl=r.getContext(),p=new Uint8Array(W*H*4);r.render(scene,cam);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,p);const t=performance.now();for(let i=0;i<frames;i++){r.render(scene,cam);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));}
  const ms=(performance.now()-t)/frames,error=gl.getError();r.dispose();return{p,ms,error};};
 const before=[shots(false),shots(true)];installLampLight();const now=[shots(false),shots(true)];
 return before.map((a,k)=>{const b=now[k];let most=0,light=0;for(let i=0;i<a.p.length;i++){most=Math.max(most,Math.abs(a.p[i]-b.p[i]));light+=a.p[i];}return{lamps:k?'lit':'out',most,light:light/a.p.length,before:a.ms,now:b.ms,error:a.error||b.error};});
};
