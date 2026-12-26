import * as THREE from 'three';
import {Pass,FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {PAINTER_GRADE_SHADER} from './painterAtmosphere';
/** The end of a picture in one go. Glow, colour grade, grain and display colours used to be four full-size passes, each written to an antialiased half-float buffer and resolved again: on a laptop's graphics chip
 * that cost more than the village. The arithmetic is the same and in the same order; only the trips through memory are gone. */

const ACROSS=new THREE.Vector2(1,0),DOWN=new THREE.Vector2(0,1);
/** The bloom of three.js, left in its own half-size picture instead of being added to the whole one. */
export class GlowPass extends UnrealBloomPass{
 private shade=new THREE.Color();
 /** The glow is soft: worked out at half the size it costs a quarter, and hardly anybody sees the difference. 1 is the full size. */
 share=1;
 override setSize(w:number,h:number){const k=this.share??1;super.setSize(Math.max(2,Math.round(w*k)),Math.max(2,Math.round(h*k)));}
 get glow(){return this.renderTargetsHorizontal[0].texture;}
 override render(renderer:THREE.WebGLRenderer,_write:THREE.WebGLRenderTarget,read:THREE.WebGLRenderTarget){
  const quad=(this as unknown as {_fsQuad:FullScreenQuad})._fsQuad;
  renderer.getClearColor(this.shade);const alpha=renderer.getClearAlpha(),auto=renderer.autoClear;renderer.autoClear=false;renderer.setClearColor(0x000000,0);
  const draw=(material:THREE.Material,target:THREE.WebGLRenderTarget)=>{quad.material=material;renderer.setRenderTarget(target);renderer.clear();quad.render(renderer);};
  const bright=this.highPassUniforms as Record<string,{value:unknown}>;bright.tDiffuse.value=read.texture;bright.luminosityThreshold.value=this.threshold;
  draw(this.materialHighPassFilter,this.renderTargetBright);
  let from=this.renderTargetBright;
  for(let i=0;i<this.nMips;i++){
   const m=this.separableBlurMaterials[i];
   m.uniforms.colorTexture.value=from.texture;m.uniforms.direction.value=ACROSS;draw(m,this.renderTargetsHorizontal[i]);
   m.uniforms.colorTexture.value=this.renderTargetsHorizontal[i].texture;m.uniforms.direction.value=DOWN;draw(m,this.renderTargetsVertical[i]);
   from=this.renderTargetsVertical[i];
  }
  const c=this.compositeMaterial.uniforms;c.bloomStrength.value=this.strength;c.bloomRadius.value=this.radius;c.bloomTintColors.value=this.bloomTintColors;
  draw(this.compositeMaterial,this.renderTargetsHorizontal[0]);
  renderer.setClearColor(this.shade,alpha);renderer.autoClear=auto;
 }
}
const TONES:Partial<Record<THREE.ToneMapping,string>>={[THREE.LinearToneMapping]:'LinearToneMapping',[THREE.ReinhardToneMapping]:'ReinhardToneMapping',[THREE.CineonToneMapping]:'CineonToneMapping',[THREE.ACESFilmicToneMapping]:'ACESFilmicToneMapping',[THREE.AgXToneMapping]:'AgXToneMapping',[THREE.NeutralToneMapping]:'NeutralToneMapping'};
/** The painter's grade as a function of the colour, taken from the one shader that defines it. */
export function gradeBody():string{
 const f=PAINTER_GRADE_SHADER.fragmentShader,open=f.indexOf('vec3 c=t.rgb;'),end=f.indexOf('gl_FragColor=');
 if(open<0||end<0)throw new Error('The colour grade changed its shape');return f.slice(open+'vec3 c=t.rgb;'.length,end);
}
const CLASSIC=`vec2 uv=(vUv-.5)*vec2(.85);c*=clamp(1.-dot(uv,uv)*.12,.35,1.);`;
export class FinishPass extends Pass{
 /** the last pass carries the display's tone and colour conversion */readonly isOutputPass=true;
 readonly uniforms:Record<string,THREE.IUniform>;private quad:FullScreenQuad;private material:THREE.RawShaderMaterial;private tone:THREE.ToneMapping|null=null;private srgb:boolean|null=null;private bloom:GlowPass|null;
 constructor(bloom:GlowPass|null,painterly:boolean,grain:number){
  super();this.bloom=bloom;
  const {tDiffuse:_,...grade}=THREE.UniformsUtils.clone(PAINTER_GRADE_SHADER.uniforms);void _;
  this.uniforms={tDiffuse:{value:null},tGlow:{value:null},time:{value:0},grain:{value:grain},toneMappingExposure:{value:1},...grade};
  this.material=new THREE.RawShaderMaterial({name:'FinishPass',depthTest:false,depthWrite:false,uniforms:this.uniforms,
   vertexShader:`precision highp float;uniform mat4 modelViewMatrix;uniform mat4 projectionMatrix;attribute vec3 position;attribute vec2 uv;varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`precision highp float;uniform sampler2D tDiffuse;uniform sampler2D tGlow;uniform float time;uniform float grain;uniform float uSat;uniform float uContrast;uniform float uWarm;uniform float uVignette;uniform vec3 uShadowTint;uniform vec3 uHighTint;uniform float uHaze;varying vec2 vUv;
    #include <tonemapping_pars_fragment>
    #include <colorspace_pars_fragment>
    highp float grainAt(const in vec2 uv){const highp float a=12.9898,b=78.233,k=43758.5453;highp float dt=dot(uv.xy,vec2(a,b)),sn=mod(dt,3.141592653589793);return fract(sin(sn)*k);}
    vec3 grade(vec3 c){${painterly?gradeBody():CLASSIC}return max(c,0.);}
    void main(){
     vec4 t=texture2D(tDiffuse,vUv);
     vec3 c=t.rgb;${bloom?'c+=texture2D(tGlow,vUv).rgb;':''}
     c=grade(c);
     c=mix(c,c+c*clamp(.1+grainAt(fract(vUv+time)),0.,1.),grain);
     gl_FragColor=vec4(c,t.a);
     #ifdef TONE
      gl_FragColor.rgb=TONE(gl_FragColor.rgb);
     #endif
     #ifdef SRGB_TRANSFER
      gl_FragColor=sRGBTransferOETF(gl_FragColor);
     #endif
    }`});
  this.quad=new FullScreenQuad(this.material);
 }
 render(renderer:THREE.WebGLRenderer,write:THREE.WebGLRenderTarget,read:THREE.WebGLRenderTarget,delta:number){
  const u=this.uniforms;u.tDiffuse.value=read.texture;u.tGlow.value=this.bloom?.glow??null;u.time.value=(u.time.value+(delta||0))%1000;u.toneMappingExposure.value=renderer.toneMappingExposure;
  const srgb=THREE.ColorManagement.getTransfer(renderer.outputColorSpace)===THREE.SRGBTransfer;
  if(this.tone!==renderer.toneMapping||this.srgb!==srgb){
   this.tone=renderer.toneMapping;this.srgb=srgb;const tone=TONES[renderer.toneMapping];
   this.material.defines={...(tone?{TONE:tone}:{}),...(srgb?{SRGB_TRANSFER:''}:{})};this.material.needsUpdate=true;
  }
  renderer.setRenderTarget(this.renderToScreen?null:write);if(!this.renderToScreen&&this.clear)renderer.clear();this.quad.render(renderer);
 }
 dispose(){this.material.dispose();this.quad.dispose();}
}
