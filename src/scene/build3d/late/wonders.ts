/** The wonders of the later ages, each a thing you can name from across the valley: a dam that holds water, a lock that lifts a boat, a tower of
 *  iron. One plan for each, built in the manner of the people who raise it. Drawn at true size on a plot of 32 m; the same building stages as
 *  every other later building. A wonder whose look the player has designed keeps the older kit (wonderKit.ts). */
import {fitToFootprint,hashSeed,partTriangles,seededRandom,type BuildingSpec,type Part} from '../../buildingParts';
import type {CivSkin} from '../../civSkin';
import type {CivId} from '../../civStyles';
import type {LateContext} from './index';
import {Kit,thin} from './kit';
import {MAT as M,roofOn} from './homes';
import {block,hallRoof,portico,steps,tower} from './landmark';
import {lateMaterials} from './materials';
import {LATE_STYLES,lookOfAge} from './styles';
import {settle,underWork} from './work';
type C=LateContext;
const DOMED=new Set<CivId>(['vedara','nilemark','tigrane','steppan','sandrill']),TIERED=new Set<CivId>(['hanrei','mekhari','kaaltun','sahelan']);
const water='water' as const,fire='fire' as const;
function cathedral(c:C){const {k}=c;
 if(DOMED.has(c.civ)){k.box(M.base,30,.7,29,0,0,0,2);k.body(M.wall,24,7,15,0,.7,-5,{f:{k:'pointedArch',n:7},all:{k:c.s.win,bay:2.6}},2);k.box(M.trim,24.5,.5,15.5,0,7.5,-5);
  k.body(M.wall,9,10.4,1.8,0,.7,3.1,{f:null},1);k.pane({k:'pointedArch',n:1},'f',7,8.6,0,.9,4.02,M.accent,2);k.box(M.trim,9.3,.4,2,0,11,3.1);
  k.cyl(M.wall,12.6,2.8,0,8,-5,2,14);k.cyl(M.trim,13,.35,0,10.6,-5,1,14);const e=k.dome(M.roof,13,0,10.9,-5,1.05,2,c.civ==='steppan'?.1:.3,16);k.cyl(M.accent,.3,2.4,0,e-.2,-5,1,6,.06);
  for(const s of [-1,1]){k.dome(M.roof,5.4,s*8.6,8,-5,1,2,.3,10);tower(c,s*13,3.2,3,15);tower(c,s*13,-12.6,2.4,11);k.body(M.wall,1.6,3.6,9,s*13.6,.7,8.6,{sides:{k:'pointedArch',n:4}},1);}
  for(const s of [-1,1])k.body(M.wall,9.5,3.6,1.4,s*9.4,.7,13.2,{f:{k:'pointedArch',n:4}},1);k.cyl(M.base,3.4,.7,0,.7,8.6,2,8,3.6);k.cyl(water,2.9,.04,0,1.38,8.6,1,8);return 14;}
 if(TIERED.has(c.civ)){let w=30,y=0;for(let i=0;i<3;i++){k.box(i?M.wall:M.base,w,1.3,w*.94,0,y,-.6,2,undefined,[.965,.965]);k.box(M.trim,w*.97,.16,w*.91,0,y+1.22,-.6,1);y+=1.3;w-=4.6;}
  tower(c,0,-2.5,9.4,c.civ==='sahelan'?13:15,{y});for(const a of [-1,1])for(const b of [-1,1])tower(c,a*8.2,-.6+b*7.4,3.1,6,{y});for(const s of [-1,1])tower(c,s*12.6,12,2.2,4,{y:1.3});
  k.shape('wedge',M.trim,5,y,6.4,0,0,11.6,2);for(let i=0;i<8;i++)k.box(M.base,4.4,.1,.3,0,y*(i+.5)/8,14.6-6.2*(i+.5)/8,0);for(const s of [-1,1])k.shape('wedge',M.accent,.5,y+.4,6.6,s*2.7,0,11.5,1);return 13;}
 // a long nave between leaning buttresses, a crossing, two towers to the west
 const steep=c.civ==='aureline'||c.civ==='quillan'?.55:.95,z0=-2.4,L=23;k.box(M.base,22,.5,29,0,0,-.6,2);
 k.body(M.wall,8.4,11,L,0,.4,z0,{sides:{k:'pointed',bay:2.7},b:{k:'pointed',n:2}},1);k.gable(M.roof,M.wall,8.4,L,0,11.4,z0,'z',4.2*steep+1,.3,2,.2,0);
 k.body(M.wall,19,10.4,6.4,0,.4,z0-4,{f:null,b:null,sides:{k:'pointed',n:1}},1);k.gable(M.roof,M.wall,19,6.4,0,10.8,z0-4,'x',3.2*steep+1,.3,2,.2,0);
 for(const s of [-1,1]){k.body(M.wall,4,5.4,L-1,s*6.1,.4,z0+.3,{sides:{k:'pointed',bay:2.7}},1);k.shape('wedge',M.roof,L-.6,1.9,4.3,s*6.15,5.8,z0+.3,2,[0,s*Math.PI/2,0]);
  for(let i=0;i<6;i++){const z=z0-L/2+4+i*3.3;if(Math.abs(z-(z0-4))<3.4)continue;k.box(M.trim,1,7.6,.7,s*8.6,.4,z,1,undefined,[.7,1]);k.beam(M.trim,[s*8.5,7.6,z],[s*4.2,10.2,z],.42,1);k.shape('pyramid',M.trim,.8,1.4,.8,s*8.6,7.9,z,1);}}
 const zt=z0+L/2+1.2;for(const s of [-1,1])tower(c,s*4.9,zt,4.4,14.5);k.body(M.wall,5.6,12.4,3.4,0,.4,zt,{f:null},1);k.gable(M.roof,M.wall,5.6,3.4,0,12.8,zt,'z',2.6,.2);
 k.cyl(M.trim,4,.24,0,7.4,zt+1.62,2,14,4,[Math.PI/2,0,0]);k.cyl(M.solar,3.3,.28,0,7.75,zt+1.63,1,14,3.3,[Math.PI/2,0,0]);for(let i=0;i<4;i++){const a=i*Math.PI/4;k.box(M.trim,3.3,.14,.1,0,9.33,zt+1.95,0,[0,0,a]);}
 k.box(M.trim,3.6,4.6,.5,0,.4,zt+1.7,2);k.door(M.timber,M.trim,0,zt+1.96,2.2,3.8,false,.4);for(const s of [-1,1])k.door(M.timber,M.trim,s*4.9,zt+2.22,1.4,2.8,false,.4);
 if(c.civ!=='rusvolt')k.shape('pyramid',M.sheet,2.6,9,2.6,0,14.4,z0-4,2);else for(const [x,z] of [[0,0],[-3.6,3],[3.6,3],[-3.6,-3],[3.6,-3]] as const)tower(c,x,z0-4+z,x?1.7:2.8,x?2.4:4,{y:11.6});steps(c,12,zt+2.5,4);return zt+3;}
