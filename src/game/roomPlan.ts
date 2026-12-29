/** What stands inside a house, read from the running game: its size and age, the beds it really has, the goods really in store, and the people really under its roof. Plain numbers, no picture. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {BUILDINGS} from './constants';
import {HOME_SIZE,houseHome,roundHome,type HomePlan,type HomeThing} from './homeRooms';
import {WORK_ROOMS,WORK_SIZE,layRoom,type WorkRoom,type WorkThing} from './workRooms';
export type RoomKind='cabin'|'home'|'store'|'hall'|'shop'|'barracks'|'holy'|/** a workplace: workRooms.ts */'craft'|'works'|'public';
export type ThingKind='fire'|'bed'|'shelf'|'jar'|'sack'|'crate'|'logs'|'stones'|'table'|'bench'|'rack'|'seat'|'banner'|'anvil'|'bigfire'|'altar'|'candle'|'lamp'|'chest'|'basket'|'loom'|'hide'|'stove'|'sofa'|'desk'|'screen'|'plant'|ShipThing|WorkThing|HomeThing;
/** What stands only in ships (ships/below.ts, drawn in scene/shipRoom.ts). */
export type ShipThing='gun'|'hammock'|'barrel'|'casks'|'coil'|'sailroll'|'bale'|'oarbench'|'drum'|'shields'|'ballast'|'fishline'|'ramhead'|'pump'|'capstan'|'mast'|'shot'|'keg'|'maptable'|'cookbox'|'millstone'|'pen'|'boiler'|'coal'|'steamengine'|'pipes'|'gauges'|'bunks'|'toolbench'|'container'|'pallet'|'drums'|'net'|'shipladder'|'heavygun'|'shells'|'lockers'|'radio'|'depth'|'torpedo'|'barbette'|'trolley'|'powdercase'|'aircraft'|'lift'|'bombs'|'propeller'|'tubes'|'cots'|'periscope'|'valves'|'diesel'|'console'|'holotable'|'bigscreen'|'capacitor'|'conduit'|'core'|'slugs'|'loader'|'garden'|'pod'|'reactordoor';
export type Thing={k:ThingKind;x:number;z:number;/** quarter turns */r?:number;/** how many spears in the rack, jars on the shelf */n?:number;/** what the eye reads */word?:string;/** its own footprint, as a wall has */w?:number;d?:number};
export type RoomPlan={/** a dwelling: its openings, roof and chamber (homeRooms.ts) */home?:HomePlan;/** the inside of a ship: its sides are her hull */hull?:import('./ships/below').HullLook;kind:RoomKind;round:boolean;w:number;d:number;h:number;age:number;name:string;things:Thing[];people:{id:number;x:number;z:number;yaw:number;does:string;/** somebody who means one harm */foe?:true;/** where he is in the motion, when it is not simply time */beat?:number}[]};
const KINDS:Record<string,RoomKind>={hut:'home',house:'home',warehouse:'store',raisedGranary:'store',titheBarn:'store',coldStore:'store',smokehouse:'store',townhall:'hall',workshop:'shop',tailor:'shop',forge:'shop',smithy:'shop',armoury:'barracks',barracks:'barracks',temple:'holy',monastery:'holy',market:'store',inn:'hall',guildHall:'hall',school:'hall',library:'hall',stables:'store'};
export const roomKind=(b:Pick<Building,'type'>):RoomKind|undefined=>KINDS[b.type]??WORK_ROOMS[b.type]?.look;
export const canEnter=(g:Game,b:Building)=>!!roomKind(b)&&b.hp>0&&g.finished(b)&&!b.plannedCost;
/** Whether somebody stands before the door: the middle of the front. */
export const atDoor=(u:{x:number;z:number},b:{x:number;z:number;w:number;d:number})=>u.z>b.z+b.d/2-.6&&u.z<b.z+b.d/2+3&&Math.abs(u.x-b.x)<Math.max(1.5,b.w*.24);
/** Footprint of a thing, for the feet. */
export const SIZE:Record<ThingKind,[number,number]>={...WORK_SIZE,...HOME_SIZE,fire:[1.1,1.1],bigfire:[1.8,1.8],bed:[.95,2],shelf:[1.6,.45],jar:[.55,.55],sack:[.7,.55],crate:[.8,.8],logs:[1.8,.9],stones:[1.2,1],table:[2.2,.95],bench:[2,.4],rack:[2,.4],seat:[1,.9],banner:[0,0],anvil:[.8,.5],altar:[1.9,.8],candle:[.3,.3],lamp:[0,0],chest:[.95,.6],basket:[.6,.6],loom:[1.5,.6],hide:[0,0],stove:[.8,.7],sofa:[2,.85],desk:[1.9,.85],screen:[.9,.4],plant:[.45,.45],
 gun:[1,1.9],hammock:[0,0],barrel:[.6,.6],casks:[1.2,1.1],coil:[.6,.6],sailroll:[.5,2],bale:[1.1,.9],oarbench:[.5,.95],drum:[.4,.4],shields:[1,.4],ballast:[0,0],fishline:[0,0],ramhead:[1.2,1],pump:[.4,.4],capstan:[1,1],mast:[.36,.36],shot:[.9,.2],keg:[.45,.45],maptable:[1.7,1.1],cookbox:[1.1,.9],millstone:[.9,.9],pen:[1.4,1.4],boiler:[1.9,2.6],coal:[1.9,1.3],steamengine:[1.7,3],pipes:[0,0],gauges:[1.4,.2],bunks:[.9,2],toolbench:[1.9,.7],container:[2.3,2.3],pallet:[1.2,1.2],drums:[1.3,.9],net:[0,0],shipladder:[.5,.3],heavygun:[1.4,2.4],shells:[1.3,.8],lockers:[1.6,.5],radio:[1.5,.7],depth:[1.5,.9],torpedo:[3.3,.6],barbette:[3.1,3.1],trolley:[.8,1.5],powdercase:[1.6,.9],aircraft:[2.6,3.6],lift:[3.6,3.4],bombs:[2,1.3],propeller:[1.8,.3],tubes:[2.6,.5],cots:[0,0],periscope:[.6,.6],valves:[1.6,.4],diesel:[.9,2.9],console:[1.3,.8],holotable:[1.6,1.6],bigscreen:[0,0],capacitor:[.75,.7],conduit:[0,0],core:[2.4,2.4],slugs:[1.4,.7],loader:[1,1],garden:[1.7,.6],pod:[1,2.05],reactordoor:[1.4,.4]};
