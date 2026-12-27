/** Halls, sanctuaries, schools, inns, markets, stores and workshops of the later ages, each in its people's manner. */
import type {LateContext} from './index';
import {MAT as M,roofOn,type Made} from './homes';
import {block,hallRoof,portico,steps,tower} from './landmark';
const E=(x:number,z:number,width=1.1):Made=>({entry:{x,z,width}});
type C=LateContext;
const late=(c:C)=>c.look==='daylight',iron=(c:C)=>c.look==='industrial',modern=(c:C)=>c.look==='electric'||c.look==='daylight';

/** The seat of the town: broad steps, a public front, wings that grow with the age, and the people's tower with a clock from the industrial age on. */
export function townhall(c:C):Made{
 const {k,w,d}=c,f=c.look==='medieval'?2:c.look==='renaissance'?2:3,W=w*.84,D=d*.44,z=-d*.12,zf=z+D/2;
 const t=block(c,W,D,0,z,{floors:f,gh:3.1,fh:2.6});
 for(const sx of [-1,1])block(c,w*.24,d*.62,sx*w*.345,z+d*.06,{floors:Math.max(1,f-1),gh:3.1,fh:2.6});
 const tx=c.civ==='aureline'||c.civ==='skoldar'||c.civ==='sandrill'?w*.22:0;
 tower(c,tx,z-(tx?0:D*.12),w*.19,t.y+w*.22,{clock:!['medieval'].includes(c.look)});
 portico(c,w*.40,0,zf,3.1,Math.min(1.5,d/2-zf-1),c.look==='medieval'?3:4,c.civ!=='sahelan'&&c.civ!=='sandrill'&&c.civ!=='kaaltun'&&c.civ!=='nilemark'&&c.civ!=='hanrei');
 const px=zf+Math.min(1.5,d/2-zf-1);steps(c,w*.44,px+.1,3);
 k.door(M.accent,M.trim,0,zf+.03,1.5,2.4,false,.3);
 for(const sx of [-1,1]){const x=sx*w*.40;k.cyl(M.timber,.1,4.6,x,0,d/2-.5,1,5,.06);k.box(M.cloth,.05,1.5,.75,x,2.9,d/2-.06-.45,1);if(modern(c)||iron(c))k.lamp(sx*w*.27,d/2-.35,2.7);}
 if(late(c)){for(const sx of [-1,1]){k.sheet({k:'solar',bay:1.1},w*.2,d*.24,sx*w*.345,t.y-1.6,z+d*.2,.25,0,M.solar,1);k.tree(sx*w*.2,d/2-.7,0,2.3);}}
 return E(0,px+.6,1.5);
}
/** A sanctuary in the people's own form: a deep hall and one or two towers, a court before it. */
/** The forecourt of a sanctuary, laid out by its own town: a shade tree, a pair of lamps, a stone basin or an offering table, on one hand or the other. */
function court(c:C){const {k,w,d}=c,x=k.pick([-1,1])*w*.40,z=d*.37,what=Math.floor(k.r()*4);
 if(what===0)k.tree(x,z,0,2.5);else if(what===1)for(const s of [-1,1])k.lamp(s*w*.40,z,1.9);else if(what===2){k.cyl(M.base,1.1,.5,x,0,z,1,8,1.25);k.cyl('water',.95,.03,x,.49,z,1,8);}else{k.box(M.base,1.3,.7,.8,x,0,z,1);k.box(M.accent,1.4,.08,.9,x,.7,z,1);}
}
export function temple(c:C):Made{
 if(c.civ!=='hanrei'&&c.civ!=='mekhari')court(c);
 const {k,w,d}=c,W=w*.56,D=d*.66,z=-d*.08,big=c.look==='medieval'?0:1,zf=z+D/2;
 if(c.civ==='kaaltun'||c.civ==='hanrei'||c.civ==='mekhari'||c.civ==='sahelan'){// one great body
  if(c.civ==='sahelan'){k.box(M.wall,w*.84,4.6,d*.56,0,0,z,2,undefined,[.96,.94]);for(let i=-1;i<=1;i++)tower(c,i*w*.27,zf-.2,w*.17,i?5.4:7.2);for(let i=0;i<6;i++)k.box(M.wall,.36,4.7,.4,-w*.38+i*w*.152,0,zf+.1,1,undefined,[.6,.6]);k.door(M.timber,M.trim,0,zf+.42,1.1,2.1);k.box(M.wall,w*.9,1.2,.2,0,0,d/2-.35,1);return E(0,zf+.8);}
  if(c.civ==='kaaltun'){k.box(M.base,w*.92,1.3,d*.66,0,0,-d*.13,2,undefined,[.94,.94]);k.box(M.base,w*.74,1.2,d*.52,0,1.28,-d*.14,2,undefined,[.92,.92]);tower(c,0,-d*.14,w*.34,4.8+big,{y:2.44});k.shape('wedge',M.trim,w*.26,2.6,d*.38,0,0,d*.27,2);for(const s of [-1,1])k.shape('wedge',M.accent,.3,2.8,d*.40,s*w*.145,0,d*.27,1);return E(0,d*.46,1.5);}
  const side=k.pick([-1,1]),broad=k.rnd(.54,.66),high=k.rnd(-.4,.7);// no two towns lay out the court alike: a tree on one hand, a bell frame on the other
  if(k.chance(.6))k.tree(side*w*.38,d*.02,.7,2.6);else for(const q of [-1,1])k.lamp(side*w*.38,d*.02+q*.9,2.1);
  for(const q of [-1,1])k.box(M.timber,.16,2.1,.16,-side*w*.38+q*.6,.7,d*.02,1);k.box(M.roof,1.9,.2,1,-side*w*.38,2.75,d*.02,1);k.cyl(M.metal,.62,.85,-side*w*.38,1.92,d*.02,1,8,.4);
  k.box(M.base,w*.9,.7,d*.86,0,0,0,2);const m=block(c,w*broad,d*.5,0,-d*.08,{y:.7,floors:1,gh:3.2,ground:{k:c.civ==='hanrei'?'paperScreen':'lattice',bay:1.3},base:false});void m;tower(c,0,-d*.08,w*.34,3.4+high+big*2.6,{y:.7+3.2+.9});
  for(const sx of [-1,1])tower(c,sx*w*.36,d*.26,w*.13,2.6,{y:.7});steps(c,w*.3,d*.43,3);return E(0,d*.46,1.3);
 }
 const domed=c.civ==='nilemark'||c.civ==='tigrane'||c.civ==='vedara'||c.civ==='steppan';
 if(domed){k.box(M.base,w*.88,.34,d*.88,0,0,0,2);k.body(M.wall,w*.78,3.6,d*.52,0,.3,-d*.12,{f:{k:'pointedArch',bay:1.7},all:{k:c.s.win,bay:1.7}},1);k.box(M.trim,w*.82,.3,d*.55,0,3.8,-d*.12);k.cyl(M.wall,w*.46,1.2,0,4.1,-d*.12,2,12);k.box(M.trim,w*.4,.01,.01,0,4.1,-d*.12,0);const e=k.dome(M.roof,w*.5,0,5.25,-d*.12,1,2,c.civ==='steppan'?.1:.34,16);k.cyl(M.accent,.12,.9,0,e-.1,-d*.12,1,5,.03);
  k.box(M.wall,w*.3,4.9,.8,0,.3,d*.16,2);k.pane({k:'pointedArch',n:1},'f',w*.24,4.1,0,.4,d*.16+.4,M.accent,2);for(const sx of [-1,1]){tower(c,sx*w*.41,d*.18,w*.105,7+big*1.6);k.dome(M.roof,w*.17,sx*w*.27,4.1,d*.02,1,1,.3,9);}
  for(const sx of [-1,1])k.box(M.wall,w*.3,1.3,.18,sx*w*.31,0,d*.44,1);return E(0,d*.2+.4,1.5);}
 const roof=c.civ==='rusvolt'?'hip':hallRoof(c)==='flat'?'crenel':c.civ==='skoldar'?'gableFront':c.civ==='aureline'?'gableFront':'gableFront';
 block(c,W,D,0,z,{gh:4.6+big,ground:{k:'pointed',bay:1.6},win:{k:c.civ==='brythen'?'pointed':'arched',bay:1.5},roof});
 for(const sx of [-1,1]){k.body(M.wall,w*.15,2.7,D*.86,sx*(W/2+w*.075),0,z-.1,{all:{k:'arched',bay:1.5}},1);k.shape('wedge',M.roof,D*.88,.9,w*.17,sx*(W/2+w*.08),2.7,z-.1,2,[0,sx*Math.PI/2,0]);for(let i=0;i<4;i++)k.box(M.trim,.5,3.6,.24,sx*(W/2+w*.13),0,z-D*.36+i*D*.24,1,undefined,[.4,1]);}
 if(c.civ==='rusvolt'){tower(c,0,z-.2,w*.24,3,{y:6.4});for(const sx of [-1,1])for(const sz of [-1,1])tower(c,sx*W*.33,z+sz*D*.3,w*.1,1.2,{y:5.4});}
 else if(c.civ==='aureline'){tower(c,w*.36,z-D*.2,w*.18,7.4+big*2);k.pane({k:'arched',n:3},'f',W*.8,1.5,0,2.9,zf+.02,M.wall,2);}
 else for(const sx of big?[-1,1]:[0])tower(c,sx*W*.38,zf-.2,w*(big?.19:.26),6.4+big*1.4);
 k.cyl(M.trim,1.5,.12,0,3.4,zf-.02,1,14,1.5,[Math.PI/2,0,0]);k.cyl(M.solar,1.2,.14,0,3.55,zf-.01,1,14,1.2,[Math.PI/2,0,0]);
 const dz=c.civ==='aureline'||c.civ==='rusvolt'?zf:zf+w*.10+(big?0:.03);k.door(M.timber,M.trim,0,big?zf+.02:dz-.0,1.4,2.6);steps(c,w*.3,Math.min(dz+.1,d/2-.9),3);
 return E(0,dz+.4,1.4);
}
/** Four ranges round a court with a gate tower: a place of learning. */
export function college(c:C,o:{books?:boolean}={}):Made{
 const {k,w,d}=c,f=c.look==='medieval'?2:3,t=d*.26;
 const back=block(c,w*.9,t,0,-d*.33,{floors:f});for(const sx of [-1,1])block(c,w*.22,d*.42,sx*w*.34,d*.01,{floors:f-1,roof:hallRoof(c)==='gableFront'?'gableFront':undefined});
 k.body(M.wall,w*.9,3.0,.9,0,0,d*.27,{f:{k:c.s.win==='slit'?'slit':'openArch',bay:1.5},b:{k:'openArch',bay:1.5}},1);k.box(M.trim,w*.92,.24,1.1,0,3,d*.27,2);
 tower(c,0,d*.27,w*.17,4.6,{clock:c.look!=='medieval'});k.door(M.timber,M.trim,0,d*.27+w*.085+.03,1.2,2.3);
 k.box(M.leaf,w*.4,.06,d*.3,0,0,-d*.02,1);k.tree(-w*.1,-d*.05,0,2.6);k.tree(w*.12,d*.03,0,2.1);
 if(o.books){k.dome(M.sheet,w*.3,0,back.y+(back.flat?0:.3),-d*.33,.8,2);}
 steps(c,1.8,d*.38,2);return E(0,d*.27+w*.085+.4,1.2);
}
/** A long public house: used by the guild hall, inn, school, hospital and their later kin. Each adds its own signs. */
function longHouse(c:C,o:{floors:number;ground?:'shop'|'openArch'|null;tower?:number;wing?:boolean;roof?:Parameters<typeof block>[5] extends infer O?O extends {roof?:infer R}?R:never:never;chimneys?:number}):{y:number;zf:number;top:number}{
 const {k,w,d}=c,W=w*.88,D=d*.48,z=-d*.14,t=block(c,W,D,0,z,{floors:o.floors,...(o.ground!==undefined?{ground:o.ground?{k:o.ground,bay:1.7}:null}:{}),...(o.roof!==undefined?{roof:o.roof}:{})});
 if(o.wing)block(c,w*.3,d*.44,-w*.29,z+d*.30,{floors:Math.max(1,o.floors-1),roof:['gableSide','gableFront','flare','hip'].includes(hallRoof(c))?'gableFront':undefined});
 if(t.rise>.5)for(let i=0;i<(o.chimneys??0);i++)k.chimney(M.wall,-W*.36+i*W*.72/Math.max(1,(o.chimneys??1)-1),z-D*.18,t.y-.6,t.top+.5,.5,2,M.trim);
 return {y:t.y,top:t.top,zf:z+D/2};
}
export function guildHall(c:C):Made{const {k,w,d}=c,q=longHouse(c,{floors:c.look==='medieval'||c.look==='renaissance'?2:3,ground:'openArch',chimneys:2});// signs of the trades across the front, a loggia, a banner each
 const n=5;k.row(n,-w*.36,w*.36,(x,i)=>{k.box(i%2?M.accent:M.cloth,.55,.95,.07,x,3.1,q.zf+.06,1);k.box(M.trim,.7,.1,.14,x,4.05,q.zf+.06,0);});tower(c,w*.36,q.zf-.7,w*.13,q.y+.8);k.door(M.timber,M.trim,0,q.zf+.02,1.4,2.3);
 k.balcony(M.trim,M.timber,w*.26,0,2.95,q.zf,.7);steps(c,2.2,q.zf+.15,3);k.row(3,-w*.34,-w*.12,(x)=>k.box(M.board,.6,.5,.6,x,0,d*.4,0));return E(0,q.zf+.7,1.3);}
