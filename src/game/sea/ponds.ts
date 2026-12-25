/** Fish ponds. By the sea: a wall of loose stone across a cove, with wooden grates in it. The tide flows through and brings food and young fish; grown fish cannot
 * get out. Inland: a dug pond on a stream, stocked by hand. After the Hawaiian loko kuapa and the ponds of the Cistercians (sources in docs/SEA.md).
 * The fish are a real, finite stock. People take only what the pond grows, and leave the breeders; a pond nobody tends silts up, and a storm can break the wall. */
import type {Game} from '../sim';
import type {Building,GameState,ResourceNode} from '../types';
import {yearSecondsOf} from '../calendarPacing';
import {calendar} from '../settlement';
import {foodInventory,takeFoodLot} from '../pantry';
import {buildingCost} from '../construction';
import {currentAt} from '../riverCurrents';
import {autoMayStartBuilding,autoOn,perPeople,tellPlayer} from '../autoScope';
import {settled} from '../autoWorth';
import {registerStateSanitizer} from '../extensions';
import {registerEraPart} from '../eras/shared/registry';
import {siteOf} from './harbour';

export type Pond={v:1;/** fish in the water, breeders included */stock:number;/** 0 clean … 1 choked with mud and weed */foul:number;/** the grounds people fish it from */node:number;/** what the fishers could take when last looked at */seen:number;sea:boolean;/** year the young fish last came in */fry:number};
export const PONDS={type:'fishpond',holds:160,/** share always left to breed */breeders:.4,/** growth a year of a small stock in a clean pond */growth:3.2,/** one spring's young fish through the grates */fry:.14,handStock:8,foulPerYear:.4,/** cleaning done by everyone who takes a fish out */tend:.006,scraps:1.25,scrapPeople:8,scrapMetres:60,waterMetres:14,
 /** chance a minute of storm breaks an open wall */breach:.09,escape:.6,wallLoss:.3,stepSeconds:4,planSeconds:75,peoplePerPond:22,least:10}as const;
const R=PONDS;
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
/** Is there water to let in, and which kind? */
export function pondWater(g:Game,x:number,z:number):'sea'|'fresh'|null{
 let fresh=false,sea=false;for(let i=0;i<16;i++)for(const r of [7,10,R.waterMetres]){const a=i*Math.PI/8,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;if(!g.withinWorld(px,pz,4)||g.waterAt(px,pz)-g.height(px,pz)<.15)continue;if(currentAt(g,px,pz)||(g.world.waterBodies??[]).some(b=>b.kind==='lake'&&Math.hypot(((b as unknown as {x:number}).x??1e9)-px,((b as unknown as {z:number}).z??1e9)-pz)<60))fresh=true;else sea=true;}
 return sea?'sea':fresh?'fresh':null;
}
export const pondSiteIssue=(g:Game,x:number,z:number):string|null=>pondWater(g,x,z)?null:'A fish pond needs the sea, a lake or a river beside it';
const nodeOf=(g:Game,p:Pond)=>g.state.fish.find(n=>n.id===p.node);
const ready=(p:Pond)=>Math.max(0,p.stock-R.holds*R.breeders);
export function pondGrowth(g:Game,b:Building,p:Pond):number{const people=g.state.units.reduce((n,u)=>n+(u.team===b.team&&u.hp>0&&dist(u,b)<R.scrapMetres?1:0),0),season=calendar(g).phase===3?.45:1,dry=!p.sea&&g.state.weather==='drought'?.5:1;
 return R.growth*p.stock*(1-p.stock/R.holds)*(1-.85*p.foul)*(b.hp<b.maxHp*.6?.5:1)*season*dry*(people>=R.scrapPeople?R.scraps:1);}
