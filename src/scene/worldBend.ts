/** Small worlds curve away. Every ordinary material lowers what it draws by the square of its distance from the place looked at; shadows and clicks are reckoned on the level ground, so nothing in the game itself is bent.
 *  Zero at home, where the shader adds nothing but a sum. */
import * as THREE from 'three';
/** x,y,z: the place looked at, as the camera sees it; w: 1/(2R), 0 for level */
const BEND={x:0,y:0,z:0,w:0};
let at={x:0,z:0},k=0,done=false;
export function teachBend(){
 if(done)return;done=true;const C=THREE.ShaderChunk as Record<string,string>;
 C.common='uniform vec4 uBend;\n'+C.common;
 C.project_vertex=C.project_vertex.replace('gl_Position = projectionMatrix * mvPosition;',`if(uBend.w>0.){vec3 bUp=(viewMatrix*vec4(0.,1.,0.,0.)).xyz,bV=mvPosition.xyz-uBend.xyz;float bH=dot(bV,bUp);mvPosition.xyz-=bUp*max(0.,dot(bV,bV)-bH*bH)*uBend.w;}
	gl_Position = projectionMatrix * mvPosition;`);
 // the depth materials cast shadows as the sun sees the level ground: they are left out
 for(const n of ['basic','lambert','phong','standard','physical','toon','matcap','points','dashed','normal'])if(THREE.ShaderLib[n as 'basic'])(THREE.ShaderLib[n as 'basic'].uniforms as Record<string,unknown>).uBend={value:BEND};
}
/** For shaders written by hand: put `BEND_GLSL` before main, `bendUniform` among the uniforms, and pass the place as the camera sees it through bend(). */
export const bendUniform={uBend:{value:BEND}};
export const BEND_GLSL='uniform vec4 uBend;vec4 bend(vec4 v){if(uBend.w>0.){vec3 u=(viewMatrix*vec4(0.,1.,0.,0.)).xyz,d=v.xyz-uBend.xyz;float h=dot(d,u);v.xyz-=u*max(0.,dot(d,d)-h*h)*uBend.w;}return v;}';
/** Once a frame, before drawing. */
export function setBend(radius:number|undefined,x:number,y:number,z:number,camera:THREE.Camera){
 k=radius?1/(2*radius):0;at={x,z};if(!k){BEND.w=0;return;}const v=new THREE.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse);BEND.x=v.x;BEND.y=v.y;BEND.z=v.z;BEND.w=k;
}
/** Metres that the ground is drawn lower there. */
export const bendAt=(x:number,z:number)=>k?((x-at.x)**2+(z-at.z)**2)*k:0;
export const bent=()=>k>0;