export function inn(c:C):Made{const {k,w,d}=c,q=longHouse(c,{floors:2,wing:true,chimneys:2});const x=w*.16;// yard with a gate, lantern, barrels, a horse trough and a hanging sign
 k.door(M.accent,M.trim,x,q.zf+.02,1.1,2.1);k.box(M.timber,.1,.1,1.1,x+1.1,3.0,q.zf+.5,1);k.box(M.accent,.08,.8,.65,x+1.1,2.15,q.zf+.75,1);k.lamp(x-1.1,q.zf+.6,2.2);
 k.row(3,w*.30,w*.42,(bx,i)=>k.cyl(M.board,.55,.75,bx,0,q.zf+.5+i*.25,1,8,.46));k.box(M.board,1.7,.45,.55,w*.2,0,d*.38,1);k.box('water',1.5,.04,.38,w*.2,.42,d*.38,0);k.row(2,w*.02,w*.36,bx=>k.box(M.timber,1.3,.7,.4,bx,0,d*.24,0));
 k.shape('wedge',M.roof,w*.4,.5,1.1,w*.2,2.3,q.zf+.55,1);return E(x,q.zf+.5);}
export function schoolhouse(c:C):Made{const {k,w,d}=c,q=longHouse(c,{floors:modern(c)?3:2});k.row(1,0,0,()=>{});tower(c,0,q.zf-1,w*.12,q.top-.6,{clock:c.look!=='medieval'});k.door(M.accent,M.trim,0,q.zf+.02,1.3,2.3);
 k.box(M.soil,w*.84,.05,d*.26,0,0,d*.32,1);for(const x of [-w*.38,w*.38])k.tree(x,d*.36,0,2.2);k.box(M.timber,.08,2.2,.08,w*.26,0,d*.34,1);k.box(M.timber,1.6,.08,.08,w*.18,2.1,d*.34,1);k.box(M.timber,.08,2.2,.08,w*.1,0,d*.34,1);return E(0,q.zf+.6,1.3);}
