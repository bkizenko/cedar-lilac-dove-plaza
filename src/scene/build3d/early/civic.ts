/** Stores, wells, markets and lookouts of the first ages. */
import {BUILDINGS} from '../../../game/constants';
import type {CivId} from '../../civStyles';
import {wob,type Build,type P2} from '../shell';
import {gableEnd,outline,rect,round,softRect,wall} from '../walls';
import {earthRoof,gable,loft} from '../roofs';
import {awning,banner,basket,bench,hangRack,jar,ladder,put,sack,steps} from '../props';
import {cover,doorPiece,flat,pitched,stuff,type Site} from './plans';
import {MAKE,shelter} from './shelters';
import type {WorkCtx} from './works';

const eraOf=(c:WorkCtx)=>Math.min(3,Math.max(0,c.S.era));
// ------------------------------------------------------------------------------------------------ stores
type StoreKind='raised'|'bins'|'cones'|'cellar'|'long'|'silos'|'crib';
const STORES:Record<CivId,readonly [StoreKind,StoreKind,StoreKind,StoreKind]>={
 skoldar:['raised','raised','raised','raised'],brythen:['raised','raised','raised','raised'],aureline:['cones','silos','raised','long'],rusvolt:['raised','raised','raised','raised'],
 sandrill:['cellar','silos','long','long'],tigrane:['bins','bins','long','long'],nilemark:['bins','bins','bins','long'],sahelan:['cones','cones','cones','cones'],hanrei:['raised','raised','raised','long'],
 vedara:['cones','long','cones','long'],steppan:['cellar','cellar','cellar','cellar'],mekhari:['raised','raised','raised','raised'],quillan:['silos','silos','silos','silos'],kaaltun:['crib','crib','crib','crib'],
};
/** One storage yard is one to nine bays; each bay keeps its own building and door, the lanes between stay open. */
export function store(c:WorkCtx){
 const {b,S}=c,base=BUILDINGS.warehouse,nx=Math.min(3,Math.max(1,Math.ceil(S.w/base.w-1e-6))),nz=Math.min(3,Math.max(1,Math.ceil(S.d/base.d-1e-6))),mw=S.w/nx,md=S.d/nz;let e:{x:number;z:number;width:number}|undefined;
 for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){const x=-S.w/2+mw*(ix+.5),z=-S.d/2+md*(iz+.5);b.frame(x,z,0,()=>{bay(c,{...S,w:mw,d:md},ix+iz*3);});if(iz===nz-1&&ix===Math.floor(nx/2)&&b.entry)e={x:b.entry.x+x,z:b.entry.z+z,width:b.entry.width};}
 if(e)b.entry=e;
}
function bay(c:WorkCtx,S:Site,i:number){
 const {b}=c,kind=STORES[c.civ][eraOf(c)],k=MAKE[c.civ][eraOf(c)],f=b.pick('bay'+i,[-1,1]);b.entry={x:0,z:S.d/2,width:1.2};
 const goods=(z:number,n=3)=>b.step(.95,()=>{for(let j=0;j<n;j++){const x=f*(-S.w*.32+j*.42);if(j%2)jar(b,[x,z],.17,.5,'b.clay',true);else sack(b,[x,z],.2,.44);}});
 if(kind==='raised'||kind==='crib'){
  const crib=kind==='crib',lift=c.civ==='mekhari'?1.25:.85,w=S.w-1.5,d=S.d-2.3,h=crib?1.9:1.95,y=lift+.16,z0=-.35,saddle=c.civ==='mekhari',log=c.civ==='rusvolt';
  b.step(0,()=>{const n=b.n(3,3,2),st=c.people.ground!=='wet';for(let u=0;u<n;u++)for(let v=0;v<n;v++){const x=-w/2+.25+(w-.5)*u/(n-1),z=z0-d/2+.25+(d-.5)*v/(n-1);b.m(st?'b.stone':'b.timber').lathe(x,0,z,[[st?.2:.13,0],[st?.14:.11,lift-.1]],b.n(8,5,4));if(b.small)b.m(st?'b.stone':'b.timber').lathe(x,lift-.1,z,[[.12,0],[.33,.02],[.28,.1],[0,.11]],b.n(9,6));if(u%(n-1)===0&&v%(n-1)===0)b.ground.piers.push({x,z,r:.17});}});b.ground.raised=true;
  b.step(.12,()=>{b.m('b.timber').box(0,lift,z0,w+.24,.16,d+.24,{bottom:true});});
  const line=rect(w,d,0,z0),wm=log||c.civ==='skoldar'?'plank':crib?'pole':k.wall==='stone'||k.wall==='turf'||k.wall==='lime'?'daub':k.wall,dr={s:line.front(0),w:.85,y0:0,y1:1.6,deep:.2};
  b.step(.25,()=>{const face=wall(b,line,{...stuff(wm),y0:y,h,openings:[dr]});if(b.small)for(let e=0;e<4;e++){const L=line.s[e+1]-line.s[e],n=b.n(4,2);for(let q=0;q<n;q++){const s=line.s[e]+L*q/n+.01;if(Math.abs(s-dr.s)<.5)continue;b.m('b.timber').log(face(s,0,.02),face(s,h,.02),.06,.055,b.n(5,4),{cap:false});}if(b.near&&(crib||wm==='plank'))for(const v of [.5,1.2])if(e!==0||v>1.7)b.m('b.timber').log(face(line.s[e]+.01,v,.05),face(line.s[e+1]-.01,v,.05),.03,.03,4,{cap:false});}doorPiece(b,face,line,dr,{leaf:'plank',step:false});});
  const roof=k.roof==='reed'||k.roof==='hide'?'thatch':k.roof,rk=cover(roof,b),axis='x' as const,rise=d/2*(roof==='tile'?.6:saddle?1.35:1.0);
  b.step(.7,()=>{const g=gable(b,{...rk,axis,len:w,span:d,y:y+h,rise,eave:.5,verge:.38,cz:z0,ridge:rk.ridge,lift:saddle?.45:0,lean:saddle?.2:0,sag:rk.sharp?0:-.03,seed:i+3});for(const s of [-1,1])gableEnd(b,stuff(wm).mat,axis,s*(w/2-.01),y+h-.02,d/2,rise,s,{c:z0,prof:g.prof,hole:true});});
  b.step(.9,()=>{const zf=z0+d/2;b.m('b.plank').box(0,lift,zf+.4,1.5,.1,.7,{bottom:true});ladder(b,[0,0,zf+1.35],[0,y+.1,zf+.72],.55);if(b.near){for(let j=0;j<3;j++)jar(b,[f*(w*.3),z0-d*.2+j*.45],.16,.42);sack(b,[-f*w*.38,zf+.28,0,0]);}});b.entry={x:0,z:S.d/2,width:1};
 }else if(kind==='bins'||kind==='cones'){
  const cone=kind==='cones',n=S.w>6?4:3,r=Math.min(1.32,S.w/5);b.ground.round=true;
  const at:P2[]=n===4?[[-r*1.18,-r*1.05],[r*1.18,-r*1.05],[-r*1.18,r*1.0],[r*1.18,r*1.0]]:[[-r*1.1,-r],[r*1.1,-r],[0,r]];
  at.forEach(([x,z],j)=>{const R=r*b.one('bin'+i+j,.84,1),H=(cone?1.9:2.35)*b.one('binh'+i+j,.86,1.1),m=c.civ==='nilemark'?'b.lime':'b.daub';if(j===3&&b.yes('gone'+i,.25))return;
   b.step(.05+j*.12,()=>{b.ground.polys.push(round(R*.8,R*.8,8,x,z).pts.map(p=>({x:p[0],z:p[1]})));if(cone){if(b.small)for(let q=0;q<b.n(6,4);q++){const a=q/b.n(6,4)*6.283;b.m('b.stone').lathe(x+Math.cos(a)*R*.72,0,z+Math.sin(a)*R*.72,[[.2,0],[.17,.34]],5,{smooth:false});}b.m(m).lathe(x,b.small?.3:0,z,[[R*.72,0],[R,.5],[R*.98,H*.7],[R*.72,H]],b.n(13,8,6));if(b.near)b.m('b.trim').lathe(x,.3+H*.62,z,[[R*.99,0],[R*1.0,.05]],13);}
    else b.m(m).lathe(x,0,z,[[R,0],[R*.99,H*.35],[R*.84,H*.66],[R*.5,H*.9],[R*.14,H]],b.n(13,8,6));});
   if(cone)b.step(.7,()=>loft(b,{...cover('thatch',b),thick:.2,o:round(R*.74,R*.74,b.n(13,8,6),x,z),cx:x,cz:z,y:H+.28,rise:R*.95,eave:.42,sag:.04,rows:b.n(3,2,1),seed:j}));
   b.step(.85,()=>{if(b.small){const y=cone?H*.72:H*.62,k2=cone?.985:.87;b.m('recess').quad([x-.2,y,z+R*k2+.02],[x+.2,y,z+R*k2+.02],[x+.18,y+.36,z+R*(k2-(cone?.04:.12))+.03],[x-.18,y+.36,z+R*(k2-(cone?.04:.12))+.03],[0,.1,1],.8);if(!cone)b.m('recess').quad([x-.2,.12,z+R+.01],[x+.2,.12,z+R+.01],[x+.2,.42,z+R*.995+.01],[x-.2,.42,z+R*.995+.01],[0,0,1],.8);}});});
  b.step(.9,()=>{ladder(b,[-r*.05,0,r*1.55],[-r*.35,2.1,r*.55]);jar(b,[r*1.1,S.d/2-.55],.22,.62,'b.clay',true);basket(b,[r*.5,S.d/2-.45],.24,.26,'b.straw');});
 }else if(kind==='silos'){ // row of round stone or mud towers with caps
  const n=S.w>6?3:2,R=Math.min((S.w-.8)/n/2-.12,1.15),stone=c.civ==='quillan'||c.civ==='sandrill',mat=stone?'b.stone':'b.lime',thatch=c.civ==='quillan';b.ground.round=true;
  for(let j=0;j<n;j++){const x=(j-(n-1)/2)*(R*2+.22),z=-.35,H=b.one('sil'+i+j,2.2,2.6),l=round(R,R,b.n(13,8,6),x,z);b.step(.05+j*.1,()=>{b.ground.polys.push(l.pts.map(p=>({x:p[0],z:p[1]})));const dr={s:l.front(x),w:.55,y0:.5,y1:1.3,deep:.22};const face=wall(b,l,{mat,h:H,batter:.06,rough:.04,openings:[dr],seed:j+1,thick:.2});if(b.near)put(b,x,.5,face(dr.s,.5)[2]+.03,0,m=>m('b.plank').box(.05,.05,0,.5,.72,.05));});
   b.step(.7,()=>{if(thatch)loft(b,{...cover('thatch',b),thick:.2,o:round(R*.9,R*.9,b.n(13,8,6),x,z),cx:x,cz:z,y:H,rise:R*1.25,eave:.3,sag:.03,rows:b.n(3,2,1),seed:j});else b.m(stone?'b.daub':mat).lathe(x,H-.08,z,[[R*.94,0],[R*.7,.45],[R*.25,.72],[0,.76]],b.n(13,8,6));});}
  b.step(.9,()=>{steps(b,[f*S.w*.02,S.d*.32],.9,.42,.6);goods(S.d*.34);});
 }else if(kind==='cellar'){ // half sunk, turf or stone over it
  const w=S.w-1,d=S.d-2.1,z=-.55,arid=c.people.ground==='arid',mat=arid?'stone':'turf',l=softRect(w,d,.7,b.n(3,2,1),0,z);b.step(.05,()=>{b.ground.polys.push(l.pts.map(p=>({x:p[0],z:p[1]})));wall(b,l,{...stuff(mat),h:.85,batter:.28,under:.05,bands:[]});});
  b.step(.6,()=>{loft(b,{...cover(arid?'thatch':'turf',b),mat:arid?'b.daub':'b.turf',edge:arid?'b.daub':'b.turf',thick:.18,o:softRect(w-.45,d-.45,.6,b.n(3,2,1),0,z),cz:z,y:.84,rise:d*.36,ridgeHalf:w*.2,eave:.08,sag:-.12,rough:.05,seed:i+2});});
  b.step(.5,()=>{const zf=z+d/2;for(const s of [-1,1])b.m('b.stone').box(s*.85,0,zf+.3,.4,1.9,1.1,{taper:.86});b.m('b.timber').box(0,1.78,zf+.62,2,.2,.3,{bottom:true});b.m('b.stone').box(0,1.98,zf+.45,2,.22,.8);b.m('recess').quad([-.66,0,zf+.4],[.66,0,zf+.4],[.66,1.8,zf+.4],[-.66,1.8,zf+.4],[0,0,1],.8);if(b.small)b.m('b.door').quad([-.62,.03,zf+.52],[-.15,.03,zf+.95],[-.15,1.72,zf+.95],[-.62,1.72,zf+.52],[.3,0,1]);});goods(S.d*.36);
  if(c.civ==='steppan')b.step(.9,()=>hangRack(b,[S.w*.3,S.d*.36],1.3,1.6,'meat',1,i));
 }else{ // long store: thick walls, wide door, high vents
  const s2:Site={...S,w:S.w,d:S.d,hall:true,floors:1};
  if(k.kind==='flat'||c.civ==='vedara'&&eraOf(c)===1)flat(b,s2,{wall:c.civ==='vedara'?'brick':k.wall,lower:k.socle,soft:k.soft??0,h:2.9,parapet:.3,pilasters:4,winLook:'none',beams:true,door:{leaf:'double',frame:'timber'}});
  else pitched(b,s2,{wall:k.wall==='frame'?'frame':k.wall,socle:k.socle??false,roof:k.roof,pitch:k.pitch,h:2.8,windows:0,axis:'x',d:.95,door:{leaf:'double'},eave:.35,verge:.18});
  goods(S.d/2-.45,b.near?3:0);
 }
}
// ------------------------------------------------------------------------------------------------ water
export function well(c:WorkCtx){const {b,S}=c,e=eraOf(c),r=.72,arid=c.people.ground==='arid',block=e>=3&&['aureline','sandrill','tigrane','quillan','kaaltun','hanrei','nilemark'].includes(c.civ),mat=block?'b.block':arid?'b.daub':'b.stone';b.entry={x:0,z:S.d/2,width:1.2};b.ground.polys.push(round(r,r,10).pts.map(p=>({x:p[0],z:p[1]})));b.ground.round=true;
 b.step(.1,()=>{b.m(mat).lathe(0,0,0,[[r*1.08,0],[r*1.02,.72],[r*1.06,.78],[r*.8,.8],[r*.78,.3]],b.n(14,8,6),{smooth:!block||!b.near});b.m('water').lathe(0,.32,0,[[r*.79,0],[0,.004]],b.n(12,7,5));if(b.small)b.m('b.stone').lathe(0,0,0,[[r*1.75,0],[r*1.7,.07],[r*1.05,.08]],b.n(14,8));});
 b.step(.6,()=>{const sweep=arid||c.civ==='steppan'||c.civ==='rusvolt'&&e<3; // counterweighted sweep, or a windlass under a small roof
  if(sweep){const x=-S.w*.3;b.m('b.timber').log([x,0,-.45],[x+.05,2.35,-.45],.09,.075,b.n(6,4));if(b.small)b.m('b.timber').log([x-.55,1.45,-.5],[.05,3.25,-.05],.06,.035,b.n(5,4));else b.m('b.timber').log([x,2.3,-.45],[.05,3.2,-.05],.05,.04,4);if(b.small){b.m('b.daub').lathe(x-.55,1.18,-.5,[[.1,0],[.2,.16],[.12,.34]],b.n(7,5));if(b.near)b.m('b.pale').log([.05,3.2,-.05],[.05,.95,-.02],.012,.012,3,{cap:false});}}
  else{for(const s of [-1,1])b.m('b.timber').log([s*(r+.12),0,0],[s*(r+.08),2,0],.075,.065,b.n(6,4));if(b.small){b.m('b.timber').log([-(r+.3),1.35,0],[r+.3,1.35,0],.085,.085,b.n(7,4));b.m('b.pale').log([.1,1.3,.06],[.1,.92,.06],.014,.014,3,{cap:false});}
   const k=MAKE[c.civ][e],rk=cover(k.roof==='turf'?'plank':k.roof==='hide'||k.roof==='felt'?'bark':k.roof,b);b.step(.75,()=>gable(b,{...rk,thick:rk.thick*.5,axis:'x',len:1.75,span:.95,y:1.95,rise:.45,eave:.18,verge:.1,ridge:rk.sharp?rk.ridge:'none',seed:2,ribs:0,courses:0}));}
  if(b.near){b.m('b.timber').lathe(.42,.8,.45,[[.13,0],[.16,.24],[.12,.24],[.1,.05]],8);jar(b,[S.w*.32,.35],.17,.42);jar(b,[S.w*.3,-.1],.14,.34);b.m('b.stone').box(-S.w*.05,0,S.d*.34,1,.3,.42);b.m('water').quad([-S.w*.05-.38,.31,S.d*.34-.13],[-S.w*.05+.38,.31,S.d*.34-.13],[-S.w*.05+.38,.31,S.d*.34+.13],[-S.w*.05-.38,.31,S.d*.34+.13],[0,1,0]);}});}
