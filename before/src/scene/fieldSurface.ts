import type {BankSurface} from './bankSurface';
import * as THREE from 'three';
import {MAP,BUILDINGS} from '../game/constants';
import {ExcavationSurface} from './excavationSurface';

/** Painterly tilled-field shading: irregular, noise-warped plot edge (square corners rounded, merged edges left straight), ridge and
 * furrow that follows the contour and meanders a little, one look per crop stage, weeds, stone terrace lips on slopes, and the Water
 * mode tint. All colours here are muted on purpose. */
const FIELD_GLSL_HEAD=`varying vec4 vFieldEdges;varying vec4 vFieldLook;varying vec4 vFieldSoil;varying vec2 vFieldLocal;varying vec2 vFieldHalf;varying vec4 vFieldMask;uniform float fieldWaterMode;uniform sampler2D fieldMaskTex;
float fHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float fNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fHash(i),fHash(i+vec2(1.,0.)),f.x),mix(fHash(i+vec2(0.,1.)),fHash(i+vec2(1.,1.)),f.x),f.y);}
vec3 fLin(vec3 c){return pow(c,vec3(2.2));}
`;
/** Painted-field mask atlas: SLOT×SLOT texel slots (a field is at most 64 cells across, plus a zero border) in one ATLAS×ATLAS texture. */
export const FIELD_MASK_ATLAS={slot:66,atlas:1024,slots:225} as const;
const FIELD_GLSL_COLOUR_SRC=`
          float fStage=vFieldLook.x,fGrade=vFieldLook.w;
          vec2 fRowN=vFieldRows.xy,fRowT=vec2(-fRowN.y,fRowN.x);
          // Plot edge: stretched along the rows so the outline follows the contour, merged sides stay straight.
          float dW=vFieldHalf.x+vFieldLocal.x,dE=vFieldHalf.x-vFieldLocal.x,dN=vFieldHalf.y+vFieldLocal.y,dS=vFieldHalf.y-vFieldLocal.y;
          if(vFieldEdges.x>.5)dW=99.;if(vFieldEdges.y>.5)dE=99.;if(vFieldEdges.z>.5)dN=99.;if(vFieldEdges.w>.5)dS=99.;
          vec2 fCorner=vec2(min(dW,dE),min(dN,dS));
          float fHalfMin=min(min(vFieldHalf.x,vFieldHalf.y),14.),fRr=1.8+.16*fHalfMin;
          float fIn=(fCorner.x<fRr&&fCorner.y<fRr)?fRr-length(vec2(fRr)-fCorner):min(fCorner.x,fCorner.y);
          // Same formula as fieldInset() in src/game/fieldLook.ts, so hedges and walls sit on this edge.
          float fWave=.55*sin(dot(vFieldWorldXZ,vec2(.2,.13))+vFieldLook.z*6.28)+.3*sin(dot(vFieldWorldXZ,vec2(-.31,.52))+vFieldLook.z*17.)+.15*sin(dot(vFieldWorldXZ,vec2(.9,-.7))+vFieldLook.z*29.);
          float fEdge=fIn-(.6+(1.+.22*fHalfMin)*(.5+.5*fWave))-(fNoise(vFieldWorldXZ*1.3)-.5)*.35;
          // Painted (free-form) field: its cells live in a shared mask atlas; the rim follows the painted shape, not the bounding box.
          if(vFieldMask.z>.5){vec2 fMuv=clamp((vFieldLocal+vFieldHalf)/%CELL%,vec2(0.),vFieldMask.zw);float fMv=texture2D(fieldMaskTex,(vFieldMask.xy*%SLOT%.+1.+fMuv)/%ATLAS%.).r;fEdge=min(fEdge,(fMv-.5)*4.8-(fNoise(vFieldWorldXZ*1.3)-.5)*.35);}
          // Break up the last handspan with world-anchored crumbs. Holes expose the actual
          // ground beneath this field, including sand, meadow, rock and seasonal colours.
          float fEdgeGrain=fHash(floor(vFieldWorldXZ*15.+vFieldLook.z*13.));
          if(fEdge<.32*(fEdgeGrain-.4))discard;
          // Ridge and furrow: meanders slightly; strong on bare ground, soft under a crop.
          // Each furrow drifts and wobbles on its own and varies in depth (per-field seed), so it never reads as even corrugation.
          float fSp=max(.3,vFieldRows.w),fSeed=vFieldLook.z*91.7,fAlong=dot(vFieldWorldXZ,fRowT),fRowIx=fieldAcross/fSp;
          float fWarp=((fNoise(vFieldWorldXZ*.16)-.5)*.20+(fNoise(vec2(fAlong*.45+fSeed,fRowIx*1.3))-.5)*.12+(fNoise(vec2(fAlong*1.7,fRowIx*.7+fSeed*.3))-.5)*.065)*fSp;
          float fAcrossW=fieldAcross+fWarp;
          float fPhase=fAcrossW/fSp*6.28318530718;
          float fBand=.5+.5*cos(fPhase);
          float fDepth=.65+.65*fNoise(vec2(fAlong*.22+fSeed*.5,fRowIx*.85+fSeed));
          float fDistance=length(vViewPosition);
          float fDetail=1.-smoothstep(35.,130.,fDistance);
          // Rows read as contiguous earth rather than evenly lit stripes; the
          // fine grain fades as its pixel footprint grows.
          float fRowAA=1.-smoothstep(.45,1.45,fwidth(fPhase));
          float fAmp=min(1.,fDepth*(fStage>4.5?.30:.90))*fDetail*fRowAA;
          float fClod=fNoise(vFieldWorldXZ*.93+fSeed);
          float fLump=fNoise(vFieldWorldXZ*vec2(4.1,5.3)+fSeed)*.6+fNoise(vFieldWorldXZ*9.7+fSeed*2.)*.4;
          // Warm sunlit crowns, cooler damp troughs and a thin contact shadow under each planted row.
          float fRidge=smoothstep(.08,.93,fBand);
          float fRoot=smoothstep(.8,1.,fBand)*step(.5,fStage)*(1.-step(4.5,fStage));
          vec3 fSoilC=fLin(vFieldSoil.rgb)*vec3(1.10,.88,.73);
          vec3 fCol=fSoilC*(1.+fAmp*(.44*(fRidge-.5)-.36*fRoot));
          fCol*=1.+(fClod-.5)*.22+fDetail*((fLump-.5)*.40+(fEdgeGrain-.5)*.07);
          fCol=mix(fCol,fCol*1.22+.014,smoothstep(.78,.94,fLump)*fDetail);
          // In close view individual shoots carry the colour. As they shrink to pixels,
          // broaden the tint along their rows before the distant crop instances drop out.
          float fCanopy=smoothstep(22.,110.,fDistance);
          float fCover=mix(fRoot*smoothstep(.34,.77,fLump)*.32,.58+.42*fBand,fCanopy);
          float fMod=.9+.2*fClod;
          if(fStage>.5&&fStage<1.5)fCol=mix(fCol,fLin(vec3(.51,.6,.32))*fMod,.45*fCover);
          else if(fStage<2.5&&fStage>1.5)fCol=mix(fCol,fLin(vec3(.39,.55,.25))*fMod,.86*fCover);
          else if(fStage<3.5&&fStage>2.5)fCol=mix(fCol,fLin(vec3(.82,.70,.41))*fMod,.9*fCover);
          else if(fStage<4.5&&fStage>3.5)fCol=mix(fCol,fLin(vec3(.74,.62,.4))*fMod,.68*fCover+.22*smoothstep(.58,.8,fLump)*fDetail);
          float fWeedN=fNoise(vFieldWorldXZ*.7+5.)*.65+fNoise(vFieldWorldXZ*2.6)*.35;
          float fWeed=smoothstep(.5,.72,fWeedN)*vFieldSoil.a;
          fCol=mix(fCol,fLin(vec3(.36,.4,.23))*(.9+.2*fClod),fWeed*.75);
          // Terrace lip: on steeper ground the rows step down with a worn stone/earth lip.
          float fTer=smoothstep(.22,.42,fGrade);
          if(fTer>0.){float fT=fAcrossW/max(1.4,.55/max(.12,fGrade));float fRise=fract(fT);float fLip=1.-smoothstep(0.,.07,fRise);fCol*=1.-.06*fTer*fRise;fCol=mix(fCol,fLin(vec3(.44,.4,.33)),fLip*fTer*.7*fDetail);}
          // Soil blends into the surrounding ground at the rim; the rim itself is a little drier.
          float fRim=1.-smoothstep(.0,1.05,fEdge+(fClod-.5)*.62);
          fCol=mix(fCol,fSoilC*vec3(1.37,1.49,1.26)*(.82+.36*fLump),fRim*.74);
          // Water mode: irrigated plots cool and dark, dry plots pale and sandy.
          if(fieldWaterMode>.5){
           if(vFieldLook.y>1.5)fCol=mix(fCol,fLin(vec3(.2,.34,.38)),.5);
           else if(vFieldLook.y>.5)fCol=mix(fCol,fLin(vec3(.66,.55,.36)),.4);
           if(fEdge<.55)fCol=mix(fCol,vFieldLook.y>1.5?fLin(vec3(.5,.74,.72)):fLin(vec3(.78,.66,.42)),.85);
          }
          diffuseColor.rgb=fCol;`;