function greatBridge(c:C){const {k}=c,H=6.2,W=7.4,n=3,span=9.4;// water between stone quays, arches that stand clear
 k.box(M.base,31,.5,31,0,0,0,2);k.box(water,27,.06,31,0,.5,0,2);for(const s of [-1,1]){k.box(M.base,2.6,1.5,31,s*14.6,0,0,2);k.box(M.wall,3,H,W+1.4,s*14.3,0,0,2);}
 for(let i=0;i<=n;i++){const x=-span*n/2+i*span;if(i&&i<n){k.box(M.wall,1.9,H,W,x,.3,0,2);for(const s of [-1,1])k.shape('pyramid',M.base,1.9,3.8,1.9,x,.3,s*(W/2+.1),2,[0,Math.PI/4,0]);}
  if(i<n)for(let j=0;j<8;j++){const t=(j+.5)/8,u=t*2-1,y=1.5+(H-2.3)*Math.sqrt(1-u*u*.94);k.box(j%2?M.wall:M.trim,(span-1.5)/8+.03,H-y,W,x+.75+(span-1.5)*t,y,0,2);}}
 k.box(M.trim,31,.5,W+.5,0,H-.1,0,2);for(const s of [-1,1])k.box(M.wall,31,.9,.35,0,H+.4,s*(W/2+.05),1);
 for(const s of [-1,1]){tower(c,s*12.6,-1.9,3,5,{y:H+.4});if(!DOMED.has(c.civ))tower(c,s*12.6,1.9,3,5,{y:H+.4});}
 const homes=[[-8,-2.4],[-4.4,-2.4],[4.4,-2.4],[8,-2.4],[-6.2,2.4],[6.2,2.4]] as const;homes.forEach(([x,z],i)=>block(c,3.2,2.5,x,z,{y:H+.4,floors:2+(i%2),gh:2.5,fh:2.2,mat:i%2?M.upper:M.wall}));
 tower(c,0,-1.7,2.8,6,{y:H+.4});for(const s of [-1,1])k.box(M.board,2,.5,5,s*4.6,.52,11,1,undefined,[.8,.9]);k.box(M.cloth,1.4,2.2,.08,4.6,2,11,1);k.box(M.timber,.12,3.6,.12,4.6,1,11,1);return 5;}
