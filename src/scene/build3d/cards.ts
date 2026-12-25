/** The stand-in for a building far away: fourteen triangles, all of them in one draw for the whole world. The shader gives each its own roof colour,
 *  its own eave height (a flat roof stays flat) and rows of windows that light up at night, so a distant town still looks like that town. */
import * as THREE from 'three';
import {buildingNight} from '../buildingTextures';
/** Per building: roof colour (linear) and the eave as a share of the height; negative = no rows of windows (huts, sheds). */
export const CARD_ATTRIBUTE='cardRoof';
export function cardRoofAttribute(n:number){const a=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);a.setUsage(THREE.DynamicDrawUsage);return a;}
export function createCardMaterial(){
 const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,metalness:0,side:THREE.FrontSide,flatShading:true});m.name='building-cards';
 m.onBeforeCompile=s=>{
  s.uniforms.uBldNight=buildingNight;
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute vec4 cardRoof;varying vec3 vCard;varying float vCardRoof;flat varying float vCardId;`)
   .replace('#include <color_vertex>',`#include <color_vertex>
 vCardRoof=color.r<0.8?1.0:0.0;
 #ifdef USE_INSTANCING_COLOR
 if(vCardRoof>0.5)vColor.xyz=cardRoof.rgb;
 #endif`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
 float eave=abs(cardRoof.w);if(position.y>0.6&&position.y<0.8)transformed.y=eave;
 vec3 cs=vec3(1.0);vCardId=0.0;
 #ifdef USE_INSTANCING
 cs=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vCardId=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);
 #endif
 float wallH=eave*cs.y;vCard=vec3(abs(normal.x)>0.5?position.z*cs.z:position.x*cs.x,transformed.y*cs.y,cardRoof.w>0.0&&vCardRoof<0.5?wallH:-1.0);`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform float uBldNight;varying vec3 vCard;varying float vCardRoof;flat varying float vCardId;float cardGlow=0.0;`)
   .replace('#include <color_fragment>',`#include <color_fragment>
 if(vCard.z>0.0&&vCard.y<vCard.z-0.35){vec2 u=vec2(vCard.x/1.45+0.5,vCard.y/2.35),f=fract(u);float px=max(fwidth(u.x),fwidth(u.y)),w=smoothstep(0.30-px,0.30+px,f.x)*smoothstep(0.70+px,0.70-px,f.x)*smoothstep(0.30-px,0.30+px,f.y)*smoothstep(0.76+px,0.76-px,f.y);
  w=mix(w,0.18,clamp(px*1.6-0.4,0.0,1.0));vec2 c=floor(u);float on=step(fract(sin(dot(c+vCardId*37.0,vec2(127.1,311.7)))*43758.5453),0.5);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.07,0.09,0.11),w*0.8);cardGlow=w*on;}`)
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=cardGlow*uBldNight*vec3(1.0,0.66,0.30);');
 };
 m.customProgramCacheKey=()=>'building-cards-v1';return m;
}
