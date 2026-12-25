/** One look for every fire in the game: burning roofs and walls, field and forest fires, hearths, fire pits and torches.
 *  Flames, smoke, the light they throw and the black they leave are flat cards turned to the camera and drawn by the graphics chip; each kind is one draw call
 *  however many burn. Nothing here touches the game or its saves. */
import * as THREE from 'three';
export const flameClock={value:0};
const NOISE=`float fh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float fn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fh(i),fh(i+vec2(1.,0.)),f.x),mix(fh(i+vec2(0.,1.)),fh(i+vec2(1.)),f.x),f.y);}
float fb(vec2 p){return fn(p)*.65+fn(p*2.13+7.7)*.35;}`;
/** The card stands on the instance's origin, as wide and tall as its scale, leaning as it leans. `lift` tips it back toward a camera high above. */
const CARD=(lift:number)=>`varying vec2 vC;varying float vSeed;varying vec3 vTone;
#ifndef USE_INSTANCING_COLOR
#define NO_TONE
#endif
void main(){
 mat4 m=modelMatrix*instanceMatrix;vec3 base=m[3].xyz;vec2 size=vec2(length(m[0].xyz),length(m[1].xyz));
 vec3 lean=m[1].xyz/max(size.y,1e-4),camUp=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
 vec3 up=normalize(mix(lean,camUp,${lift.toFixed(2)}));
 vC=position.xy;vSeed=fract(base.x*.3137+base.z*.7193+base.y*.13);
 #ifdef NO_TONE
 vTone=vec3(1.,1.,.5);
 #else
 vTone=instanceColor;
 #endif
 vec3 at=base+right*position.x*size.x+up*position.y*size.y;gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
 // drawn where it is, but judged a little nearer: a roof does not slice through the flame that stands on it
 vec4 near=projectionMatrix*viewMatrix*vec4(at+normalize(cameraPosition-at)*size.x*.55,1.);gl_Position.z=near.z/near.w*gl_Position.w;
}`;
const END=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const shader=(vertexShader:string,fragmentShader:string,o:THREE.ShaderMaterialParameters={})=>new THREE.ShaderMaterial({uniforms:{uT:flameClock},vertexShader,fragmentShader,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,...o});
/** Light that covers a little: bright by night, still a flame against a pale winter sky. */
const LIGHT={blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor} as const;
/** Tone: x how hot (0 dull red .. 1 white-yellow), y how solid. */
export const flameMaterial=()=>shader(CARD(.45),`uniform float uT;varying vec2 vC;varying float vSeed;varying vec3 vTone;${NOISE}
void main(){
 float y=vC.y,t=uT*(1.3+vSeed*.6),s=vSeed*37.;
 // a fire is a ragged front of tongues, not a candle: how high it stands runs along its width and never keeps still
 float x=vC.x*2.+(fn(vec2(s,y*2.-t*1.6))-.5)*y*.9;
 float foot=x/(.16+.84*sqrt(smoothstep(0.,.5,y)));
 float high=(1.-pow(min(abs(foot),1.),1.5))*(.42+.62*fb(vec2(x*1.5+s,t*1.1)))*(.5+.72*fn(vec2(x*3.4+s*3.,t*2.1-y*.8)))*1.45;
 float body=(high-y)/max(high,.2);
 body-=(1.-fb(vec2(x*2.8+s,y*3.4-t*2.7)))*(.16+.8*y);
 float a=smoothstep(0.,.42,body)*smoothstep(0.,.3,y+.02)*vTone.y;if(a<.01)discard;
 float heat=clamp(body*.9-y*.32+vTone.x*.18,0.,1.);
 vec3 c=mix(vec3(.62,.07,.01),vec3(1.,.32,.035),smoothstep(.02,.4,heat));c=mix(c,vec3(1.,.72,.24),smoothstep(.36,.78,heat));c=mix(c,vec3(1.,.93,.66),smoothstep(.8,1.,heat));
 gl_FragColor=vec4(c*a*1.12,a*.55);${END}`,LIGHT);
/** Tone: x lightness, y thickness, z a number for its own shape. */
export const smokeMaterial=()=>shader(CARD(.9),`uniform float uT;varying vec2 vC;varying float vSeed;varying vec3 vTone;${NOISE}
void main(){
 vec2 p=vec2(vC.x,vC.y-.5)*2.;float r=length(p);if(r>1.)discard;
 float n=fb(p*1.7+vTone.z*31.+vec2(0.,-uT*.18));
 float a=(1.-smoothstep(.1,1.,r+(.5-n)*.7))*(1.-smoothstep(.62,1.,r))*vTone.y;if(a<.008)discard;
 gl_FragColor=vec4(vec3(vTone.x)*(.72+.5*n)*vec3(1.04,1.,.95),a);${END}`);
/** Lies on the ground. */
const FLAT=`varying vec2 vC;varying float vSeed;varying vec3 vTone;void main(){vC=position.xz;vSeed=fract(instanceMatrix[3][0]*.3137+instanceMatrix[3][2]*.7193);
 #ifdef USE_INSTANCING_COLOR
 vTone=instanceColor;
 #else
 vTone=vec3(1.);
 #endif
 gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}`;
const decal={polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4} as const;
/** The light a fire throws on what stands round it; tone y its strength. */
export const glowMaterial=()=>shader(FLAT,`uniform float uT;varying vec2 vC;varying float vSeed;varying vec3 vTone;${NOISE}
void main(){float r=length(vC);if(r>1.)discard;float f=.8+.2*fn(vec2(uT*5.,vSeed*50.)),a=pow(1.-r,2.)*f*vTone.y;gl_FragColor=vec4(vec3(1.,.42,.12)*a,0.);${END}`,{...LIGHT,...decal});
/** Black earth and embers; tone x embers still glowing, y how black. */
export const scorchMaterial=()=>shader(FLAT,`uniform float uT;varying vec2 vC;varying float vSeed;varying vec3 vTone;${NOISE}
void main(){float r=length(vC),n=fb(vC*3.+vSeed*40.);float a=(1.-smoothstep(.4,1.,r+(n-.5)*.6))*vTone.y;if(a<.01)discard;
 float e=smoothstep(.76,.9,fb(vC*17.+vSeed*90.))*vTone.x*(.6+.4*fn(vec2(uT*2.,vSeed*80.+n*9.)));
 gl_FragColor=vec4(mix(vec3(.022,.018,.016),vec3(.9,.2,.03),e),a);${END}`,decal);
/** Two sides, one metre tall and wide, foot at the origin. */
export const cardGeometry=()=>{const g=new THREE.PlaneGeometry(1,1);g.translate(0,.5,0);return g;};
export const decalGeometry=()=>{const g=new THREE.PlaneGeometry(2,2);g.rotateX(-Math.PI/2);return g;};
/** For hearths, pits and torches, whose places were set for a flame about .7 m high at scale 1. */
export const hearthFlameGeometry=()=>{const g=cardGeometry();g.scale(.95,1.25,1);g.translate(0,-.12,0);return g;};