function guildHall(c:C){const {k}=c;k.box(M.base,30,.4,29,0,0,0,2);
 const t=block(c,17,10,0,-6.5,{floors:3,gh:4.4,fh:3.4,ground:{k:'openArch',n:6},win:{k:c.s.win,bay:1.9}});tower(c,0,-2.6,4.2,16,{clock:true});portico(c,11,0,-1.5,4.2,2.6,6,false);
 for(const s of [-1,1]){block(c,5.6,8.4,s*11.8,-6.9,{floors:s>0?4:3,gh:3.2,fh:2.8,mat:M.upper});block(c,5.4,7,s*12,3,{floors:s>0?2:3,gh:3.1,fh:2.7,mat:s>0?M.wall:M.upper});}
 for(let i=0;i<6;i++){const x=-7.5+i*3;if(Math.abs(x)<2)continue;k.box(i%2?M.accent:M.cloth,1,2.6,.08,x,6.2,-1.42,1);}
 for(let i=0;i<4;i++){const x=-8+i*5.3,z=10.4+(i%2)*1.6;k.box(M.board,2.6,.9,1.2,x,.4,z,1);k.awning(i%2?M.accent:M.cloth,2.9,x,2.2,z-.7,1.6);for(const q of [-1,1])k.post(M.timber,x+q*1.3,z+.7,.4,1.9,.1);}k.lathe(M.trim,[[1.5,0],[1.5,.6],[.4,.8],[.35,2.6],[.8,2.9],[0,3.2]],0,.4,5.4,8,2);void t;return 2;}
function university(c:C){const {k}=c;k.box(M.base,31,.35,31,0,0,0,2);k.box(M.leaf2,15.4,.08,14,0,.36,.6,2);for(const a of [0,1])k.box(M.trim,a?1.4:15.4,.1,a?14:1.4,0,.38,.6,1);
 for(const s of [-1,1])block(c,6,17,s*11.8,.6,{floors:3,gh:3.4,fh:2.9,sides:{k:c.s.win,bay:1.9},ground:{k:'arched',bay:1.7}});for(const s of [-1,1])block(c,9.6,5.4,s*8.4,12.4,{floors:2,gh:3.4,fh:2.9});
 tower(c,0,12.6,5,11,{clock:true});k.pane({k:'openArch',n:1},'f',3.4,4.6,0,.4,15.16,M.trim,2);
 // the library: a round reading room under a great dome or roof
 block(c,20,7,0,-11.4,{floors:3,gh:3.6,fh:3});k.cyl(M.wall,10.4,11.4,0,.3,-9.6,2,12);k.cyl(M.trim,11,.4,0,11.5,-9.6,2,12);for(let i=0;i<8;i++){const a=i/7*Math.PI,x=Math.cos(a)*5.3,z=-9.6+Math.sin(a)*5.3;k.cyl(M.trim,.5,6.4,x,3.6,z,1,6,.42);}
 const pagoda=c.civ==='hanrei'||c.civ==='mekhari'||c.civ==='skoldar'||c.civ==='kaaltun';if(pagoda){k.shape('cone',M.roof,13,3.6,13,0,11.8,-9.6,2,undefined,12);k.shape('cone',M.roof,6.4,3,6.4,0,14,-9.6,2,undefined,12);k.cyl(M.accent,.5,1.6,0,16.6,-9.6,1,6,.06);}else{const e=k.dome(M.roof,10.8,0,11.8,-9.6,.95,2,.08,16);k.cyl(M.trim,1.6,1.7,0,e-.3,-9.6,2,8);k.dome(M.accent,1.8,0,e+1.4,-9.6,1.2,1,.2,8);}
 for(const [x,z] of [[-5,4.6],[5,4.6],[-5,-3],[5,-3]] as const)k.tree(x,z,.4,4.4,2);k.box(M.trim,1.4,1.4,1.4,0,.4,.6,1);k.cyl(M.copper,.7,2.2,0,1.8,.6,1,7,.4);return 15.2;}
