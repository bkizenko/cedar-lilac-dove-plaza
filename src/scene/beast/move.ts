/** HOW ANIMALS MOVE (animals v3): footfall of walk, trot and gallop over the ground, grazing, looking up, drinking, lying to ruminate, death. Pure maths.
 *  The hoof that carries stays where it was set (test). Order of the feet: lateral sequence walk, diagonal trot, transverse gallop. */
import type {Anatomy,BeastPose} from './frame';
import {newBeastPose} from './frame';

export type BeastGait='idle'|'graze'|'alert'|'drink'|'lie'|'walk'|'trot'|'gallop'|'dead';
const TAU=Math.PI*2,ORDER={walk:[.25,.75,0,.5],trot:[.5,0,0,.5],gallop:[.52,.62,0,.1]} as const,DUTY={walk:.64,trot:.46,gallop:.3} as const;
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const rnd=(n:number)=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s);};
/** Metres for one round of all four feet at a speed (metres a second, animal of its full size). */
export function beastStride(A:Anatomy,g:BeastGait,v:number){const k=A.spec.gait,[w,t,r]=k.stride;return g==='walk'?w*(.62+.38*Math.min(1.4,v/(k.walkMax*.75))):g==='trot'?t*(.72+.28*Math.min(1.5,v/((k.walkMax+k.trotMax)/2))):r*(.7+.3*Math.min(1.7,v/(k.trotMax*1.6)));}
export const gaitAt=(A:Anatomy,v:number):BeastGait=>v<.07?'idle':v<A.spec.gait.walkMax?'walk':v<A.spec.gait.trotMax?'trot':'gallop';
const flick=(t:number,s:number)=>{const p=(t*.31+s*.37)%1;return p<.045?Math.sin(p/.045*Math.PI):0;};
export function moveBeast(o:BeastPose,A:Anatomy,g:BeastGait,phase:number,v:number,t:number,seed:number,fold=1):BeastPose{
 const z=newBeastPose();Object.assign(o,{...z,leg:o.leg});o.leg.fill(0);const sp=A.spec,H=A.y0,br=Math.sin(t*1.7+seed),s=seed%97;
 o.earL=.35*flick(t,s)+.1*Math.sin(t*.4+s);o.earR=.35*flick(t,s+3.3)+.1*Math.sin(t*.37+s*2);
 const swish=Math.max(0,Math.sin(t*.6+s))**3;o.tailSide=.5*Math.sin(t*3.1+s)*swish;o.flex=.006*br;
 if(g==='walk'||g==='trot'||g==='gallop'){
  const S=beastStride(A,g,v),d=DUTY[g],w=TAU*phase,run=g==='gallop'?1:0,tr=g==='trot'?1:0;
  A.legs.forEach((l,i)=>{const p=((phase+ORDER[g][i])%1+1)%1,k=i*5,tv=Math.min(d*S,H*1.25),f=tv*.5;let zz:number,y=0,can:number,hoof:number;
   if(p<d){const u=p/d;zz=f-tv*u;can=zz/H*.75;hoof=-smooth(.72,1,u)*.75;y=smooth(.72,1,u)*l.len[3]*.16;}
   else{const u=(p-d)/(1-d),e=u*u*(3-2*u);zz=-f+tv*(u*.3+e*.7);const up=Math.sin(Math.PI*Math.pow(u,.85)),lift=(l.fore?.13:.1)+.05*tr+.1*run;y=H*lift*up+(1-u)*l.len[3]*.16*(1-smooth(0,.3,u));can=zz/H*.75+(l.fore?-(.95+.35*run)*up:.42*up);hoof=-.75*(1-smooth(.35,.95,u))-.25*up;}
   o.leg[k+2]=zz;o.leg[k+1]=Math.max(0,y);o.leg[k+3]=can;o.leg[k+4]=hoof;o.leg[k]=-l.sd*Math.abs(l.pivot[0])*(.18+.2*run);});
  if(g==='walk'){o.y=-.012*H+.008*H*Math.cos(w*2);o.roll=.022*Math.sin(w+1.2);o.side=.035*Math.sin(w);o.neck=.05*Math.sin(w*2+1.1)-.04;o.head=-.03*Math.sin(w*2+1.1);o.tailSide+=.1*Math.sin(w);o.pitch=.01*Math.sin(w*2);}
  else if(g==='trot'){o.y=-.02*H+.028*H*Math.cos(w*2-2.2);o.neck=.12+.03*Math.sin(w*2);o.tail=.25;o.roll=.012*Math.sin(w);}
  else{o.pitch=.1*Math.sin(w+.6);o.flex=-.2*Math.sin(w-.4);o.y=-.05*H+.055*H*Math.sin(w+2.4);o.neck=-.18+.16*Math.sin(w+2.2);o.head=.05-.08*Math.sin(w+2.2);o.tail=.55;o.earL=o.earR=-.5;}
  return o;
 }
 // standing: the weight goes from one side to the other, now and then a hind hoof rests on its tip
 const sway=Math.sin(t*.23+s);o.roll=.012*sway;const rest=Math.sin(t*.09+s*1.7);if(rest>.35&&g!=='dead'&&g!=='lie'){const k=(s%2<1?2:3)*5,w=smooth(.35,.6,rest);o.leg[k+2]=.05*H*w;o.leg[k+3]=.18*w;o.leg[k+4]=-.75*w;o.leg[k+1]=.012*H*w;o.y-=.006*H*w;}
 if(g==='idle'){o.neck=.03*br*.3+.07*Math.sin(t*.19+s);o.neckSide=.22*Math.sin(t*.13+s*2.1);o.headSide=.2*Math.sin(t*.17+s*1.3);}
 else if(g==='alert'){o.neck=Math.min(.42,1.25-A.neckDir);o.head=.1;o.neckSide=.35*Math.sin(t*.21+s);o.earL=o.earR=.35;o.tail=.2;}
 else if(g==='graze'||g==='drink'){
  // cropping: small jerks of the head, a slow sweep, a step now and then
  const step=t*.11+rnd(s)*9,c=Math.sin(t*4.2+s);o.neck=A.graze.neck+(g==='graze'?.03*Math.sin(t*.9+s)+.015*c:.0);o.head=A.graze.head+(g==='graze'?.05*c:.02*Math.sin(t*3));o.neckSide=.26*Math.sin(t*.27+s)*(g==='graze'?1:.2);o.pitch=-A.graze.pitch;o.reach=A.graze.reach;o.y-=A.graze.pitch*.18*H;
  const a=Math.sin(step*TAU)*.5+.5,k=.13*H;o.leg[2]=k*(a-.2);o.leg[7]=k*(.8-a);o.leg[3]=o.leg[2]/H*.8;o.leg[8]=o.leg[7]/H*.8;if(g==='drink'){o.leg[0]=.07*H;o.leg[5]=-.07*H;o.y=-.03*H;}}
 else if(g==='lie'){
  const low=Math.min(...sp.T.map(q=>q[2])),dn=(H+low-.01)*fold;o.y=-dn;o.neck=.12+.04*Math.sin(t*.2+s);o.neckSide=.25*Math.sin(t*.12+s);o.roll=.1*(s%2<1?1:-1)*fold;
  A.legs.forEach((l,i)=>{const k=i*5;o.leg[k+1]=.02*fold;if(l.fore){o.leg[k+2]=(-.1*sp.real.trunk+.1*l.len[0])*fold;o.leg[k+3]=-1.9*fold;o.leg[k+4]=-2.2*fold;}else{o.leg[k+2]=.34*sp.real.trunk*fold;o.leg[k+3]=1.15*fold;o.leg[k+4]=.9*fold;}o.leg[k]=l.sd*.04*H*fold;});
  o.head=-.03+.05*Math.max(0,Math.sin(t*5+s))*Math.max(0,Math.sin(t*.3+s));}
 else if(g==='dead'){o.neck=-.75;o.head=.15;o.tail=-.2;o.earL=o.earR=-.4;o.tailSide=0;o.neckSide=0;A.legs.forEach((_l,i)=>{const k=i*5;o.leg[k+1]=.1*H;o.leg[k+2]=(i<2?.16:-.12)*H;o.leg[k+3]=i<2?-.5:.2;o.leg[k+4]=-.8;});}
 return o;
}