export function cistern(c:WorkCtx){const {b,S}=c,e=eraOf(c),block=e>=2,mat=c.civ==='vedara'||c.civ==='tigrane'?'b.brick':block?'b.block':'b.stone',W=S.w-.5,D=S.d-.5,big=S.w>6;b.entry={x:0,z:S.d/2,width:1.4};b.ground.polys.push(rect(W,D).pts.map(p=>({x:p[0],z:p[1]})));
 // a tank walled round, a broad rim, a ledge to stand on and dip from
 b.step(.1,()=>{const H=.66,l=rect(W,D),t=big?.6:.42,m=b.m(mat),ring=(o:number,i:number,y:number,yi:number,tone:number)=>{for(const s of [-1,1]){m.quad([s*(W/2-o),y,-D/2+o],[s*(W/2-o),y,D/2-o],[s*(W/2-i),yi,D/2-i],[s*(W/2-i),yi,-D/2+i],yi<y-.01&&i-o<.05?[-s,0,0]:[0,1,0],tone);m.quad([-W/2+o,y,s*(D/2-o)],[W/2-o,y,s*(D/2-o)],[W/2-i,yi,s*(D/2-i)],[-W/2+i,yi,s*(D/2-i)],yi<y-.01&&i-o<.05?[0,0,-s]:[0,1,0],tone);}};
  wall(b,l,{mat,h:H,batter:.03,under:0});ring(.02,t,H,H,1.05);ring(t,t+.01,H,H-.2,.7);ring(t+.01,t+.4,H-.2,H-.2,.85);ring(t+.4,t+.41,H-.2,H-.36,.6);
  const i=t+.4;b.m('water').quad([-W/2+i,H-.33,-D/2+i],[W/2-i,H-.33,-D/2+i],[W/2-i,H-.33,D/2-i],[-W/2+i,H-.33,D/2-i],[0,1,0]);});
 b.step(.4,()=>{steps(b,[0,D/2+.0+.22],1.5,.6,.45,mat);});
 b.step(.8,()=>{if(big&&e>=2){const k=MAKE[c.civ][e];for(const s of [-1,1])for(const q of [-1,1])b.m('b.timber').log([s*(W/2-.22),.6,q*(D/2-.22)],[s*(W/2-.22),2.7,q*(D/2-.22)],.09,.08,b.n(6,4));if(k.kind!=='flat')loft(b,{...cover(k.roof==='hide'||k.roof==='felt'?'thatch':k.roof,b),o:rect(W-.3,D-.3),y:2.65,rise:W*.24,eave:.12,ridgeHalf:.4,seed:2});else{b.m('b.reed').box(0,2.7,0,W-.1,.1,D-.1,{bottom:true});}}jar(b,[W*.42,D/2-.2,0,.62],.16,.4);});}