function canalLocks(c:C){const {k}=c,lev=[5.4,3.6,1.8],W=7;// three basins, each a step lower; gates hold the water back
 k.box(M.leaf2,31,.3,31,0,0,0,2);
 lev.forEach((h,i)=>{const x=-10.2+i*10.2;for(const s of [-1,1]){k.box(M.wall,10.3,h+.8,1.5,x,0,s*(W/2+.75),2);k.box(M.trim,10.3,.22,1.8,x,h+.75,s*(W/2+.8),1);k.box(M.leaf2,10.3,h+.5,6.2,x,0,s*(W/2+4.4),2,[0,0,0],[1,.62]);}k.box(water,10.3,h,W,x,0,0,2);
  const gx=x+5.0;for(const s of [-1,1]){k.box(M.timber,.4,h+1,W/2+.4,gx-.55,.05,s*(W/4),2,[0,s*.26,0]);k.box(M.trim,.5,.2,W/2+.4,gx-.55,h+1.02,s*(W/4),1,[0,s*.26,0]);k.box(M.timber,.42,.42,5.4,gx-.2,h+1.2,s*(W/2+1.9),1,[0,s*.12,0]);}
  if(i<2)for(const q of [-1,1])k.box(M.pale,.22,1.7,.9,gx+.1,lev[i+1]-.05,q*1.7,1);});
 k.box(M.wall,.8,1,W+3,15.2,0,0,1);
 const bx=0,by=lev[1];k.box(M.timber,7.4,1.1,3,bx-.6,by-.35,0,2,undefined,[1.06,1.1]);k.box(M.accent,7.7,.25,3.3,bx-.6,by+.6,0,1);k.box(M.board,3.4,1.3,2.2,bx-1.8,by+.8,0,2);k.box(M.roof,3.7,.16,2.5,bx-1.8,by+2.1,0,1);for(let i=0;i<3;i++)k.box(i%2?M.soil:M.brick,.9,.8,1.8,bx+.9+i*.95,by+.8,0,1);
 k.box(M.board,1.6,.25,W+3.4,-5.2,lev[0]+1.9,0,1);for(const s of [-1,1])k.box(M.timber,.08,.9,W+3.4,-5.2+s*.75,lev[0]+2.1,0,1);
 block(c,6.4,4.6,-9.6,12.6,{floors:2,gh:2.8});tower(c,9.8,-12.6,3,8);block(c,5,4,10.4,12.8,{floors:1});for(const [x,z] of [[-2,13],[3,-13],[-12,-13],[-5,-12.6]] as const)k.tree(x,z,.3,3.8,2);return 14;}
function starFort(c:C){const {k}=c,R=10.6;// low, thick, angled: earth behind stone, a wet ditch all round
 k.box(M.leaf2,31.4,.25,31.4,0,0,0,2);k.box(water,29.6,.06,29.6,0,.25,0,2);k.box(M.leaf2,24.6,.36,24.6,0,0,0,2);
 for(const a of [-1,1])for(const b of [-1,1]){const x=a*R,z=b*R;k.box(M.wall,7.6,4.2,7.6,x*.98,.2,z*.98,2,[0,Math.PI/4,0],[.86,.86]);k.box(M.trim,6.7,.3,6.7,x*.98,4.3,z*.98,1,[0,Math.PI/4,0]);k.box(M.leaf2,5.6,.12,5.6,x*.98,4.6,z*.98,2,[0,Math.PI/4,0]);
  k.cyl(M.trim,1.1,1.7,a*12.3,4.3,b*12.3,1,7);k.dome(M.roof,1.4,a*12.3,6,b*12.3,1,1,.3,7);for(const [dx,dz,r] of [[a*1.6,-b*.8,a*Math.PI/2],[-a*.8,b*1.6,b>0?0:Math.PI]] as const){k.cyl(M.metal,.5,2,x+dx,5,z+dz,1,7,.36,[Math.PI/2,r,0]);k.box(M.timber,.8,.5,.9,x+dx,4.7,z+dz,1,[0,r,0]);}}
 for(const s of [-1,1]){k.box(M.wall,14,3.9,3,0,.2,s*9.4,2,undefined,[1,.7]);k.box(M.wall,3,3.9,14,s*9.4,.2,0,2,undefined,[.7,1]);k.box(M.leaf2,13,.12,2,0,4.08,s*9.4,2);k.box(M.leaf2,2,.12,13,s*9.4,4.08,0,2);}
 k.box(M.wall,5,5.6,3.8,0,.2,9.5,2);k.pane({k:'openArch',n:1},'f',3,4,0,.3,11.42,M.trim,2);k.gable(M.roof,M.wall,5,3.8,0,5.8,9.5,'x',1.5,.2);k.box(M.board,3,.3,6.4,0,.55,13,2);for(const s of [-1,1])k.box(M.timber,.12,.9,6.4,s*1.4,.8,13,1);
 block(c,9,3.6,-2,-5.2,{floors:2,gh:2.8});block(c,3.6,7,-5.4,1.2,{floors:2,gh:2.8});k.body(M.base,3.4,2.6,4.4,5.2,.3,-3.4,{f:{k:'slit',n:2}},1);k.vault(M.roof,3.4,4.4,5.2,2.9,-3.4,'z',.2);tower(c,4.6,3.4,2.8,7);k.cyl(M.timber,.2,9,0,.3,1.8,2,6,.1);k.box(M.accent,2.6,1.6,.06,1.35,7.2,1.8,2);return 15;}