export function hospital(c:C):Made{const {k,w,d}=c,q=longHouse(c,{floors:modern(c)?4:2,ground:null,wing:false});// two pavilions with open galleries to the sun, a herb garden between
 for(const sx of [-1,1])block(c,w*.2,d*.40,sx*w*.33,q.zf+d*.15,{floors:modern(c)?3:2,win:{k:modern(c)?'ribbon':'openArch',bay:1.4},ground:{k:modern(c)?'ribbon':'openArch',bay:1.4}});
 k.door(M.accent,M.trim,0,q.zf+.02,1.4,2.3);for(const x of [-1,0,1])for(const z of [0,1])k.box(z?M.leaf:M.leaf2,w*.09,.22,.5,x*w*.12,0,q.zf+1.1+z*.9,1);k.box(M.trim,1.1,1.1,.1,0,q.y-1.4,q.zf+.06,1);k.box(M.accent,.26,.8,.13,0,q.y-1.25,q.zf+.06,1);k.box(M.accent,.8,.26,.13,0,q.y-.98,q.zf+.06,1);return E(0,q.zf+.5,1.3);}
export function countingHouse(c:C):Made{const {k,w,d}=c,q=longHouse(c,{floors:3,ground:'openArch'});portico(c,w*.5,0,q.zf,3,1.1,5,false);k.balcony(M.trim,M.trim,w*.5,0,3.4,q.zf,1,1,true);k.door(M.metal,M.trim,0,q.zf+.02,1.2,2.3,false,.3);
 for(const sx of [-1,1]){k.box(M.metal,.07,1.5,w*.0+.07,sx*w*.32,0,d*.36,1);k.lamp(sx*w*.3,d*.3,2.3);}k.box(M.trim,w*.3,1,.2,0,q.y+.1,q.zf,2,undefined,[.6,1]);k.cyl(M.accent,.7,.12,0,q.y+.3,q.zf+.08,1,12,.7,[Math.PI/2,0,0]);steps(c,w*.4,q.zf+1.3,3);return E(0,q.zf+1.9,1.3);}
/** A walled yard with one gate, a cell block of small high windows, a wing for work, and lookouts at the corners. */
export function prison(c:C):Made{const {k,w,d}=c,h=c.look==='medieval'?2.6:3.2,f=modern(c)?4:3,W=w*.94,D=d*.92;
 const t=block(c,w*.8,d*.3,0,-d*.24,{floors:f,gh:2.7,fh:2.3,ground:{k:'slit',bay:1.5},win:{k:'slit',bay:1.1}});block(c,w*.22,d*.3,-w*.29,d*.08,{floors:2,gh:2.6,fh:2.2,ground:{k:'slit',bay:1.2},win:{k:'slit',bay:1.2}});void t;
 k.box(M.soil,w*.56,.05,d*.36,w*.13,0,d*.12,1);k.box(M.base,W,h,.34,0,0,-D/2+.17,2);for(const sx of [-1,1]){k.box(M.base,.34,h,D-.7,sx*(W/2-.17),0,0,2);k.box(M.base,W/2-1.5,h,.34,sx*(W/4+.75),0,D/2-.17,2);k.box(M.trim,W/2-1.4,.14,.46,sx*(W/4+.75),h,D/2-.17,1);
  k.cyl(M.wall,1.1,h+1.5,sx*(W/2-.55),0,D/2-.55,2,8);if(modern(c))k.flat(M.trim,M.dark,1.5,1.5,sx*(W/2-.75),h+1.5,D/2-.75,.3,0);else k.shape('cone',M.roof,1.5,.9,1.5,sx*(W/2-.75),h+1.5,D/2-.75,2,undefined,8);k.pane({k:'slit',n:1},'f',.6,.9,sx*(W/2-.55),h+.45,D/2,M.wall,1);}
 k.body(M.wall,3.1,h+1.3,1,0,0,D/2-.5,{f:null,b:{k:'slit',n:2}},2);k.box(M.trim,3.4,.22,1.05,0,h+1.3,D/2-.5,2);k.box('recess',1.5,2.3,.06,0,0,D/2+.01,1);for(let i=-3;i<=3;i++)k.box(M.metal,.06,2.3,.06,i*.21,0,D/2+.05,0);for(const y of [.6,1.5])k.box(M.metal,1.5,.08,.05,0,y,D/2+.05,0);
 k.row(3,w*.02,w*.3,x=>{k.box('stoneDark',.5,.4,.45,x,0,d*.1,0);});return E(0,D/2+.15,1.5);}