const clocks=new WeakMap<object,{at:number;plan:ReturnType<typeof perPeople>}>();
export function tickPonds(g:Game){
 const now=g.state.time;let c=clocks.get(g.state);if(!c)clocks.set(g.state,c={at:now,plan:perPeople()});const dt=now-c.at;if(dt<R.stepSeconds)return;c.at=now;const year=yearSecondsOf(g.state),years=Math.min(dt,60)/year;
 for(const b of g.state.buildings){if((b.type as string)!==R.type)continue;const p=b.pond;
  if(b.hp<=0){if(p){g.state.fish=g.state.fish.filter(n=>n.id!==p.node);delete b.pond;}continue;}if(!g.finished(b))continue;
  if(!p){const n:ResourceNode={id:g.id(),kind:'fish',x:b.x,z:b.z,y:b.y+.2,amount:0,maxAmt:R.holds,regenT:0,pressure:0,scale:1,rich:1,pond:b.id};g.state.fish.push(n);b.pond={v:1,stock:0,foul:0,node:n.id,seen:0,sea:pondWater(g,b.x,b.z)==='sea',fry:-1};continue;}
  const n=nodeOf(g,p);if(!n){delete b.pond;continue;}
  const taken=Math.max(0,p.seen-n.amount);p.stock=Math.max(0,p.stock-taken);p.foul=Math.max(0,Math.min(1,p.foul+R.foulPerYear*years-taken*R.tend));
  const cal=calendar(g),spring=Math.floor(now/year);
  if(cal.phase===0&&p.fry<spring){if(p.sea){p.stock=Math.min(R.holds,p.stock+R.holds*R.fry);p.fry=spring;}else if(p.stock<R.holds*.3){const t=g.tribe(b.team),fish=foodInventory(t).fish;if(fish>=R.handStock){takeFoodLot(g,b.team,'fish',R.handStock);p.stock+=R.handStock*1.5;p.fry=spring;}}else p.fry=spring;}
  p.stock=Math.min(R.holds,p.stock+pondGrowth(g,b,p)*years);
  if(g.state.weather==='storm'&&p.sea&&b.hp>b.maxHp*.35){const open=1-siteOf(g,b).shelter,h=((Math.imul(b.id*977+Math.floor(now/R.stepSeconds),0x9e3779b1)>>>0)/4294967296);if(h<R.breach*open*dt/60){p.stock*=1-R.escape;b.hp-=b.maxHp*R.wallLoss;p.foul=Math.min(1,p.foul+.25);tellPlayer(g,b.team,'The storm broke a fish pond wall; many fish are gone',6);}}
  n.amount=ready(p);n.maxAmt=Math.max(1,R.holds*(1-R.breeders));n.regenT=0;n.pressure=0;p.seen=n.amount;
 }
 for(const t of g.state.tribes)if(t.id!==3&&t.alive&&autoOn(g,t.id)&&c.plan.due(g.state,t.id,R.planSeconds))planPond(g,t.id);
}
/** A pond is worth its wall where people are many enough to eat from it every year and stone is at hand. */
export function planPond(g:Game,team:number):boolean{
 const t=g.tribe(team),pop=g.popNow(team);if(pop<R.least||!autoMayStartBuilding(g,team))return false;const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0),ponds=own.filter(b=>(b.type as string)===R.type).length;
 if(ponds>=Math.floor(pop/R.peoplePerPond)+(pop>=14?1:0)||own.some(b=>!g.finished(b)&&(b.type as string)===R.type)||!own.some(b=>b.type==='townhall'&&g.finished(b)))return false;
 const cost=buildingCost(R.type as Building['type'],g,team);if(!g.canAfford(team,cost)||t.wood-(cost.wood??0)<40||t.stone-(cost.stone??0)<15||!settled(g,team,300))return false;
 const p=pondSite(g,team);return !!p&&g.placeBuilding(R.type as Building['type'],p.x,p.z,team)!==false;
}
/** The quietest water near home. */
export function pondSite(g:Game,team:number):{x:number;z:number}|null{
 const h=g.campOf(team);let best:{x:number;z:number}|null=null,score=-1e9;
 for(let r=14;r<=84;r+=7)for(let i=0;i<24;i++){const x=Math.round((h.x+Math.cos(i*Math.PI/12+r)*r)/2)*2,z=Math.round((h.z+Math.sin(i*Math.PI/12+r)*r)/2)*2;const up=g.height(x,z)-g.waterAt(x,z);if(up<.3||up>2.2||!g.walkable(x,z))continue;const w=pondWater(g,x,z);if(!w||!g.workBoard.connected(g,h.x,h.z,x,z))continue;
  const s=(w==='sea'?siteOf(g,{x,z}).shelter*40:26)-r*.5;if(s<=score||g.placementIssue(R.type as Building['type'],x,z,team))continue;score=s;best={x,z};}
 return best;
}
registerEraPart({id:'pond',card:(g,b)=>{const p=b.pond;if(!p)return null;const lines=[p.stock<R.holds*R.breeders?`${Math.round(p.stock)} fish. They are left to grow until there are ${Math.round(R.holds*R.breeders)}`:`${Math.round(p.stock)} fish, ${Math.floor(ready(p))} of them ready to take`,p.sea?'The tide feeds it and brings young fish each spring':p.stock<1?'Waiting for live fish: 8 from the stores, in spring':'Fed by the stream and kitchen scraps'];if(p.foul>.4)lines.push('Weed and mud are choking it. Fishing here cleans it');if(b.hp<b.maxHp*.6)lines.push('The wall is broken and fish escape');return{title:'Fish',lines};}});
registerStateSanitizer('sea:ponds',(s:GameState)=>{for(const b of s.buildings??[]){const p=b.pond as Pond|undefined;if(p===undefined)continue;const num=(n:unknown)=>typeof n==='number'&&Number.isFinite(n);if(!p||typeof p!=='object'||p.v!==1||![p.stock,p.foul,p.node,p.seen,p.fry].every(num)||(b.type as string)!==R.type){delete b.pond;continue;}p.stock=Math.max(0,Math.min(R.holds,p.stock));p.foul=Math.max(0,Math.min(1,p.foul));}
 if(Array.isArray(s.fish)&&s.fish.some(n=>n.pond!==undefined)){const live=new Set((s.buildings??[]).filter(b=>b.pond).map(b=>b.pond!.node));s.fish=s.fish.filter(n=>n.pond===undefined||live.has(n.id));}});