function exhibitionHall(c:C){const {k}=c,g={k:'glassWall' as const,bay:1.5,frame:c.s.frame};k.box(M.base,31,.6,24,0,0,-2.6,2);
 k.body(M.pale,29,5,17,0,.6,-3.4,{all:g},2);k.box(M.trim,29.6,.45,17.6,0,5.6,-3.4,2);k.body(M.pale,28,3.6,9,0,6,-3.4,{all:g},1);k.vault(M.sheet,28,9,0,9.6,-3.4,'x',.15,2,14);
 k.body(M.pale,10,11.4,19.6,0,.6,-2.9,{all:g},4);k.vault(M.sheet,10,19.6,0,12,-2.9,'z',.02,2,16);for(let i=0;i<4;i++)k.cyl(M.metal,10.7,.24,0,12,-11.8+i*5.6,1,16,10.7,[Math.PI/2,0,0]);for(const s of [-1,1])for(let i=0;i<3;i++)k.cyl(M.metal,9.7,.22,s*(6.6+i*3.4),9.6,-3.4,1,14,9.7,[Math.PI/2,Math.PI/2,0]);
 for(let i=0;i<7;i++){const a=(i+.5)/7*Math.PI;k.beam(M.trim,[0,12.1,7.06],[Math.cos(a)*4.9,12.1+Math.sin(a)*4.9,7.06],.16,1);}k.cyl(M.accent,1.8,.3,0,12.1,6.95,1,10,1.8,[Math.PI/2,0,0]);
 for(const [x,z] of [[-14,4.4],[14,4.4],[-14,-11.2],[14,-11.2]] as const)tower(c,x,z,2.8,8);portico(c,8.4,0,6.9,4,2.6,5,false);k.door(M.metal,M.trim,0,6.98,3,3.2,false,.6);
 k.row(7,-13,13,(x,i)=>{k.cyl(M.metal,.12,4.4,x,0,13.4,1,5);k.box(i%2?M.accent:M.cloth,1.1,.8,.05,x+.6,3.5,13.4,1);});k.cyl(M.trim,4.6,.5,-8,0,11,2,10);k.cyl(water,4,.05,-8,.48,11,1,10);k.cyl(M.trim,.7,1.8,-8,.4,11,1,6,.4);for(const x of [6,8.6,11.2])k.tree(x,11,0,3.4,2);steps(c,9,9.6,3);return 11;}
