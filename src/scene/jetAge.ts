/** What flies after the propeller: a jet fighter, a flying wing, an armed helicopter and a drone with four fans. Built part by part after real craft of the kind, no marks of any army. Metres; +z is the front. Bodies keep their own colours, `…Paint` takes the colour of the people. */
import * as THREE from 'three';
import type {Kit,V} from './shipKit';
const SK='#a3adb3',SK2='#8b969d',SEAM='#6d777d',DARK='#24272a',WHITE='#ffffff',GLASS='#2b4650',GOLD='#b79a55',HOT='#5a4a44',OL='#59634c',OL2='#4a5340',BLACK='#414b52',BL2='#2a2f34',LT='#d5dadc',RED='#b0392b',CY='#7fd8e8';
type Pt=readonly [number,number];
/** a thin surface cut to an outline (x,z), thick at its root and sharp at the edge; both sides */
function blade(k:Kit,o:readonly Pt[],y0:number,y1:number,t0:number,t1:number,c:string){
 const x0=Math.min(...o.map(p=>p[0])),x1=Math.max(...o.map(p=>p[0])),cz=o.reduce((n,p)=>n+p[1],0)/o.length;
 for(const s of[-1,1]){const P:number[]=[],at=(p:Pt,up:number,inn=0):[number,number,number]=>{const q=(p[0]-x0)/(x1-x0||1),t=(t0+(t1-t0)*q)/2,z=p[1]+(cz-p[1])*inn;return[s*p[0],y0+(y1-y0)*q+up*t*(inn?1:.18),z];};
  const tri=(a:number[],b:number[],d:number[],f:boolean)=>P.push(...a,...(f?d:b),...(f?b:d));
  for(let i=0;i<o.length;i++){const a=o[i],b=o[(i+1)%o.length];for(const up of[1,-1]){const f=(up>0)===(s>0);tri(at(a,up),at(b,up),at(b,up,.22),f);tri(at(a,up),at(b,up,.22),at(a,up,.22),f);}tri(at(a,-1),at(b,-1),at(b,1),s>0);tri(at(a,-1),at(b,1),at(a,1),s>0);}
  const flat=THREE.ShapeUtils.triangulateShape(o.map(p=>{const q=at(p,1,.22);return new THREE.Vector2(p[0],q[2]);}),[]),turn=THREE.ShapeUtils.area(o.map(p=>new THREE.Vector2(p[0],p[1])))>0;
  for(const [a,b,c0] of flat)for(const up of[1,-1]){const A=o[a],B=o[b],C=o[c0],own=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1])>0;tri(at(A,up,.22),at(own===turn?B:C,up,.22),at(own===turn?C:B,up,.22),(up>0)===(s>0));}
  // whichever way the outline runs, faces look outward
  const g=new THREE.BufferGeometry();let area=0;for(let i=0;i<o.length;i++){const a=o[i],b=o[(i+1)%o.length];area+=a[0]*b[1]-b[0]*a[1];}if(area<0)for(let i=0;i<P.length;i+=9)for(let j=0;j<3;j++)[P[i+3+j],P[i+6+j]]=[P[i+6+j],P[i+3+j]];
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.computeVertexNormals();k.solid(g,c);}
}
/** a body through rings: [z, half width, half height, height of the middle], squarish by `sq` */
function hull(k:Kit,r:readonly (readonly [number,number,number,number])[],c:string,n=16,sq=.72){
 const at=(q:readonly number[],i:number):V=>{const a=i/n*Math.PI*2,x=Math.cos(a),y=Math.sin(a);return[Math.sign(x)*Math.pow(Math.abs(x),sq)*q[1],q[3]+Math.sign(y)*Math.pow(Math.abs(y),sq)*q[2],q[0]];};
 const P:number[]=[];for(let j=1;j<r.length;j++)for(let i=0;i<n;i++){const a=at(r[j-1],i),b=at(r[j-1],i+1),d=at(r[j],i+1),e=at(r[j],i);P.push(...a,...d,...b,...a,...e,...d);}
 for(const [q,front] of[[r[0],r[0][0]>r[r.length-1][0]],[r[r.length-1],r[0][0]<r[r.length-1][0]]] as const)for(let i=1;i<n-1;i++){const a=at(q,0),b=at(q,i),d=at(q,i+1);P.push(...(front?[...a,...b,...d]:[...a,...d,...b]));}
 // every face looks away from the line through the middle; the two ends look ahead and astern
 const walls=(r.length-1)*n*18,mid=(z:number)=>{for(let j=1;j<r.length;j++){const a=r[j-1],b=r[j];if((z-a[0])*(z-b[0])<=0)return a[3]+(b[3]-a[3])*((z-a[0])/((b[0]-a[0])||1));}return r[0][3];};
 for(let i=0;i<P.length;i+=9){const ux=P[i+3]-P[i],uy=P[i+4]-P[i+1],uz=P[i+5]-P[i+2],vx=P[i+6]-P[i],vy=P[i+7]-P[i+1],vz=P[i+8]-P[i+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,z=(P[i+2]+P[i+5]+P[i+8])/3,out=i<walls?nx*(P[i]+P[i+3]+P[i+6])/3+ny*((P[i+1]+P[i+4]+P[i+7])/3-mid(z)):nz*(z>(r[0][0]+r[r.length-1][0])/2?1:-1);if(out<0)for(let j=0;j<3;j++)[P[i+3+j],P[i+6+j]]=[P[i+6+j],P[i+3+j]];}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.computeVertexNormals();k.solid(g,c);
}
const glassDome=(k:Kit,w:number,h:number,l:number,y:number,z:number,c=GLASS,rx=0)=>{const g=new THREE.SphereGeometry(1,14,7,0,Math.PI*2,0,Math.PI/2);g.scale(w,h,l);if(rx)g.rotateX(rx);g.translate(0,y,z);k.solid(g,c);};
const rocket=(k:Kit,x:number,y:number,z:number,l:number,r:number,c=LT)=>{k.bar([x,y,z],[x,y,z+l],r,c,8);k.bar([x,y,z+l],[x,y,z+l+r*5],r,DARK,8,.008);k.bar([x,y,z+l*.86],[x,y,z+l*.9],r*1.08,'#c98f34',8);for(const q of[0,1]){k.box(q?r*5:.012,q?.012:r*5,l*.13,x,y,z+l*.09,SK2,{rz:Math.PI/4});k.box(q?r*4:.012,q?.012:r*4,l*.1,x,y,z+l*.68,SK2,{rz:Math.PI/4});}};
const WING:Pt[]=[[.72,1.35],[3.75,-1.15],[4.15,-1.5],[4.15,-2.05],[3.55,-2.35],[.72,-2.35]],TAIL:Pt[]=[[.62,-2.75],[2.05,-3.75],[2.15,-4.3],[1.6,-4.55],[.62,-4.2]];
export const jetBody={
 jet:(k:Kit)=>{
  hull(k,[[5.55,.03,.03,-.06],[5,.17,.15,-.04],[4.1,.36,.32,0],[3.1,.5,.47,.06],[2.2,.58,.52,.08],[.8,.78,.5,.06],[-1,.86,.48,.05],[-2.8,.84,.46,.05],[-4.1,.72,.42,.05]],SK);
  k.bar([0,-.06,5.5],[0,-.06,6.05],.018,DARK,6,.006);hull(k,[[5.56,.034,.034,-.06],[5,.176,.156,-.04],[4.72,.24,.215,-.025]],SEAM,12);
  // the glass over the pilot, the bow of it, the pilot under it
  glassDome(k,.36,.55,1.22,.44,2.75,GLASS,-.04);k.box(.7,.045,.05,0,.66,3.42,SK2,{rx:-.5});k.box(.045,.05,1.6,0,.985,2.55,SK2);k.box(.3,.3,.4,0,.5,1.62,SK2,{rx:.3});hull(k,[[1.75,.3,.34,.42],[.4,.34,.22,.46],[-1.6,.24,.08,.5]],SK,10);
  for(const s of[-1,1]){
   // intakes with their dark mouths, the body beside the engines
   k.taper(.52,2.7,.44,2.4,.74,s*.8,-.36,.9,SK);k.box(.42,.6,.06,s*.82,.0,2.24,DARK);k.box(.05,.78,.55,s*.545,0,2.2,SK2);k.box(.5,.05,.4,s*.82,.37,2.24,SK2,{rx:-.12});
   // jet pipes: rings of petals, the glow deep in
   k.bar([s*.42,.05,-3.7],[s*.42,.05,-4.35],.4,SK2,16,.42);k.bar([s*.42,.05,-4.35],[s*.42,.05,-4.95],.42,HOT,16,.33);for(let i=0;i<12;i++){const a=i/12*Math.PI*2;k.box(.05,.02,.6,s*.42+Math.cos(a)*.39,.05+Math.sin(a)*.39,-4.65,DARK,{rz:a+Math.PI/2});}k.bar([s*.42,.05,-4.955],[s*.42,.05,-4.97],.29,DARK,14);k.bar([s*.42,.05,-4.965],[s*.42,.05,-4.98],.17,'#d8743a',12);
   // rockets on rails: under the wing, and at its tip
   for(const x of[1.75,2.75]){k.box(.07,.17,1.1,s*x,-.1,-.75,SK2);rocket(k,s*x,-.27,-1.7,1.9,.075);}rocket(k,s*4.22,.02,-2.5,1.6,.06);
   // the gun's mouth, vents, panel lines, a light at the tip
   if(s>0){k.box(.02,.1,.5,.56,.36,2.1,DARK);k.bar([.55,.36,2.2],[.55,.36,2.6],.035,DARK,7);}for(let i=0;i<4;i++)k.box(.3,.012,.05,s*.42,.535-.01*i,-.9-i*.14,DARK);for(const z of[-2.2,-3.2])k.box(1.5,.012,.02,0,.52,z,SEAM);k.box(.012,.012,3,s*.3,.56,-1.6,SEAM);
   for(const [a,b] of[[.9,-2.2],[2.35,-2.2]] as const){k.box(1.25,.012,.03,s*(a+.6),.17-.02*(a>2?1:0),b+.35,SEAM);}k.box(.09,.05,.14,s*4.15,.06,-1.45,s>0?'#4fbf6a':RED);
   k.box(.03,.32,1.3,s*.55,-.55,-3.3,SK2,{rz:s*.35});}
  k.box(.5,.05,1.2,0,-.45,2.2,SEAM);k.bar([0,-.4,-.4],[0,-.58,.9],.12,LT,8,.1);k.bar([0,-.4,-.4],[0,-.5,-1.4],.12,LT,8,.05);},
 wingBomber:(k:Kit)=>{
  // one wing and nothing else, its trailing edge cut like teeth
  blade(k,[[0,4.3],[7.9,-1.9],[8.25,-2.45],[7.5,-2.95],[5.2,-1.35],[3.3,-2.95],[1.7,-1.75],[0,-3.15]],0,.12,1.15,.1,BLACK);
  hull(k,[[3.3,.12,.05,.5],[2.6,.75,.3,.6],[1.2,1.05,.5,.7],[-.6,.95,.42,.62],[-2.2,.4,.12,.45]],'#4d585f',14);for(let i=0;i<4;i++)k.box(.36,.22,.05,-.57+i*.38,.95,2.3-Math.abs(i-1.5)*.13,GLASS,{rx:-.72,ry:(i-1.5)*-.28});
  for(const s of[-1,1]){hull(k,[[1.7,.1,.05,.35],[1.3,.62,.26,.42],[0,.7,.28,.42],[-1.5,.45,.1,.3]].map(q=>[q[0],q[1],q[2],q[3]] as const),BL2,12);
   k.taper(1.35,2.9,.9,2.2,.5,s*1.95,.38,.1,'#4d585f',-.2);for(let i=0;i<5;i++)k.taper(.24,.3,.2,.05,.22,s*(1.47+i*.24),.42,1.42-(i%2)*.16,DARK,-.1);k.box(1,.05,.6,s*1.95,.5,-1.5,HOT);k.box(.8,.02,.3,s*1.95,.535,-1.6,DARK);
   for(const [x,z,l] of[[3.3,-.2,3.4],[5.4,-1,2]] as const)k.box(.02,.01,l,s*x,.5-.075*(x-3),z,'#50595f');k.box(1.6,.012,.02,s*4.4,.41,-1.35,'#4b535a',{ry:s*.35});k.box(.12,.05,.1,s*8.05,.13,-2.2,s>0?'#4fbf6a':RED);
   k.box(.75,.02,2.4,s*.55,-.56,.2,BL2);k.box(.03,.03,2.4,s*.95,-.57,.2,DARK);}
  k.box(.03,.03,2.4,0,-.57,.2,DARK);k.box(.34,.1,.3,0,-.42,2.9,GOLD);},
 helicopter:(k:Kit)=>{
  // two seats one behind the other, a long tail, guns under the chin and rockets on stub wings
  hull(k,[[3.05,.1,.08,-.28],[2.75,.3,.28,-.25],[2.1,.48,.5,-.12],[1.2,.6,.72,0],[-.2,.72,.85,.1],[-1.3,.64,.7,.18],[-2.2,.34,.36,.36],[-3,.23,.25,.45],[-6.1,.13,.16,.72]],OL,14);
  for(const [z,y,l] of[[1.95,.16,.62],[.95,.56,.68]] as const){k.taper(.78,l*1.75,.56,l*1.05,.55,0,y,z,GLASS,-.12);for(const s of[-1,1]){k.bar([s*.385,y+.02,z+l*.8],[s*.27,y+.54,z+l*.4],.022,OL2,5);k.bar([s*.385,y+.02,z-l*.8],[s*.27,y+.54,z-l*.62],.022,OL2,5);k.bar([s*.27,y+.55,z+l*.4],[s*.27,y+.55,z-l*.62],.024,OL2,5);}k.dome(.15,0,y+.2,z-.1,'#3c4433');}
  hull(k,[[.6,.12,.1,1.05],[.35,.42,.3,1.08],[-1.2,.46,.34,1.1],[-2.1,.2,.16,.95]],OL,12);
  k.cyl(.17,.1,.5,0,1.35,-.35,SK2,10);k.cyl(.24,.24,.12,0,1.78,-.35,DARK,12);for(let i=0;i<4;i++){const a=i*Math.PI/2;k.bar([Math.cos(a)*.1,1.84,-.35+Math.sin(a)*.1],[Math.cos(a)*.42,1.84,-.35+Math.sin(a)*.42],.05,SK2,7);k.bar([Math.cos(a+.3)*.2,1.45,-.35+Math.sin(a+.3)*.2],[Math.cos(a+.2)*.3,1.8,-.35+Math.sin(a+.2)*.3],.018,LT,5);}k.dome(.13,0,1.9,-.35,DARK);
  for(const s of[-1,1]){
   k.bar([s*.52,1.12,.35],[s*.52,1.12,-1.1],.24,OL2,12,.2);k.bar([s*.52,1.12,.36],[s*.52,1.12,.4],.2,DARK,12);k.bar([s*.52,1.12,-1.1],[s*.72,1.2,-1.55],.17,HOT,10,.15);k.bar([s*.72,1.2,-1.55],[s*.725,1.202,-1.57],.12,DARK,10);
   k.taper(.95,.75,.85,.55,.1,s*1.1,.05,-.35,OL,.0);for(const [x,t] of[[1.05,0],[1.5,1]] as const){k.box(.06,.16,.5,s*x,-.02,-.35,OL2);if(t){k.bar([s*x,-.25,-.95],[s*x,-.25,.25],.19,OL2,12);k.bar([s*x,-.25,.25],[s*x,-.25,.27],.17,DARK,12);for(let i=0;i<7;i++){const a=i*1.047,r=i?.105:0;k.bar([s*x+Math.cos(a)*r,-.25+Math.sin(a)*r,.26],[s*x+Math.cos(a)*r,-.25+Math.sin(a)*r,.31],.036,RED,6);}}else for(const [a,b] of[[-.1,-.12],[.1,-.12],[-.1,-.3],[.1,-.3]] as const)rocket(k,s*x+a,b-.06,-.95,1.05,.045,'#c9cbbd');}
   // wheels on their struts, steps, a door line, a mirror
   k.bar([s*.5,-.4,.75],[s*.85,-1.1,.65],.055,OL2,7);k.bar([s*.5,-.1,.2],[s*.85,-1.05,.62],.04,SK2,7);k.bar([s*.78,-1.18,.65],[s*.96,-1.18,.65],.24,DARK,14);k.bar([s*.775,-1.18,.65],[s*.965,-1.18,.65],.11,SK2,10);
   k.box(.012,.9,.02,s*.725,.0,-.55,OL2);k.box(.012,.02,.8,s*.72,.4,-.15,OL2);for(let i=0;i<4;i++)k.box(.03,.04,.26,s*.665,.35-.12*i,-1.1,DARK);k.box(1.1,.05,.42,s*.62,.72,-5.45,OL);k.box(.05,.34,.4,s*1.16,.78,-5.45,OL2);}
  k.bar([0,.55,-6.1],[0,-.2,-6.2],.045,SK2,6);k.bar([-.05,-.28,-6.22],[.05,-.28,-6.22],.15,DARK,12);
  k.cyl(.17,.2,.2,0,-.82,2.05,DARK,12);k.box(.16,.16,.5,0,-.86,2.15,SK2);k.bar([0,-.88,2.3],[0,-.9,3.35],.035,DARK,8);k.bar([0,-.9,3.3],[0,-.9,3.45],.05,DARK,8);k.dome(.2,0,-.12,2.92,DARK);k.cyl(.17,.17,.24,0,-.42,2.86,SK2,12);k.box(.1,.1,.03,.06,-.3,3.04,CY);
  k.bar([.13,1,-5.95],[.3,1,-5.95],.06,DARK,8);k.bar([0,.75,-3.4],[0,1.4,-3.5],.012,DARK,4);},
 drone:(k:Kit)=>{
  hull(k,[[.62,.09,.05,.02],[.48,.2,.12,.03],[.05,.25,.15,.04],[-.42,.2,.12,.05],[-.58,.09,.05,.05]],BLACK,12);k.box(.26,.09,.4,0,.2,-.08,SK2);for(let i=0;i<4;i++)k.box(.2,.012,.03,0,.25,-.22+i*.09,DARK);
  for(const s of[-1,1])for(const z of[-1,1]){k.bar([s*.16,.06,z*.22],[s*.82,.12,z*.72],.036,SK2,7);k.cyl(.085,.085,.16,s*.82,.06,z*.72,DARK,12);k.cyl(.05,.05,.03,s*.82,.22,z*.72,GOLD,10);{const g=new THREE.TorusGeometry(.4,.02,5,20);g.rotateX(Math.PI/2);g.translate(s*.82,.2,z*.72);k.solid(g,SEAM);}k.bar([s*.42,.2,z*.72],[s*1.22,.2,z*.72],.01,SEAM,4);k.box(.05,.03,.05,s*.82,.045,z*.72,z>0?'#4fbf6a':RED);
   k.bar([s*.2,-.08,z*.2],[s*.32,-.4,z*.24],.018,SK2,5);if(z>0)k.bar([s*.32,-.4,-.42],[s*.32,-.4,.42],.022,DARK,6);}
  k.dome(.13,0,-.13,.4,DARK);{const g=new THREE.SphereGeometry(.12,12,8);g.translate(0,-.12,.42);k.solid(g,DARK);}k.bar([0,-.12,.5],[0,-.12,.56],.055,CY,10);k.box(.09,.09,.5,0,-.2,.05,SK2);k.bar([0,-.2,.28],[0,-.2,.95],.022,DARK,7);k.bar([0,-.2,.88],[0,-.2,.99],.034,CY,8);k.bar([-.08,.2,-.4],[-.1,.52,-.46],.007,DARK,3);k.bar([.08,.2,-.4],[.1,.52,-.46],.007,DARK,3);},
};
export const jetPaint={
 jet:(k:Kit)=>{blade(k,WING,.08,-.02,.17,.05,WHITE);blade(k,TAIL,.05,.0,.11,.04,WHITE);
  for(const s of[-1,1]){const P:Pt[]=[[.0,-1.95],[1.75,-3.55],[1.85,-4.15],[0,-4.1]],g=new THREE.BufferGeometry(),v:number[]=[];const at=(p:Pt,o:number):V=>[s*(.72+p[0]*.36+o),.4+p[0],p[1]];for(const o of[-.035,.035])for(let i=1;i<P.length-1;i++){const t=[at(P[0],o),at(P[i],o),at(P[i+1],o)];if((o>0)===(s>0))t.reverse();for(const q of t)v.push(...q);}for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],q=[at(a,-.035),at(b,-.035),at(b,.035),at(a,.035)];for(const t of[[0,1,2],[0,2,3],[2,1,0],[3,2,0]])for(const j of t)v.push(...q[j]);}g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();k.solid(g,WHITE);}
  k.box(.5,.02,.5,0,.5,4.05,WHITE,{rx:.32});},
 wingBomber:(k:Kit)=>{for(const s of[-1,1]){k.box(.5,.03,2,s*6.05,.29,-1.05,WHITE,{ry:s*.02});k.box(.14,.03,1.7,s*6.6,.26,-1.4,WHITE);k.box(.3,.03,1.1,s*.35,1.17,.35,WHITE);}},
 helicopter:(k:Kit)=>{k.taper(.1,.95,.07,.55,1.35,0,.72,-5.85,WHITE,-.45);for(const s of[-1,1]){k.box(.02,.34,.5,s*.325,.4,-2.35,WHITE,{ry:s*-.2});k.box(.03,.09,.62,s*1.58,.1,-.35,WHITE);k.box(.02,.5,.42,s*.705,.02,-.98,WHITE,{ry:s*-.08});}},
 drone:(k:Kit)=>{k.box(.34,.05,.3,0,.17,.28,WHITE,{rx:.25});for(const s of[-1,1]){k.box(.03,.09,.6,s*.245,.05,-.02,WHITE);k.box(.12,.02,.08,s*.52,.12,.46,WHITE);}},
};
/** Rotors lying flat: where, how wide, and one that stands on edge at the tail. */
export const ROTORS:Readonly<Record<string,readonly (readonly [number,number,number,number,number?])[]>>={helicopter:[[0,1.86,-.35,4.3],[.24,1,-5.95,.75,1]],drone:[[-.82,.24,-.72,.38],[.82,.24,-.72,.38],[-.82,.24,.72,.38],[.82,.24,.72,.38]]};