/** Where shares change hands: a columned front on broad steps, a high trading floor lit from above, and boards with the day's prices. */
export function exchange(c:C):Made{const {k,w,d}=c,W=w*.76,D=d*.6,z=-d*.12,zf=z+D/2,h=c.look==='medieval'?4.6:5.6;
 k.box(M.base,W+.8,.6,D+.6,0,0,z,2);k.body(M.wall,W,h,D,0,.5,z,{f:{k:'openArch',bay:2},sides:{k:'arched',bay:1.7},b:{k:'arched',bay:1.7}},1);k.box(M.trim,W+.4,.35,D+.4,0,h+.5,z,2);
 if(modern(c)){k.body(M.wall,W*.66,late(c)?6.5:4.6,D*.7,0,h+.8,z-D*.08,{all:{k:'glassWall',bay:1.2}},late(c)?3:2);k.flat(M.trim,M.dark,W*.66,D*.7,0,h+(late(c)?7.3:5.4),z-D*.08,.4);}else{k.box(M.trim,W*.62,1.1,D*.62,0,h+.8,z,2);k.pane({k:'arched',bay:1.2},'f',W*.6,1,0,h+.85,z+D*.31,M.trim,1);if(iron(c))k.dome(M.sheet,Math.min(W,D)*.56,0,h+1.85,z,.75,2,0,14);else k.hip(M.roof,W*.62,D*.62,0,h+1.85,z,1.3,.2);}
 portico(c,W*.66,0,zf,h+.3,1.5,modern(c)?8:6,true);steps(c,W*.72,zf+1.5,3);k.door(M.metal,M.trim,0,zf+.03,1.4,2.7,false,.6);
 for(const sx of [-1,1]){k.box(M.timber,.1,1.9,.1,sx*w*.4,0,d*.3,1);k.box(M.board,1.3,1,.08,sx*w*.4,1,d*.3+.02,1);for(let i=0;i<3;i++)k.box(M.pale,1,.07,.03,sx*w*.4,1.2+i*.25,d*.3+.08,0);k.lamp(sx*w*.3,d*.42,2.6);}
 return E(0,Math.min(d/2-.2,zf+2.1),1.6);}
export function lazaret(c:C):Made{const {k,w,d}=c;// a walled court of cells by the water, one gate, a watch room over it
 for(const [x,z,W,D] of [[0,-d*.36,w*.9,d*.2],[-w*.36,0,w*.18,d*.52],[w*.36,0,w*.18,d*.52]] as const)block(c,W,D,x,z,{gh:2.7,ground:{k:'openArch',bay:1.3},win:{k:'slit',bay:1.4},roof:W>D?'gableSide':'gableFront'});
 for(const sx of [-1,1])k.box(M.base,w*.32,2,.3,sx*w*.29,0,d*.40,2);k.body(M.wall,w*.2,4.4,1.1,0,0,d*.38,{all:{k:'smallShuttered',n:1}},2);k.box(M.trim,w*.24,.2,1.3,0,4.4,d*.38,2);k.door(M.timber,M.trim,0,d*.38+.58,1.2,2.1);k.cyl(M.timber,.09,3.4,w*.07,4.5,d*.38,1,5,.05);k.box(M.board,.04,.8,1.1,w*.07,6.9,d*.38,1);
 k.cyl(M.base,1,.7,0,0,-d*.02,1,9);k.cyl('water',.8,.05,0,.66,-d*.02,1,9);return E(0,d*.38+.9);}
export function workersHall(c:C):Made{const {k,w,d}=c,q=longHouse(c,{floors:3,ground:null});k.box(M.wall,w*.42,q.y+1.6,.5,0,0,q.zf+.1,2);k.pane({k:'lunetteTall',n:3},'f',w*.38,q.y*.62,0,2.9,q.zf+.36,M.wall,2);k.box(M.trim,w*.46,.3,.7,0,q.y+1.5,q.zf+.1,1);for(const sx of [-1,1])k.box(M.accent,.9,3.2,.06,sx*w*.32,2.7,q.zf+.1,1);
 k.row(3,-1.6,1.6,x=>k.door(M.accent,M.trim,x,q.zf+.36,1.1,2.2));steps(c,w*.5,q.zf+.55,3);k.cyl(M.timber,.1,3,0,q.y+1.7,q.zf+.1,1,5,.06);k.box(M.cloth,1.4,.8,.04,.75,q.y+3.8,q.zf+.1,1);return E(0,q.zf+1,1.4);}
export function newsroom(c:C):Made{const {k,w,d}=c,q=longHouse(c,{floors:4,ground:'shop',roof:'flat'});k.box(M.solar,w*.34,2.1,.25,-w*.18,q.y-2.5,q.zf+.2,1);k.pane({k:'officeGrid',n:4,ny:2},'f',w*.32,1.9,-w*.18,q.y-2.4,q.zf+.33,M.solar,1);k.mast(M.metal,w*.24,-d*.16,q.y-.05,5.45,1.1,.25,4,1);k.lathe(M.pale,[[.1,0],[.55,.12],[.85,.42]],-w*.28,q.y,-d*.2,10,1);k.door(M.metal,M.trim,0,q.zf+.02,1.5,2.3);k.box(M.accent,w*.88,.34,.1,0,2.9,q.zf+.05,1);k.awning(M.accent,2,0,2.4,q.zf,.9);return E(0,q.zf+.6,1.4);}
/** A stage house and a horseshoe of seats behind a public front. */
export function theatre(c:C):Made{const {k,w,d}=c,R=Math.min(w*.8,d*.62);k.cyl(M.wall,R,4.4,0,0,-d*.02,2,14);k.box(M.wall,w*.6,6.4,d*.28,0,0,-d*.34,2);const t=roofOn(k,c.s,'hip',w*.6,d*.28,0,6.4,-d*.34,c.look);void t;k.cyl(M.roof,R*1.06,1.3,0,4.4,-d*.02,2,14,R*.4);
 for(let i=0;i<7;i++){const a=(i-3)*.36,x=Math.sin(a)*R/2,z=-d*.02+Math.cos(a)*R/2;k.parts.push({...pane('openArch',2,.0,x,z,a,1.25,2.6,.2)},{...pane('arched',1,.0,x,z,a,1.25,1.5,2.9)});}
 const zf=-d*.02+R/2;portico(c,w*.42,0,zf-.4,3.2,1.5,4);k.door(M.accent,M.trim,0,zf+.02,1.5,2.3,false,.3);steps(c,w*.44,Math.min(zf+1.2,d/2-.95),3);k.lamp(-w*.3,d*.4);k.lamp(w*.3,d*.4);return E(0,Math.min(zf+1.6,d/2-.2),1.5);}
