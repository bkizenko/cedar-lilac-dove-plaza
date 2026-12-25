/** Rows of windows on the far stand-ins (carvedBuildingLayer.ts), drawn by the shader and lit at night: no triangles, no extra draw.
 *  Only buildings whose generator asks for them (BuildingSpec.card) get them; huts and sheds stay plain. */
import {buildingNight} from '../buildingTextures';
type Shader={uniforms:Record<string,{value:unknown}>;vertexShader:string;fragmentShader:string};
export const cardWindows={
 vertexHead:'varying vec3 vCard;flat varying float vCardId;',
 vertex:`
 {vec3 cs=vec3(1.0);vCardId=0.0;
 #ifdef USE_INSTANCING
 cs=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vCardId=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);
 #endif
 // the corners lie on the faces: a wall runs along whichever side does not change between its two ends, so both are carried and the pixel decides
 vCard=vec3(transformed.x*cs.x,transformed.y*cs.y,transformed.z*cs.z);vCardWall=cardWin>0.5&&!cardRoof?(cardForm>1.5?1.0:cardEave)*cs.y:-1.0;}`,
 fragment(s:Shader){
  s.uniforms.uBldNight=buildingNight;s.vertexShader=s.vertexShader.replace('varying vec3 vCard;','varying vec3 vCard;varying float vCardWall;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uBldNight;varying vec3 vCard;varying float vCardWall;flat varying float vCardId;float cardGlow=0.0;')
   .replace('#include <color_fragment>',`#include <color_fragment>
 if(vCardWall>0.0&&vCard.y<vCardWall-0.35){float along=fwidth(vCard.x)>fwidth(vCard.z)?vCard.x:vCard.z;vec2 u=vec2(along/1.45+0.5,vCard.y/2.35),f=fract(u);
  float px=max(fwidth(vCard.x)+fwidth(vCard.z),fwidth(vCard.y)*0.6)/1.45,w=smoothstep(0.30-px,0.30+px,f.x)*smoothstep(0.70+px,0.70-px,f.x)*smoothstep(0.30-px,0.30+px,f.y)*smoothstep(0.76+px,0.76-px,f.y);
  w=mix(w,0.18,clamp(px*1.6-0.4,0.0,1.0));vec2 c=floor(u);float on=step(fract(sin(dot(c+vCardId*37.0,vec2(127.1,311.7)))*43758.5453),0.5);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.07,0.09,0.11),w*0.8);cardGlow=w*on;}`)
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=cardGlow*uBldNight*vec3(1.0,0.66,0.30);');
 }};
