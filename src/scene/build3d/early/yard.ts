/** What stands about a dwelling: chosen for the people, the household and the wealth, set against the real wall or in the free corners of the plot. */
import type {Build,P2} from '../shell';
import type {Outline,WallAt} from '../walls';
import {basket,bench,hangRack,hayRick,herbs,hideFrame,hurdle,jar,ladder,ledge,loom,mortar,put,quern,sack,stones,woodpile} from '../props';
import type {Drawn,Yard} from './peoples';
import type {Site} from './plans';

export function yard(b:Build,S:Site,d:Drawn,list:readonly Yard[],ground:string,n:number){
 if(b.far)return;
 const line=d.line as Outline|undefined,face=d.face as WallAt|undefined,e=b.entry,door=e?.x??0,hw=S.w/2-.12,hd=S.d/2-.12,want:Yard[]=[],pool=[...list];
 for(let i=0;i<n&&pool.length;i++){const k=Math.floor(b.one('yard'+i)*pool.length);want.push(pool.splice(k,1)[0]);}
 // places along the wall with room in front, best first; round corners and the door are left alone
 const taken:number[]=[],free=(x:number,z:number,r:number)=>Math.abs(x)<=hw-r&&Math.abs(z)<=hd-r,wallSpot=(w:number,deep:number,i:number)=>{if(!line||!face)return null;const L=line.len;for(let t=0;t<26;t++){const s=(b.one('spot'+i)+t*.618)%1*L,q=line.at(s);if(q.nz<-.55&&t<18)continue;if(taken.some(v=>{const k=Math.abs(v-s);return Math.min(k,L-k)<(w+1)/2;}))continue;const p=face(s,.1,deep/2+.05);if(Math.abs(p[0]-door)<w/2+.62&&q.nz>.3)continue;if(!free(p[0],p[2],Math.min(.12+deep/2,.4)))continue;if(line.pts.length===4){let j=0;while(j<3&&line.s[j+1]<=s)j++;if(s-line.s[j]<w/2+.08||line.s[j+1]-s<w/2+.08)continue;}taken.push(s);return {x:p[0],z:p[2],yaw:Math.atan2(q.nx,q.nz)};}return null;};
 const corner=(r:number,i:number):{x:number;z:number}|null=>{const c:P2[]=[[1,1],[-1,1],[1,-1],[-1,-1]],o=Math.floor(b.one('corner'+i)*2);for(let k=0;k<4;k++){const [sx,sz]=c[(k&2)|((k&1)^o)],x=sx*(hw-r),z=sz*(hd-r);if(Math.abs(x-door)<r+.6&&sz>0)continue;if(line){let ok=true;const clear=r*.7;for(let s=0;s<line.len;s+=.4){const q=line.at(s);if(Math.hypot(q.x-x,q.z-z)<clear){ok=false;break;}}if(!ok||(d.used as Set<number>|undefined)?.has(k))continue;}((d.used??=new Set<number>()) as Set<number>).add(k);return {x,z};}return null;};
 b.step(.94,()=>want.forEach((w,i)=>{
  const at=(wd:number,dp:number,fn:(x:number,z:number,yaw:number)=>void)=>{const p=wallSpot(wd,dp,i);if(p)fn(p.x,p.z,p.yaw);},co=(r:number,fn:(x:number,z:number)=>void)=>{const p=corner(r,i);if(p)fn(p.x,p.z);};
  switch(w){
   case 'wood':at(1.1,.36,(x,z,y)=>woodpile(b,[x,z,y],b.one('wl',.8,1.2),b.one('wh',.55,.95),i+1));break;
   case 'jars':at(.7,.34,(x,z,y)=>{put(b,x,0,z,y,()=>{});const c=Math.cos(y),s=Math.sin(y);for(let k=0;k<(b.near?3:0);k++){const u=-.26+.26*k;jar(b,[x+c*u,z-s*u,y],.1+.05*b.one('j'+i+k),.26+.2*b.one('jh'+i+k),k===1?'b.clay':'b.clay',k===0);}});break;
   case 'bigjar':at(.6,.5,(x,z,y)=>jar(b,[x,z,y],.25,.82,'b.clay',true));break;
   case 'basket':at(.6,.4,(x,z,y)=>basket(b,[x,z,y],.2,.26,b.pick('fill'+i,['b.straw','b.herb',undefined,'b.pale'])));break;
   case 'quern':at(.7,.4,(x,z,y)=>quern(b,[x,z,y]));break;
   case 'mortar':at(.5,.4,(x,z,y)=>mortar(b,[x,z,y]));break;
   case 'bench':at(1.1,.34,(x,z,y)=>bench(b,[x,z,y],1.05));break;
   case 'ledge':at(1.3,.36,(x,z,y)=>ledge(b,[x,z,y],1.3,ground==='arid'?'b.daub':'b.stone',.38,.36));break;
   case 'loom':at(1.3,.45,(x,z,y)=>loom(b,[x,z,y],1.15,1.7));break;
   case 'hide':at(1.1,.35,(x,z,y)=>hideFrame(b,[x,z,y],1.0,1.35));break;
   case 'fish':at(1.3,.2,(x,z,y)=>hangRack(b,[x,z,y],1.25,1.55,'fish',1,i));break;
   case 'meat':at(1.2,.2,(x,z,y)=>hangRack(b,[x,z,y],1.2,1.6,'meat',1,i));break;
   case 'yarn':at(1.2,.2,(x,z,y)=>hangRack(b,[x,z,y],1.15,1.55,'yarn',1,i));break;
   case 'herbs':at(1,.2,(x,z,y)=>hangRack(b,[x,z,y],.95,1.6,'herbs',1,i));break;
   case 'garden':at(1.1,.5,(x,z,y)=>herbs(b,[x,z,y],1.05,.42));break;
   case 'sack':at(.5,.4,(x,z,y)=>sack(b,[x,z,y],.19,.44));break;
   case 'stones':at(.7,.4,(x,z,y)=>stones(b,[x,z,y],5,.3,.12));break;
   case 'hay':co(.45,(x,z)=>hayRick(b,[x,z],.42,1.35));break;
   case 'hurdle':co(.5,(x,z)=>hurdle(b,[[x+Math.sign(x)*.45,z-Math.sign(z)*.9],[x+Math.sign(x)*.45,z+Math.sign(z)*.45],[x-Math.sign(x)*.7,z+Math.sign(z)*.45]],.9));break;
   case 'boat':at(1.9,.4,(x,z,y)=>{if(b.near)put(b,x,.16,z,y,m=>{const t=m('b.timber'),k=5;for(let j=0;j<k;j++){const f=(q:number)=>-.9+1.8*q/k,r=(q:number)=>.2*Math.sqrt(Math.max(.02,1-(Math.abs(f(q))/.92)**2.4));t.log([f(j),0,0],[f(j+1),0,0],r(j),r(j+1),7,{cap:false});}});});break;
   case 'saddle':at(1,.35,(x,z,y)=>{if(b.near)put(b,x,0,z,y,m=>{for(const u of [-.4,.4])m('b.timber').log([u,0,0],[u,.95,0],.04,.035,5);m('b.timber').log([-.5,.95,0],[.5,.95,0],.05,.05,5);m('b.hide').lathe(0,.72,0,[[.24,0],[.22,.22],[.08,.36]],7,{squash:.7});m('b.cloth').box(0,.5,0,.4,.24,.36,{taper:.8});});});break;
   case 'shield':at(.6,.12,(x,z,y)=>{if(b.near)put(b,x,1.15,z,y,m=>{m('b.paint').log([0,.25,0],[0,.25,.05],.27,.26,10);m('b.metal').lathe(0,.25,.05,[[.07,-.04],[.05,.02],[0,.04]],6);});});break;
   case 'ladder':at(.5,.3,(x,z,y)=>ladder(b,[x+Math.sin(y)*.3,0,z+Math.cos(y)*.3],[x-Math.sin(y)*.05,2.3,z-Math.cos(y)*.05]));break;
  }}));
}