const FIELD_GLSL_COLOUR=FIELD_GLSL_COLOUR_SRC.replace('%CELL%',(BUILDINGS.farm.w/4).toFixed(5)).replace('%SLOT%',FIELD_MASK_ATLAS.slot.toFixed(1).replace('.0','')).replace('%ATLAS%',FIELD_MASK_ATLAS.atlas.toFixed(1).replace('.0',''));
// One small height texture for every field. Keep the existing instanced draw
// calls instead of rebuilding a unique mesh for each growing plot.
export class FieldSurface {
  readonly excavations:ExcavationSurface;
  private readonly sharedCuts:boolean;private readonly banks?:BankSurface;
  /** Shared by every painterly field material: 1 shows irrigated and dry plots in the Water mode tint. */
  readonly waterMode={value:0};
  readonly texture: THREE.DataTexture;
  /** Cell masks of painted fields (see FIELD_MASK_ATLAS); one slot per field id, assigned on first sight and reused. */
  readonly maskTexture=(()=>{const t=new THREE.DataTexture(new Uint8Array(FIELD_MASK_ATLAS.atlas*FIELD_MASK_ATLAS.atlas),FIELD_MASK_ATLAS.atlas,FIELD_MASK_ATLAS.atlas,THREE.RedFormat,THREE.UnsignedByteType);t.minFilter=t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;})();
  private maskSlots=new Map<number,{slot:number;key:string}>();
  /** Slot of a painted field's mask (written into the atlas when new or changed), or null when the atlas is full (the field then draws as its box). */
  maskSlot(id:number,shape:{cols:number;rows:number;bits:string}):{x:number;y:number;cols:number;rows:number}|null{
   const A=FIELD_MASK_ATLAS,key=`${shape.cols}x${shape.rows}:${shape.bits}`;let e=this.maskSlots.get(id);
   if(!e){if(this.maskSlots.size>=A.slots)return null;const used=new Set([...this.maskSlots.values()].map(v=>v.slot));let slot=0;while(used.has(slot))slot++;e={slot,key:''};this.maskSlots.set(id,e);}
   const per=Math.floor(A.atlas/A.slot),sx=e.slot%per,sy=Math.floor(e.slot/per);
   if(e.key!==key){
    const data=this.maskTexture.image.data as Uint8Array,ox=sx*A.slot,oy=sy*A.slot;
    for(let r=0;r<A.slot;r++)for(let c=0;c<A.slot;c++){const cc=c-1,rr=r-1,on=cc>=0&&rr>=0&&cc<shape.cols&&rr<shape.rows&&shape.bits.charCodeAt(rr*shape.cols+cc)===49;data[(oy+r)*A.atlas+ox+c]=on?255:0;}
    e.key=key;this.maskTexture.needsUpdate=true;
   }
   return{x:sx,y:sy,cols:shape.cols,rows:shape.rows};
  }
  readonly segments:number;
  readonly size:number;
  readonly depth = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking});

  // The field kit lays the soil plane 7.5 cm above terrain. Root painterly
  // crops just inside that plane, even when the instance is a tiny seedling.
  readonly cropDepth = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking});

  constructor(heights: Float32Array,size=MAP,banks?:BankSurface,cuts?:ExcavationSurface) {
    this.banks=banks;this.sharedCuts=!!cuts;
    this.size=size;
    this.excavations=cuts??new ExcavationSurface(size);
    this.segments=Math.round(Math.sqrt(heights.length))-1;
    this.texture = new THREE.DataTexture(heights, this.segments + 1, this.segments + 1, THREE.RedFormat, THREE.FloatType);
    this.texture.minFilter = this.texture.magFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.needsUpdate = true;
    this.bind(this.depth);
    this.bind(this.cropDepth,{crop:true});
  }

  bind(material: THREE.Material,options:{furrows?:boolean;painterly?:boolean;crop?:boolean}={}) {
    material.customProgramCacheKey = () => (options.furrows?(options.painterly?'hearth-contour-field-painter-v6-grain':'hearth-contour-field-v3-cuts'):options.crop?'hearth-crop-root-v1':'hearth-field-surface-v2-cuts')+(this.banks?`-banks-v19-${this.size}-${this.banks.gridSubdivisions}`:'');
    material.onBeforeCompile = shader => {
      this.excavations.bind(shader);this.banks?.bind(shader);
      shader.uniforms.fieldHeights = {value: this.texture};
      if(options.painterly){shader.uniforms.fieldWaterMode=this.waterMode;shader.uniforms.fieldMaskTex={value:this.maskTexture};}
      shader.vertexShader = `
        ${options.furrows?'attribute vec4 fieldRows;varying vec4 vFieldRows;varying vec2 vFieldWorldXZ;':''}
        ${options.painterly?'attribute vec4 fieldEdges;attribute vec4 fieldLook;attribute vec4 fieldSoil;attribute vec4 fieldMask;varying vec4 vFieldMask;varying vec4 vFieldEdges;varying vec4 vFieldLook;varying vec4 vFieldSoil;varying vec2 vFieldLocal;varying vec2 vFieldHalf;':''}
        ${this.banks?.glsl??''}
        ${this.excavations.glsl}
        uniform sampler2D fieldHeights;
        float fieldHeight(vec2 worldXZ) {
          vec2 grid = clamp((worldXZ / ${this.size.toFixed(1)} + .5) * ${this.segments.toFixed(1)}, vec2(0.), vec2(${this.segments.toFixed(1)}));
          vec2 cell = min(floor(grid), vec2(${(this.segments - 1).toFixed(1)}));
          vec2 f = grid - cell;
          vec2 uv = (cell + .5) / ${(this.segments + 1).toFixed(1)};
          float stepUV = 1. / ${(this.segments + 1).toFixed(1)};
          float a = texture2D(fieldHeights, uv).r;
          float b = texture2D(fieldHeights, uv + vec2(stepUV, 0.)).r;
          float c = texture2D(fieldHeights, uv + vec2(0., stepUV)).r;
          float d = texture2D(fieldHeights, uv + vec2(stepUV)).r;
          // Match the terrain plane's actual triangles, including valley creases.
          float baseHeight=f.x + f.y <= 1. ? a + (b-a)*f.x + (c-a)*f.y
            : d + (c-d)*(1.-f.x) + (b-d)*(1.-f.y);
          return refinedExcavationHeight(worldXZ,${this.banks?'refinedBankHeight(worldXZ,baseHeight)':'baseHeight'});
        }
      ` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        mat4 fieldMatrix = modelMatrix;
        #ifdef USE_INSTANCING
          fieldMatrix = modelMatrix * instanceMatrix;
        #endif
        vec3 fieldWorld = (fieldMatrix * vec4(transformed, 1.)).xyz;
        ${options.furrows?'vFieldRows=fieldRows;vFieldWorldXZ=fieldWorld.xz;':''}
        ${options.painterly?`vec2 fieldScale=vec2(length(fieldMatrix[0].xyz),length(fieldMatrix[2].xyz));vFieldLocal=transformed.xz*fieldScale;vFieldHalf=vec2(${(BUILDINGS.farm.w/2).toFixed(3)},${(BUILDINGS.farm.d/2).toFixed(3)})*fieldScale;vFieldEdges=fieldEdges;vFieldMask=fieldMask;vFieldLook=fieldLook;vFieldSoil=fieldSoil;`:''}
        transformed.y += (fieldHeight(fieldWorld.xz) ${options.crop?'+ .063':''} - fieldMatrix[3].y) / max(abs(fieldMatrix[1].y), .00001);
      `);
      if(options.furrows){
        shader.fragmentShader='varying vec4 vFieldRows;varying vec2 vFieldWorldXZ;\n'+(options.painterly?FIELD_GLSL_HEAD:'')+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          float fieldAcross=dot(vFieldWorldXZ,vFieldRows.xy)+vFieldRows.z;
          ${options.painterly?FIELD_GLSL_COLOUR:`float fieldBand=.5+.5*cos(fieldAcross/max(.3,vFieldRows.w)*6.28318530718);
          diffuseColor.rgb*=.86+.20*fieldBand;`}
        `);
        if(options.painterly)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          {vec3 fAcross=normalize((viewMatrix*vec4(vFieldRows.x,0.,vFieldRows.y,0.)).xyz);normal=normalize(normal+fAcross*(sin(fPhase)*.26+(fLump-.5)*.28)*fAmp);}
        `);
      }
    };
  }

  dispose() { this.texture.dispose(); this.maskTexture.dispose(); this.depth.dispose(); this.cropDepth.dispose(); if(!this.sharedCuts)this.excavations.dispose(); }
}
