import * as THREE from 'three';
import type {TerrainSurface} from './terrainSurface';
/** Painterly water surface: depth-graded colour (shallow turquoise over visible bed, to deep blue-green), sky-and-sun reflection with a soft
 * fresnel, layered ripples, drifting shallow foam flecks, river flow streaks and a gentle wet-edge fade. Same geometry, uniforms and depth
 * measurement (terrain height texture) as the classic water, so shorelines, banks and collision are untouched. */
export const PAINTER_WATER_RULES={shallowMetres:.5,deepMetres:6.5,foamMetres:.5,riverFoamMetres:.26,glintPower:220} as const;
export type PainterWaterKind='sea'|'river'|'fall';
/** Ships that leave a mark on the water: place, heading and length; beam and way. */
export const MOST_WAKES=14;
export const wakeShips={value:Array.from({length:MOST_WAKES},()=>new THREE.Vector4(0,0,0,0))},wakeWays={value:Array.from({length:MOST_WAKES},()=>new THREE.Vector4(0,0,0,0))},wakeCount={value:0},seaRough={value:.55};
export function painterWaterUniforms(){return {uShips:wakeShips,uShipWays:wakeWays,uShipCount:wakeCount,uRough:seaRough,uSkyHorizon:{value:new THREE.Color('#d8e4e8')},uSkyZenith:{value:new THREE.Color('#4a82c0')},uFoam:{value:new THREE.Color('#f3f6f2')},uSunColor:{value:new THREE.Color('#fff0cf')},uKind:{value:0}};}
/** Share water coverage between both looks. The sea is already drawn beneath
 * local bodies. Only the part of a local water column above that surface should
 * add colour. Fade the last few centimetres over dry land and use the projected
 * pixel width for grazing coasts. No scene-colour copy or extra depth pass. */
