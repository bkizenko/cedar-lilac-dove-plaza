import * as THREE from 'three';
const a=new THREE.Color(),b=new THREE.Color();
/** Ground nothing ever grew on: from the low places to the heights in two colours, with only the light and dark of the painted ground kept. */
export function strangeGround(out:Float32Array,at:ArrayLike<number>,from:number,to:number,low:string,high:string){
 a.set(low);b.set(high);for(let i=from;i<to;i++){const k=i*3,light=.72+.56*Math.min(1,(out[k]+out[k+1]+out[k+2])/1.2),t=Math.max(0,Math.min(1,(at[k+1]+4)/26+.12*Math.sin(at[k]*.09)*Math.cos(at[k+2]*.07)));for(const[j,x,y]of[[0,a.r,b.r],[1,a.g,b.g],[2,a.b,b.b]]as const)out[k+j]=(x+(y-x)*t)*light;}
}

export type AwayGround={low:string;high:string;/** how much of each mark the ground bears, 0..1 */craters?:number;/** the great ones are dug into the ground itself, and lit by the real light */dug?:boolean;cracks?:number;crack?:string;/** the cracks shine */glow?:number;/** cracked salt or ice, in plates */plates?:number;ripples?:number;/** no ground at all: cloud in bands, and a deck to stand on */clouds?:true};
const lin=(h:string)=>{const c=new THREE.Color(h);return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;},f=(n:number|undefined)=>(n??0).toFixed(3);
export const AWAY_PARS=`
 uniform vec4 awayDeck;vec3 awayGlow=vec3(0.);
 float aHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float aNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(aHash(i),aHash(i+vec2(1.,0.)),f.x),mix(aHash(i+vec2(0.,1.)),aHash(i+vec2(1.)),f.x),f.y);}
 float aFbm(vec2 p){return aNoise(p)*.55+aNoise(p*2.07+vec2(5.2,1.3))*.3+aNoise(p*4.3+vec2(1.7,9.2))*.15;}
 // one crater at most in a cell: a bowl lit from one side, a bright lip and thrown dust
 float aCrater(vec2 p,float s,float some){vec2 q=p/s,c=floor(q),w=fract(q);float h=aHash(c+s);if(h>some)return 0.;float r=.13+.27*aHash(c+7.7);vec2 at=vec2(aHash(c+3.1),aHash(c+8.3))*(1.-2.*r*1.4)+r*1.4;vec2 v=w-at;float d=length(v)/r;if(d>1.7)return 0.;
  float bowl=1.-smoothstep(.55,.96,d),lip=smoothstep(.8,.98,d)*(1.-smoothstep(1.,1.3,d)),side=dot(v/max(length(v),.001),vec2(.75,.66));
  return side*smoothstep(.1,.85,d)*(1.-smoothstep(.85,1.,d))*.5-bowl*.13+lip*(.24-side*.22)+(1.-smoothstep(1.,1.7,d))*step(1.,d)*.08*aHash(floor(vec2(atan(v.y,v.x)*7.,1.))+c);}
 vec2 aPlates(vec2 p){vec2 c=floor(p),w=fract(p);float a=9.,b=9.,id=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(float(i),float(j)),g=o+vec2(aHash(c+o),aHash(c+o+17.3))-w;float d=dot(g,g);if(d<a){b=a;a=d;id=aHash(c+o+5.1);}else if(d<b)b=d;}return vec2(sqrt(b)-sqrt(a),id);}
`;
/** The ground of another world, laid over whatever the ordinary painter made of it. Everything is worked out from the place, so it stays where it is. */
export function awayColor(g:AwayGround){return `{
  vec2 aP=vSurfaceWorld.xz;float aSteep=1.-normalize(vSurfaceNormal).y,aFar=length(vViewPosition),aNear=1.-smoothstep(30.,130.,aFar);
  float aA=aFbm(aP/47.),aB=aFbm(aP/12.+3.1),aC=aNoise(aP*1.1);
  vec3 aLow=${lin(g.low)},aHigh=${lin(g.high)};
  ${g.clouds?`vec2 aQ=aP/70.;float aW=aFbm(aQ*vec2(.35,1.)+vec2(aFbm(aQ*.8)*1.6,0.));float aBand=.5+.5*sin(aP.y/19.+aW*7.);vec3 aCol=mix(aLow,aHigh,clamp(aBand*.72+aB*.42-.08,0.,1.));aCol=mix(aCol,aHigh*1.12,smoothstep(.62,.9,aFbm(aP/26.+aW*2.))*.5);
  vec2 aD=aP-awayDeck.xy;float aR=length(aD);if(aR<awayDeck.z){vec2 aT=fract(aD/3.2);float aSeam=min(min(aT.x,1.-aT.x),min(aT.y,1.-aT.y));vec3 aM=vec3(.34,.36,.39)*(.88+.2*aHash(floor(aD/3.2))+.08*(aC-.5));aM*=mix(1.,.62+.38*smoothstep(0.,.035,aSeam),aNear*.8+.2);aM=mix(aM,vec3(.75,.42,.08),smoothstep(awayDeck.z-2.2,awayDeck.z-2.,aR)*step(.5,fract(atan(aD.y,aD.x)*awayDeck.z*.16)));aCol=aM;}else aCol*=1.-.5*(1.-smoothstep(awayDeck.z,awayDeck.z+9.,aR));`
  :`float aT=clamp((vSurfaceWorld.y+4.)/60.+aA*.95-.18,0.,1.);vec3 aCol=mix(aLow,aHigh,aT);aCol*=.84+.24*aB+.12*(aC-.5)*aNear;aCol=mix(aCol,aLow*.72,smoothstep(.22,.55,aSteep)*(.45+.4*aNoise(vec2(vSurfaceWorld.y*1.3,aA*9.))));
  ${g.craters?`float aK=${g.dug?'aCrater(aP+57.,210.,.5)*.42+aCrater(aP,64.,.6)*.5+aCrater(aP+31.,23.,.55)*.6':'aCrater(aP,64.,.6)+aCrater(aP+31.,23.,.55)*.9'}+aCrater(aP+11.,8.5,.5)*.75*(1.-smoothstep(60.,220.,aFar))+aCrater(aP+5.,3.1,.4)*.6*aNear;aCol*=1.+aK*${(1.7*g.craters).toFixed(2)};`:''}
  ${g.ripples?`float aRp=sin(aP.x*.9+aP.y*.35+aFbm(aP/9.)*9.);aCol*=1.+aRp*.07*${f(g.ripples)}*(1.-smoothstep(25.,110.,aFar))*(1.-smoothstep(.1,.3,aSteep));`:''}
  ${g.plates?`vec2 aPl=aPlates(aP/5.5+aFbm(aP/17.)*.6);aCol*=mix(1.,(.9+.18*aPl.y)*(.72+.28*smoothstep(.0,.07,aPl.x)),${f(g.plates)}*(1.-smoothstep(70.,260.,aFar)));`:''}
  ${g.cracks?`float aCw=aFbm(aP/23.)*1.1;vec2 aCk=aPlates(aP/31.+aCw);float aLine=1.-smoothstep(.0,.035+.05*aA,aCk.x);vec2 aCf=aPlates(aP/9.+aCw*2.);aLine=max(aLine,(1.-smoothstep(0.,.03,aCf.x))*.55*smoothstep(.5,.75,aA));aCol=mix(aCol,${lin(g.crack??'#553322')},aLine*${f(g.cracks)});${g.glow?`awayGlow=${lin(g.crack??'#ff6a20')}*aLine*${f(g.glow)}*(.7+.6*aNoise(aP*.7));`:''}`:''}`}
  diffuseColor.rgb=aCol;
 }`;}