const pane=(kind:'openArch'|'arched',_n:number,_y:number,x:number,z:number,a:number,w:number,h:number,y:number)=>({shape:'pane' as const,mat:M.wall as 'plaster',size:[w,h,0] as const,pos:[x+Math.sin(a)*.05,y,z+Math.cos(a)*.05] as const,rot:[0,a,0] as const,lod:2 as const,pane:{kind,nx:1,ny:1,frame:'cream' as const}});
export function monastery(c:C):Made{const {k,w,d}=c;// cloister round a garden, church on one side
 const z=-d*.29;block(c,w*.62,d*.26,-w*.14,z,{gh:4.4,ground:{k:'pointed',bay:1.5},roof:'gableSide'});tower(c,w*.3,z,w*.19,6.2);
 for(const [x,zz,W,D] of [[-w*.36,d*.1,w*.16,d*.48],[w*.36,d*.1,w*.16,d*.48],[0,d*.30,w*.56,d*.14]] as const){block(c,W,D,x,zz,{gh:2.6,ground:{k:'openArch',bay:1.1},win:{k:'openArch',bay:1.1},roof:W>D?'gableSide':'gableFront'});}
 k.box(M.leaf,w*.5,.05,d*.3,0,0,d*.06,1);k.box(M.soil,w*.5,.07,.4,0,0,d*.06,1);k.box(M.soil,.4,.07,d*.3,0,0,d*.06,1);k.cyl(M.base,.8,.6,0,0,d*.06,1,8);k.tree(-w*.15,d*.0,0,1.9);k.door(M.timber,M.trim,0,d*.37+.02,1.1,2);return E(0,d*.37+.4);}
export function bathhouse(c:C):Made{const {k,w,d}=c;k.body(M.wall,w*.82,3.2,d*.5,0,0,-d*.16,{all:{k:'arched',bay:1.6}},1);k.box(M.trim,w*.86,.3,d*.54,0,3.1,-d*.16);for(const [x,r] of [[-w*.24,.3],[w*.24,.3],[0,.42]] as const)k.dome(M.roof,w*r,x,3.35,-d*.16,.8,2,0,14);block(c,w*.4,d*.2,0,d*.16,{gh:2.8,ground:{k:'openArch',n:3}});k.stack(M.brick,w*.36,-d*.36,0,6,.7,8,M.trim);k.vents.push({x:0,y:6,z:-d*.16,k:.5,steam:true});k.box('water',w*.3,.06,.9,-w*.27,.1,d*.32,1);return E(0,d*.26+.3,1.4);}
/** Stores: one gabled or flat house to a bay, hoist and loading doors; later brick, then sheds with ramps, then timber vaults. */
export function store(c:C,o:{cold?:boolean;barn?:boolean;raised?:boolean;arms?:boolean}={}):Made{
 const {k}=c,nx=Math.min(3,Math.max(1,Math.ceil(c.w/6.6-1e-6))),nz=Math.min(3,Math.max(1,Math.ceil(c.d/6-1e-6))),mw=c.w/nx,md=c.d/nz;let e=E(0,c.d/2-.4);
 for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){const x=-c.w/2+mw*(ix+.5),z=-c.d/2+md*(iz+.5)-md*.05,W=mw*.76,D=md*.72,zf=z+D/2,floors=o.barn||o.raised?1:Math.max(1,c.floors)+(modern(c)||o.cold?0:1);
  if(o.raised||c.civ==='mekhari'&&!modern(c)){k.row(3,-W*.42,W*.42,cx=>{for(const s of [-1,1])k.box(M.base,.34,.9,.34,x+cx,0,z+s*D*.4,2,undefined,[.7,.7]);});k.box(M.board,W+.2,.16,D+.2,x,.9,z);k.body(M.board,W,2.6,D,x,1.06,z,{f:{k:'boards',n:1},all:{k:'boards',n:1}},1);k.pane({k:'vents',bay:1.3},'f',W,1,x,2.5,zf,M.board,2);roofOn(k,c.s,hallRoof(c),W,D,x,3.66,z,c.look,M.board);k.door(M.timber,M.trim,x,zf+.02,1,1.7,false,1.06);for(let i=0;i<4;i++)k.box(M.board,1,.25+i*.22,.24,x,0,zf+.85-i*.2,1);}
  else if(o.barn){const t=block(c,W*1.08,D*1.08,x,z,{gh:3.4,ground:{k:'bigDoors',n:1,ww:.44},win:{k:'slit',bay:1.5},roof:['gableSide','gableFront','step','curl','saddle','flare','thatchHip'].includes(hallRoof(c))?'gableFront':undefined});void t;for(const s of [-1,1])for(let i=0;i<4;i++)k.box(M.base,.42,3,.32,x+s*(W*.54+.12),0,z-D*.42+i*D*.28,1,undefined,[.4,1]);}
  else if(o.cold){k.box(M.base,W+.2,.7,D+.2,x,0,z);k.body(M.pale,W,3.6,D,x,.7,z,{f:{k:'bayDoor',n:2,frame:'white'},sides:{k:'ribbed',n:1},b:{k:'ribbed',n:1}},1);k.flat(M.trim,M.concrete,W,D,x,4.3,z,.4);k.row(3,-W*.3,W*.3,cx=>{k.box(M.sheet,.9,.75,1.1,x+cx,4.55,z-D*.1,1);k.cyl(M.metal,.6,.08,x+cx,5.3,z-D*.1,0,9);});k.box(M.concrete,W,.6,.7,x,0,zf+.4,1);k.shape('wedge',M.sheet,W,.3,.9,x,3.6,zf+.45,1);k.box(M.solar,1.5,.8,.06,x,3.3,zf+.05,0);}
  else if(o.arms){k.box(M.leaf2,W*1.1,2.6,D*1.05,x,0,z,2,undefined,[.7,.7]);k.vault(M.concrete,W*.5,D*1.02,x,1.6,z,'z',.1,2,10);k.pane({k:'bigDoors',n:1,frame:'green'},'f',W*.42,1.9,x,.1,zf+.12,M.concrete,2);for(const s of [-1,1])k.box(M.concrete,.4,2.2,1.2,x+s*W*.34,0,zf+.1,1);k.post(M.metal,x+W*.44,zf,0,3.6,.1);}
  else if(c.look==='daylight'){k.body(M.board,W,2.8,D,x,0,z,{f:{k:'bigDoors',n:2,frame:'bronze'},all:{k:'boards',n:1}},1);k.vault(M.sheet,W,D,x,2.8,z,'z',.45);k.sheet({k:'solar',bay:1},D*.8,W*.42,x+W*.34,3.35,z,.5,Math.PI/2,M.solar,2);}
  else if(c.look==='electric'){k.body(M.wall,W,2.9+(floors-1)*2.5,D,x,0,z,{f:{k:'bayDoor',n:2,ny:1},sides:{k:'steelWindow',bay:1.6},b:{k:'steelWindow',bay:1.6}},floors);k.saw(M.concrete,M.wall,W,D,x,2.9+(floors-1)*2.5,z,2,1.1);k.box(M.concrete,W*.9,.5,.6,x,0,zf+.3,1);}
  else{const t=block(c,W,D,x,z,{floors,gh:2.8,fh:2.2,ground:{k:'bigDoors',n:2},win:{k:iron(c)?'arched':'smallShuttered',bay:1.7},...(['gableSide','gableFront','step','curl','flare','saddle'].includes(hallRoof(c))?{roof:c.s.roofKind.includes('step')?'step' as const:c.civ==='hanrei'?'flare' as const:'gableFront' as const}:{})});if(floors>1)k.pane({k:'bigDoors',n:1},'f',1.1,1.6,x,3.1,zf+.02,M.wall,1);k.box(M.timber,.14,.14,1,x,t.y-.25,zf+.4,1);k.box(M.metal,.04,1.4,.04,x,t.y-1.6,zf+.8,0);k.box(M.board,.5,.45,.5,x,t.y-2.0,zf+.8,0);}
  k.row(2,-W*.36,W*.36,(cx,i)=>i?k.box(M.board,.7,.6,.6,x+cx,0,zf+.45,1):k.cyl(M.board,.5,.7,x+cx,0,zf+.42,1,8,.44));if(iz===nz-1&&ix===Math.floor(nx/2))e=E(x,zf+.4,1.6);}
 return e;}