/** Half the width where one stands: a ship narrows toward her bow, which is the far end of the room. */
export function halfAt(p:RoomPlan,z:number){const X=p.w/2,h=p.hull;if(!h||h.bow>=1)return X;const t=Math.max(0,Math.min(1,(-z-p.d*.08)/(p.d*.42)));return X*(1-(1-h.bow)*t*t);}
export const sizeOf=(t:Thing):[number,number]=>{const [w,d]=t.w!==undefined?[t.w,t.d??.16]:SIZE[t.k];return (t.r??0)%2?[d,w]:[w,d];};
export function roomPlan(g:Game,b:Building):RoomPlan|null{
 const work=WORK_ROOMS[b.type];if(work)return workPlan(g,b,work);if((b.type as string)==='hut'||(b.type as string)==='house')return homePlan(g,b);
 const kind=roomKind(b);if(!kind)return null;const t=g.tribe(b.team),age=t?.age??0,round=false,k=1.12,w=Math.max(4.8,Math.min(15,b.w*k)),d=Math.max(4.8,Math.min(13,b.d*k)),h=kind==='hall'?4.4:kind==='holy'?4.8:kind==='store'?3.3:2.7;
 const X=w/2,Z=d/2,things:Thing[]=[],put=(k:ThingKind,x:number,z:number,o:Partial<Thing>={})=>{things.push({k,x,z,...o});};
 const items=(t?.items??{}) as Record<string,number>,mine=b.team===0,count=(n:number|undefined)=>Math.floor(n??0),say=(n:number,word:string)=>mine?`${n} ${word}`:undefined;
 const inside=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&u.shelterId===b.id),people:RoomPlan['people']=[],beds:Thing[]=[];
 if(kind==='store'){
  const food=count(t?.food),wood=count(t?.wood),stone=count(t?.stone),ore=count(t?.copper)+count(t?.iron),col=(x:number,k:ThingKind,n:number,word:string|undefined,step:number)=>{for(let i=0;i<n;i++){const z=-Z+.75+i*step;if(z>Z-1.6)break;put(k,x,z,{word});}};
  col(-X+.6,'sack',Math.min(9,Math.ceil(food/60)),say(food,'food'),.72);col(-X+1.45,'jar',Math.min(8,Math.ceil(food/140)),say(food,'food'),.8);col(X-1.05,'logs',Math.min(5,Math.ceil(wood/80)),say(wood,'logs'),1.15);
  if(w>8)col(X-2.9,'stones',Math.min(4,Math.ceil(stone/80)),say(stone,'stone'),1.3);else if(stone>0)put('stones',X-1,Z-1.5,{word:say(stone,'stone')});if(ore>0)put('crate',0,-Z+.7,{word:say(ore,'ore')});
  const cloth=count(items.lightClothes)+count(items.woolCoat)+count(items.leatherClothes);if(cloth)put('chest',1.3,-Z+.6,{word:say(cloth,'clothes')});if(age>=1)put('shelf',-X+2.9<X-3?0:0,-Z+.3-.0,{n:4});if(age>=8)put('lamp',0,0);
  if(ore>0)for(const q of things)if(q.k==='shelf')q.k='hide';
 }else if(kind==='hall'){
  put('bigfire',0,.4);for(const s of [-1,1]){put('table',s*X*.52,.2,{r:1});put('bench',s*(X*.52-.85),.2,{r:1});put('bench',s*(X*.52+.85),.2,{r:1});}
  put('seat',0,-Z+1);put('banner',-1.5,-Z+.12);put('banner',1.5,-Z+.12);
  const arms=age>=6?count(items.rifle):count(t?.spears)+count(t?.blades)+count(t?.bows);put('rack',X-.4,-Z+1.6,{r:1,n:Math.min(8,arms),word:mine?`${arms} ${age>=6?'rifles':'weapons'}`:undefined});put('chest',-X+.6,-Z+1);if(age>=8)put('lamp',0,0);
 }else if(kind==='barracks'){
  const arms=age>=6?count(items.rifle):count(t?.spears)+count(t?.blades)+count(t?.bows);put('rack',0,-Z+.4,{n:Math.min(8,arms),word:mine?`${arms} ${age>=6?'rifles':'weapons'}`:undefined});for(let i=0;i<8;i++){const z=-Z+1.9+Math.floor(i/2)*2.2;if(z>Z-1.5)break;beds.push({k:'bed',x:(i%2?1:-1)*(X-.62),z});}for(const q of beds)things.push(q);put('fire',0,.3);put('banner',-1.6,-Z+.12);if(age>=8)put('lamp',0,0);
 }else if(kind==='shop'){
  put('table',-X+1.4,-Z+.8);put('shelf',X-1.2,-Z+.3,{n:6});if(b.type==='tailor'){put('loom',X-1,-.2);put('chest',-X+.6,.6);}else if(b.type==='forge'||b.type==='smithy'){put('bigfire',0,-Z+1.1);put('anvil',.2,.4);put('crate',X-.7,Z-1.4);}else{put('bench',-X+1.4,-Z+1.6);put('logs',X-1.05,Z-1.4);put('basket',-X+.6,Z-.8);}if(b.type!=='forge'&&b.type!=='smithy')put('fire',0,.6);if(age>=8)put('lamp',0,0);
 }else{put('altar',0,-Z+1);for(const s of [-1,1]){put('candle',s*1.35,-Z+1);put('banner',s*2.2,-Z+.12);for(let i=0;i<4;i++){const z=-Z+3+i*1.35;if(z<Z-1.3)put('bench',s*X*.45,z);}}}
 if(age>=6)modern(things,kind,X,Z,age);
 // the people under this roof: abed by night, round the fire by day
 const night=g.isNight(),fire=things.find(q=>q.k==='fire'||q.k==='bigfire'||q.k==='sofa');let seat=0;
 for(const u of inside.slice(0,12)){const bed=night?beds.shift():undefined;if(bed)people.push({id:u.id,x:bed.x,z:bed.z,yaw:(bed.r??0)%2?Math.PI/2:0,does:'sleep'});else{const a=2.2+seat*.95,R=1.35;people.push({id:u.id,x:(fire?.x??0)+Math.sin(a)*R,z:(fire?.z??0)+Math.cos(a)*R,yaw:a+Math.PI,does:(['sitTalk','sit','eat'] as const)[seat++%3]});}}
 if(kind==='hall'){const l=g.state.units.find((u:Unit)=>u.team===b.team&&u.type==='leader'&&u.hp>0&&u.shelterId===undefined&&Math.hypot(u.x-b.x,u.z-b.z)<16);if(l)people.push({id:l.id,x:0,z:-Z+1,yaw:0,does:'throne'});}
 return{kind,round,w,d,h,age,name:BUILDINGS[b.type]?.name??b.type,things,people};
}
/** A dwelling of its age, with those who are at home: abed by night, about the fire by day. */
function homePlan(g:Game,b:Building):RoomPlan{
 const t=g.tribe(b.team),age=Math.min(10,t?.age??0),round=b.type==='hut'&&age<6,home=round?roundHome(age):houseHome(b.type==='hut'?age:Math.max(2,age)),things=home.things,people:RoomPlan['people']=[],night=g.isNight(),beds=home.beds.map(q=>({...q}));
 const fire=things.find(q=>['hearthstone','longhearth','brazier','brickhearth','inglenook','range','tilefire','settee','cornersofa','roundtable'].includes(q.k)),free=(x:number,z:number)=>(round?Math.hypot(x,z)<home.w/2-.6:Math.abs(x)<home.w/2-.5&&Math.abs(z)<home.d/2-.6)&&!people.some(p=>Math.hypot(p.x-x,p.z-z)<.6)&&!things.some(q=>{const [w,d]=sizeOf(q);return w>0&&Math.abs(q.x-x)<w/2+.25&&Math.abs(q.z-z)<d/2+.25;});
 let seat=0;for(const u of g.state.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&u.shelterId===b.id).slice(0,8)){const bed=night?beds.shift():undefined;if(bed){people.push({id:u.id,x:bed.x,z:bed.z,yaw:(bed.r??0)%2?Math.PI/2:0,does:'sleep'});continue;}
  for(let i=0;i<40;i++){const a=.7+(seat+i)*2.4,R=1.25+(i%5)*.35,x=(fire?.x??0)+Math.sin(a)*R,z=(fire?.z??0)+Math.cos(a)*R;if(!free(x,z))continue;people.push({id:u.id,x,z,yaw:Math.atan2((fire?.x??0)-x,(fire?.z??0)-z),does:(['sitTalk','sit','eat'] as const)[seat%3]});break;}seat++;}
 return{kind:'home',round,w:home.w,d:home.d,h:home.h,age,name:BUILDINGS[b.type]?.name??b.type,things,people,home};
}
/** The inside of a workplace, with those who are at work there now. */
function workPlan(g:Game,b:Building,r:WorkRoom):RoomPlan{
 const t=g.tribe(b.team),age=t?.age??0,w=Math.max(r.min?.[0]??4.8,Math.min(13,b.w*1.2)),d=Math.max(r.min?.[1]??5,Math.min(12,b.d*1.2)),{things,stand}=layRoom(r,w,d,k=>SIZE[k]),people:RoomPlan['people']=[],later=age>=8||r.look==='works'&&age>=7;
 const arms=age>=6?Math.floor((t?.items as Record<string,number>|undefined)?.rifle??0):Math.floor((t?.spears??0)+(t?.blades??0)+(t?.bows??0));for(const q of things)if(q.k==='rack'){q.n=Math.min(q.n??8,arms);if(b.team===0)q.word=`${arms} ${age>=6?'rifles':'weapons'}`;else delete q.word;}
 if(age>=7)for(const q of things)if(q.k==='bigfire')q.k='stove';if(later)things.push({k:'lamp',x:0,z:0});
 const here=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&!u.boat&&(u.shelterId===b.id||u.node?.id===b.id||u.shelterId===undefined&&u.order!=='move'&&u.order!=='idle'&&u.order!=='hold'&&Math.abs(u.x-b.x)<b.w/2+1.4&&Math.abs(u.z-b.z)<b.d/2+1.4));
 const does=r.does??['talk'];for(const [i,u] of here.slice(0,Math.min(4,stand.length)).entries()){const s=stand[i];people.push({id:u.id,x:s.x,z:s.z,yaw:s.yaw,does:does[i%does.length]});}
 return{kind:r.look,round:false,w,d,h:r.h,age,name:BUILDINGS[b.type]?.name??b.type,things,people};
}
/** Nobody in the age of engines cooks over an open fire in the middle of the floor: an iron stove by the wall, and later soft seats, a desk for the one who rules, and something to listen to. */
function modern(things:Thing[],kind:RoomKind,X:number,Z:number,age:number){
 const forge=things.some(t=>t.k==='anvil');
 for(let i=things.length-1;i>=0;i--){const t=things[i];
  if((t.k==='fire'||t.k==='bigfire'&&!forge)){if(kind==='hall'){if(age>=7)things.splice(i,1);else{t.k='stove';t.x=-X+.6;t.z=-Z+2.4;t.r=1;}}else{t.k='stove';t.x=kind==='home'?-X*.32:X-.6;t.z=-Z+.5;t.r=0;}}
  else if(t.k==='seat'&&age>=7){t.k='desk';}else if(t.k==='jar'&&age>=7)t.k='plant';}
 if(kind==='home'&&age>=7){things.push({k:'sofa',x:0,z:-.35});things.push({k:'screen',x:X*.34,z:-Z+.35});for(let i=things.length-1;i>=0;i--)if(things[i].k==='shelf'&&Math.abs(things[i].x)<.1)things.splice(i,1);}
 if(kind==='hall'&&age>=7){things.push({k:'screen',x:X-.5,z:.2,r:1});things.push({k:'plant',x:-X+.5,z:Z-.6});}
}
/** Whether feet fit here. */
export function roomFree(p:RoomPlan,a:number,c:number):boolean{const r=p.hull?.19:.28;if(p.round?Math.hypot(a,c)>p.w/2-.4:Math.abs(a)>halfAt(p,c)-r-(p.hull?.2:.08)||Math.abs(c)>p.d/2-r-.08)return false;for(const t of p.things){const [w,d]=sizeOf(t);if(w&&Math.abs(a-t.x)<w/2+r&&Math.abs(c-t.z)<d/2+r)return false;}return true;}
/** One step on the floor, round the furniture. */
export function roomStep(p:RoomPlan,x:number,z:number,dx:number,dz:number):{x:number;z:number}{
 const ok=(a:number,c:number)=>roomFree(p,a,c);
 if(!ok(x,z))return ok(x+dx,z+dz)||Math.hypot(x+dx,z+dz-p.d/2+1)<Math.hypot(x,z-p.d/2+1)?{x:x+dx,z:z+dz}:{x,z};
 const nx=ok(x+dx,z)?x+dx:x,nz=ok(nx,z+dz)?z+dz:z;return{x:nx,z:nz};
}
/** What the eye rests on in there. */
export function roomSeen(p:RoomPlan,x:number,z:number,yaw:number,names:(id:number)=>string):{what:'door'|'rack'|'person'|'thing';word:string;id:number}|null{
 const fx=-Math.sin(yaw),fz=-Math.cos(yaw),look=(tx:number,tz:number,far:number)=>{const d=Math.hypot(tx-x,tz-z);return d<far&&(d<.7||((tx-x)*fx+(tz-z)*fz)/d>.82)?d:Infinity;};
 let best:ReturnType<typeof roomSeen>=null,at=Infinity;const put=(d:number,v:NonNullable<typeof best>)=>{if(d<at){at=d;best=v;}};
 put(look(0,p.d/2,2.3),{what:'door',word:p.hull?'Go up':'Go out',id:0});for(const q of p.people)put(look(q.x,q.z,3.4),{what:'person',word:names(q.id),id:q.id});
 // only what is of use is told: arms to take, and how much lies in store. A thing one sees needs no caption (Boris, 29 Dec: "the drum gives the stroke, wtf is that")
 for(const t of p.things)if(t.word&&(t.k==='rack'||/^\d/.test(t.word)))put(look(t.x,t.z,2.6),{what:t.k==='rack'?'rack':'thing',word:t.word,id:0});return best;
}
