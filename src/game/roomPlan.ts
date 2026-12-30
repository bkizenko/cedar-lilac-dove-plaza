/** What stands inside a house, read from the running game: its size and age, the beds it really has, the goods really in store, and the people really under its roof. Plain numbers, no picture. */
import type {Game} from './sim';
import type {Building,Unit} from './types';
import {BUILDINGS} from './constants';
import {facesPlaza,nearestAnchor,plazaQuarterTurns} from './placementFacing';
import {buildingQuarterTurns} from './footprints';
import {HOME_SIZE,houseHome,roundHome,type HomePlan,type HomeThing} from './homeRooms';
import {CIVIC_SIZE,civicRoom,type CivicKind,type CivicThing} from './civicRooms';
import {WORK_ROOMS,WORK_SIZE,layRoom,type WorkRoom,type WorkThing} from './workRooms';
export type RoomKind='cabin'|'home'|'store'|'hall'|'shop'|'barracks'|'holy'|/** a gallery under a quarry */'mine'|/** a workplace: workRooms.ts */'craft'|'works'|'public';
export type ThingKind='fire'|'bed'|'shelf'|'jar'|'sack'|'crate'|'logs'|'stones'|'table'|'bench'|'rack'|'seat'|'banner'|'anvil'|'bigfire'|'altar'|'candle'|'lamp'|'chest'|'basket'|'loom'|'hide'|'stove'|'sofa'|'desk'|'screen'|'plant'|ShipThing|WorkThing|HomeThing|CivicThing;
/** What stands only in ships (ships/below.ts, drawn in scene/shipRoom.ts). */
export type ShipThing='gun'|'hammock'|'barrel'|'casks'|'coil'|'sailroll'|'bale'|'oarbench'|'drum'|'shields'|'ballast'|'fishline'|'ramhead'|'pump'|'capstan'|'mast'|'shot'|'keg'|'maptable'|'cookbox'|'millstone'|'pen'|'boiler'|'coal'|'steamengine'|'pipes'|'gauges'|'bunks'|'toolbench'|'container'|'pallet'|'drums'|'net'|'shipladder'|'heavygun'|'shells'|'lockers'|'radio'|'depth'|'torpedo'|'barbette'|'trolley'|'powdercase'|'aircraft'|'lift'|'bombs'|'propeller'|'tubes'|'cots'|'periscope'|'valves'|'diesel'|'console'|'holotable'|'bigscreen'|'capacitor'|'conduit'|'core'|'slugs'|'loader'|'garden'|'pod'|'reactordoor';
export type Thing={k:ThingKind;x:number;z:number;/** quarter turns */r?:number;/** how many spears in the rack, jars on the shelf */n?:number;/** what the eye reads */word?:string;/** its own footprint, as a wall has */w?:number;d?:number};
export type RoomPlan={/** a dwelling: its openings, roof and chamber (homeRooms.ts) */home?:HomePlan;/** the inside of a ship: its sides are her hull */hull?:import('./ships/below').HullLook;kind:RoomKind;round:boolean;w:number;d:number;h:number;age:number;name:string;things:Thing[];people:{id:number;x:number;z:number;yaw:number;does:string;/** somebody who means one harm */foe?:true;/** where he is in the motion, when it is not simply time */beat?:number}[]};
const KINDS:Record<string,RoomKind>={hut:'home',house:'home',warehouse:'store',raisedGranary:'store',titheBarn:'store',coldStore:'store',smokehouse:'store',townhall:'hall',workshop:'shop',tailor:'shop',forge:'shop',smithy:'shop',armoury:'barracks',barracks:'barracks',temple:'holy',monastery:'holy',market:'store',inn:'hall',guildHall:'hall',school:'hall',library:'hall',stables:'store',quarry:'mine'};
export const roomKind=(b:Pick<Building,'type'>):RoomKind|undefined=>KINDS[b.type]??WORK_ROOMS[b.type]?.look;
export const canEnter=(g:Game,b:Building)=>!!roomKind(b)&&b.hp>0&&g.finished(b)&&!b.plannedCost;
/** Quarter turns of a front as it is drawn: the turn it was given, or, for a home nobody turned, toward the hall (scene/world.ts dwellingYaw reckons the same). */
export function frontTurns(g:Game,b:Building):number{
 const own=buildingQuarterTurns(b);if(own||!facesPlaza(b.type,b.w,b.d))return own;const halls=g.state.buildings.filter(h=>h.type==='townhall'&&h.team===b.team&&g.finished(h));
 return plazaQuarterTurns(b.x,b.z,nearestAnchor(b.x,b.z,halls.length?halls:[g.campOf(b.team)]));
}
/** Whether somebody stands before the door: the middle of the front, wherever that looks. */
export function atDoor(g:Game,u:{x:number;z:number},b:Building):boolean{
 const a=frontTurns(g,b)*Math.PI/2,s=Math.sin(a),c=Math.cos(a),dx=u.x-b.x,dz=u.z-b.z,on=dx*s+dz*c,by=dx*c-dz*s,odd=Math.abs(s)>.5,deep=(odd?b.w:b.d)/2,wide=odd?b.d:b.w;return on>deep-.8&&on<deep+3.2&&Math.abs(by)<Math.max(1.7,wide*.3);
}
/** Footprint of a thing, for the feet. */
export const SIZE:Record<ThingKind,[number,number]>={...WORK_SIZE,...HOME_SIZE,...CIVIC_SIZE,fire:[1.1,1.1],bigfire:[1.8,1.8],bed:[.95,2],shelf:[1.6,.45],jar:[.55,.55],sack:[.7,.55],crate:[.8,.8],logs:[1.8,.9],stones:[1.2,1],table:[2.2,.95],bench:[2,.4],rack:[2,.4],seat:[1,.9],banner:[0,0],anvil:[.8,.5],altar:[1.9,.8],candle:[.3,.3],lamp:[0,0],chest:[.95,.6],basket:[.6,.6],loom:[1.5,.6],hide:[0,0],stove:[.8,.7],sofa:[2,.85],desk:[1.9,.85],screen:[.9,.4],plant:[.45,.45],
 gun:[1,1.9],hammock:[0,0],barrel:[.6,.6],casks:[1.2,1.1],coil:[.6,.6],sailroll:[.5,2],bale:[1.1,.9],oarbench:[.5,.95],drum:[.4,.4],shields:[1,.4],ballast:[0,0],fishline:[0,0],ramhead:[1.2,1],pump:[.4,.4],capstan:[1,1],mast:[.36,.36],shot:[.9,.2],keg:[.45,.45],maptable:[1.7,1.1],cookbox:[1.1,.9],millstone:[.9,.9],pen:[1.4,1.4],boiler:[1.9,2.6],coal:[1.9,1.3],steamengine:[1.7,3],pipes:[0,0],gauges:[1.4,.2],bunks:[.9,2],toolbench:[1.9,.7],container:[2.3,2.3],pallet:[1.2,1.2],drums:[1.3,.9],net:[0,0],shipladder:[.5,.3],heavygun:[1.4,2.4],shells:[1.3,.8],lockers:[1.6,.5],radio:[1.5,.7],depth:[1.5,.9],torpedo:[3.3,.6],barbette:[3.1,3.1],trolley:[.8,1.5],powdercase:[1.6,.9],aircraft:[2.6,3.6],lift:[3.6,3.4],bombs:[2,1.3],propeller:[1.8,.3],tubes:[2.6,.5],cots:[0,0],periscope:[.6,.6],valves:[1.6,.4],diesel:[.9,2.9],console:[1.3,.8],holotable:[1.6,1.6],bigscreen:[0,0],capacitor:[.75,.7],conduit:[0,0],core:[2.4,2.4],slugs:[1.4,.7],loader:[1,1],garden:[1.7,.6],pod:[1,2.05],reactordoor:[1.4,.4]};