/** Market: a hall on posts, then iron and glass, then a great shade over open stalls. */
export function market(c:C):Made{const {k,w,d}=c,n=3,W=w*.84,D=d*.66,z=-d*.06;
 k.box(M.base,W+.3,.18,D+.3,0,0,z,2);
 const stall=(x:number,zz:number,i:number)=>{k.box(M.board,1.5,1.03,.7,x,0,zz,2);for(const s of [-.7,.7])k.post(M.timber,x+s,zz-.3,0,2.15,.07);k.awning(i%2?M.cloth:M.accent,1.7,x,2,zz-.45,1.1,1);for(let j=0;j<4;j++)k.lathe((['clothRed','straw','foliage','tile'] as const)[(i+j)%4],[[.1,0],[.16,.1],[0,.2]],x-.54+j*.36,1.03,zz,5,0);};
 if(iron(c)||c.look==='electric'){k.body(M.metal,W,3.4,D,0,.18,z,{all:{k:'garden',bay:1.1,ny:2,frame:'green'},f:{k:'openArch',bay:1.7,frame:'green'}},1);k.gable(M.sheet,M.metal,W,D,0,3.55,z,'z',1.5,.3,2,.1,.2);k.box(M.trim,W*.3,1,D*.96,0,4.7,z,2);k.gable(M.sheet,M.metal,W*.3,D*.96,0,5.7,z,'z',.7,.15,2,.08,.1);k.pane({k:'garden',n:5,ny:1,frame:'green'},'f',W*.62,1,0,3.62,z+D/2,M.metal,2);k.row(3,-W*.32,W*.32,(x,i)=>stall(x,z+D/2+.62,i));}
 else if(late(c)){for(const sx of [-1,1])for(const sz of [-1,1]){const x=sx*W*.36,zz=z+sz*D*.36;k.cyl(M.timber,.22,3.4,x,.1,zz,2,7,.16);k.lathe(M.sheet,[[.12,0],[.7,.45],[1.5,.7],[1.56,.78],[0,.62]],x,3.2,zz,8,2);}k.sheet({k:'cushion',bay:1.3,frame:'white'},W*1.02,D*.9,0,3.97,z+D*.45,0,0,M.pale,2,3);k.row(n,-W*.32,W*.32,(x,i)=>{stall(x,z+D*.3,i);stall(x,z-D*.2,i+1);});}
 else{const open=block(c,W*.9,D*.8,0,z,{y:3,gh:2,ground:{k:c.s.win,bay:1.4},win:{k:c.s.win,bay:1.4},base:false});void open;k.row(4,-W*.42,W*.42,x=>{for(const s of [-1,1])k.box(c.s.course==='ashlar'||c.s.course==='brick'?M.trim:M.timber,.3,2.9,.3,x,.15,z+s*D*.36,2);});k.box(M.timber,W*.94,.2,D*.84,0,2.86,z,2);k.box(M.dark,W*.3,2.6,D*.3,0,.18,z-D*.1,2);k.row(3,-W*.3,W*.3,(x,i)=>stall(x,z+D*.32,i));}
 k.row(3,-w*.36,w*.36,(x,i)=>stall(x,d*.38,i+1));return E(0,d/2-.2,2.4);}
/** Barracks: a yard behind a gatehouse, plain ranks of windows, racks and a mast. */
export function barracks(c:C):Made{const {k,w,d}=c;block(c,w*.86,d*.32,0,-d*.28,{floors:modern(c)?3:2});for(const sx of [-1,1])block(c,w*.2,d*.42,sx*w*.33,d*.08,{floors:1,ground:{k:'openBay',bay:1.5}});k.box(M.soil,w*.42,.05,d*.4,0,0,d*.1,1);
 for(const sx of [-1,1]){k.box(M.base,.8,3.4,.8,sx*1.25,0,d*.38,2);k.box(M.trim,.95,.2,.95,sx*1.25,3.4,d*.38,2);k.box(M.base,w*.24,2,.3,sx*w*.32,0,d*.40,2);}k.box(M.base,1.8,.7,.7,0,2.7,d*.38,2);k.cyl(M.timber,.12,6,0,0,-d*.02,1,5,.06);k.box(M.cloth,1.3,.8,.04,.7,5,-d*.02,1);k.row(4,-w*.14,w*.14,x=>k.beam(M.timber,[x,0,d*.02],[x,1.7,-d*.05],.05,0));return E(0,d*.38+.5,1.7);}
