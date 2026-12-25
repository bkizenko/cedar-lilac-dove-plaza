import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';import {FilmPass} from 'three/addons/postprocessing/FilmPass.js';import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {PAINTER_GRADE_SHADER} from '../../src/scene/painterAtmosphere';import {FinishPass,GlowPass} from '../../src/scene/finishPass';
/** The old four passes and the new one over the same picture. Returns the pixels of both, and the time each took. */
(window as unknown as {compare:unknown}).compare=(W:number,H:number,tone:number,frames:number)=>{
 const canvas=document.createElement('canvas'),r=new THREE.WebGLRenderer({canvas,preserveDrawingBuffer:true});r.setSize(W,H,false);r.toneMapping=tone as THREE.ToneMapping;r.toneMappingExposure=1.02;
 const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,W/H,.1,50);cam.position.z=7;scene.background=new THREE.Color('#8fb0c8');
 for(let i=0;i<60;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.45,16,12),new THREE.MeshBasicMaterial({color:new THREE.Color().setHSL(i/60,.7,.15+.6*((i*7)%10)/10).multiplyScalar(i%9?1:4)}));m.position.set((i%10)*1.1-5,Math.floor(i/10)*1.0-2.5,-(i%4));scene.add(m);}
 const target=()=>new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType,samples:2}),set=(u:Record<string,THREE.IUniform>)=>{u.uSat.value=1.2;u.uHaze.value=.3;u.uWarm.value=.8;};
 const old=new EffectComposer(r,target());old.addPass(new RenderPass(scene,cam));old.addPass(new UnrealBloomPass(new THREE.Vector2(W,H),.14,.28,.92));const g=new ShaderPass({uniforms:THREE.UniformsUtils.clone(PAINTER_GRADE_SHADER.uniforms),vertexShader:PAINTER_GRADE_SHADER.vertexShader,fragmentShader:PAINTER_GRADE_SHADER.fragmentShader});set(g.uniforms);old.addPass(g);old.addPass(new FilmPass(.012,false));old.addPass(new OutputPass());old.setSize(W,H);
 const now=new EffectComposer(r,target());now.addPass(new RenderPass(scene,cam));const glow=new GlowPass(new THREE.Vector2(W,H),.14,.28,.92);glow.needsSwap=false;now.addPass(glow);const f=new FinishPass(glow,true,.012);set(f.uniforms);now.addPass(f);now.setSize(W,H);
 const gl=r.getContext(),shot=(c:EffectComposer)=>{c.render(.016);const p=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,p);return p;},time=(c:EffectComposer)=>{const t=performance.now();for(let i=0;i<frames;i++)shot(c);return (performance.now()-t)/frames;};
 const a=shot(old),b=shot(now);let most=0,sum=0,dark=0;for(let i=0;i<a.length;i++){if(i%4===3)continue;const d=Math.abs(a[i]-b[i]);most=Math.max(most,d);sum+=d;dark+=a[i];}
 return{most,mean:sum/(W*H*3),light:dark/(W*H*3),oldMs:time(old),newMs:time(now),error:gl.getError()};
};