// ------------------------------------------------------------------------------------------------ market
export function market(c:WorkCtx){const {b,S}=c,e=eraOf(c),k=MAKE[c.civ][e],flatRoof=k.kind==='flat';b.entry={x:0,z:S.d/2,width:2};
 // a covered back row and open stalls round a trodden square
 shelter(b,{...k,...(k.kind==='cone'?{kind:'gable' as const}:{})},{z:-S.d/2+1.25,w:S.w-.9,d:1.7,h:2.5,walls:e>=3?['back','left','right']:['back']});
 const goods=(x:number,z:number,yaw:number,i:number)=>put(b,x,0,z,yaw,m=>{if(b.far)return;m('b.plank').box(0,.62,0,1.45,.07,.75,{bottom:true});if(b.near){for(const s of [-1,1])m('b.timber').box(s*.6,0,0,.08,.62,.6);const M=['b.fruit','b.straw','b.pale','b.herb','b.clay','b.cloth'];for(let j=0;j<4;j++){const u=-.52+j*.35,q=M[(i*2+j)%6];if(q==='b.clay')m(q).lathe(u,.69,0,[[.07,0],[.12,.12],[.06,.24],[.08,.28]],7);else if(q==='b.cloth')for(let y=0;y<3;y++)m(y%2?'b.cloth2':q).box(u,.69+y*.07,0,.26,.07,.4);else{m('b.weave').lathe(u,.69,0,[[.13,0],[.16,.1]],8);m(q).lathe(u,.77,0,[[.15,0],[.1,.06],[0,.09]],7);}}}else m(i%2?'b.fruit':'b.straw').box(0,.69,0,1.2,.12,.5,{taper:.8});});
 b.step(.85,()=>{const spots:[number,number,number][]=[[-S.w/2+1.15,.35,Math.PI/2],[S.w/2-1.15,.35,-Math.PI/2],[-S.w/2+1.15,S.d/2-1.15,Math.PI/2],[S.w/2-1.15,S.d/2-1.15,-Math.PI/2]];spots.forEach(([x,z,yaw],i)=>{goods(x,z,yaw,i);const mat=flatRoof&&i%2?'b.reed':i%2?'b.cloth2':'b.cloth',w=1.75,d=1.35;if(b.small)for(const s of [-1,1])for(const q of [-1,1])b.m('b.timber').log([x+s*d/2,0,z+q*w/2],[x+s*d/2,s*Math.sign(x)<0?2.05:2.4,z+q*w/2],.045,.04,b.n(5,4));const lo=2.05,hi=2.42,a=Math.sign(x);const q=(u:number,v:number,h:number)=>[x-a*u,h,z+v] as [number,number,number];const m=b.m(mat);m.quad(q(d/2+.18,-w/2-.12,lo),q(d/2+.18,w/2+.12,lo),q(-d/2-.12,w/2+.12,hi),q(-d/2-.12,-w/2-.12,hi),[0,1,0]);m.quad(q(d/2+.18,-w/2-.12,lo-.04),q(d/2+.18,w/2+.12,lo-.04),q(-d/2-.12,w/2+.12,hi-.04),q(-d/2-.12,-w/2-.12,hi-.04),[0,-1,0],.5);if(b.near)for(let j=0;j<6;j++){const v0=-w/2-.12+(w+.24)*j/6,v1=v0+(w+.24)/6;m.tri(q(d/2+.18,v0,lo),q(d/2+.18,v1,lo),q(d/2+.2,(v0+v1)/2,lo-.17),[-a,0,0],[-a,0,0],[-a,0,0],[0,0],[.3,0],[.15,.2],.95);}});
  const z=-S.d/2+1.35;for(let i=0;i<3;i++)goods(-S.w*.28+i*S.w*.28,z+.1,0,i+4);jar(b,[-S.w*.42,z+.1],.24,.7,'b.clay',true);sack(b,[S.w*.4,z]);sack(b,[S.w*.4-.4,z+.12]);basket(b,[.3,.2],.26,.28,'b.fruit');basket(b,[-.35,-.1],.22,.24,'b.herb');if(c.mourning)return;banner(b,[S.w*.1,-.2],3.5,'b.cloth',.5,1.2);});}