function electricTower(c:C){const {k}=c,F=6.8;k.box(M.base,30,.4,30,0,0,0,2);for(const a of [-1,1])for(const b of [-1,1]){k.box(M.wall,4,2,4,a*F,.4,b*F,2,undefined,[.8,.8]);k.beam(M.metal,[a*F,2.2,b*F],[a*3.3,14,b*3.3],1,2);k.beam(M.metal,[a*3.3,14,b*3.3],[a*1.5,25,b*1.5],.7,2);}
 // iron arches between the feet
 for(const s of [-1,1])for(let i=0;i<6;i++){const p=(j:number)=>{const u=j/6*Math.PI;return [Math.cos(u)*5.4,3.6+Math.sin(u)*4.6];},[x0,y0]=p(i),[x1,y1]=p(i+1),f=(y:number)=>F-(y-2.2)*.297;k.beam(M.metal,[x0,y0,s*f(y0)],[x1,y1,s*f(y1)],.34,1);k.beam(M.metal,[s*f(y0),y0,x0],[s*f(y1),y1,x1],.34,1);}
 k.mast(M.metal,0,0,2.2,11.8,13.6,6.6,3,1);k.mast(M.metal,0,0,14,11,6.6,3,4,1);k.mast(M.metal,0,0,25,8,2.8,1.1,3,2);
 for(const [y,w] of [[14,8.6],[25,4.4]] as const){k.box(M.trim,w,.5,w,0,y,0,2);k.body(M.pale,w*.74,2,w*.74,0,y+.5,0,{all:{k:'glassWall',bay:1.1}},1);roofOn(k,c.s,hallRoof(c)==='flat'?'hip':['domes','hip','flare','crenel','pinnacle'].includes(hallRoof(c))?hallRoof(c):'hip',w*.78,w*.78,0,y+2.5,0,c.look,M.pale);for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.39,q=w*.52;k.box(fire,.3,.34,.3,Math.max(-w/2,Math.min(w/2,Math.cos(a)*q*1.3)),y+.5,Math.max(-w/2,Math.min(w/2,Math.sin(a)*q*1.3)),1);}}
 for(const a of [-1,1])for(const b of [-1,1])for(let i=1;i<6;i++){const t=i/6,r=F-(F-3.3)*t;k.box(fire,.24,.24,.24,a*(r+.5),2.2+11.8*t,b*(r+.5),0);}
 k.cyl(M.metal,1.9,.4,0,33,0,2,8);k.cyl(fire,1.3,1.6,0,33.4,0,2,8);k.dome(M.copper,1.9,0,35,0,1,2,.4,8);k.cyl(M.metal,.14,3,0,35.8,0,1,5,.05);
 block(c,8,5,-10,-11,{floors:2,gh:3,ground:{k:'shop',bay:2}});block(c,6,4.6,11,-11.4,{floors:1,gh:3.4});k.stack(M.brick,13.6,-13.4,0,8,1,8);for(const s of [-1,1])for(const z of [-3,4,11])k.lamp(s*12,z,3.4);return 10;}
function greatDam(c:C){const {k}=c,H=13,n=9;// a bow of concrete against the lake, water falling at the middle, turbines at its foot
 k.box(M.leaf2,31.4,.3,31.4,0,0,0,2);const at=(i:number)=>{const a=(i/(n-1)-.5)*1.25;return [Math.sin(a)*23.5,-22+Math.cos(a)*23.5,a] as const;};
 k.box(M.soil,26.6,H-1.1,13,0,0,-8.6,2);k.box(water,27,.12,13.6,0,H-1,-8.4,2);for(const s of [-1,1]){k.box(M.base,6,H+1.5,18,s*13.2,0,-6.8,2,[0,0,0],[.6,.9]);k.box(M.leaf2,3.4,.2,16,s*13.2,H+1.45,-6.8,2);for(const z of [-12,-5])k.tree(s*13.2,z,H+1.6,3,1);k.box(M.base,5.6,7,8,s*13,0,5,2,[0,s*.3,0],[.55,.6]);}k.box(M.base,29,H+.6,2.2,0,0,-14.4,2,undefined,[1,.6]);
 for(let i=0;i<n;i++){const [x,z,a]=at(i),mid=Math.abs(i-(n-1)/2)<=1;k.box(M.concrete,3.55,mid?H-1.2:H,5.2,x,0,z+1.2,2,[0,a,0],[1,.38]);k.box(M.trim,3.6,.4,2.6,x,mid?H+.5:H,z+1.2,2,[0,a,0]);if(!mid)k.box(M.concrete,3.55,.8,.25,x+Math.sin(a)*1.2,H+.4,z+1.2+Math.cos(a)*1.2,1,[0,a,0]);
  if(mid){for(const q of [-1,1])k.box(M.concrete,.5,3.4,2.8,x+Math.cos(a)*q*1.65,H-1.3,z+1.2-Math.sin(a)*q*1.65,2,[0,a,0]);k.box(M.pale,2.6,12.4,.4,x+Math.sin(a)*2.2,.1,z+1.2+Math.cos(a)*2.35,2,[-.135,a,0]);k.box(M.pale,3,.7,2.4,x+Math.sin(a)*4.6,.2,z+5.2,1,undefined,[.6,.5]);k.box(M.metal,2.5,.3,.3,x,H+2.2,z+1.4,1,[0,a,0]);}
  else k.pane({k:'bands',n:1},'f',2.4,3.6,x+Math.sin(a)*2.6,.6,z+1.2+Math.cos(a)*2.62,M.concrete,0);}
 k.box(water,9.4,.12,11.4,0,.28,9.4,2);for(const s of [-1,1]){k.body(M.wall,8,5,5,s*9.4,.2,8.4,{all:{k:'factorySash',bay:2.2}},1);k.box(M.trim,8.5,.4,5.5,s*9.4,5.2,8.4);tower(c,s*8.6,-.2,2.2,3.6,{y:H+.3});for(let i=0;i<2;i++)k.mast(M.metal,s*(7.6+i*4.4),13.4,.2,7,1.2,.4,3,1);}
 for(const s of [-1,1])k.box(M.metal,4.4,.12,.2,s*9.8,6.6,13.4,1);return 14.6;}
