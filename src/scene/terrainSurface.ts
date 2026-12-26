import {DESERT_SURFACE_GLSL} from './desertSurface';
import {BankSurface} from './bankSurface';
import {ExcavationSurface} from './excavationSurface';
import type {BankTerrain} from '../game/bankTerrain';
import * as THREE from 'three';
import {TerrainLightmap} from './terrainLight';
import {PAINTER_FRAGMENT_PARS,noiseMap,painterColor,painterLight,painterRoughness,painterNormal} from './painterTerrainShader';
/** Original seamless packed surface texture. Channels encode mineral grain,
 * fracture edges, fine ground cover and roughness; never changes collision. */
export const SURFACE_RULES={textureSize:128,detailMetres:9,provinceMetres:42,normalStrength:.055,rockNormalStrength:.15,fadeStartMetres:70,fadeEndMetres:240} as const;
const fract=(v:number)=>v-Math.floor(v);
function hash(x:number,z:number,seed:number){return fract(Math.sin(x*127.1+z*311.7+seed*.017)*43758.5453);}
function periodicNoise(x:number,z:number,cells:number,seed:number){
 const px=x*cells,pz=z*cells,ix=Math.floor(px),iz=Math.floor(pz),fx=fract(px),fz=fract(pz),u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);
 const at=(dx:number,dz:number)=>hash((ix+dx)%cells,(iz+dz)%cells,seed);
 return (at(0,0)*(1-u)+at(1,0)*u)*(1-v)+(at(0,1)*(1-u)+at(1,1)*u)*v;
}
export function surfacePixels(seed:number,size=SURFACE_RULES.textureSize){
 const data=new Uint8Array(size*size*4);
 for(let z=0;z<size;z++)for(let x=0;x<size;x++){
  const u=x/size,v=z/size,broad=periodicNoise(u,v,8,seed),grain=periodicNoise(u,v,48,seed+19),fine=hash(x,z,seed+41);
  const fracture=1-Math.min(1,Math.abs(periodicNoise(u,v,12,seed+73)-.5)*15);
  const i=(z*size+x)*4;data[i]=Math.round((broad*.6+grain*.4)*255);data[i+1]=Math.round(fracture*255);data[i+2]=Math.round((grain*.9+fine*.1)*255);data[i+3]=Math.round((.65+grain*.25+fine*.1)*255);
 }
 return data;
}
export function duneSandWeight(features:{kind:string;x:number;z:number;shape?:{rx:number;rz:number;rotation:number}}[],x:number,z:number){
 let weight=0;
 for(const feature of features){if(feature.kind!=='dunes'||!feature.shape)continue;
  const {rx,rz,rotation}=feature.shape,dx=x-feature.x,dz=z-feature.z,c=Math.cos(rotation),sn=Math.sin(rotation);
  const edge=Math.hypot((dx*c+dz*sn)/rx,(-dx*sn+dz*c)/rz);
  weight=Math.max(weight,Math.max(0,Math.min(1,(1-edge)/.15)));
 }
 return weight;
}
import {emptyRouteTexture} from './routeField';
import {AWAY_PARS,awayColor,type AwayGround} from './strangeGround';
const EMPTY_CONTACT=new THREE.DataTexture(new Uint8Array([0]),1,1,THREE.RedFormat,THREE.UnsignedByteType);EMPTY_CONTACT.needsUpdate=true;
const boundTo=new WeakMap<THREE.Material,object>();
export class TerrainSurface {
 readonly bankColors?:THREE.DataTexture;readonly banks?:BankSurface;readonly bankCuts?:ExcavationSurface;
 readonly detail:THREE.DataTexture;
 readonly heights:THREE.DataTexture;
 readonly size:number;readonly segments:number;
 readonly snow={value:0};
 /** another world's ground, and the round deck of a town that floats: middle x, z, radius */
 away:AwayGround|null=null;readonly awayDeck={value:new THREE.Vector4(0,0,40,0)};
 /** Painterly map look: baked light field (AO, soft hill shadow, shore distance) shared by terrain, vegetation and props. */
 lightmap?:TerrainLightmap;
 readonly painter={pNoiseMap:{value:noiseMap()},terrainLight:{value:null as THREE.Texture|null},pCloud:{value:new THREE.Vector4(.2,0,0,0)},pSunDir:{value:new THREE.Vector3(.4,.7,.3)},pSunColor:{value:new THREE.Color('#fff0cf')},pWind:{value:new THREE.Vector2(.8,.6).normalize()},pSnowCfg:{value:new THREE.Vector4(34,-6,0,0)},pContactMap:{value:EMPTY_CONTACT},pContactStrength:{value:.9},pTrailMap:{value:emptyRouteTexture as THREE.Texture},pTrailCfg:{value:new THREE.Vector4(0,1,0,0)}};
 constructor(heights:Float32Array,size:number,seed:number,banks?:BankTerrain,colors?:Float32Array){
  if(banks){this.banks=new BankSurface(size);this.banks.update(banks);this.bankCuts=new ExcavationSurface(size);if(colors){this.bankColors=new THREE.DataTexture(colors,Math.round(Math.sqrt(heights.length)),Math.round(Math.sqrt(heights.length)),THREE.RGBFormat,THREE.FloatType);this.bankColors.minFilter=this.bankColors.magFilter=THREE.NearestFilter;this.bankColors.generateMipmaps=false;this.bankColors.needsUpdate=true;}}
  this.size=size;this.segments=Math.round(Math.sqrt(heights.length))-1;
  this.detail=new THREE.DataTexture(surfacePixels(seed),SURFACE_RULES.textureSize,SURFACE_RULES.textureSize,THREE.RGBAFormat);
  this.detail.wrapS=this.detail.wrapT=THREE.RepeatWrapping;this.detail.magFilter=THREE.LinearFilter;this.detail.minFilter=THREE.LinearMipmapLinearFilter;this.detail.generateMipmaps=true;this.detail.anisotropy=4;this.detail.needsUpdate=true;
  this.heights=new THREE.DataTexture(heights,this.segments+1,this.segments+1,THREE.RedFormat,THREE.FloatType);
  this.heights.magFilter=this.heights.minFilter=THREE.NearestFilter;this.heights.generateMipmaps=false;this.heights.needsUpdate=true;
 }
 /** Per-frame atmosphere feed (painterly only): sun direction drives the baked hill shadow, cloud shadows drift with time. */
 setAtmosphere(sunDir:THREE.Vector3,cloudShadow:number,time:number,sunColor:string,haze:number){
  this.painter.pSunDir.value.copy(sunDir).normalize();this.painter.pCloud.value.set(cloudShadow,time,haze,0);this.painter.pSunColor.value.set(sunColor);
  if(this.lightmap){this.lightmap.setSun(sunDir);this.lightmap.step();}
 }
 bind(material:THREE.MeshStandardMaterial,biomes=false,painterly=false,desert=false){
  desert=desert&&biomes;
  painterly=painterly&&!!this.lightmap;if(painterly)this.painter.terrainLight.value=this.lightmap!.texture;
  if(this.banks||material.userData.hearthBankSurface){material.userData.hearthBankSurface=!!this.banks;material.needsUpdate=true;}
  // One ground material serves every land that is opened. What it was compiled with belongs to the last one (its hill shadows, its snow), so it starts afresh.
  if(boundTo.has(material)&&boundTo.get(material)!==this)material.dispose();boundTo.set(material,this);
  material.flatShading=false;
  material.customProgramCacheKey=()=>`hearth-terrain-surface-v3-${biomes?'ecology':'legacy'}${painterly?'-painter-v5-noise':''}${desert?'-desert-river':''}${this.away?'-away-'+JSON.stringify(this.away):''}${this.bankColors?`-banks-v19-${this.size}-${this.segments}`:''}`;
  material.onBeforeCompile=shader=>{this.compile(shader,biomes,painterly,desert);const away=this.away;if(!away)return;shader.uniforms.awayDeck=this.awayDeck;
   shader.fragmentShader=shader.fragmentShader.replace('void main() {',AWAY_PARS+'\nvoid main() {').replace('#include <roughnessmap_fragment>',awayColor(away)+'\n#include <roughnessmap_fragment>').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=awayGlow;');};
  material.needsUpdate=true;
 }
 private compile(shader:THREE.WebGLProgramParametersWithUniforms,biomes:boolean,painterly:boolean,desert:boolean){
  {
   if(this.bankColors){shader.uniforms.bankColors={value:this.bankColors};shader.vertexShader=`attribute float surfaceBank;uniform sampler2D bankColors;
vec3 bankGroundColor(vec2 p){vec2 grid=clamp((p/${this.size.toFixed(1)}+.5)*${this.segments.toFixed(1)},vec2(0.),vec2(${this.segments.toFixed(1)}));vec2 cell=min(floor(grid),vec2(${(this.segments-1).toFixed(1)})),f=grid-cell,uv=(cell+.5)/${(this.segments+1).toFixed(1)},d=vec2(1./${(this.segments+1).toFixed(1)});vec3 a=texture2D(bankColors,uv).rgb,b=texture2D(bankColors,uv+vec2(d.x,0.)).rgb,c=texture2D(bankColors,uv+vec2(0.,d.y)).rgb,e=texture2D(bankColors,uv+d).rgb;return f.x+f.y<=1.?a+(b-a)*f.x+(c-a)*f.y:e+(c-e)*(1.-f.x)+(b-e)*(1.-f.y);}
`+shader.vertexShader;if(!painterly)shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\n#ifdef USE_COLOR\nif(surfaceBank>.5)vColor.rgb=bankGroundColor(position.xz);\n#endif');}
   shader.uniforms.surfaceDetail={value:this.detail};shader.uniforms.surfaceSnow=this.snow;if(painterly)Object.assign(shader.uniforms,this.painter);else if(desert)shader.uniforms.pWind=this.painter.pWind;
   shader.vertexShader=(biomes?'attribute vec4 biomeCover;attribute vec4 biomeMaterial;attribute vec3 biomeTint;varying vec4 vBiomeCover;varying vec4 vBiomeMaterial;varying vec3 vBiomeTint;\n':'')+(painterly?'attribute vec4 geoRock;attribute vec4 geoState;varying vec4 vGeoRock;varying vec4 vGeoState;\n':'')+'attribute float surfaceRock;attribute float surfaceSand; varying vec3 vSurfaceWorld; varying vec3 vSurfaceNormal; varying float vSurfaceRock;varying float vSurfaceSand;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vSurfaceWorld=(modelMatrix*vec4(position,1.)).xyz;
     vSurfaceNormal=normalize(mat3(modelMatrix)*normal);vSurfaceRock=surfaceRock;vSurfaceSand=surfaceSand;
     ${painterly?'vGeoRock=geoRock;vGeoState=geoState;':''}
     ${biomes?'vBiomeCover=biomeCover;vBiomeMaterial=biomeMaterial;vBiomeTint=biomeTint;':''}`);
   shader.fragmentShader=`${biomes?'varying vec4 vBiomeCover;varying vec4 vBiomeMaterial;varying vec3 vBiomeTint;':''}
    uniform sampler2D surfaceDetail;uniform float surfaceSnow;${painterly?PAINTER_FRAGMENT_PARS:''}
    varying vec3 vSurfaceWorld;varying vec3 vSurfaceNormal;varying float vSurfaceRock;varying float vSurfaceSand;
    ${desert?(painterly?'':'uniform vec2 pWind;')+DESERT_SURFACE_GLSL:''}
    vec3 surfacePerturb(vec3 eyePosition,vec3 normalIn,float height){
     vec3 sigmaX=dFdx(eyePosition),sigmaY=dFdy(eyePosition);
     vec3 r1=cross(sigmaY,normalIn),r2=cross(normalIn,sigmaX);float determinant=dot(sigmaX,r1);
     return normalize(abs(determinant)*normalIn-sign(determinant)*(dFdx(height)*r1+dFdy(height)*r2));
    }
   `+shader.fragmentShader;
   if(painterly){
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>${painterColor(this.size,biomes,desert)}`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',painterLight);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',painterRoughness);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',painterNormal(SURFACE_RULES.rockNormalStrength*1.1,SURFACE_RULES.normalStrength*.8));
   }else{
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 weights=pow(abs(normalize(vSurfaceNormal)),vec3(4.));weights/=max(.001,weights.x+weights.y+weights.z);
    vec3 p=vSurfaceWorld/${SURFACE_RULES.detailMetres.toFixed(1)};
    ${biomes?'p=vSurfaceWorld/max(2.0,vBiomeMaterial.z);':''}
    vec4 textureX=texture2D(surfaceDetail,p.yz),textureY=texture2D(surfaceDetail,p.xz),textureZ=texture2D(surfaceDetail,p.xy);
    vec4 surface=textureX*weights.x+textureY*weights.y+textureZ*weights.z;
    vec4 meso=texture2D(surfaceDetail,vSurfaceWorld.xz/18.0+vec2(.137,.291));
    float province=texture2D(surfaceDetail,vSurfaceWorld.xz/${SURFACE_RULES.provinceMetres.toFixed(1)}).r;
    float sand=clamp(vSurfaceSand,0.,1.)*(1.-surfaceSnow*.9);
    ${desert?'sand=duneCover(province)*(1.-surfaceSnow*.9);':''}
    float rock=clamp(vSurfaceRock,0.,1.)*(1.-sand);
    float cracks=surface.g*rock;
    float strata=sin(vSurfaceWorld.y*2.2+surface.r*2.5)*.5+.5;
    float grain=mix(surface.b,surface.r,rock);
    float microFade=1.-smoothstep(${SURFACE_RULES.fadeStartMetres.toFixed(1)},${SURFACE_RULES.fadeEndMetres.toFixed(1)},length(vViewPosition));
    float variation=mix(1.,.92+grain*.16,microFade);
    vec3 mineral=mix(vec3(.81,.76,.65),vec3(1.12,1.10,1.04),province);
    diffuseColor.rgb*=mix(vec3(1.),mineral,rock*.65);
    diffuseColor.rgb*=variation*(1.-cracks*.12*microFade)*(1.-rock*strata*.075);
    float mesoFade=1.-smoothstep(120.0,400.0,length(vViewPosition));
    diffuseColor.rgb*=mix(1.,.89+meso.r*.24,mesoFade);
    float soilPatch=smoothstep(.59,.77,meso.r)*(1.-rock)*(1.-sand)*mesoFade;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.23,.16)*(.9+province*.2),soilPatch*.22);
    float groundLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(groundLuma),.20*(1.-rock)*(1.-sand));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.48,.28)*(.94+grain*.12),sand);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*(.90+surface.b*.16),clamp(surfaceSnow,0.,1.));
    float surfaceHeight=(surface.r*.35+surface.b*.2-cracks*.55+rock*strata*.12+sin(p.x*8.+sin(p.z*2.))*.025*sand)*microFade+(meso.r-.5)*.12*mesoFade;
    ${biomes?`vec3 biomeGround=vBiomeTint*(.88+meso.r*.25);
    biomeGround=mix(biomeGround,vec3(.23,.18,.12)*(.82+province*.3),vBiomeCover.y*.28);
    biomeGround*=1.-vBiomeCover.w*.12;
    biomeGround=mix(biomeGround,diffuseColor.rgb,rock*.85);
    diffuseColor.rgb=mix(diffuseColor.rgb,biomeGround,.78*(1.-surfaceSnow*.98)*(1.-sand*.85));
    surfaceHeight+=((meso.g-.5)*vBiomeCover.y*.09+(surface.b-.5)*vBiomeCover.z*.07)*mesoFade;`:''}
    ${desert?`float ripple=windRipple(vSurfaceWorld.xz,pWind,province)*sand*microFade;
    diffuseColor.rgb=mix(diffuseColor.rgb,floodplainColor(diffuseColor.rgb,province,meso.r,sand)*(1.+ripple*.18),1.-surfaceSnow);
    surfaceHeight+=ripple*.26;`:''}
   `);
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     roughnessFactor=clamp(mix(.95,.72,rock)+surface.a*.12,.55,1.);
     ${biomes?'roughnessFactor=mix(roughnessFactor,clamp(vBiomeMaterial.x+(surface.a-.8)*.05-vBiomeCover.w*.08,.52,1.),.9*(1.-rock));':''}`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     normal=surfacePerturb(-vViewPosition,normal,surfaceHeight*mix(${SURFACE_RULES.normalStrength.toFixed(3)},${SURFACE_RULES.rockNormalStrength.toFixed(3)},rock)*(1.-surfaceSnow*.65)*${biomes?'mix(clamp(vBiomeMaterial.y/0.055,.2,2.5),1.,rock)':'1.'});`);
   }
  }
 }
 dispose(){this.lightmap?.dispose();this.detail.dispose();this.heights.dispose();this.banks?.dispose();this.bankCuts?.dispose();this.bankColors?.dispose();}
}
