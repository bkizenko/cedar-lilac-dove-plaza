/** THE ONE MATERIAL OF ALL PEOPLE (people v3). Joints and colours of every person lie in two small textures, one row a person; a mesh instance is only the
 *  number of its row. So a thousand people in any clothes cost one draw for each kind of piece, and moving a person writes one row. */
import * as THREE from 'three';
import {JOINTS} from './skeleton';
import {PAT} from './mesh';

/** Texels in a person's row: three for each joint, then place and turn, then size and body. */
export const rowOf=(joints:number)=>({place:joints*3,size:joints*3+1,width:joints*3+5});
export const ROW=rowOf(JOINTS);
export const TINTS=17;
export type HumanUniforms={uPose:{value:THREE.DataTexture};uTint:{value:THREE.DataTexture};uFine:{value:number}};
/** The common half of the vertex work: joints and place of row `aRow`. */
export const vertexHead=(ROW:{place:number;size:number},EYES='')=>/* glsl */`
uniform highp sampler2D uPose;uniform sampler2D uTint;
attribute float aRow;attribute vec4 aBone;attribute vec4 aWeight;attribute vec4 aSurf;attribute vec3 aFem;attribute vec2 aUv;
varying vec3 vTint;varying vec3 vTintB;varying vec3 vTintC;varying vec2 vUvM;varying vec3 vBind;varying float vShade;flat varying vec4 vKind;
vec4 hwT(int i){return texelFetch(uPose,ivec2(i,int(aRow+.5)),0);}
void hwPerson(out vec3 P,out vec3 N){
 vec4 pl=hwT(${ROW.place}),sz=hwT(${ROW.size});vec3 b=position+aFem*sz.w;
 ${EYES}
 vec4 r0=vec4(0.),r1=vec4(0.),r2=vec4(0.);
 for(int k=0;k<4;k++){float w=aWeight[k];if(w<=0.)break;int j=int(aBone[k]+.5)*3;r0+=hwT(j)*w;r1+=hwT(j+1)*w;r2+=hwT(j+2)*w;}
 vec4 q=vec4(b,1.);vec3 l=vec3(dot(r0,q),dot(r1,q),dot(r2,q))*sz.xyz,n=vec3(dot(r0.xyz,normal),dot(r1.xyz,normal),dot(r2.xyz,normal));
 float s=sin(pl.w),c=cos(pl.w);P=vec3(c*l.x+s*l.z,l.y,-s*l.x+c*l.z)+pl.xyz;N=normalize(vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z));
}
vec4 hwC(int i){return texelFetch(uTint,ivec2(i,int(aRow+.5)),0);}
`;
const VERT=vertexHead(ROW,`vGaze=hwT(${ROW.size+1}).xyz;if(aSurf.y==${PAT.eye}.)b.y=mix(b.y,1.646,vGaze.z*.96);`).replace('varying vec3 vTint;','varying vec3 vGaze;varying vec3 vTint;');
const FRAG=/* glsl */`
uniform float uFine;varying vec3 vGaze;varying vec3 vTint;varying vec3 vTintB;varying vec3 vTintC;varying vec2 vUvM;varying vec3 vBind;varying float vShade;flat varying vec4 vKind;
float hwH(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float hwN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hwH(i),hwH(i+vec2(1,0)),f.x),mix(hwH(i+vec2(0,1)),hwH(i+vec2(1,1)),f.x),f.y);}
float hwFade(float cell){vec2 w=fwidth(vUvM);return 1.-smoothstep(.22,.6,max(w.x,w.y)/cell);}
/** 0 ground, 1 figure, 2 second figure: woven or stamped bands, a set of invented motifs, one for each people */
float hwMotif(vec2 p,float id){
 vec2 c=p/.03;float m=mod(id,10.);vec2 f=fract(c),g=abs(f-.5);
 if(m<.5)return step(abs(fract(c.x)-.5)*2.,fract(c.y));                      // teeth
 if(m<1.5)return step(g.x+g.y,.36)+step(g.x+g.y,.14);                         // lozenge with an eye
 if(m<2.5)return step(.5,fract(c.y*1.5+abs(fract(c.x)-.5)*1.5));              // zigzag
 if(m<3.5)return step(.5,fract(c.x*.75+floor(c.y*4.)*.125));                  // steps
 if(m<4.5)return step(length(f-.5),.24);                                      // dots
 if(m<5.5)return step(.5,fract(c.x))*step(.5,fract(c.y))+(1.-step(.5,fract(c.x)))*(1.-step(.5,fract(c.y))); // chequer
 if(m<6.5)return step(.62,fract(c.y*2.));                                     // lines along the edge
 if(m<7.5)return step(abs(f.y-.5-.28*sin(c.x*6.283)),.13);                    // wave
 if(m<8.5){float k=max(g.x,g.y);return step(.3,k)*step(k,.42)+step(k,.13);}    // squares
 return step(g.x,.12)+step(g.y,.12)*step(g.x,.38);                            // crosses
}
float hwRough=.88,hwMetal=0.,hwBump=0.;
vec3 hwSurface(vec3 col){
 float k=vKind.x;vec2 p=vUvM;float n=hwN(p*34.+vKind.w*7.);
 if(k==${PAT.skin}.||k==${PAT.face}.){hwRough=.62;float m=hwN(p*vec2(60.,60.));col*=.97+.06*m;
  if(k==${PAT.face}.){float x=(p.x-.5)*.55,y=p.y;float lip=exp(-pow(x/.0235,4.))*exp(-pow((y-1.5655)/.0082,4.));col=mix(col,col*vec3(1.02,.66,.62),lip*.62*vKind.z);
   {float ml=exp(-pow((y-1.5662-.0022*pow(abs(x)/.024,2.))/.00115,2.))*step(abs(x),.0255),ns=exp(-pow((abs(x)-.0072)/.0034,2.)-pow((y-1.5945)/.0022,2.));col*=1.-.62*ml-.6*ns;}
   float ch=exp(-pow((abs(x)-.047)/.019,2.)-pow((y-1.603)/.018,2.));col=mix(col,col*vec3(1.06,.82,.76),ch*.34);
   if(vKind.y>0.5){float mk=vKind.y;vec3 mc=vTintC;float on=0.;
    if(mk<1.5)on=step(abs(y-1.648),.0085)*step(abs(x),.066);                                                          // band across the eyes
    else if(mk<2.5)on=step(length(vec2(abs(x)-.043,(y-1.6))-vec2(0.)),.0045)+step(length(vec2(abs(x)-.055,y-1.607)),.0045)+step(length(vec2(abs(x)-.034,y-1.59)),.004); // dots on the cheeks
    else if(mk<3.5)on=step(abs(x),.0035)*step(1.675,y)*step(y,1.71)+step(abs(x),.0035)*step(1.525,y)*step(y,1.55);      // line on brow and chin
    else if(mk<4.5)on=step(length(vec2(x,(y-1.692))),.0065);                                                           // dot on the brow
    else if(mk<5.5)on=step(.5,fract((y-1.585)/.009))*step(abs(abs(x)-.05),.013)*step(1.585,y)*step(y,1.621);            // three bars on the cheek
    else on=step(abs(length(vec2(abs(x)-.047,y-1.605))-.0085),.0016);                                                  // ring on the cheek
    col=mix(col,mc,clamp(on,0.,1.)*.8);}
  }return col;}
 if(k==${PAT.hair}.){float s=hwN(vec2(p.x*420.,p.y*26.))*.6+hwN(vec2(p.x*150.,p.y*9.))*.4;hwRough=.55;hwBump=s*.0016;return col*(.68+.6*s);}
 if(k==${PAT.eye}.){if(vGaze.z>.6)return vec3(.05);vec2 d=p-.5-vGaze.xy;float r=length(d*vec2(1.12,1.));hwRough=.16;vec3 w=vec3(.78,.74,.68);vec3 c=mix(vec3(.012),mix(col*1.5,col*.45,smoothstep(.1,.24,r)),smoothstep(.085,.1,r));c=mix(c,w,smoothstep(.225,.25,r));return c*(1.-.45*smoothstep(.12,.42,d.y));}
 float fine=uFine;
 if(k==${PAT.weave}.){float t=hwFade(.0042)*fine;float w=sin(p.x*1500.)*sin(p.y*1500.);col*=1.+.11*w*t;col*=.93+.13*hwN(vec2(p.x*90.,p.y*14.))+.05*(n-.5);hwBump=w*.0003*t;hwRough=.9;}
 else if(k==${PAT.wool}.){float f=hwN(p*330.),t=hwFade(.004);col*=.86+.24*mix(.5,f,t)+.12*(n-.5);hwBump=f*.0011*t;hwRough=1.;}
 else if(k==${PAT.hide}.){float b=hwN(p*13.)*.6+hwN(p*47.)*.4;col*=.76+.44*b;hwRough=.74;hwBump=b*.001;}
 else if(k==${PAT.fur}.){float f=hwN(vec2(p.x*260.,p.y*70.))*.65+hwN(p*28.)*.35;col*=.5+.95*f;hwBump=f*.006;hwRough=1.;}
 else if(k==${PAT.motif}.){float t=hwFade(.03),m=hwMotif(p,vKind.w);vec3 g=vTint,a=mix(vTintB,vTintC,.0),c=m>1.5?vTintC:m>.5?a:g;vec3 avg=mix(g,a,.4);col=mix(avg,c,t);col*=.94+.12*n;hwRough=.88;}
 else if(k==${PAT.metal}.){hwMetal=.72;hwRough=.36+.22*n;col*=.86+.3*n;}
 else if(k==${PAT.wood}.){float g=hwN(vec2(p.x*160.,p.y*9.));col*=.74+.45*g;hwRough=.8;}
 else if(k==${PAT.quilt}.){vec2 q=vec2(p.x+p.y,p.x-p.y)/.055;vec2 f=abs(fract(q)-.5)*2.;float e=max(f.x,f.y),t=hwFade(.03);col*=1.-.34*smoothstep(.8,1.,e)*t;hwBump=-pow(e,5.)*.004*t;col*=.94+.1*n;}
 else if(k==${PAT.scale}.){float t=hwFade(.024);vec2 q=p/vec2(.024,.026);q.x+=mod(floor(q.y),2.)*.5;vec2 f=fract(q)-vec2(.5,1.);float d=length(f*vec2(1.,.9));col*=mix(1.,(.52+.75*smoothstep(1.,.2,d))*step(d,1.04)+.3*step(1.04,d),t);hwBump=(1.-d)*.0025*t;hwMetal=.45*vKind.z;hwRough=.5;}
 else if(k==${PAT.mail}.){float t=hwFade(.008);vec2 q=p/.0085;q.x+=mod(floor(q.y),2.)*.5;float d=abs(length(fract(q)-.5)-.34);col*=mix(.72,1.25-1.3*smoothstep(.05,.2,d),t);hwMetal=.62;hwRough=.46;hwBump=-d*.002*t;}
 else if(k==${PAT.wicker}.){float t=hwFade(.014);vec2 q=p/vec2(.022,.0095);float o=mod(floor(q.x)+floor(q.y),2.);vec2 f=fract(q);float h=sin(f.x*3.1416)*(.55+.45*o)*sin(f.y*3.1416);col*=mix(.86,.5+.72*h,t);hwBump=h*.0024*t;hwRough=.86;}
 else if(k==${PAT.feather}.){float t=hwFade(.006);col*=.8+.3*hwN(vec2(p.x*9.,p.y*60.))+.12*sin((p.y*1.7+abs(p.x)*.5)*160.)*t;hwRough=.62;}
 else if(k==${PAT.pleat}.){float t=hwFade(.016);float f=abs(fract(p.x/.017)-.5)*2.;col*=mix(.95,.78+.3*f,t);hwBump=f*.0022*t;}
 else if(k==${PAT.stripe}.){float t=hwFade(.02);float y=fract(p.y/.105);float a=step(.62,y)*step(y,.72)+step(.8,y)*step(y,.84),b=step(.72,y)*step(y,.8);col=mix(col,vTintB,a*t*.85+(1.-t)*.13);col=mix(col,vTintC,b*t*.8+(1.-t)*.07);col*=.88+.2*hwN(p*230.);hwRough=.95;}
 else if(k==${PAT.check}.){float t=hwFade(.02);float a=step(.7,fract(p.x/.05)),b=step(.7,fract(p.y/.05));col=mix(col,vTintB,(a+b)*.32*t+(1.-t)*.16);col*=.92+.12*n;}
 else col*=.94+.1*n;
 return col;
}
`;
/** Mean colour of each surface, so that nothing changes where the detail does. */
const LITE=/* glsl */`
varying vec3 vGaze;varying vec3 vTint;varying vec3 vTintB;varying vec3 vTintC;varying vec2 vUvM;varying vec3 vBind;varying float vShade;flat varying vec4 vKind;
vec3 hwLite(){float k=vKind.x;if(k==${PAT.motif}.)return mix(vTint,vTintB,.4);if(k==${PAT.stripe}.)return mix(mix(vTint,vTintB,.13),vTintC,.07)*.98;if(k==${PAT.eye}.)return vec3(.3);if(k==${PAT.weave}.||k==${PAT.wool}.){float g=dot(vTint,vec3(.3,.55,.15));return max(vec3(0.),mix(vec3(g),vTint,1.22))*1.08;}if(k==${PAT.metal}.)return vTint*1.12;if(k==${PAT.scale}.||k==${PAT.mail}.)return vTint*.85;if(k==${PAT.wicker}.)return vTint*.86;return vTint*.97;}
`;
const BUMP=/* glsl */`
{vec3 vp=-vViewPosition;vec3 dx=dFdx(vp),dy=dFdy(vp);float hx=dFdx(hwBump),hy=dFdy(hwBump);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float d=dot(dx,r1);vec3 g=sign(d)*(hx*r1+hy*r2);float lim=abs(d);if(lim>0.&&uFine>.5)normal=normalize(lim*normal-clamp(g,-lim,lim)*.9);}
`;
/** Same place and pose, for the picture and for the shadow. */
function patchVertex(v:string,shadow:boolean,lite=false){
 v=v.replace('#include <common>','#include <common>\n'+(lite?VERT.replace('k<4','k<2'):VERT));
 if(shadow)return v.replace('#include <beginnormal_vertex>','').replace('#include <defaultnormal_vertex>','').replace('#include <begin_vertex>','vec3 hwP;vec3 hwNn;hwPerson(hwP,hwNn);vec3 transformed=hwP;vGaze=vec3(0.);vTint=vec3(0.);vTintB=vTint;vTintC=vTint;vUvM=vec2(0.);vBind=vTint;vShade=1.;vKind=vec4(0.);');
 return v.replace('#include <project_vertex>',LIFT).replace('#include <beginnormal_vertex>','vec3 hwP;vec3 hwNn;hwPerson(hwP,hwNn);vec3 objectNormal=hwNn;')
  .replace('#include <begin_vertex>',`vec3 transformed=hwP;int hs=int(aSurf.x+.5);vec4 ct=hwC(hs);vec4 c0=hwC(0),c5=hwC(5),c6=hwC(6);vTint=ct.rgb;bool band=hs==5;vTintB=band?hwC(3).rgb:c5.rgb;vTintC=int(aSurf.y+.5)==${PAT.face}?hwC(16).rgb:c6.rgb;vUvM=aUv;vBind=position;
   vShade=aSurf.z/204.*(1.-c0.a*.55*smoothstep(1.,.05,position.y));vKind=vec4(aSurf.y,floor(hwC(16).a*255.+.5),hs==0?hwC(2).a:hwC(8).a,floor(c5.a*255.+.5));`);
}
/** Depth only: a worn layer wins against what is a few centimetres under it. */
const LIFT='#include <project_vertex>\n{float up=aSurf.w*.014;if(up>0.){vec4 q=projectionMatrix*vec4(mvPosition.xy,mvPosition.z+up,1.);gl_Position.z=q.z/q.w*gl_Position.w;}}';
export function humanMaterials(u:HumanUniforms){
 const main=new THREE.MeshStandardMaterial({roughness:.88,metalness:0,side:THREE.FrontSide});
 main.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=patchVertex(s.vertexShader,false);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+FRAG).replace('#include <color_fragment>','diffuseColor.rgb=hwSurface(vTint)*vShade;').replace('#include <roughnessmap_fragment>','float roughnessFactor=hwRough;').replace('#include <metalnessmap_fragment>','float metalnessFactor=hwMetal;').replace('#include <normal_fragment_maps>',BUMP);};
 main.customProgramCacheKey=()=>'hw-human-1';
 // further off nobody sees thread or grain: plain colour, one light sum, two joints a point
 const lite=new THREE.MeshLambertMaterial({side:THREE.FrontSide});
 lite.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=patchVertex(s.vertexShader,false,true);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+LITE).replace('#include <color_fragment>','diffuseColor.rgb=hwLite()*vShade;');};
 lite.customProgramCacheKey=()=>'hw-human-lite-1';
 const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});depth.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=patchVertex(s.vertexShader,true);};depth.customProgramCacheKey=()=>'hw-human-depth-1';
 return {main,lite,depth};
}
