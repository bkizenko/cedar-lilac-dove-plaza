/** Peoples who never settle. A clan has tents, a fire and a fold for its beasts, and lives on them. With every season it strikes the tents and walks to other grass, along a round of camps it comes back to.
 * It trades meat, hides and wool with villages near its camp, defends itself, and when it is beaten it is gone overnight. The player can live the same way: a camp of huts and hearths can be moved (nomadicCamp.ts).
 * All clans are invented: some come from grass and horses, some from dry land, goats and black tents. */
import {newFleece} from './sheep';
import type {Game} from './sim';
import type {BldType,Building,GameState,Livestock,Unit} from './types';
import {freshTribe} from './civs/landing';
import {ensureSkins} from './skinState';
import {skinById} from '../scene/civSkin';
import {BUILDINGS} from './constants';
import {hash32} from './rulerCore';
import {herdMaturity,herdRules} from './animalSpecies';
import {recycleBuildingStore} from './buildingStores';
import {calendar,isDependent} from './settlement';
import {yearSecondsOf} from './calendarPacing';
import {penHousingCapacity} from './penGeometry';
import {receiveFood} from './pantry';
import {penWorthRobbing,rustle} from './rustling';
import {SURVIVAL_RULES} from './survivalNeeds';
import {registerStateSanitizer,registerTickHook} from './extensions';
type P={x:number;z:number};
export type Clan={team:number;kind:'horse'|'desert';/** camps of their round, and which one now */round:P[];at:number;phase:'camp'|'walk';/** when this phase began, and the season they last moved in */since:number;season:number;/** who is on the way to a village with goods, and where */caravan?:{ids:number[];to:number;until:number;back?:1;traded?:1};/** season in which they last traded */traded?:number;/** riders out to drive off a beast: whose fold, until when */raid?:{ids:number[];pen:number;until:number};raided?:number;fled?:1};
export type NomadState={version:1;clans:Clan[];/** no clan before this time */next:number};
export const NOMADS={every:2,firstYear:.35,/** and another after so many years, while there is room */years:3,most:2,people:[12,18],riders:4,herd:[8,14],herdMost:22,/** metres between a camp and any town, and between two camps */fromTown:120,step:[130,330],camps:4,/** water this near */water:85,arrive:22,/** they give up on stragglers */walkSeconds:260,/** a village this near is worth a visit */trade:420,/** milk and meat of one beast for a year feeds so many */feeds:1.5,/** a herd smaller than this is made up from other people's folds */poor:9,/** shortest stay in one camp, as a share of a season */stay:.5,/** an enemy this near is met; so many times their number and they leave */alarm:55,outnumbered:2.2} as const;
const R=NOMADS,dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
const NAMES={horse:['Tarkhun','Ulgai','Sevren','Oroi','Kemesh','Baldag'],desert:['Sarihan','Azzarun','Ishtalin','Qadrun','Hamarat','Zuhayin']} as const;
const st=(g:Game)=>g.state as GameState&{nomads?:NomadState};
export const clansOf=(g:{state:GameState}):readonly Clan[]=>(g.state as GameState&{nomads?:NomadState}).nomads?.clans??[];
/** People without a town, led by their own rules (autoScope.ts and tickTribe leave them alone). */
export const isNomad=(g:{state:GameState},team:number)=>team>3&&clansOf(g).some(c=>c.team===team);
/** Where their tents stand, or where they are bound. */
export const clanCamp=(g:{state:GameState},team:number):P|undefined=>{if(team<=3)return undefined;const c=clansOf(g).find(c=>c.team===team);return c&&c.round[c.at];};
/** The riders of the dry lands sit on camels. */
export const ridesCamel=(g:{state:GameState},team:number)=>team>3&&clansOf(g).some(c=>c.team===team&&c.kind==='desert');
const folk=(g:Game,t:number)=>g.state.units.filter(u=>u.team===t&&u.hp>0&&!u.prisoner);
const armed=(u:Unit)=>!!u.militia||!['worker','leader'].includes(u.type);
const leads=(u:Unit)=>(u as Unit&{rustling?:number}).rustling!==undefined;
const roll=(g:Game,...k:(string|number)[])=>hash32(g.state.seed,'nomads',...k)/4294967296;

