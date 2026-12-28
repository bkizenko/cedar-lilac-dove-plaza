/** WALKING AND RUNNING (people v3), worked out from the speed over the ground. A foot that carries stays where it was set: it moves back under the body
 *  exactly as fast as the body moves on. Share of each step on the ground: 62% walking, 31% running (Mann & Hagy 1980, PubMed 7416353); a load on the back
 *  leans the trunk about 9 to 11 degrees further, a load on the head makes it more upright (Leeds Beckett eprint 4961). Pure maths. */
import {LEN,P,rest,type Pose} from './skeleton';
import {chestFrame,foot,hang,onChest} from './motions';
import type {CarryStyleId} from '../carryStyles';

const D=Math.PI/180,TAU=Math.PI*2;
const pick=(v:number,t:readonly (readonly [number,number])[])=>{if(v<=t[0][0])return t[0][1];for(let i=1;i<t.length;i++)if(v<=t[i][0]){const a=t[i-1],b=t[i];return a[1]+(b[1]-a[1])*(v-a[0])/(b[0]-a[0]);}return t[t.length-1][1];};
const DUTY=[[.4,.68],[1.2,.62],[2,.57],[3,.42],[4,.36],[5,.32],[7,.26]] as const,STRIDE=[[.2,.55],[.6,.85],[1.2,1.32],[2,1.8],[3,2.25],[4,2.7],[5,3.2],[7,4.1]] as const;
/** Metres of a grown body for one full cycle (two steps) at a speed in metres a second. A load shortens it. */
export const strideAt=(v:number,load=0)=>pick(v,STRIDE)*(1-.2*load);
export const dutyAt=(v:number)=>pick(v,DUTY);
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export type GaitInput={/** 0..1, left foot lands at 0 */phase:number;/** metres a second of the body's own size */speed:number;/** 0..1 */load?:number;/** rise over run ahead, and to the left */up?:number;side?:number;carry?:CarryStyleId|null;/** person's own way: 0..1 each */sway?:number;swing?:number;/** arms hold something */weapon?:'spear'|'blade'|'bow'|'gun'|'shield'|null;shield?:boolean;woman?:number;old?:number;child?:boolean;/** pulls a sledge or cart */pull?:boolean;/** under a poncho or a load of cloth the hands stay down */wrapped?:boolean};
export function gait(o:Pose,g:GaitInput):Pose{
 const v=Math.max(0,g.speed),load=g.load??0,up=Math.max(-.6,Math.min(.6,g.up??0)),side=g.side??0,p=g.phase-Math.floor(g.phase),run=smooth(2.1,3.4,v),duty=dutyAt(v),L=strideAt(v,load),sw=g.swing??.5,old=g.old??0;rest(o);
 const travel=duty*L,front=travel*(.43-.05*run),back=travel-front,wide=(.075-.035*run+.02*load+(g.child?.012:0)+old*.02)*(1-.25*(g.woman??0));
 let near=9;
 for(const sd of [1,-1] as const){
  const q=(sd>0?p:p+.5)%1,x=sd*wide;let z:number,h=0,lift=0,heel=0;
  if(q<duty){const t=q/duty;z=front-travel*t; // on the ground
   heel=t<.12?-(18-16*run)*(1-t/.12)*(1-Math.max(0,up)*1.4):t>.58?(46+16*run)*Math.pow((t-.58)/.42,1.5):0;
   if(heel>0)z+=0;near=Math.min(near,Math.abs(z));}
  else{const t=(q-duty)/(1-duty),e=t*t*(3-2*t);z=-back+(front+back)*(t*.35+e*.65);
   // the heel is picked up behind, the knee leads, the foot is laid down ahead
   heel=t<.5?(62+4*run)*(1-smooth(.0,.5,t)):-(18-16*run)*smooth(.55,1,t);lift=(.05+.055*run+Math.max(0,up)*.12)*Math.sin(Math.PI*Math.min(1,t*1.02))+ (.1*smooth(.8,2,v)+.24*run)*Math.pow(Math.sin(Math.PI*Math.min(1,t/.72)),2)*(t<.72?1:0);h=lift;}
  foot(o,sd,x,z,heel,5+4*(1-run)+old*8,h);const f=sd>0?P.footL:P.footR;o[f+1]+=up*z+side*x;o[f+3]+=Math.atan(up)*.8*(q<duty?1:.4);
 }
 // a loaded person walks level: nobody lets a full basket jump. Hips: highest over the standing leg when walking, highest in the air when running
 const two=Math.cos(TAU*2*(p-duty*.43)),one=Math.sin(TAU*(p+.02));
 const st=(1-run)*(g.carry||load>0?.004:.009)*two-run*.017*two*Math.min(1,v/3.4);
 o[0]=one*(.022*(1-run)+.008)+(g.sway??.5)*.0;o[1]=.94-.028*run-.02*smooth(1,2.2,v)*(1-run)+st-.02*load-Math.max(0,-up)*.1-.03*old+up*.02;o[2]=.0+.03*run;
 const yaw=Math.cos(TAU*p)*(5+4*run)*D,roll=-Math.sin(TAU*p)*(2.6+(g.woman??0)*2.2)*(1-run*.5)*D,lean=(1.5+7*run+Math.max(0,up)*26-Math.max(0,-up)*12+(g.pull?20:0))*D;
 o[3]=lean*.45;o[4]=-yaw;o[5]=roll;o[6]=lean*.3;o[7]=yaw*.9;o[8]=-roll*.7;o[9]=lean*.25;o[10]=yaw*(1.1+.5*run);o[11]=-roll*.5;o[12]=-lean*.7;o[13]=-yaw*.9;o[14]=0;
 const C=g.carry;if(C){const back2=C==='bundleBack'||C==='sackBack'||C==='tumplineBasket'||C==='stoneFrame';if(back2){const l=(8+13*load)*D;o[3]+=l*.5;o[6]+=l*.3;o[9]+=l*.2;o[12]-=l*(C==='tumplineBasket'?.35:.75);o[7]*=.5;o[10]*=.4;}
  else if(C==='headLoad'){for(const i of [3,6,9,12])o[i]*=.35;o[10]*=.35;o[7]*=1;o[13]=0;o[14]=0;o[5]*=1.35;}else if(C==='yoke'){o[7]*=.6;o[10]*=.2;o[1]+=.006*two;}else if(C==='shoulderLog'||C==='poleFront'||C==='poleRear'){o[8]+=3*D;o[11]+=2*D;o[14]-=5*D;o[10]*=.4;o[3]+=4*D*load;}}
 chestFrame(o);
 // arms swing against the legs, and bend as the pace goes up
 const amp=(14+10*smooth(.6,1.8,v)+12*run)*(.75+.5*sw)*D,c=Math.cos(TAU*(p+.03)),bend=(14+8*smooth(.8,2,v)+62*run)*D,out=(6+5*run)*D;
 hang(o,1,(-c*amp)+4*D-run*16*D,out,bend*(1-.28*c*run)+Math.max(0,-c)*10*D,.2+.35*run);hang(o,-1,(c*amp)+4*D-run*16*D,out,bend*(1+.28*c*run)+Math.max(0,c)*10*D,.2+.35*run);
 o[P.curl]=0;hold(o,g,p);
 o[P.cape]=(4+22*smooth(.6,5,v)+3*Math.sin(TAU*2*p))*D;o[P.cape+1]=Math.sin(TAU*p+.6)*(2+2*run)*D;
 return o;
}
const put=(o:Pose,sd:1|-1,x:number,y:number,z:number,sw=0)=>{const q=onChest(x,y,z),H=sd>0?P.handL:P.handR;o[H]=q[0];o[H+1]=q[1];o[H+2]=q[2];o[H+3]=sw*D;};
const axis=(o:Pose,sd:1|-1,x:number,y:number,z:number,w=1)=>{const A=sd>0?P.axisL:P.axisR;o[A]=x;o[A+1]=y;o[A+2]=z;o[A+3]=w;};
/** What the hands do while a person goes or stands: loads and weapons. After chestFrame. */
export function hold(o:Pose,g:GaitInput,p=0){
 const b=Math.sin(TAU*2*p)*.006;
 switch(g.carry){
  case 'shoulderLog':case 'poleFront':case 'poleRear':put(o,-1,-.19,.36,.24,18);axis(o,-1,-1,.1,0,.6);break;
  case 'bundleBack':case 'stoneFrame':put(o,1,.13,.1,.17,22);put(o,-1,-.13,.1,.17,22);axis(o,1,-.15,1,.2,.8);axis(o,-1,.15,1,.2,.8);break;
  case 'tumplineBasket':put(o,1,.16,.3,.13,26);put(o,-1,-.16,.3,.13,26);axis(o,1,0,1,-.3,.7);axis(o,-1,0,1,-.3,.7);break;
  case 'sackBack':put(o,-1,-.09,.12,.2,24);axis(o,-1,.1,1,-.1,.9);put(o,1,.13,-.06,.19,12);break;
  case 'headLoad':put(o,-1,-.2,.6,.02,34);axis(o,-1,0,.1,1,.5);break;
  case 'yoke':put(o,1,.4,.27,.12+b,30);put(o,-1,-.4,.27,.12+b,30);axis(o,1,-1,0,0,.8);axis(o,-1,1,0,0,.8);break;
  default:
   if(g.pull){put(o,1,.24,-.2,-.22,0);put(o,-1,-.24,-.2,-.22,0);axis(o,1,0,-.1,1);axis(o,-1,0,-.1,1);break;}
   if(g.weapon==='spear'){const q=P.handR;o[q]=-.29;o[q+1]=1.0+b;o[q+2]=.16+Math.sin(TAU*p)*.04;o[q+3]=8*D;axis(o,-1,.02,1,.12);}
   else if(g.weapon==='blade'){axis(o,-1,.05,-.45,1);}
   else if(g.weapon==='gun'){ // across the body, a hand at the lock and a hand under the barrel
    const q=P.handR,h=P.handL,n=Math.hypot(.6,.74,.2);put(o,-1,-.15,-.3+b,.2,16);axis(o,-1,.6,.74,.2);o[h]=o[q]+.6/n*.36;o[h+1]=o[q+1]+.74/n*.36;o[h+2]=o[q+2]+.2/n*.36;o[h+3]=22*D;}
   else if(g.weapon==='bow'){axis(o,1,-.05,.75,.65);o[P.faceL]=.0;o[P.faceL+1]=-.6;o[P.faceL+2]=.8;}
 }
 if(g.shield&&!g.carry){put(o,1,.2,.0,.2,14);axis(o,1,0,1,.05);o[P.faceL]=.75;o[P.faceL+1]=0;o[P.faceL+2]=.65;}
}
/** Standing about: weight on one leg, now and then the other, looks round, small gestures. `t` seconds, `r` the person's own number 0..1. */
export function stand(o:Pose,t:number,r:number,g:Partial<GaitInput>={}):Pose{
 rest(o);const slow=t*.11+r*7,k=Math.max(-1,Math.min(1,Math.sin(slow*TAU*.5)*2.2)),breath=Math.sin(t*TAU*.24+r*9),up=g.up??0,side=g.side??0;
 foot(o,1,.1+.025*(k<0?1:0),.02+.05*r,0,9+8*r);foot(o,-1,-.1-.025*(k>0?1:0),-.03+.05*(1-r)*(k>0?1:0),0,12+6*(1-r));
 o[0]=k*.034;o[1]=.937-Math.abs(k)*.006;o[2]=-.005;o[4]=k*3*D;o[5]=-k*3.2*D;o[8]=k*3.4*D;o[11]=k*1.2*D;o[9]=breath*.7*D;o[6]=1.5*D;
 const L=(n:number)=>Math.sin(t*n+r*31),look=Math.max(-1,Math.min(1,L(.31)*1.6+L(.13)*.8));o[13]=look*26*D;o[12]=(2+L(.23)*5)*D;o[14]=L(.19)*3*D;o[10]=look*6*D;
 if(up||side)for(const f of [P.footL,P.footR]){o[f+1]+=up*o[f+2]+side*o[f];o[f+3]+=Math.atan(up)*.9;}
 chestFrame(o);const e=(8+breath)*D;hang(o,1,3*D+k*2*D,7*D,e+6*D);hang(o,-1,4*D-k*2*D,7*D,e+8*D);
 if(!g.carry&&!g.weapon&&!g.shield&&!g.wrapped){const slot=Math.floor(t/(13+r*17)+r*5),h=Math.abs(Math.sin(slot*127.1+r*311.7))%1,u=(t/(13+r*17)+r*5)%1,w=smooth(0,.06,u)*smooth(1,.94,u);const mix=(sd:1|-1,x:number,y:number,z:number,s:number)=>{const q=onChest(x,y,z),H=sd>0?P.handL:P.handR;for(let i=0;i<3;i++)o[H+i]+=(q[i]-o[H+i])*w;o[H+3]=s*D*w;};
  if(h<.2){mix(1,.03,-.22,.2,8);mix(-1,-.03,-.23,.215,8);}else if(h<.36){mix(1,-.1,-.02,.19,24);mix(-1,.1,.015,.2,24);}else if(h<.5)mix(-1,-.215,-.2,.035,56);else if(h<.6)mix(-1,-.03,.27,.17,20);}
 hold(o,{phase:0,speed:0,...g});o[P.cape]=(2+Math.sin(t*1.1+r*5)*2)*D;return o;
}
void LEN;
