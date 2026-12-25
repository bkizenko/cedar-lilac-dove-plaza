/** THE COAT OF ALL ANIMALS (animals v3): one material; each animal's row holds its joints, tint, spots, winter and patches. */
import * as THREE from 'three';
import {rowOf,vertexHead,type HumanUniforms} from '../human/material';
import {BEAST_JOINTS} from './frame';

const ROW=rowOf(BEAST_JOINTS);
/** Columns of colour of one animal: tint; patch colour and how much of the body it takes; spots or stripes, winter, own number. */
export const BEAST_TINTS=3;
const HEAD=vertexHead(ROW).replace('attribute vec3 aFem;','attribute vec3 aFem;attribute vec3 aColor;');
const FRAG=/* glsl */`
varying vec3 vTint;varying vec3 vTintB;varying vec3 vTintC;varying vec2 vUvM;varying vec3 vBind;varying float vShade;flat varying vec4 vKind;
float bH(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float bN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(bH(i),bH(i+vec3(1,0,0)),f.x),mix(bH(i+vec3(0,1,0)),bH(i+vec3(1,1,0)),f.x),f.y),mix(mix(bH(i+vec3(0,0,1)),bH(i+vec3(1,0,1)),f.x),mix(bH(i+vec3(0,1,1)),bH(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bCoat(vec3 c,bool near){
 float k=vKind.x,seed=vKind.w;if(k==5.)return c;
 bool hair=k==1.||k==2.||k==3.;vec3 p=vBind+vec3(seed*9.1,seed*3.7,seed*5.3);
 if(k==1.&&vTintC.r>.0){float m=bN(p*vec3(3.1,3.1,2.6))*.65+bN(p*7.)*.35;c=mix(c,vTintB,smoothstep(.0,.05,m-(1.-vTintC.r)));}
 if(k==1.&&vKind.y>.01){vec3 q=vBind*15.,i=floor(q),f=fract(q);float b=9.;if(near)for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(x,y,z);b=min(b,distance(f,o+vec3(bH(i+o),bH(i+o+7.3),bH(i+o+3.1))));}c=mix(c,vec3(.6,.48,.31),(1.-smoothstep(.2,.3,b))*vKind.y);}
 if(k==1.&&vKind.y<-.01){float s=smoothstep(.3,.5,abs(fract(vBind.y*9.+bN(p*4.)*.3)-.5)*2.);c=mix(c,vec3(.52,.38,.22),s*-vKind.y*.8);}
 if(near){if(k==2.){float n=bN(p*vec3(42.,42.,42.))*.6+bN(p*16.)*.4;c*=.7+.5*n;}else if(k==3.)c*=.7+.55*bN(p*vec3(90.,9.,60.));else if(hair)c*=.86+.16*bN(p*vec3(70.,34.,24.))+.1*bN(p*8.);else c*=.9+.16*bN(p*30.);}
 if(hair){float g=dot(c,vec3(.3,.55,.15));c=mix(c,vec3(g*1.12,g*1.1,g*1.08),vKind.z*.6);}
 return c;
}`;
const body=(v:string,shadow:boolean)=>v.replace('#include <common>','#include <common>\n'+HEAD).replace('#include <beginnormal_vertex>',shadow?'':'vec3 hwP;vec3 hwNn;hwPerson(hwP,hwNn);vec3 objectNormal=hwNn;').replace('#include <defaultnormal_vertex>',shadow?'':'#include <defaultnormal_vertex>')
 .replace('#include <begin_vertex>',(shadow?'vec3 hwP;vec3 hwNn;hwPerson(hwP,hwNn);':'')+`vec3 transformed=hwP;vec4 t0=hwC(0),t1=hwC(1),t2=hwC(2);vec3 lc=pow(aColor,vec3(2.2));vTint=lc*t0.rgb*2.;vTintB=t1.rgb;vTintC=vec3(t1.a);vUvM=aUv;vBind=position;vShade=1.;vKind=vec4(floor(aSurf.y+.5),t2.a*2.-1.,t0.a,t2.g);`);
export function beastMaterials(u:HumanUniforms){
 const mk=(near:boolean)=>{// plain cut faces, like the block people beside them
  const m=near?new THREE.MeshStandardMaterial({roughness:.92,metalness:0,flatShading:true}):new THREE.MeshLambertMaterial({flatShading:true});m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=body(s.vertexShader,false);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+FRAG).replace('#include <color_fragment>',`diffuseColor.rgb=bCoat(vTint,${near});`);if(near)s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','float roughnessFactor=vKind.x==5.?.12:vKind.x==4.?.5:.92;');};m.customProgramCacheKey=()=>'hw-beast-'+near;return m;};
 const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});depth.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=body(s.vertexShader,true);};depth.customProgramCacheKey=()=>'hw-beast-depth';
 return {main:mk(true),lite:mk(false),depth};
}