export function waterCoverage(falling:boolean,river:boolean){
 return `float bed=bedHeight(vWPos.xz);
   float depth=max(0.,vWPos.y-bed);
   float aboveSea=vWPos.y-uSeaLine;
   float layer=min(depth,aboveSea);
   float aa=min(.14,.68*fwidth(layer));
   ${falling?'if(aboveSea<=.0)discard;float coverage=smoothstep(.0,.14,aboveSea);':`if(layer<=.001)discard;
   float coverage=smoothstep(.0,.12+aa,layer);
   // A river becomes transparent where its thin mouth meets an existing sheet.
   float estuary=smoothstep(.0,.35,uSeaLine-bed);
   coverage*=mix(1.,smoothstep(.0,.5,aboveSea),estuary);
   ${river?'coverage*=smoothstep(.0,.075,min(vWaterUv.x,1.-vWaterUv.x))*(1.-smoothstep(.0,1.,vJoin));':''}`}`;
}
export function painterWaterFragment(surface:TerrainSurface,falling:boolean,kind:PainterWaterKind){
 const banks=surface.banks?.glsl??'',cuts=surface.bankCuts?.glsl??'';
 return `uniform float uTime;uniform float uLight;uniform vec3 uSunDirection;uniform vec3 uColor;uniform vec3 uDeep;uniform sampler2D uHeights;
  uniform float uTerrainSize;uniform float uSegments;uniform float uFalling;uniform float uSeaLine;uniform vec3 uSkyHorizon;uniform vec3 uSkyZenith;uniform vec3 uFoam;uniform vec3 uSunColor;
  varying vec3 vWPos;varying vec2 vWaterUv;
  ${kind==='river'?'varying float vJoin;':''}
  ${banks}
  ${cuts}
  #include <fog_pars_fragment>
  float wHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float wNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wHash(i),wHash(i+vec2(1.,0.)),f.x),mix(wHash(i+vec2(0.,1.)),wHash(i+vec2(1.)),f.x),f.y);}
  float wFbm(vec2 p){return wNoise(p)*.55+wNoise(p*2.1+vec2(4.1,7.3))*.3+wNoise(p*4.4+vec2(9.2,1.7))*.15;}
  float bedHeight(vec2 worldXZ){
   vec2 grid=clamp((worldXZ/uTerrainSize+.5)*uSegments,vec2(0.),vec2(uSegments));
   vec2 cell=min(floor(grid),vec2(uSegments-1.)),f=grid-cell;float texel=1./(uSegments+1.);
   vec2 uv=(cell+.5)*texel;
   float a=texture2D(uHeights,uv).r,b=texture2D(uHeights,uv+vec2(texel,0.)).r;
   float c=texture2D(uHeights,uv+vec2(0.,texel)).r,d=texture2D(uHeights,uv+vec2(texel)).r;
   float base=f.x+f.y<=1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);
   return ${surface.banks?'refinedExcavationHeight(worldXZ,refinedBankHeight(worldXZ,base))':'base'};
  }
  ${kind==='sea'&&!falling?`uniform vec4 uShips[${MOST_WAKES}];uniform vec4 uShipWays[${MOST_WAKES}];uniform int uShipCount;uniform float uRough;
  /* the swell: crossing trains, bent a little so that they never stand in rows */
  float seaH(vec2 p){float T=uTime;vec2 w=p+vec2(wNoise(p*.045+T*.03),wNoise(p*.045+vec2(9.,T*.03)))*9.;return sin(w.x*.19+w.y*.11+T*.8)*.34+sin(w.x*.09-w.y*.22-T*.6)*.32+sin(w.x*.52-w.y*.3+T*1.3)*.16+sin(w.x*.27+w.y*.69+T*1.55)*.13+(wNoise(p*.5+T*.35)-.5)*.34;}
  /* white water about a hull: at the stem, along her side, and the track she leaves */
  vec2 shipFoam(vec2 p){vec2 r=vec2(0.);float n=wNoise(p*1.7+vec2(uTime*.5,-uTime*.35)),m=wNoise(p*.75-vec2(uTime*.22,uTime*.3));for(int i=0;i<${MOST_WAKES};i++){if(i>=uShipCount)break;vec4 S=uShips[i];vec2 W=uShipWays[i].xy;vec2 d=p-S.xy;float L=S.w;if(dot(d,d)>L*L*9.+900.)continue;float si=sin(S.z),co=cos(S.z),a=d.x*si+d.y*co,s=abs(d.x*co-d.y*si),v=clamp(W.y/4.,0.,1.4),h=W.x*.5,q=L*.5-a;
    float run=clamp(1.-pow(abs(a)/(L*.5),3.),0.,1.),side=s-h*sqrt(run);if(abs(a)<L*.5)r.x=max(r.x,(1.-smoothstep(.05,.28+.5*v,side))*step(-.6,side)*(.35+.65*v)*smoothstep(.25,.6,n+.25*v));
    if(q>-.8){float arm=h*.35+max(q,0.)*.3,w=.22+max(q,0.)*.045;r.x=max(r.x,(1.-smoothstep(w*.4,w,abs(s-arm)))*exp(-max(q,0.)/(L*.55+2.))*v*1.5*smoothstep(.28,.62,n));}
    float t=-L*.5-a;if(t>-L*.08){float wide=h*.75+max(t,0.)*.055,life=exp(-max(t,0.)/(L*1.1+v*14.));float in_=1.-smoothstep(wide*.55,wide,s);r.x=max(r.x,in_*life*life*v*1.25*smoothstep(.36,.68,n*.6+m*.5));r.y=max(r.y,in_*life*min(1.,v*1.2));}}
   return r;}`:''}
  void main(){
   ${waterCoverage(falling,kind==='river')}
   vec2 p=vWPos.xz;float T=uTime;
   float dist=length(cameraPosition-vWPos);
   float near=1.-smoothstep(40.,260.,dist);
   // layered travelling ripples (analytic slope of three crossing wave trains plus a fine noise normal)
   ${kind==='river'?'float flow=vWaterUv.y;':'float flow=0.;'}
   vec2 g=vec2(0.);
   g+=vec2(cos(p.x*.31+p.y*.17+T*.9)*.31+cos(p.x*.13-p.y*.29-T*.6)*.22,cos(p.x*.31+p.y*.17+T*.9)*.17-cos(p.x*.13-p.y*.29-T*.6)*.29)*.075;
   g+=vec2(cos(p.x*.83-p.y*.47+T*1.7),cos(p.x*.83-p.y*.47+T*1.7)*-.57+sin(p.y*1.1+T*1.3)*.9)*.045*near;
   float fine=wNoise(p*2.3+vec2(T*.5,-T*.4))+wNoise(p*5.1-vec2(T*.7,T*.3))*.5-.75;
   g+=vec2(fine,wNoise(p*2.1+vec2(7.,T*.45))-.5)*.05*near;
   ${kind==='river'?'float streak=wNoise(vec2(vWaterUv.x*9.,flow*1.6-T*1.4));g.y+=(streak-.5)*.055*coverage*near;':''}
   float facet=0.,crest=0.;
   ${kind==='sea'&&!falling?`{/* near by, the sea is made of flat faces like everything else in this world */
    float cell=1.8,hold=1.-smoothstep(70.,190.,dist);g*=mix(1.-smoothstep(60.,420.,dist)*.85,.25,hold);
    if(hold>.01){vec2 q=p/cell,ip=floor(q),f=q-ip;vec2 A,B,C;float up=step(f.x+f.y,1.);A=mix(vec2(1.),vec2(0.),up);B=mix(vec2(0.,1.),vec2(1.,0.),up);C=mix(vec2(1.,0.),vec2(0.,1.),up);float ha=seaH((ip+A)*cell),hb=seaH((ip+B)*cell),hc=seaH((ip+C)*cell),sg=up*2.-1.;vec2 sl=vec2(hb-ha,hc-ha)*sg/cell*(.2+uRough*.42);g+=sl*hold;facet=(ha+hb+hc)/3.*hold;crest=smoothstep(.62,.8,facet+.22*(wHash(ip+up*.5)-.5))*smoothstep(.45,.62,uRough+wNoise(p*.06+uTime*.05)*.35-.12)*hold;}}`:''}
   vec3 n=normalize(vec3(-g.x,1.,-g.y));
   vec3 V=normalize(cameraPosition-vWPos);
   float ndv=clamp(dot(n,V),0.,1.);
   float fres=.02+${kind==='sea'?'.72':'.98'}*pow(1.-ndv,${kind==='sea'?'4.6':'4.'});
   // depth colour: bright turquoise shelf, saturated deep water, bed showing through the shallows
   float shelf=1.-smoothstep(${PAINTER_WATER_RULES.shallowMetres.toFixed(2)},${PAINTER_WATER_RULES.deepMetres.toFixed(2)},depth);
   float mid=1.-smoothstep(.4,2.2,depth);
   vec3 col=mix(uDeep,uColor,pow(shelf,.8)*.92);
   // A muted, sandy shelf picks up warm daylight without a fluorescent cyan edge.
   col=mix(col,uColor*vec3(1.34,.95,.81),mid*.48);
   col*=1.-.16*smoothstep(1.5,7.,depth)*wNoise(p*.35);
   ${kind==='sea'&&!falling?`col*=.9+facet*.2;col=mix(col,uColor*1.12,clamp(facet*.4,0.,.24));/* light through the tops of the waves */
   vec2 ship=shipFoam(p);col=mix(col,uColor*1.18+.05,ship.y*.42);`:''}
   // sky reflection: horizon haze low, zenith blue high
   vec3 R=reflect(-V,n);
   vec3 sky=mix(uSkyHorizon,uSkyZenith,clamp(R.y*1.6,0.,1.));
   col=mix(col,sky,clamp(fres*.85+.04,0.,.88));
   // sun: tight glint, soft glow, sparkle
   float sd=max(dot(R,normalize(uSunDirection)),0.);
   float glint=pow(sd,${PAINTER_WATER_RULES.glintPower.toFixed(1)})*.95+pow(sd,14.)*.115;
   float sparkle=smoothstep(.88,1.,wNoise(p*7.+T*.8))*pow(sd,9.)*.22*near;
   col+=uSunColor*vec3(1.,.95,.84)*(glint+sparkle)*smoothstep(.32,1.,uLight);
   // Restrict foam to broken patches of shoal. A periodic function of
   // bathymetry etched hard contour lines across shallow deltas and fords.
   float foam=0.;
   float foamM=${kind==='river'?PAINTER_WATER_RULES.riverFoamMetres.toFixed(2):PAINTER_WATER_RULES.foamMetres.toFixed(2)};
   if(depth<foamM&&near>.01){
    float shore=1.-smoothstep(.02,foamM,depth);
    float lace=smoothstep(.41,.74,wFbm(p*1.1+vec2(T*.21,-T*.13)));
    float wash=smoothstep(.23,.72,wNoise(p*.36-vec2(T*.13,T*.06)));
    foam=shore*lace*(.2+.55*wash)*near;
   }
   ${kind==='river'?'foam+=smoothstep(.78,.96,streak)*.055*(1.-smoothstep(.7,1.7,depth))*near;':''}
   ${kind==='sea'&&!falling?'foam=max(foam,max(clamp(ship.x,0.,1.),crest*.3));':''}
   float fallAlpha=1.;
   ${falling?`vec2 fl=vec2(vWaterUv.x*7.,vWaterUv.y*9.+uTime*1.9);
   float turb=wNoise(fl*.65),strand=wNoise(vec2(fl.x+turb*.9,fl.y*.6));
   float small=wNoise(fl*vec2(2.1,1.4)+vec2(11.,-uTime*.8));
   float edgeWobble=(wNoise(fl*vec2(.6,.4))-.5)*.12;
   float edge=smoothstep(.01,.09,vWaterUv.x+edgeWobble)*(1.-smoothstep(.91,.99,vWaterUv.x+edgeWobble));
   fallAlpha=edge*(.5+strand*.36)*(.72+.28*small);
   col=mix(uColor*vec3(.7,.95,1.),vec3(.86,.94,.94),.3+strand*.6);
   foam=smoothstep(.62,1.,1.-vWaterUv.y)*(.25+small*.5);`:''}
   col=mix(col,uFoam,foam*.92);
   float alpha=mix(.27,.96,smoothstep(.0,2.9,max(layer,0.)))+fres*.11;
   alpha=mix(alpha,.87,foam*.55);
   alpha=${falling?'fallAlpha':'alpha'};
   gl_FragColor=vec4(col*mix(.68,1.,uLight),coverage*clamp(alpha,0.,.98));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   #include <fog_fragment>
  }`;
}
