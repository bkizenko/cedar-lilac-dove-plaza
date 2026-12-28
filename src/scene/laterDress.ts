/** What the blocky people wear from the Renaissance on. Up to the Middle Ages a people is known by its own cut; later the cut follows the age and the people keeps its colours:
 *  in the tie, the scarf, the band of the hat and the stripe on the sleeve. Pure data, from the same boxes as the older dress. */
import {hashSeed} from './buildingParts';
import {mix} from './unitAppearance';
import type {HeadKind,Cut,Foot,Role} from './peopleLook';
import {Q,TB,shade,frameOf,frontZ,type KitCtx,type Palette} from './peopleKit';
export type LaterIn={era:number;woman:boolean;child:boolean;role:Role;type:string;cold:boolean;n:number;uniform?:string;team:string};
export type LaterDress={cut:Cut;hat:HeadKind;foot:Foot;front:'doublet'|'waistcoat'|'suit'|'dress'|'plain'|'field'|'solar'};
const SUIT={6:['#4a3f37','#3d4250','#5a4632','#4c5143','#33343a','#6b4f3c'],7:['#5b6168','#3f4a5f','#7a6750','#4f5a4c','#6e6257','#39404a'],9:['#3e6a8c','#a8483a','#d9d3c5','#4b7a58','#c8953c','#5b4f7a','#2f3a4c','#c9c4ba'],10:['#dfe3e0','#c4d3d6','#e6dcc8','#b7cbbf']} as const;
const GOWN={6:['#6b4a5c','#4b5c6e','#7a5a42','#59654a'],7:['#a4596a','#5f8aa0','#c79a55','#6d8a62','#8a6aa0','#c9b9a0']} as const;
const FIELD=['','','','','','#8a4038','#5a6250','#66694c','#5c6146','#6b6a52','#56616a'];
/** The cut, hat and shoes of an age; null while a people still dresses in its own way. */
export function laterDress(i:LaterIn):LaterDress|null{
 const {era,woman,child,role,type,cold,n}=i;if(era<5||role==='priest')return null;
 const soldier=type!=='worker'&&type!=='leader',rich=role==='ruler'||role==='merchant',C=(hem:number,sleeve:Cut['sleeve'],lower:Cut['lower'],belt:Cut['belt']='none',mantle:Cut['mantle']='none',torso:Cut['torso']='tunic'):Cut=>({torso,hem,sleeve,lower,belt,mantle});
 if(soldier)return{cut:C(.38,'long','trousers','wide'),hat:era===5?'widebrim':era===6?'kepi':'none',foot:'tallboot',front:'field'};
 if(child)return{cut:era>=9?C(.45,cold?'long':'short','trousers'):woman?C(.24,'short','leggings'):C(.44,cold?'long':'short','trousers'),hat:era<8&&n%3===0&&!woman?'flatcap':'none',foot:'boot',front:'plain'};
 if(era>=10)return{cut:C(woman&&n%3?.3:.43,cold||n%2?'long':'short','leggings',n%3?'wide':'none'),hat:cold&&n%3===0?'hood':'none',foot:'boot',front:'solar'};
 if(era===9)return{cut:C(.45,cold||rich?'long':'short','trousers'),hat:n%5===0?'cap':'none',foot:'boot',front:rich?'suit':'plain'};
 if(woman)return era===5?{cut:C(.07,'long','none','cord',cold?'shawl':'none'),hat:n%2?'kerchief':'headcloth',foot:'boot',front:'dress'}
  :era===6?{cut:C(.07,'long','none','none',cold?'shawl':'none'),hat:n%3===0?'bonnet':n%3===1?'kerchief':'none',foot:'boot',front:'dress'}
  :n%4===0?{cut:C(.44,cold?'long':'short','trousers'),hat:'kerchief',foot:'boot',front:'plain'}:{cut:C(.27,cold?'long':'short','none','cord'),hat:'none',foot:'clog',front:'dress'};
 const hand=role==='smith'||role==='farmer'||role==='worker';
 if(era===5)return{cut:C(.36,'long','trousers','wide',rich&&cold?'cape':'none'),hat:rich?'plume':n%3?'widebrim':'flatcap',foot:'tallboot',front:'doublet'};
 if(era===6)return{cut:C(rich?.3:.42,role==='smith'?'short':'long','trousers'),hat:role==='smith'?'none':rich||n%6===0?'tophat':n%4===3?'none':'flatcap',foot:'boot',front:rich||cold?'suit':'waistcoat'};
 return{cut:C(.42,'long','trousers'),hat:role==='smith'||era===8&&n%5===0?'hardhat':n%3===0?'fedora':hand&&n%3===1?'flatcap':'none',foot:'boot',front:hand&&!cold&&n%2?'waistcoat':'suit'};
}
/** The cloth of the age, with something of the people's own dye in it. */
export function laterColours(pal:Palette,d:LaterDress,i:LaterIn){
 const e=i.era>=10?10:i.era===9?9:i.era>=7?7:6,own=pal.cloth;if(i.uniform)return;
 if(d.front==='field'){const f=mix(FIELD[Math.min(10,i.era)],i.team,.16);pal.cloth=f;pal.cloth2=shade(f,.8);pal.sleeve=f;pal.legs=shade(f,.82);pal.trim=i.team;return;}
 if(i.era===5){pal.legs=shade(mix(own,'#3f3428',.6),.9);pal.sleeve=mix(pal.under,'#f0e8d4',.5);return;}
 const list:readonly string[]=d.front==='dress'?GOWN[e===6?6:7]:SUIT[e],c=mix(list[(i.n+hashSeed(own,'later'))%list.length],own,.18);
 pal.cloth=c;pal.cloth2=shade(c,.8);pal.under=mix('#ece6d8',own,.06);pal.sleeve=d.front==='waistcoat'?pal.under:shade(c,.96);pal.soil=shade(c,.88);
 pal.legs=e===9?['#2f4766','#3b5372','#3a3a3e','#6b5a44'][i.n%4]:e===10?mix('#8fa3a6',own,.12):d.front==='suit'&&i.n%3?shade(c,.9):['#3a3631','#4a4238','#2f3136'][i.n%3];
}
/** Lapels, shirt front, tie, buttons, stripes: what tells the century at a glance. */
export function laterParts(c:KitCtx,d:LaterDress,i:LaterIn){
 const {bones,pal,look}=c,F=frameOf(look.body),zT=(y:number)=>frontZ(F,y)+.018,s=bones.spine,tb=F.tw,shirt=pal.under,tie=pal.accent;
 const lay=(col:string,w:number,y0:number,y1:number,x:number,lod:0|1|2,roll=0,out=0)=>{const a=zT(y0),b=zT(y1);s.push(Q(col,'box',[w,Math.hypot(y1-y0,b-a),.016],[x,y0,a+.008+out],lod,[Math.atan2(b-a,y1-y0),0,roll]));};
 if(d.front==='suit'){lay(shirt,.12,.66,.86,0,1);lay(tie,.035,.65,.84,0,0,0,.01);for(const k of [-1,1])lay(shade(pal.cloth,.8),.045,.64,.86,k*.062,0,k*-.22,.008);for(const y of [tb+.02,tb+.07])s.push(Q(shade(pal.cloth,.55),'box',[.022,.022,.014],[.02,y,zT(y)+.008],0));}
 else if(d.front==='waistcoat'){lay(shirt,.1,.72,.86,0,1);s.push(TB(shade(pal.cloth,.72),[F.ww+.045,F.wd+.045],[F.cw+.045,F.cd+.04],.8-tb,[0,tb,0],1));for(const y of [.62,.67,.72])s.push(Q(pal.metal,'box',[.018,.018,.014],[0,y,zT(y)+.012],0));if(i.n%2)s.push(Q(tie,'box',[.1,.045,.05],[0,.85,.1],0));}
 else if(d.front==='doublet'){for(const y of [.62,.68,.74,.8])s.push(Q(pal.trim,'box',[.024,.018,.014],[0,y,zT(y)+.008],0));s.push(TB(shirt,[.21,.2],[.24,.23],.045,[0,.865,0],1));}
 else if(d.front==='dress'){s.push(TB(shirt,[.19,.18],[.17,.16],.04,[0,.86,0],0));if(i.era>=7)bones.hips.push(TB(pal.accent,[F.ww+.07,F.wd+.065],[F.ww+.07,F.wd+.065],.035,[0,tb-.045,0],1));else for(const y of [.64,.7,.76])s.push(Q(shirt,'box',[.02,.02,.014],[0,y,zT(y)+.008],0));}
 else if(d.front==='field'){for(const k of [-1,1]){s.push(Q(shade(pal.cloth,.82),'box',[.1,.075,.016],[k*.085,.69,zT(.7)+.004],1));}lay(shade(pal.leather,.9),.035,tb,.86,0,1,.62,.012);if(i.era>=7)s.push(TB(shade(pal.cloth,.7),[F.cw*.8,.09],[F.cw*.7,.08],.24,[0,.56,-(F.cd/2+.06)],1));}
 else if(d.front==='solar'){const glow=mix('#f2c14a',pal.accent,.3);lay(glow,.018,tb,.86,-.06,1);lay(glow,.018,tb,.86,.06,1);s.push(TB(shade(pal.cloth,.7),[F.sw+.012,F.cd+.03],[.19,.18],.09,[0,.79,0],1),Q('#2b3a55','box',[F.cw*.7,.22,.02],[0,.56,-(F.cd/2+.03)],1));}
 else if(i.n%3===0)lay(tie,.16,.66,.72,0,1);
}