// ------------------------------------------------------------------------------------------------ lookout
const TOWERS:Record<CivId,'timber'|'mud'|'stone'|'stilt'>={skoldar:'timber',brythen:'timber',aureline:'stone',rusvolt:'timber',sandrill:'stone',tigrane:'mud',nilemark:'mud',sahelan:'mud',hanrei:'timber',vedara:'mud',steppan:'timber',mekhari:'stilt',quillan:'stone',kaaltun:'stone'};
export function watchtower(c:WorkCtx){const {b,S}=c,e=eraOf(c),t=TOWERS[c.civ],H=e>=3?6.4:e>=2?5.8:5.2,W=Math.min(S.w,S.d)-1.0;b.entry={x:0,z:S.d/2,width:1};const k=MAKE[c.civ][e];
 const cap=(y:number,w:number,posts=true)=>{if(posts)b.step(.7,()=>{for(const s of [-1,1])for(const q of [-1,1])b.m('b.timber').log([s*(w/2-.1),y,q*(w/2-.1)],[s*(w/2-.1),y+2.1,q*(w/2-.1)],.07,.06,b.n(5,4));});b.step(.8,()=>{const roof=k.roof==='hide'||k.roof==='felt'||k.roof==='turf'?'bark':k.roof,rk=cover(roof,b);if(k.kind==='flat')b.m('b.reed').box(0,y+2.08,0,w+.4,.12,w+.4,{bottom:true});else loft(b,{...rk,thick:rk.thick*.7,o:rect(w-.1,w-.1),y:y+2.05,rise:w*(rk.sharp?.36:.5),eave:.35,ridgeHalf:.05,seed:3,curl:k.wall==='frame'?.14:0,ridge:'none'});});};
 const rail=(y:number,w:number,mat='b.weave')=>b.step(.75,()=>{for(let i=0;i<4;i++){const a=i*Math.PI/2,x=Math.sin(a)*w/2,z=Math.cos(a)*w/2,m=b.m(mat);const p=(s:number,h:number):[number,number,number]=>[x+Math.cos(a)*s*w/2,y+h,z-Math.sin(a)*s*w/2];m.quad(p(-1,0),p(1,0),p(1,.95),p(-1,.95),[Math.sin(a),0,Math.cos(a)]);m.quad(p(-1,0),p(1,0),p(1,.95),p(-1,.95),[-Math.sin(a),0,-Math.cos(a)],.6);}});
 if(t==='timber'||t==='stilt'){const y=H-1.6,top=W*.78;for(const s of [-1,1])for(const q of [-1,1])b.ground.piers.push({x:s*W/2,z:q*W/2,r:.14});
  b.step(.05,()=>{for(const s of [-1,1])for(const q of [-1,1])b.m('b.timber').log([s*W/2,0,q*W/2],[s*top/2,y,q*top/2],.15,.11,b.n(7,5,4));if(b.small)for(const v of [.33,.68])for(let i=0;i<4;i++){const a=i*Math.PI/2,w=W+(top-W)*v,x=Math.sin(a)*w/2,z=Math.cos(a)*w/2;b.m('b.timber').log([x-Math.cos(a)*(w/2+.12),y*v,z+Math.sin(a)*(w/2+.12)],[x+Math.cos(a)*(w/2+.12),y*v,z-Math.sin(a)*(w/2+.12)],.06,.06,b.n(5,4));const w2=W+(top-W)*(v-.33);b.m('b.timber').log([Math.sin(a)*w2/2-Math.cos(a)*w2/2,y*(v-.33)+.05,Math.cos(a)*w2/2+Math.sin(a)*w2/2],[x+Math.cos(a)*w/2,y*v,z-Math.sin(a)*w/2],.045,.045,4,{cap:false});}});
  b.step(.5,()=>{b.m('b.plank').box(0,y,0,top+.7,.12,top+.7,{bottom:true});});rail(y+.12,top+.55,c.civ==='rusvolt'||c.civ==='skoldar'?'b.plank':'b.weave');cap(y+.12,top+.5);b.step(.85,()=>ladder(b,[.0,0,W/2+.55],[.0,y+.3,top/2+.42],.5));}
 else{const mat=t==='mud'?(c.civ==='vedara'||c.civ==='tigrane'&&e>=3?'b.brick':c.civ==='nilemark'&&e>=1?'b.lime':'b.daub'):e>=3?'b.block':'b.stone',sq=t==='mud'||c.civ==='kaaltun'||e>=3,l=sq?softRect(W,W,t==='mud'?.22:.04,b.n(2,1,1)):round(W/2,W/2,b.n(14,9,6)),bat=t==='mud'?.075:.05,d={s:l.front(0),w:.85,y0:0,y1:1.95,deep:.4};b.ground.polys.push(l.pts.map(p=>({x:p[0],z:p[1]})));b.ground.round=!sq;const y=H-1.2,tw=W-2*bat*H;
  b.step(.05,()=>{const f=wall(b,l,{mat,h:H,batter:bat,rough:t==='mud'?.04:.02,thick:.34,parapet:1.1,openings:[d,...[.2,.45,.7,.95].map((u,i)=>({s:l.len*u+d.s,w:.26,y0:H*.45+(i%2)*.6,y1:H*.45+(i%2)*.6+.6,deep:.25}))],topAt:s=>{const v=(s/l.len*(sq?12:10))%1;return v<.5?0:-.42;},seed:3,under:.05,...(e>=2?{bands:[{to:H-1.35,mat},{to:H-1.2,mat:t==='mud'?'b.trim':mat,out:.07}]}:{})});doorPiece(b,f,l,d,{leaf:'plank',frame:t==='mud'?'timber':'stone'});});
  b.step(.6,()=>earthRoof(b,tw-.4,tw-.4,y,0,0,{beams:t==='mud'?'b.timber':undefined,beamY:y-.2,face:tw/2+.05}));if(e<3)cap(y,tw-.5);else b.step(.85,()=>banner(b,[tw*.2,0,0,y],2.6,'b.cloth',.55,1.2));}
}
void [awning,bench,outline,stuff];
