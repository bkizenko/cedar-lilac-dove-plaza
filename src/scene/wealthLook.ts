/** Poor walls are stained, faded and splashed with mud from the ground up; rich ones are fresh and their colours full. One number for each building travels in the
 *  fourth part of the batch's instance colour (buildingBatch.ts): 1 = nothing known, 2..3 = poor..rich. No extra shapes, no extra draw. */
type ShaderLike={vertexShader:string;fragmentShader:string};
export function patchWealthShader(s:ShaderLike){
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nflat varying float vStand;\nflat varying float vBurnt;\nvarying vec3 vStandAt;')
  .replace('#include <color_vertex>','#include <color_vertex>\n vStand=-1.0;vBurnt=0.0;\n#ifdef USE_BATCHING_COLOR\n vBurnt=floor(vColor.a/10.0+0.001)/20.0;vColor.a-=floor(vColor.a/10.0+0.001)*10.0;\n if(vColor.a>1.5)vStand=vColor.a-2.0;vColor.a=1.0;\n#endif\n vStandAt=position;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
flat varying float vStand;flat varying float vBurnt;varying vec3 vStandAt;
float standHash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
float standNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(standHash(i),standHash(i+vec2(1.0,0.0)),f.x),mix(standHash(i+vec2(0.0,1.0)),standHash(i+1.0),f.x),f.y);}`)
  .replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
 if(vStand>-0.5){
  float poor=1.0-smoothstep(0.08,0.48,vStand),rich=smoothstep(0.55,0.95,vStand),along=vStandAt.x+vStandAt.z*1.37;
  if(poor>0.01){
   float blot=standNoise(vec2(along*0.9,vStandAt.y*1.1)),run=standNoise(vec2(along*4.5,vStandAt.y*0.35)),splash=1.0-smoothstep(0.15,1.0+0.5*blot,vStandAt.y);
   float grey=dot(diffuseColor.rgb,vec3(0.3,0.59,0.11));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(grey)*vec3(0.98,0.93,0.84),0.34*poor);
   diffuseColor.rgb*=1.0-poor*(0.12+0.26*smoothstep(0.35,0.8,blot)+0.2*smoothstep(0.5,0.85,run));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.17,0.12,0.075),0.62*poor*splash);
  }
  if(rich>0.01){float grey=dot(diffuseColor.rgb,vec3(0.3,0.59,0.11));diffuseColor.rgb=mix(vec3(grey),diffuseColor.rgb,1.0+0.16*rich)*(1.0+0.13*rich);}
 }
 // Fire: black from the top down in ragged patches, white ash on the edges, and the roof falls in.
 if(vBurnt>0.02){
  float a=vStandAt.x+vStandAt.z*1.37,high=smoothstep(0.2,3.2,vStandAt.y),rag=standNoise(vec2(a*1.3,vStandAt.y*1.6))*0.6+standNoise(vec2(a*4.1,vStandAt.y*4.7))*0.4;
  float gone=vBurnt*(0.45+0.75*high)-rag*0.62;
  if(vStandAt.y>1.7&&gone>0.3)discard;
  float black=smoothstep(-0.32,0.06,gone);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.018,0.015,0.013)+0.03*rag,black*0.94);
  if(vStandAt.y>1.7)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.3,0.28,0.26),smoothstep(0.24,0.3,gone)*0.55);
 }`);
}