function openArchive(c:C){const {k}=c;// shelves in the open under one great roof like an open book
 k.box(M.base,31,.4,31,0,0,0,2);const g={k:'glassWall' as const,bay:1.6,frame:c.s.frame};
 let w=24,y=.4;for(let i=0;i<3;i++){const d=w*.66;k.body(M.wall,w,3.4,d,0,y,-4+i*-.6,{all:g},1);k.box(M.trim,w+1.4,.4,d+1.4,0,y+3.4,-4-i*.6,2);k.box(M.leaf2,w+.9,.34,.7,0,y+3.8,-4-i*.6+d/2+.2,1);y+=3.8;w-=5;}
 for(const s of [-1,1]){k.box(M.sheet,13.6,.4,20,s*6.1,y+2.6,-5,2,[0,0,s*.30]);k.sheet({k:'solar',bay:1.4},16,11,s*.75,y+1.5,-5,.30,s*Math.PI/2,M.solar,2);for(const z of [-13,3])k.beam(M.board,[s*8.4,.4,z],[s*8.4,y+3.2,z],.6,2);}k.box(M.board,1,y+.9,19,0,.4,-5,2);
 for(const [x,z] of [[-13.4,-12.6],[13.4,-12.6]] as const){k.body(M.wall,3.2,9.5,3.2,x,.4,z,{all:{k:'slats',n:1,ny:3}},1);k.box(M.accent,3.4,.3,3.4,x,9.9,z);}
 block(c,5,4,-11.6,10.6,{floors:1,gh:3});tower(c,12,10.6,2.4,5);k.box(water,11,.1,5,0,.38,10,2);k.box(M.trim,2.2,.24,5.2,0,.42,10,1);for(const x of [-6.6,6.6])for(const z of [7.6,12.8])k.tree(x,z,.4,3.8,2);k.door(M.board,M.trim,0,4.0,3,2.8,false,.4);steps(c,8,5.2,3);return 13.6;}