/** Half the width where one stands: a ship narrows toward her bow, which is the far end of the room. */
export function halfAt(p:RoomPlan,z:number){const X=p.w/2,h=p.hull;if(!h||h.bow>=1)return X;const t=Math.max(0,Math.min(1,(-z-p.d*.08)/(p.d*.42)));return X*(1-(1-h.bow)*t*t);}
export const sizeOf=(t:Thing):[number,number]=>{const [w,d]=t.w!==undefined?[t.w,t.d??.16]:SIZE[t.k];return (t.r??0)%2?[d,w]:[w,d];};
export function roomPlan(g:Game,b:Building):RoomPlan|null{
 if((b.type as string)==='quarry')return minePlan(g,b);
 const work=WORK_ROOMS[b.type];if(work)return workPlan(g,b,work);if((b.type as string)==='hut'||(b.type as string)==='house')return homePlan(g,b);
 const kind=roomKind(b),as=CIVIC[b.type]??(kind==='store'?'store':kind==='hall'?'hall':undefined);if(!kind||!as)return null;const t=g.tribe(b.team),age=Math.min(10,t?.age??0),low=as==='tailor'||as==='joiner'||as==='smith',w=Math.max(low?5.8:6.4,Math.min(13,b.w*1.12)),d=Math.max(low?6.2:6.6,Math.min(13,b.d*1.12)),h=as==='hall'?age===3?5:age>=8?3.6:age>=5?4.6:3.1:as==='holy'?age===3?5:age>=9?3.8:4.2:as==='store'||as==='market'?age>=7?4.2:3:low?2.9:3;
 const items=(t?.items??{}) as Record<string,number>,n=(v:number|undefined)=>Math.floor(v??0),home=civicRoom(as,age,w,d,h,{food:n(t?.food),wood:n(t?.wood),stone:n(t?.stone),ore:n(t?.copper)+n(t?.iron),clothes:n(items.lightClothes)+n(items.woolCoat)+n(items.leatherClothes),arms:age>=6?n(items.rifle):n(t?.spears)+n(t?.blades)+n(t?.bows),mine:b.team===0,gun:age>=6},b.team===0),things=home.things,people:RoomPlan['people']=[],plan:RoomPlan={kind,round:false,w,d,h,age,name:b.team===0&&as==='holy'?b.type==='monastery'?'Monastery':'Church':BUILDINGS[b.type]?.name??b.type,things,people,home};
 // the people under this roof: abed by night, sitting or standing about by day
 const night=g.isNight(),beds=home.beds.map(q=>({...q})),free=(x:number,z:number)=>roomFree(plan,x,z)&&!people.some(p=>Math.hypot(p.x-x,p.z-z)<.75);let seat=0;const forms=things.filter(q=>q.k==='form'||q.k==='pew'||q.k==='councilbench').flatMap(q=>[-.8,0,.8].map(o=>({x:q.x+((q.r??0)%2?0:o),z:q.z+((q.r??0)%2?o:0),yaw:q.k==='form'?((q.r??0)%2?(q.x>0?-1:1)*Math.PI/2:0):(q.r??0)*Math.PI/2})));
 for(const u of g.state.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&u.shelterId===b.id).slice(0,14)){const bed=night?beds.shift():undefined;if(bed){people.push({id:u.id,x:bed.x,z:bed.z,yaw:(bed.r??0)%2?Math.PI/2:0,does:'sleep'});continue;}const place=forms.splice(seat*5%Math.max(1,forms.length),1)[0];if(place&&seat%3!==2){people.push({id:u.id,...place,does:kind==='holy'?'sit':(['sitTalk','eat','sit'] as const)[seat%3]});seat++;continue;}for(let i=0;i<40;i++){const a=seat*1.7+i*2.4,R=1.2+(i%6)*.45,x=Math.sin(a)*R,z=Math.cos(a)*R;if(!free(x,z))continue;people.push({id:u.id,x,z,yaw:a+Math.PI,does:seat%2?'talk':'listen'});break;}seat++;}
 if(as==='hall'){const l=g.state.units.find((u:Unit)=>u.team===b.team&&u.type==='leader'&&u.hp>0&&u.shelterId===undefined&&Math.hypot(u.x-b.x,u.z-b.z)<16),s=things.find(q=>q.k==='highseat')??things.find(q=>q.k==='desk');if(l&&s)people.push({id:l.id,x:s.x,z:s.z+(s.k==='desk'?-.62:.05),yaw:0,does:'throne'});}
 return plan;
}
const CIVIC:Record<string,CivicKind>={townhall:'hall',mootHall:'hall',guildHall:'hall',inn:'inn',school:'hall',library:'hall',temple:'holy',monastery:'holy',barracks:'barracks',armoury:'armoury',market:'market',forge:'smith',smithy:'smith',workshop:'joiner',tailor:'tailor'};
/** A dwelling of its age, with those who are at home: abed by night, about the fire by day. */
function homePlan(g:Game,b:Building):RoomPlan{
 const t=g.tribe(b.team),age=Math.min(10,t?.age??0),round=b.type==='hut'&&age<6,home=round?roundHome(age):houseHome(b.type==='hut'?age:Math.max(2,age)),things=home.things,people:RoomPlan['people']=[],night=g.isNight(),beds=home.beds.map(q=>({...q}));
 const fire=things.find(q=>['hearthstone','longhearth','brazier','brickhearth','inglenook','range','tilefire','settee','cornersofa','roundtable'].includes(q.k)),free=(x:number,z:number)=>(round?Math.hypot(x,z)<home.w/2-.6:Math.abs(x)<home.w/2-.5&&Math.abs(z)<home.d/2-.6)&&!people.some(p=>Math.hypot(p.x-x,p.z-z)<.6)&&!things.some(q=>{const [w,d]=sizeOf(q);return w>0&&Math.abs(q.x-x)<w/2+.25&&Math.abs(q.z-z)<d/2+.25;});
 let seat=0;for(const u of g.state.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&u.shelterId===b.id).slice(0,8)){const bed=night?beds.shift():undefined;if(bed){people.push({id:u.id,x:bed.x,z:bed.z,yaw:(bed.r??0)%2?Math.PI/2:0,does:'sleep'});continue;}
  for(let i=0;i<40;i++){const a=.7+(seat+i)*2.4,R=1.25+(i%5)*.35,x=(fire?.x??0)+Math.sin(a)*R,z=(fire?.z??0)+Math.cos(a)*R;if(!free(x,z))continue;people.push({id:u.id,x,z,yaw:Math.atan2((fire?.x??0)-x,(fire?.z??0)-z),does:(['sitTalk','sit','eat'] as const)[seat%3]});break;}seat++;}
 return{kind:'home',round,w:home.w,d:home.d,h:home.h,age,name:b.type==='temple'&&b.team!==0?'Temple':BUILDINGS[b.type]?.name??b.type,things,people,home};
}
/** The gallery driven in from the quarry: props, a way for the ore, the face at the far end where people are at it. */
function minePlan(g:Game,b:Building):RoomPlan{
 const age=Math.min(10,g.tribe(b.team)?.age??0),w=4.4,d=17,things:Thing[]=[{k:'stones',x:-1.35,z:-5.6,word:'Broken rock'},{k:age>=5?'crate':'basket',x:1.6,z:-3.4,word:'Tools'},{k:'stones',x:1.45,z:2.6},{k:age>=7?'barrel':'jar',x:-1.75,z:4.6,word:age>=7?'Water for the drills':'Water'},{k:'logs',x:1.5,z:5.6,r:1,word:'Pit props'}],people:RoomPlan['people']=[];
 const here=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&!u.boat&&(u.node?.id===b.id||u.shelterId===b.id));for(const [i,u] of here.slice(0,4).entries())people.push({id:u.id,x:[-.85,.85,0,-1.5][i],z:[-7.1,-6.9,-5.4,-1.5][i],yaw:[Math.PI,Math.PI,Math.PI*.9,Math.PI/2][i],does:'smith'});
 return{kind:'mine',round:false,w,d,h:2.5,age,name:'Mine',things,people};
}
/** The inside of a workplace, with those who are at work there now. */
function workPlan(g:Game,b:Building,r:WorkRoom):RoomPlan{
 const t=g.tribe(b.team),age=t?.age??0,w=Math.max(r.min?.[0]??4.8,Math.min(13,b.w*1.2)),d=Math.max(r.min?.[1]??5,Math.min(12,b.d*1.2)),{things,stand}=layRoom(r,w,d,k=>SIZE[k]),people:RoomPlan['people']=[],later=age>=8||r.look==='works'&&age>=7;
 const arms=age>=6?Math.floor((t?.items as Record<string,number>|undefined)?.rifle??0):Math.floor((t?.spears??0)+(t?.blades??0)+(t?.bows??0));for(const q of things)if(q.k==='rack'){q.n=Math.min(q.n??8,arms);if(b.team===0)q.word=`${arms} ${age>=6?'rifles':'weapons'}`;else delete q.word;}
 if(age>=7)for(const q of things)if(q.k==='bigfire')q.k='stove';if(later)things.push({k:'lamp',x:0,z:0});
 const here=g.state.units.filter(u=>u.team===b.team&&u.hp>0&&!u.prisoner&&!u.boat&&(u.shelterId===b.id||u.node?.id===b.id||u.shelterId===undefined&&u.order!=='move'&&u.order!=='idle'&&u.order!=='hold'&&Math.abs(u.x-b.x)<b.w/2+1.4&&Math.abs(u.z-b.z)<b.d/2+1.4));
 const does=r.does??['talk'];for(const [i,u] of here.slice(0,Math.min(4,stand.length)).entries()){const s=stand[i];people.push({id:u.id,x:s.x,z:s.z,yaw:s.yaw,does:does[i%does.length]});}
 // walls, windows and roof of its age: high ones for works and public halls
 const windows:HomePlan['windows']=[],tall=r.look==='craft'?.9:r.look==='public'?1.3:1.1,sill=r.look==='craft'?1.35:Math.min(r.h-tall-.45,r.look==='works'?2.1:1.5),old=age<=3;for(let z=-d/2+1.5;z<=d/2-1.3;z+=2.6)for(const s of [-1,1] as const)windows.push({s,at:z,y:old?1.7:sill,w:old?.7:r.look==='works'?1.5:1,h:old?.5:tall});
 const home:HomePlan={w,d,h:r.h,rise:age>=8||age===3||r.look==='works'&&age>=6?0:Math.min(3.4,w*.3),windows:things.some(t=>t.k==='reactordoor'||t.k==='cell')?[]:windows,things,beds:[],bedY:.5};
 return{kind:r.look,round:false,w,d,h:r.h,age,name:b.type==='temple'&&b.team!==0?'Temple':BUILDINGS[b.type]?.name??b.type,things,people,home};
}
// The seven overlapping tread footprints in shipRoom.ts extend to the stern walking limit.
const STAIR_HALF_WIDTH=.4,STAIR_REACH=.15+.95*6.7/7.4+.12;
/** The floor landing at the foot of the companion stairs, or just inside a building door. */
export const roomEntry=(p:RoomPlan)=>({x:0,z:p.d/2-(p.hull?1.4:p.round?1.1:.9)});
/** Whether feet fit here. */
export function roomFree(p:RoomPlan,a:number,c:number):boolean{
 const r=p.hull?.19:.28;
 if(p.round?Math.hypot(a,c)>p.w/2-.4:Math.abs(a)>halfAt(p,c)-r-(p.hull?.2:.08)||Math.abs(c)>p.d/2-r-.08)return false;
 if(p.hull&&Math.abs(a)<STAIR_HALF_WIDTH+r&&c>p.d/2-STAIR_REACH-r)return false;
 for(const t of p.things){const [w,d]=sizeOf(t);if(w&&Math.abs(a-t.x)<w/2+r&&Math.abs(c-t.z)<d/2+r)return false;}
 return true;
}
/** One step on the floor, round the furniture. */
export function roomStep(p:RoomPlan,x:number,z:number,dx:number,dz:number):{x:number;z:number}{
 const ok=(a:number,c:number)=>roomFree(p,a,c);
 if(!ok(x,z)){
  const landing=p.hull?roomEntry(p).z:p.d/2-1;
  return ok(x+dx,z+dz)||Math.hypot(x+dx,z+dz-landing)<Math.hypot(x,z-landing)?{x:x+dx,z:z+dz}:{x,z};
 }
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