export function stables(c:C):Made{const {k,w,d}=c;const motor=modern(c);block(c,w*.88,d*.34,0,-d*.26,{gh:3,floors:motor?1:2,fh:1.6,ground:{k:motor?'bayDoor':'tradeCounter',bay:motor?1.8:1.3},win:{k:'smallShuttered',bay:1.8}});block(c,w*.24,d*.44,w*.30,d*.14,{gh:3,ground:{k:'openBay',bay:1.4}});
 for(const [x,z,W,D] of [[-w*.12,d*.42,w*.6,.1],[-w*.42,d*.16,.1,d*.52]] as const)for(const y of [.5,1.05])k.box(M.board,W,.1,D,x,y,z,1);k.row(5,-w*.42,w*.18,x=>k.post(M.board,x,d*.42,0,1.25,.13));k.lathe(M.trim,[[.8,0],[.85,.5],[.5,1],[0,1.25]],-w*.28,0,d*.2,8,1);k.box(M.board,1.6,.45,.5,0,0,d*.3,1);return E(-w*.05,-d*.09+.5,1.4);}
export function watchtower(c:C,o:{bell?:boolean;light?:boolean}={}):Made{const {k,w}=c,b=w*.52,h=o.light?8.6:o.bell?7.4:7;k.box(M.base,b*1.4,.5,b*1.4,0,0,0,2);
 if(o.light){k.cyl(M.wall,b*1.15,h,0,.4,0,2,12,b*.74);for(let i=0;i<3;i++)k.cyl(M.accent,b*(1.12-.13*i),.7,0,1.6+i*2.5,0,1,12,b*(1.08-.13*i));for(let i=0;i<3;i++)k.pane({k:'slit',n:1},'f',.7,1.3,0,1.3+i*2.4,b*(.56-.055*i),M.wall,1);k.cyl(M.trim,b*1.1,.2,0,h+.35,0,2,12);k.cyl(M.metal,b*.62,1.4,0,h+.5,0,2,10);k.pane({k:'glassWall',n:2},'f',b*.5,1.3,0,h+.55,b*.31,M.metal,2);k.cyl('fire',b*.4,.8,0,h+.8,0,1,8);k.dome(M.accent,b*.74,0,h+1.85,0,.8,2,.2);}
 else tower(c,0,0,b,h,{clock:o.bell&&c.look!=='medieval'});
 if(o.bell){k.lathe(M.copper,[[.44,0],[.32,.2],[.26,.5],[0,.66]],0,h*.7,b*.5+.36,9,1);k.beam(M.timber,[0,h*.7+.68,b*.2],[0,h*.7+.68,b*.5+.75],.14,1);}
 k.door(M.timber,M.trim,0,b*.56+.06,.95,2);return E(0,b*.7+.3);}
export function keep(c:C):Made{const {k,w,d}=c,b=w*.46,h=9;k.box(M.base,w*.62,1.1,d*.6,0,0,-d*.05,2,undefined,[.9,.9]);k.body(M.wall,b,h,b,0,1,-d*.05,{all:{k:'slit',bay:1.6}},3);for(const sx of [-1,1])for(const sz of [-1,1]){k.cyl(M.wall,b*.3,h+1.2,sx*b*.5,1,-d*.05+sz*b*.5,2,9);if(c.civ==='sandrill'||c.civ==='nilemark'||c.civ==='tigrane'||c.civ==='sahelan'||c.civ==='kaaltun')k.cyl(M.trim,b*.36,.5,sx*b*.5,h+2.1,-d*.05+sz*b*.5,2,9);else k.shape('cone',M.roof,b*.38,b*.4,b*.38,sx*b*.5,h+2.1,-d*.05+sz*b*.5,2,undefined,9);}
 roofOn(k,c.s,'crenel',b,b,0,h+1,-d*.05,c.look);k.box(M.base,w*.9,2.4,.6,0,0,d*.4,2);for(const s of [-1,1]){k.box(M.base,.6,2.4,d*.8,s*w*.44,0,0,2);k.box(M.base,1.1,3.3,1.1,s*w*.43,0,d*.40,2);k.box(M.trim,1.25,.3,1.25,s*w*.43,3.3,d*.40,1);}k.pane({k:'bigDoors',n:1,frame:'brown'},'f',1.7,2.1,0,0,d*.4+.3,M.base,2);k.row(8,-w*.38,w*.38,x=>k.box(M.base,.45,.4,.6,x,2.4,d*.4,1));k.door(M.timber,M.trim,0,-d*.05+b/2+.02,1,2,false,1);for(let i=0;i<5;i++)k.box(M.base,1.3,.2*(i+1),.26,0,0,-d*.05+b/2+1.5-i*.26,1);return E(0,d*.4+.5,1.7);}