function longClock(c:C){const {k}=c;// a dial in the living rock, and the way in
 k.box(M.leaf2,31,.3,31,0,0,0,2);let w=27,y=0;for(let i=0;i<4;i++){k.box(i%2?M.base:M.wall,w,3.4,w*.72,(i%2?-.6:.5),y,-6+i*-.35,2,[0,i*.09-.13,0],[.88,.86]);y+=3.35;w*=.76;}
 const fz=4.6;k.box(M.base,13,14,4,0,.1,fz-2.6,2,undefined,[.82,.9]);k.cyl(M.trim,10.6,.7,0,8.6,fz-.9,2,20,10.6,[Math.PI/2,0,0]);k.cyl(M.dark,9.2,.75,0,8.6,fz-.9,2,20,9.2,[Math.PI/2,0,0]);
 for(let i=0;i<12;i++){const a=i/12*Math.PI*2;k.box(M.trim,i%3?.24:.44,i%3?.7:1.2,.16,Math.sin(a)*3.9,8.6+Math.cos(a)*3.9-.4,fz-.1,1);}
 for(const [r,x,yy,t] of [[3.4,-1.5,7.2,10],[2.2,1.6,9.9,9],[1.6,1.5,6.9,8]] as const){k.cyl(M.accent,r,.16,x,yy,fz-.12,1,t,r,[Math.PI/2,0,0]);k.cyl(M.dark,r*.5,.2,x,yy,fz-.1,0,t,r*.5,[Math.PI/2,0,0]);}
 k.beam(M.pale,[0,8.6,fz+.16],[1.5,11.3,fz+.16],.28,1);k.beam(M.pale,[0,8.6,fz+.2],[-3.4,9.9,fz+.2],.2,1);k.cyl(M.pale,.9,.4,0,8.6,fz+.02,1,8,.9,[Math.PI/2,0,0]);
 k.box(M.trim,3.8,3,.6,0,.2,fz-.4,2);k.box(M.dark,2,2.4,.7,0,.2,fz-.4,2);k.box(fire,.4,.5,.3,-1.5,1.5,fz,1);k.box(fire,.4,.5,.3,1.5,1.5,fz,1);
 tower(c,0,-7,3.4,3,{y:12.4});for(let i=0;i<11;i++){const a=.25+i/10*(Math.PI-.5),x=Math.cos(a)*11.6,z=3+Math.sin(a)*11;if(Math.abs(x)<1.6)continue;k.box(M.wall,1.1,2.4+(i*7%5)*.45,.7,x,.2,z,2,[0,-a,0],[.8,.8]);}k.box(M.trim,3,.12,10,0,.28,9.4,1);return 14.4;}
/** The smallest near things go first when a people's towers make a wonder too dear. */
function afford(parts:Part[],cap:number):Part[]{let n=0;for(const p of parts)if(!p.onlyFrom)n+=partTriangles(p);if(n<=cap)return parts;const out=new Set<Part>(),small=parts.filter(p=>p.lod===0&&!p.onlyFrom).sort((a,b)=>Math.max(...a.size)-Math.max(...b.size));for(const p of small){if(n<=cap)break;out.add(p);n-=partTriangles(p);}return parts.filter(p=>!out.has(p));}
const PLANS:Record<string,{age:number;make:(c:C)=>number}>={cathedral:{age:4,make:cathedral},greatBridge:{age:4,make:greatBridge},guildHall:{age:4,make:guildHall},university:{age:5,make:university},canalLocks:{age:5,make:canalLocks},starFort:{age:5,make:starFort},exhibitionHall:{age:6,make:exhibitionHall},electricTower:{age:7,make:electricTower},greatDam:{age:7,make:greatDam},openArchive:{age:9,make:openArchive},longClock:{age:9,make:longClock}};
export const LATE_WONDERS=Object.keys(PLANS);
export const WONDER_CAPS={near:2600,mid:1100,far:640};
/** `level` 0..4: stages finished; 4 is the whole wonder. */
export function lateWonder(family:string,o:{skin:CivSkin|null;era:number;wealth:number;seed:number;w:number;d:number;level:number;key:string}):BuildingSpec|null{
 const p=PLANS[family];if(!p)return null;const age=Math.max(p.age,Math.min(10,Math.floor(o.era))),look=lookOfAge(age),civ:CivId=o.skin?.grammar??'aureline',s=LATE_STYLES[civ][look],seed=hashSeed(o.seed,family,'late-wonder'),r=seededRandom(seed),k=new Kit(r,s.frame);
 const z=p.make({k,s,look,age,civ,w:32,d:32,floors:3,wealth:o.wealth,wear:.1,lit:true}),spec=fitToFootprint({family:'late-wonder',variantKey:o.key,footprint:{w:o.w,d:o.d},parts:thin(k.parts,WONDER_CAPS),entry:{x:0,z:Math.min(o.d/2,z),width:2},...(k.vents.length?{vents:k.vents}:{}),notes:{reference:'docs/research/late-buildings.md'},
  materials:lateMaterials(s,look,o.skin,undefined,seededRandom(seed^0x5bd1),.1),tex:{era:Math.min(5,age),wear:.1}},.05);
 spec.parts=settle(afford(spec.parts,WONDER_CAPS.near),spec);
 return o.level>=4?spec:underWork(spec,o.level+1,look,seededRandom(seed^0x3c6ef372));
}
