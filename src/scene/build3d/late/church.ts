/** The player's people are Eastern Orthodox: their temple is an Orthodox church in every age and in every land they settle, and their monastery is built round one.
 *  Planned after the cross-in-square churches of Byzantium (three apses, a high drum over the crossing, arched windows in banded walls) and, in cold lands, after the white churches of the
 *  north with their onion domes. Domes carry a cross of three bars. The altar lies at the back, the door in front. */
import type {LateContext} from './index';
import {MAT as M,type Made} from './homes';
type C=LateContext;
const COLD=new Set(['rusvolt','skoldar','brythen','steppan','tigrane']);
/** gold, or the blue, green or red of tiles: what the domes of one town wear */
export const DOMES=['#c79a34','#c79a34','#2f5c86','#3f7a5c','#9a4a34'] as const;
export const churchColours=(civ:string,index:number)=>({wall:COLD.has(civ)?'#ece6d8':['#e6d6b8','#d9c2a0','#ece2cf','#cfa98a'][index%4],band:COLD.has(civ)?'#d9d2c2':'#a8573f',dome:COLD.has(civ)?DOMES[index%DOMES.length]:['#a8573f','#c79a34','#7c8f86','#a8573f'][index%4],cross:'#d9ac3e'});
/** The cross: an upright, a short bar for the writing, the long bar, and the slanting one for the feet. */
function cross(c:C,x:number,y:number,z:number,h:number){const {k}=c,t=h*.1;k.cyl(M.accent,h*.22,h*.16,x,y-.04,z,1,8);k.box(M.accent,t,h,t,x,y,z,2);k.box(M.accent,h*.3,t,t,x,y+h*.8,z,1);k.box(M.accent,h*.62,t,t,x,y+h*.6,z,2);k.box(M.accent,h*.36,t,t,x,y+h*.28,z,1,[0,0,-.42]);}
/** A drum with its windows, a dome, a cross. */
function cupola(c:C,x:number,y:number,z:number,dia:number,h:number){
 const {k}=c,cold=COLD.has(c.civ),n=dia>1.7?8:6;k.cyl(M.wall,dia,h,x,y,z,2,14);for(let i=0;i<n;i++){const a=(i+.5)/n*Math.PI*2,r=dia/2;k.box(M.dark,dia*.15,h*.62,.05,x+Math.sin(a)*r,y+h*.2,z+Math.cos(a)*r,1,[0,a,0]);k.cyl(M.trim,.09,h*.9,x+Math.sin(a+Math.PI/n)*(r+.02),y,z+Math.cos(a+Math.PI/n)*(r+.02),1,6);}
 k.cyl(M.trim,dia*1.14,.14,x,y+h-.04,z,1,14);const top=y+h+.08;
 if(cold){const R=dia/2;k.lathe(M.roof,[[R*.86,0],[R*1.12,R*.36],[R*1.2,R*.74],[R*1.04,R*1.14],[R*.62,R*1.58],[R*.24,R*1.96],[R*.08,R*2.3],[0,R*2.36]],x,top,z,16);cross(c,x,top+R*2.28,z,dia*.62+.35);return top+R*2.3;}
 const e=k.dome(M.roof,dia*1.08,x,top,z,.78,2,0,16);cross(c,x,e-.05,z,dia*.55+.35);return e;
}
/** The church itself about (x,z), `w` wide and `d` deep with its apses and its porch. Gives where the front stands. */
export function churchBody(c:C,x:number,z:number,w:number,d:number,five:boolean,tall=1):number{
 const {k}=c,N=w*.86,D=d*.62,cz=z-d*.03,low=2.9*tall,high=4.5*tall,arm=N*.44,f=cz+D/2,b=cz-D/2;
 k.box(M.base,N+.7,.34,d*.97,x,0,z,2);
 // the square, and over it the arms of the cross under barrel roofs
 k.body(M.wall,N,low,D,x,.3,cz,{all:{k:'arched',bay:1.5}},1);k.box(M.trim,N+.24,.16,D+.24,x,.3+low,cz,1);k.shape('hip',M.roof,N+.2,.7,D+.2,x,.44+low,cz,2);
 for(const y of [1,1.75,2.5])k.box(M.upper,N+.05,.12,D+.05,x,y*tall,cz,1);
 k.body(M.wall,arm,high,D+.12,x,.3,cz,{f:{k:'arched',n:3},b:null,l:null,r:null},1);k.vault(M.roof,arm,D+.3,x,.3+high,cz,'z',.1,2,12);
 k.body(M.wall,N+.12,high,arm*.94,x,.3,cz,{l:{k:'arched',n:3},r:{k:'arched',n:3},f:null,b:null},1);k.vault(M.roof,N+.3,arm*.94,x,.3+high,cz,'x',.1,2,12);
 // the round gables at the ends of the arms, each with its window
 const gx=(N+.3)/2+.13,gz=(D+.3)/2+.13;for(const s of [-1,1]){k.cyl(M.wall,arm*.84,.14,x+s*gx+(s>0?.07:-.07)*-1+.07,.3+high,cz,2,14,arm*.84,[0,0,Math.PI/2]);for(const q of [-1,0,1])k.box(M.dark,.05,arm*(q?.24:.34),arm*.1,x+s*(gx+.1),.3+high-arm*.06,cz+q*arm*.17,1);}
 k.cyl(M.wall,arm*.84,.14,x,.3+high,cz+gz-.07,2,14,arm*.84,[Math.PI/2,0,0]);for(const q of [-1,0,1])k.box(M.dark,arm*.1,arm*(q?.24:.34),.05,x+q*arm*.17,.3+high-arm*.06,cz+gz+.1,1);
 // three apses
 for(const [q,r,h] of [[0,.42,high*.86],[-.31,.27,low*.94],[.31,.27,low*.94]] as const){const ax=x+q*N,R=N*r;k.cyl(M.wall,R,h,ax,.3,b,2,14);k.cyl(M.trim,R*1.08,.12,ax,.3+h,b,1,14);k.dome(M.roof,R*1.04,ax,.4+h,b,.55,2,0,12);for(const a of [-.6,0,.6])k.box(M.dark,.24,h*.36,.05,ax+Math.sin(a)*R/2,h*.42,b-Math.cos(a)*R/2,1,[0,a,0]);}
 // the crossing
 const drum=arm*1.12,y=.3+high+arm*.36;k.box(M.wall,drum*1.02,arm*.5,drum*1.02,x,.3+high,cz,2);cupola(c,x,y+arm*.12,cz,drum,1.5*tall);
 if(five)for(const sx of [-1,1])for(const sz of [-1,1])cupola(c,x+sx*N*.35,.5+low,cz+sz*D*.33,N*.2,1.25*tall);
 // the porch across the front, the door under its arch, the icon over it
 const p=d*.15,pz=f+p/2;k.body(M.wall,N*.94,low*.84,p,x,.3,pz,{f:{k:'openArch',n:3},l:{k:'arched',n:1},r:{k:'arched',n:1}},1);k.box(M.trim,N,.14,p+.16,x,.3+low*.84,pz,1);k.shape('hip',M.roof,N,.55,p+.2,x,.42+low*.84,pz,2);
 k.door(M.timber,M.trim,x,pz+p/2+.03,1.15,2);
 {const y=.3+low*.84+.52,z=pz+p/2+.12,disc=(m:string,r:number,dy:number,out:number)=>k.cyl(m as typeof M.wall,r,.05,x,y+dy,z+out,1,16,r,[Math.PI/2,0,0]);
  // the Mother of God, half length: a gold ground, a halo, the dark mantle, the face
  disc(M.trim,1.02,0,.01);disc(M.accent,.9,0,.035);disc(M.trim,.5,.1,.06);disc(M.accent,.44,.1,.075);disc(M.solar,.48,-.19,.085);disc(M.solar,.32,.09,.095);disc(M.trim,.18,.08,.12);}
 k.box(M.base,1.9,.18,.5,x,0,pz+p/2+.3,1);return pz+p/2;
}
function belfry(c:C,x:number,z:number,s:number,h:number){const {k}=c;k.body(M.wall,s,h,s,x,0,z,{all:{k:'slit',n:1}},2);k.box(M.trim,s*1.14,.14,s*1.14,x,h,z,1);for(const a of [-1,1])for(const b of [-1,1])k.box(M.wall,s*.22,1.5,s*.22,x+a*s*.37,h+.12,z+b*s*.37,2);k.lathe(M.accent,[[.36,0],[.27,.16],[.2,.46],[.08,.56],[0,.58]],x,h+.62,z,10,1);k.box(M.timber,s*.9,.09,.09,x,h+1.24,z,1);k.box(M.trim,s*1.14,.14,s*1.14,x,h+1.6,z,1);cupola(c,x,h+1.72,z,s*.72,.5);}
export function church(c:C):Made{
 const {k,w,d,age}=c,tower=age>=5,big=age>=5;k.box(M.concrete,w*.95,.07,d*.95,0,0,0,2);const x=tower?w*.08:0,f=churchBody(c,x,-d*.045,w*(tower?.72:.8),d*.86,big,age>=6?1.12:1);
 if(tower)belfry(c,-w*.375,d*.27,w*.17,age>=6?6.2:5.1);else{for(const s of [-1,1])k.box(M.timber,.12,2.2,.12,w*.4+s*.4,0,d*.34,1);k.box(M.timber,1.1,.12,.12,w*.4,2.15,d*.34,1);k.lathe(M.accent,[[.3,0],[.22,.14],[.16,.4],[0,.48]],w*.4,1.6,d*.34,9,1);}
 return{entry:{x,z:f+.35,width:1.4}};
}
/** A cloister about a garden with its church in the middle, cells along the wall. */
export function orthodoxMonastery(c:C):Made{
 const {k,w,d}=c,W=.18;k.box(M.concrete,w*.95,.06,d*.95,0,0,0,2);for(const s of [-1,1]){k.body(M.wall,w*W,2.5,d*.84,s*w*.38,0,0,{[s<0?'r':'l']:{k:'openArch',bay:1.2},[s<0?'l':'r']:{k:'arched',bay:1.6}},1);k.shape('hip',M.roof,w*W+.2,.7,d*.86,s*w*.38,2.5,0,2);}
 k.body(M.wall,w*.94,2.5,d*.13,0,0,-d*.39,{f:{k:'openArch',bay:1.2},b:{k:'arched',bay:1.6}},1);k.shape('hip',M.roof,w*.95,.6,d*.15,0,2.5,-d*.39,2);churchBody(c,0,-d*.05,w*.44,d*.5,false,.92);
 k.box(M.wall,w*.94,1.7,.24,0,0,d*.41,2);k.box(M.wall,w*.22,3.1,.7,0,0,d*.41,2);k.pane({k:'openArch',n:1},'f',1.5,2.4,0,.05,d*.41+.36,M.wall,2);cupola(c,0,3.1,d*.41,.8,.4);for(const s of [-1,1])k.tree(s*w*.24,d*.3,0,2.1);
 return{entry:{x:0,z:d*.45,width:1.4}};
}