/** Is this ground good for a camp: dry, open, near water, far from towns, and can one walk there? */
function goodGround(g:Game,p:P,from:P|null,taken:readonly P[]):boolean{
 const half=g.world.size/2-45;if(Math.abs(p.x)>half||Math.abs(p.z)>half||!g.walkable(p.x,p.z)||g.height(p.x,p.z)<g.waterAt(p.x,p.z)+1)return false;
 if(g.state.buildings.some(b=>b.hp>0&&(b.type==='townhall'?dist(b,p)<R.fromTown:dist(b,p)<30))||taken.some(q=>dist(p,q)<90))return false;
 for(let k=0;k<8;k++){const a=k*Math.PI/4,x=p.x+Math.cos(a)*13,z=p.z+Math.sin(a)*13;if(!g.walkable(x,z)||Math.abs(g.height(x,z)-g.height(p.x,p.z))>2.6)return false;}
 if(from&&!g.workBoard.connected(g,from.x,from.z,p.x,p.z))return false;
 for(let r=20;r<=R.water;r+=13)for(let k=0;k<12;k++){const a=k*Math.PI/6,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;if(Math.abs(x)<g.world.size/2&&Math.abs(z)<g.world.size/2&&g.waterAt(x,z)>g.height(x,z)+.2)return true;}
 return false;
}
function look(g:Game,from:P,salt:number,taken:readonly P[],near:number=R.step[0],far:number=R.step[1]):P|null{
 for(let i=0;i<70;i++){const a=roll(g,salt,i,'a')*Math.PI*2,r=near+roll(g,salt,i,'r')*(far-near),p={x:Math.round(from.x+Math.cos(a)*r),z:Math.round(from.z+Math.sin(a)*r)};if(goodGround(g,p,from,taken))return p;}return null;
}
const herdOf=(g:Game,c:Clan)=>(g.state.livestock??[]).filter(a=>a.team===c.team&&a.hp>0);
const roomFor=(g:Game,c:Clan,species:string)=>g.state.buildings.find(b=>b.team===c.team&&b.type==='pen'&&b.hp>0&&(g.state.livestock??[]).reduce((n,a)=>a.pen===b.id&&a.hp>0?n+herdRules(a.species).places:n,0)+herdRules(species).places<=penHousingCapacity(b));
/** Tents, a fire and a fold, raised in an hour from what the beasts carried. */
function pitch(g:Game,c:Clan,at:P):boolean{
 const put=(type:BldType,r0:number,a0:number):Building|null=>{for(let r=r0;r<r0+18;r+=2)for(let k=0;k<10;k++){const a=a0+k*.63,x=at.x+Math.cos(a)*r,z=at.z+Math.sin(a)*r;if(!g.placementValid(type,x,z,c.team))continue;const b=g.makeBld(type,x,z,c.team);b.build=1;b.hp=b.maxHp;delete b.plannedCost;if(b.type==='hut'&&b.fabric){b.fabric.built.camp=true;b.fabric.built.era=0;}g.state.buildings.push(b);return b;}return null;};
 const map=g.world.camps.find(s=>s.team===c.team);if(map)Object.assign(map,at);
 put('hearth',4,0);const n=Math.max(2,Math.ceil(folk(g,c.team).length/Math.max(3,BUILDINGS.hut.pop)));for(let i=0;i<Math.min(6,n);i++)put('hut',9,i*Math.PI*2/Math.min(6,n));put('pen',17,1.2);
 // as many folds as the beasts need; one that finds no place is eaten
 for(const a of g.state.livestock??[])if(a.team===c.team&&a.hp>0)a.pen=-1;
 for(const a of herdOf(g,c)){const pen=roomFor(g,c,a.species)??((p:Building|null)=>p)(put('pen',17,1.2+roll(g,a.id,'fold')*6));if(!pen){if(a.ledBy===undefined){a.hp=0;a.carcass=undefined;}continue;}delete a.ledBy;a.pen=pen.id;a.x=pen.x+(roll(g,a.id,'x')-.5)*pen.w*.6;a.z=pen.z+(roll(g,a.id,'z')-.5)*pen.d*.6;a.y=g.height(a.x,a.z);}
 g.state.walkDirty=true;g.workBoard.reset();return true;
}
/** Nobody shears or tames a beast that is on the rope, and no beast is led by somebody who is gone. */
function letGo(s:Pick<GameState,'units'|'livestock'>){
 if(!s.livestock?.some(a=>a?.ledBy!==undefined))return;const by=new Map(s.units.map(u=>[u.id,u]));const led=new Set<number>();
 for(const a of s.livestock){if(a.ledBy===undefined)continue;const u=by.get(a.ledBy);if(!u||u.hp<=0||u.prisoner||!(a.hp>0))delete a.ledBy;else led.add(a.id);}
 for(const u of s.units){if(u.husbandryWork?.animal!==undefined&&led.has(u.husbandryWork.animal)){delete u.husbandryWork;if(u.order==='hold')u.order='idle';}if(u.tamingWork&&led.has(u.tamingWork.animal)){delete u.tamingWork;if(u.order==='hold')u.order='idle';}}
}
registerStateSanitizer('nomads:led',(s:GameState)=>{if(Array.isArray(s.livestock)&&Array.isArray(s.units))letGo(s);});
/** Everything comes down. The beasts go on a rope behind those who walk. */
function strike(g:Game,c:Clan){
 const people=folk(g,c.team).filter(u=>!c.caravan?.ids.includes(u.id));let i=0;for(const a of g.state.livestock??[])if(a.team===c.team&&a.hp>0&&people.length)a.ledBy=people[i++%people.length].id;
 letGo(g.state);
 for(const u of folk(g,c.team))if(u.shelterId)delete u.shelterId;for(const b of [...g.state.buildings])if(b.team===c.team&&b.hp>0){recycleBuildingStore(g,b);b.queue=[];b.hp=0;b.dismantled=true;}g.state.walkDirty=true;g.workBoard.reset();
}
function send(g:Game,u:Unit,p:P,why:string,spread=7){const a=u.id*2.4,q=g.nearestWalk(u,p.x+Math.cos(a)*spread,p.z+Math.sin(a)*spread)??p;u.target=null;u.node=null;u.job=null;u.order='move';u.stationOnArrival=undefined;u.tx=q.x;u.tz=q.z;u.workReason=why;g.invalidateRoute(u);}
export function startWalk(g:Game,c:Clan,to?:P){
 const here=c.round[c.at],next=(c.at+1)%Math.max(1,c.round.length),half=g.world.size;let goal=to??c.round[next];
 if(!to&&(!goal||next===c.at||!goodGround(g,goal,here,[]))){const fresh=look(g,here,Math.floor(g.state.time),[here])??look(g,here,Math.floor(g.state.time)+1,[here],90,Math.min(600,half));if(!fresh)return false;goal=fresh;c.round[next===c.at?c.round.push(goal)-1:next]=goal;}
 if(to){c.round=[here,to];c.at=1;}else c.at=next===c.at?c.round.length-1:next;
 strike(g,c);c.phase='walk';c.since=g.state.time;delete c.caravan;for(const u of folk(g,c.team))send(g,u,c.round[c.at],'Moving with the herd');return true;
}
/** A clan comes over the edge of the land. */
export function landClan(g:Game,kind:Clan['kind'],salt=0):Clan|null{
 const S=(st(g).nomads??={version:1,clans:[],next:0}),spots=g.state.tribes.filter(t=>t.alive&&t.id!==3).map(t=>g.campOf(t.id));let site:P|null=null;
 for(let i=0;i<spots.length*2&&!site;i++)site=look(g,spots[(i+salt)%spots.length],salt*97+i,S.clans.flatMap(c=>c.round),160,460);if(!site)return null;
 const team=g.state.tribes.length,names=NAMES[kind],name=names[Math.floor(roll(g,'name',salt)*names.length)];if(g.state.tribes.some(t=>t.name===name))return null;
 const t=freshTribe(g,team,name,hash32(g.state.seed,'nomads',salt),'landSeekers');t.hostile=false;t.aggro=kind==='horse'?.55:.4;t.age=Math.max(0,Math.min(3,g.tribe(0).age));t.wood=60;g.state.tribes.push(t);
 const look0=skinById(kind==='horse'?'civ:steppan':'civ:sandrill'),sk=ensureSkins(g.state);if(look0)sk.slots[String(team)]={...look0,id:`${look0.id}:${team}`} as typeof look0;
 const c:Clan={team,kind,round:[site],at:0,phase:'camp',since:g.state.time,season:seasonNo(g)};S.clans.push(c);S.next=g.state.time+yearSecondsOf(g.state)*R.years;let last=site;for(let i=1;i<R.camps;i++){const p=look(g,last,salt*131+i,c.round);if(!p)break;c.round.push(p);last=p;}
 const n=Math.round(R.people[0]+roll(g,salt,'n')*(R.people[1]-R.people[0]));for(let i=0;i<n;i++){const a=i*2.4,u=g.spawnUnit(i<R.riders?'cavalry':'worker',site.x+Math.cos(a)*(4+i*.3),site.z+Math.sin(a)*(4+i*.3),team);if(g.state.clothingVersion===1)u.garment={item:kind==='horse'?'hideCoat':'lightClothes',condition:.8} as Unit['garment'];if(u.type==='cavalry')u.horse='light';u.order='idle';}
 const kinds=kind==='horse'?(['horse','sheep','sheep'] as const):(['camel','goat','goat'] as const),beasts=Math.round(R.herd[0]+roll(g,salt,'h')*(R.herd[1]-R.herd[0]));for(let i=0;i<beasts;i++)beast(g,c,kinds[i%3],true);pitch(g,c,site);
 feed(g,c);return c;
}
function beast(g:Game,c:Clan,species:'horse'|'sheep'|'goat'|'camel',grown=false){
 const home=c.round[c.at],pen=grown?{...home,id:-1,w:10,d:10}:roomFor(g,c,species);if(!pen)return;const id=g.id(),x=pen.x+(roll(g,id,'x')-.5)*pen.w*.6,z=pen.z+(roll(g,id,'z')-.5)*pen.d*.6,hp=species==='goat'||species==='sheep'?2:6;
 (g.state.livestock??=[]).push({id,species,x,y:g.height(x,z),z,facing:id%6,vx:0,vz:0,wanderT:id%4,fly:0,hp,maxHp:hp,scale:1,adultScale:1,team:c.team,pen:pen.id,sex:id%3?'female':'male',born:g.state.time-(grown?herdMaturity(species,g.state):0),tamedAt:g.state.time,hunger:5,milk:0,pregnancy:0,...(species==='sheep'?{fleece:newFleece(grown?1:0)}:{})} as Livestock);
}
const seasonNo=(g:Game)=>{const k=calendar(g);return k.year*4+k.phase;};
/** They live on milk, blood and meat of what they keep, and the beasts on the grass where they stand. */
function feed(g:Game,c:Clan){
 const t=g.tribe(c.team),n=folk(g,c.team).length,herd=herdOf(g,c),share=Math.min(1,herd.length*R.feeds/Math.max(1,n)),want=n*4*share;if(t.food<want)receiveFood(g,c.team,want-t.food,'meat');
 if(t.survival)t.survival.waterLiters=Math.max(t.survival.waterLiters,n*SURVIVAL_RULES.waterLitersPerPersonSecond*200);
 for(const a of herd){a.hunger=Math.min(a.hunger,20);a.thirstSeconds=0;}
 for(const u of folk(g,c.team)){u.thirstSeconds=0;}
}
function grow(g:Game,c:Clan){
 // spring: young ones; autumn: some are eaten when the clan is hungry
 const herd=herdOf(g,c),k=calendar(g).phase;if(k===0&&herd.length>=2){const born=Math.min(R.herdMost-herd.length,Math.ceil(herd.length*.35));for(let i=0;i<born;i++)beast(g,c,herd[i%herd.length].species as 'goat');}
 const l=folk(g,c.team);if(l.length&&l.length<R.people[1]+4&&herd.length>=4&&roll(g,c.team,seasonNo(g),'child')<l.length/14){const home=c.round[c.at],u=g.spawnUnit('worker',home.x+2,home.z+3,c.team);u.ageT=0;u.maturesAt=g.state.time+360;u.stature=.6;if(g.state.clothingVersion===1)u.garment={item:c.kind==='horse'?'hideCoat':'lightClothes',condition:.9} as Unit['garment'];u.order='idle';}
}
/** Two of them walk to the nearest village that is not an enemy, with meat, hides and wool, and take home what tents and spears need. */
function visit(g:Game,c:Clan,season:number){
 if(c.caravan||c.traded===season)return;const here=c.round[c.at],to=g.state.buildings.filter(b=>b.type==='townhall'&&b.hp>0&&g.finished(b)&&b.team!==c.team&&b.team!==3&&!g.isFoe(b.team,c.team)&&dist(b,here)<R.trade&&g.workBoard.connected(g,here.x,here.z,b.x,b.z+b.d/2+3)).sort((a,b)=>dist(a,here)-dist(b,here));
 const hall=to[season%Math.max(1,Math.min(2,to.length))],go=folk(g,c.team).filter(u=>!armed(u)&&!isDependent(g,u)).slice(0,2);if(!hall||go.length<2||herdOf(g,c).length<6)return;
 c.caravan={ids:go.map(u=>u.id),to:hall.id,until:g.state.time+420};for(const u of go){send(g,u,{x:hall.x,z:hall.z+hall.d/2+4},'Bringing meat and wool to trade',2.5);(u as Unit&{packStyle?:string}).carry=12;u.carryType='food';}
 if(hall.team===0)g.banner(`${g.tribe(c.team).name} herders are coming to trade`,6);
}
function deal(g:Game,c:Clan,hall:Building){
 const t=g.tribe(hall.team),name=g.tribe(c.team).name,meat=24,wool=4;const good=(['wood','stone'] as const).find(k=>(t[k]??0)>=140);if(!good||hall.team===0&&(t[good]??0)<220){if(hall.team===0)g.banner(`${name} herders found nothing you could spare`,4);return;}
 const price=22;t[good]-=price;const own=g.tribe(c.team);own[good]=(own[good]??0)+price;receiveFood(g,hall.team,meat,'meat');const it=(t.items??={}) as Record<string,number>;it.rawWool=(it.rawWool??0)+wool;it.rawHide=(it.rawHide??0)+3;
 if(hall.team===0)g.banner(`${name} herders traded ${meat} meat, wool and hides for ${price} ${good}`,7);
}
function caravan(g:Game,c:Clan){
 const v=c.caravan;if(!v)return;const l=folk(g,c.team).filter(u=>v.ids.includes(u.id)),hall=g.state.buildings.find(b=>b.id===v.to&&b.hp>0),here=c.round[c.at],end=()=>{for(const u of l){u.carry=0;u.carryType=null;delete u.carryFood;delete u.carryFoodLots;u.order='idle';}c.traded=seasonNo(g);delete c.caravan;};
 if(!l.length||g.state.time>v.until){end();for(const u of l)send(g,u,here,'Going back to the tents');return;}
 if(!v.back){if(!hall||g.isFoe(hall.team,c.team)){v.back=1;for(const u of l)send(g,u,here,'Going back to the tents');return;}
  if(l.some(u=>dist(u,hall)<13)){deal(g,c,hall);v.back=1;for(const u of l){u.carry=0;u.carryType=null;delete u.carryFood;delete u.carryFoodLots;send(g,u,here,'Going back to the tents');}}else for(const u of l)if(u.order!=='move')send(g,u,{x:hall.x,z:hall.z+hall.d/2+4},'Bringing meat and wool to trade',2.5);
 }else if(l.every(u=>dist(u,here)<16))end();else for(const u of l)if(u.order!=='move')send(g,u,here,'Going back to the tents');
}
/** A clan with few beasts sends its riders at night to the fold of a village it owes nothing. The robbed may take it back: they are enemies until the clan moves on. */
function raid(g:Game,c:Clan,season:number){
 const v=c.raid,here=c.round[c.at];
 if(!v){if(c.raided===season||!g.isNight()||herdOf(g,c).length>=R.poor)return;const pen=g.state.buildings.filter(b=>b.team!==c.team&&b.team!==3&&penWorthRobbing(g,b)&&dist(b,here)<R.trade&&g.workBoard.connected(g,here.x,here.z,b.x,b.z+b.d/2+2)).sort((a,b)=>dist(a,here)-dist(b,here))[0];
  const men=folk(g,c.team).filter(u=>armed(u)&&!u.target).slice(0,3);c.raided=season;if(!pen||men.length<2)return;c.raid={ids:men.map(u=>u.id),pen:pen.id,until:g.state.time+260};for(const u of men)send(g,u,{x:pen.x,z:pen.z+pen.d/2+2},'Riding out for beasts',2);return;}
 const pen=g.state.buildings.find(b=>b.id===v.pen&&b.hp>0),men=folk(g,c.team).filter(u=>v.ids.includes(u.id));if(!men.length||g.state.time>v.until){delete c.raid;return;}
 for(const u of men){if(leads(u)||u.order==='attack'&&u.target)continue;if(!pen||!penWorthRobbing(g,pen)){send(g,u,here,'Riding home');v.ids=v.ids.filter(id=>id!==u.id);continue;}
  if(dist(u,pen)<Math.max(pen.w,pen.d)/2+5){if(pen.team===0)g.tribe(c.team).hostile=true;rustle(g,u,pen);v.ids=v.ids.filter(id=>id!==u.id);}else if(u.order!=='move')send(g,u,{x:pen.x,z:pen.z+pen.d/2+2},'Riding out for beasts',2);}
}
/** Fight whoever comes with weapons; against too many, leave. */
function guard(g:Game,c:Clan):boolean{
 const l=folk(g,c.team),mid=l.length?{x:l.reduce((n,u)=>n+u.x,0)/l.length,z:l.reduce((n,u)=>n+u.z,0)/l.length}:c.round[c.at];
 const foes=g.state.units.filter(u=>u.hp>0&&!u.prisoner&&u.team!==c.team&&armed(u)&&g.isFoe(c.team,u.team)&&dist(u,mid)<R.alarm);if(!foes.length)return false;const men=l.filter(armed);
 if(foes.length>men.length*R.outnumbered&&c.phase==='camp'&&!c.fled){const away=look(g,mid,Math.floor(g.state.time)+7,[mid],220,Math.min(620,g.world.size));if(away&&startWalk(g,c,away)){c.fled=1;if(foes.some(u=>u.team===0))g.banner(`${g.tribe(c.team).name} strike their tents and are gone`,5);return true;}}
 for(const u of men)if(!u.target||u.target.hp<=0){const f=foes.sort((a,b)=>dist(a,u)-dist(b,u))[0];u.target=f;u.order='attack';u.tx=f.x;u.tz=f.z;u.workReason='Defending the tents';}return true;
}
function live(g:Game,c:Clan){
 const l=folk(g,c.team);feed(g,c);const fight=guard(g,c),here=c.round[c.at],season=seasonNo(g);
 if(c.phase==='walk'){
  const near=l.filter(u=>dist(u,here)<R.arrive).length;if(near>=Math.max(1,l.length*.7)||g.state.time-c.since>R.walkSeconds&&near>0){for(const u of l)if(dist(u,here)>=R.arrive)send(g,u,here,'Coming after the clan');pitch(g,c,here);c.phase='camp';c.since=g.state.time;delete c.fled;delete c.raid;if(g.tribe(c.team).hostile&&!g.state.units.some(u=>u.team===0&&u.hp>0&&dist(u,here)<150))g.tribe(c.team).hostile=false;c.season=season;return;}
  if(!fight)for(const u of l)if(u.order!=='move'&&!(u.order==='attack'&&u.target))send(g,u,here,'Moving with the herd');
  // no way on: the nearest good ground will do
  if(g.state.time-c.since>R.walkSeconds*2.5&&l.length){const u=l[0],p=look(g,u,Math.floor(g.state.time),[],15,160);if(p){c.round[c.at]=p;c.since=g.state.time;for(const o of l)send(g,o,p,'Moving with the herd');}}return;
 }
 if(fight)return;if(season!==c.season&&g.state.time-c.since>yearSecondsOf(g.state)/4*R.stay&&!c.caravan&&!c.raid&&!l.some(u=>leads(u))&&!g.isNight()&&g.state.weather!=='storm'){c.season=season;grow(g,c);if(startWalk(g,c))return;}
 if(g.state.time-c.since>40&&!g.isNight())visit(g,c,season);caravan(g,c);raid(g,c,season);
 // a day in camp: with the beasts, at the fire, out for a look round
 const pen=g.state.buildings.find(b=>b.team===c.team&&b.type==='pen'&&b.hp>0);for(const u of l){if(c.caravan?.ids.includes(u.id)||c.raid?.ids.includes(u.id)||leads(u)||u.order==='move'||u.order==='attack'&&u.target)continue;if(roll(g,u.id,Math.floor(g.state.time/9))>.3)continue;const k=roll(g,u.id,Math.floor(g.state.time/9),'w'),out=armed(u),p=pen&&k<.5?{x:pen.x,z:pen.z+pen.d/2+2}:out&&k>.7?{x:here.x+Math.cos(k*60)*38,z:here.z+Math.sin(k*60)*38}:here;send(g,u,p,k<.5?'With the herd':out&&k>.7?'Riding round the camp':'By the fire',4);}
}
const clock=new WeakMap<object,number>();
registerTickHook('nomads',g=>{
 if(g.fieldOnly||g.testMode||g.state.worldOptions?.flowFieldVersion!==1)return;const due=clock.get(g.state)??0;if(g.state.time<due&&due-g.state.time<=R.every)return;clock.set(g.state,g.state.time+R.every);
 const year=yearSecondsOf(g.state),S=st(g).nomads;
 if(g.state.conflict!=='quiet'&&g.state.civs&&(!S?g.state.time>year*R.firstYear:g.state.time>S.next&&S.clans.length<R.most)){const k=(S?.clans.length??0),kind=(hash32(g.state.seed,'nomads','kind')+k)%2?'horse':'desert',c=landClan(g,kind,k+Math.floor(g.state.time/year)*3);(st(g).nomads??={version:1,clans:[],next:0}).next=g.state.time+year*(c?R.years:.5);
  if(c&&g.visibleAt(c.round[0].x,c.round[0].z))g.banner(`${g.tribe(c.team).name} have pitched their tents nearby`,6);}
 if(!S)return;for(const c of [...S.clans]){if(!folk(g,c.team).length||!g.tribe(c.team)?.alive){S.clans.splice(S.clans.indexOf(c),1);const t=g.tribe(c.team);if(t?.alive){t.alive=false;t.fallenT=g.state.time;}continue;}live(g,c);}
});
registerStateSanitizer('nomads',(s:object)=>{const o=s as {nomads?:NomadState;tribes?:unknown[]};if(o.nomads===undefined)return;const n=o.nomads,ok=(p:P)=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.z);if(!n||n.version!==1||!Array.isArray(n.clans)||!Number.isFinite(n.next)){delete o.nomads;return;}
 n.clans=n.clans.filter(c=>c&&Number.isSafeInteger(c.team)&&c.team>3&&c.team<(o.tribes?.length??0)&&Array.isArray(c.round)&&c.round.length>0&&c.round.every(ok)&&Number.isSafeInteger(c.at)&&!!c.round[c.at]&&(c.phase==='camp'||c.phase==='walk')&&Number.isFinite(c.since));});
