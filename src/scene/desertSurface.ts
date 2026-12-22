/** Desert river only. Interpolate the same fresh-water and moisture fields that
 * determine where crops grow. A sea beach or a dry canyon rim stays ochre. */
const ease=(a:number,b:number,x:number)=>{
 const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
 return t*t*(3-2*t);
};
export function riverGreen(distance:number,moisture:number,soil:number){
 return (1-ease(10,52,distance))*ease(.18,.54,moisture)*ease(.14,.55,soil);
}

/** The same sand cover and wind direction on both material paths. Use the
 * existing biome channels and seeded noise. No extra texture or draw pass.
 * Interleaved gravel and wind-polished rock break up the dune field. */
export const DESERT_SURFACE_GLSL=`
 float duneCover(float duneNoise){
  float loose=smoothstep(.35,.98,vBiomeCover.z+(.5-duneNoise)*.24);
  float exposed=smoothstep(.05,.7,vSurfaceRock);
  return loose*(1.-exposed)*(1.-vBiomeMaterial.w);
 }
 vec3 floodplainColor(vec3 ground, float broad, float fleck, float sand){
  float drift=clamp(.6*broad+.4*fleck,0.,1.);
  float fringe=clamp(vBiomeMaterial.w+(drift-.5)*.84*vBiomeMaterial.w*(1.-vBiomeMaterial.w),0.,1.);
  vec3 dunes=mix(vec3(.49,.247,.096),vec3(.825,.608,.309),smoothstep(.12,.85,drift));
  vec3 silt=mix(vec3(.212,.119,.054),vec3(.366,.237,.122),drift);
  vec3 greens=mix(vec3(.089,.169,.047),vec3(.302,.388,.091),smoothstep(.18,.78,drift));
  vec3 loam=mix(silt,greens,smoothstep(.08,.64,fringe+.25*(fleck-.5)));
  vec3 stone=ground*vec3(1.04,.92,.77);
  return mix(mix(stone,dunes,.89*sand),loam,.81*fringe*(1.-smoothstep(.09,.74,vSurfaceRock)));
 }
 // Shallow crosswind ripples with rounded crests. Fade before subpixel
 // aliasing, especially when flying along the river or looking toward sunset.
 float windRipple(vec2 p,vec2 wind,float warp){
  float phase=dot(p,wind)*9.6+warp*5.2+sin(dot(p,vec2(-wind.y,wind.x))*.46+warp*2.)*1.3;
  float footprint=fwidth(phase);
  return (.37*sin(phase)+.11*sin(phase*2.+.8))*(1.-smoothstep(.85,2.75,footprint));
 }
`;