export function pavilion(c:C,kind:'observatory'|'hotline'|'telegraph'|'cable'|'substation'):Made{const {k,w,d}=c,W=w*.72,D=d*.6,z=-d*.08,zf=z+D/2;
 if(kind==='observatory'){k.cyl(M.wall,w*.74,4.2,0,0,0,2,14);k.box(M.base,w*.84,.4,w*.84,0,0,0,2);for(let i=0;i<4;i++)k.pane({k:'arched',n:1},(['f','r','b','l'] as const)[i],1.3,2.2,i===1?w*.36:i===3?-w*.36:0,1.4,i===0?w*.36:i===2?-w*.36:0,M.wall,2);k.cyl(M.trim,w*.8,.3,0,4.1,0,2,14);const e=k.dome(M.pale,w*.74,0,4.35,0,.95,2,0,16);k.box(M.dark,.5,1.5,.3,0,4.9,w*.29,2,[-.6,0,0]);k.cyl(M.metal,.36,1.7,0,5.2,w*.22,1,8,.28,[.75,0,0]);void e;k.door(M.accent,M.trim,0,w*.37,1,2.1);return E(0,w*.4+.3);}
 if(kind==='substation'){k.body(M.wall,W*.6,3,D,-w*.16,0,z,{f:{k:'steelWindow',n:2},all:{k:'vents',n:2}},1);k.flat(M.trim,M.concrete,W*.6,D,-w*.16,3,z,.3);k.row(2,-.55,.75,(q)=>{k.box(M.sheet,.8,1.7,.8,w*.24,0,z+q,2);k.row(3,-.26,.26,x=>k.cyl(M.accent,.13,.55,w*.24+x,1.7,z+q,1,6,.1));for(const s of [-1,1])k.box(M.metal,.08,1.2,.7,w*.24+s*.46,.35,z+q,0);});for(const x of [w*.06,w*.42])k.post(M.metal,x,z+1.35,0,4,.12,2);k.box(M.metal,w*.42,.12,.12,w*.24,3.9,z+1.35,2);k.row(3,w*.1,w*.38,x=>k.cyl(M.accent,.14,.4,x,3.5,z+1.35,1,6));for(const [x,q,a,b] of [[0,d*.44,w*.9,.05],[w*.45,0,.05,d*.88],[-w*.45,0,.05,d*.88]] as const)k.box(M.metal,a,1.1,b,x,0,q,1);k.door(M.metal,M.trim,-w*.16,zf+.02,.9,2);return E(-w*.16,zf+.4);}
 const t=block(c,W,D,0,z,{floors:2,gh:2.7,fh:2.3,ground:{k:'shop',n:2}});k.door(M.accent,M.trim,W*.24,zf+.02,.95,2.05);
 if(kind==='telegraph'){k.cyl(M.timber,.18,4.4,-W*.3,t.y,z,2,6,.13);for(const y of [2.7,3.3,3.9]){k.box(M.timber,1.7,.1,.1,-W*.3,t.y+y,z,1);k.row(4,-W*.3-.7,-W*.3+.7,x=>k.cyl(M.pale,.08,.16,x,t.y+y+.1,z,0,5));}k.box(M.accent,1.5,.5,.08,-W*.2,2.65,zf+.06,1);}
 if(kind==='cable'){k.box(M.concrete,W*.5,.7,.9,-W*.16,0,zf+.5,1);k.row(3,-W*.34,0,x=>k.cyl(M.metal,.2,1.1,x,.4,zf+1.1,1,7,.2,[-1.1,0,0]));k.lathe(M.pale,[[.1,0],[.5,.1],[.8,.4]],W*.1,t.y+.7,z,10,2);k.post(M.metal,W*.1,z,t.y,.8,.1);}
 if(kind==='hotline'){k.cyl(M.metal,.14,3.6,0,t.y,z,2,5,.05);k.lathe(M.pale,[[.08,0],[.4,.1],[.62,.34]],W*.22,t.y+.6,z,10,1);k.lamp(-W*.42,zf+.5,2.2);k.box(M.accent,.6,.6,.1,-W*.1,2.7,zf+.05,1);}
 return E(W*.24,zf+.4);}

/** A quay of dressed stone toward the water (+z, turned by the caller), with a house for the harbour master and the crane of its age. */
export function quay(c:C):Made{const {k,w,d}=c,W=w*.94,H=.62,hx=k.pick([-1,1]),age=c.look;
 k.box(M.base,W,H,d*.94,0,0,0,2);k.box(M.trim,W+.06,.16,.5,0,H-.02,d*.47-.25,2);k.box(M.wall,W-.3,.04,d*.94-.8,0,H-.01,-.2,1);for(const x of [-W*.42,0,W*.42]){k.cyl(M.metal,.26,.5,x,H+.1,d*.47-.3,1,6,.34);k.box(M.timber,.22,H,.16,x+.5,0,d*.47-.02,1);}
 for(let i=0;i<3;i++)k.box(M.trim,.9,.18*(3-i),.26,-hx*W*.3,0,-d*.47+.14-.0-i*.0+(i-1)*.0,i?0:1);
 block(c,w*.46,d*.36,hx*w*.22,-d*.24,{y:H,base:false,floors:age==='medieval'?1:2,gh:2.5,fh:2.2,ground:{k:'bigDoors',n:1,ww:.8,frame:c.s.frame}});
 const x=-hx*w*.24,z=d*.10;
 if(age==='medieval'||age==='renaissance'){// a treadwheel in a turning house
  k.box(M.board,1.7,1.9,1.5,x,H,z,2);k.cyl(M.timber,1.7,.34,x+hx*.0-.17,H+1.0,z+.86,1,10,1.7,[0,0,-Math.PI/2]);k.gable(M.roof,M.board,1.7,1.5,x,H+1.9,z,'x',.7,.12,2,.1);k.beam(M.timber,[x,H+1.8,z],[x,H+4.6,z+1.9],.2,2);k.beam(M.timber,[x,H+2.5,z-.4],[x,H+4.5,z+1.8],.1,1);k.box(M.metal,.05,2.6,.05,x,H+1.98,z+1.86,1);k.box(M.board,.7,.6,.6,x,H+1.4,z+1.86,1);}
 else{const big=age!=='industrial',leg=big?1.05:.5,h=big?3.6:1.5;if(big)for(const a of [-1,1])for(const b of [-1,1])k.box(M.metal,.2,h,.2,x+a*leg,H,z+b*leg,2);else k.cyl(M.metal,1.3,h,x,H,z,2,8,1);k.box(M.metal,big?2.4:1.5,.24,big?2.4:1.5,x,H+h,z,1);k.box(M.accent,1.5,1.4,1.5,x,H+h+.22,z-.1,2);k.pane({k:'glassWall',n:2},'f',1.2,.7,x,H+h+.7,z+.65,M.accent,1);
  k.beam(M.metal,[x,H+h+1.2,z],[x,H+h+3.4,z+1.95],.2,2);k.beam(M.metal,[x,H+h+1.6,z-.6],[x,H+h+3.3,z+1.9],.07,1);k.box(M.metal,.05,h+1.4,.05,x,H+1.96,z+1.9,1);k.box(age==='daylight'?M.solar:M.board,1.1,.7,.8,x,H+1.3,z+1.9,1);}
 if(age==='electric'||age==='daylight')for(let i=0;i<3;i++)k.box([M.accent,M.solar,M.copper][i],1.9,.8,.8,hx*w*.22,H+(i===2?.8:0),d*.10+(i===1?.86:0),1);
 else for(let i=0;i<4;i++)i%2?k.cyl(M.board,.5,.7,hx*w*(.1+.08*i),H,d*.12+.2*(i%3),1,7,.5):k.box(M.board,.7,.6,.7,hx*w*(.1+.08*i),H,d*.14,1);
 k.lamp(W*.44*hx,d*.36,3);return E(0,d*.2,1.2);}
