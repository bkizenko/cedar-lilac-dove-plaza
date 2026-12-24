import type {Game} from '@/game/sim';
import type {Building,FoodKind} from '@/game/types';
import {paidItemInputs,productionFoodOutputs,productionOutputs,PRODUCTION_RECIPES} from '@/game/production';
import {townFoodGood,type TownGood} from '@/game/townExchange';
import {SCOPE_RADIUS,closestHall} from '@/game/realm/hallGeometry';

type Load={key:string;from:number;to:number;good:TownGood|'wood'|'stone';quantity:number;who?:number;paused?:boolean;receipt?:boolean;at?:number};
export function townLoads(g:Game,hallId:number,halls:Building[]){
 const moving:Load[]=[],receipts:Load[]=[];
 const relevant=(r:{from:number;to:number})=>r.from===hallId||r.to===hallId;
 const own=new Set(halls.map(h=>h.id));
 const bySite=new Map(g.state.buildings.filter(b=>b.team===0&&b.hp>0).map(b=>[b.id,b]));
 for(const p of g.state.production?.projects??[]){
  if(p.team!==0)continue;
  const auto=p.autoTownDelivery,key='p'+p.id;
  if(auto&&p.phase==='complete'&&auto.delivered>0&&relevant(auto)){
   receipts.push({key,from:auto.from,to:auto.to,good:auto.good,quantity:auto.delivered,who:auto.wornBy,receipt:true,at:p.finished});continue;
  }
  if((p.phase==='paused'?p.resumePhase:p.phase)!=='returning'||p.actorId===null)continue;
  const site=bySite.get(p.workplace);
  if(!site)continue;
  const source=closestHall(halls,site);
  const manual=source&&Math.hypot(site.x-source.x,site.z-source.z)<=SCOPE_RADIUS?source.townTrade:undefined;
  const route=auto??manual,from=auto?.from??source?.id;
  if(!route||from===undefined||!own.has(route.to)||!relevant({from,to:route.to}))continue;
  const food:Partial<Record<FoodKind,number>>=productionFoodOutputs(p);
  const good=route.good,quantity=townFoodGood(good)?(food[good]??0)-(PRODUCTION_RECIPES[p.recipe].foodInputs[good]??0):
   (productionOutputs(p)[good]??0)-(paidItemInputs(p)[good]??0);
  if(quantity>0)moving.push({key,from,to:route.to,good,quantity,who:p.actorId,paused:p.phase==='paused'});
 }
 for(const u of g.state.units){
  const route=u.townResourceDelivery;
  if(!route||u.hp<=0||u.team!==0||u.order!=='return'||!own.has(route.to)||!relevant(route)||u.carryType!==route.kind||u.carry<=0)continue;
  moving.push({key:'u'+u.id,from:route.from,to:route.to,good:route.kind,quantity:u.carry,who:u.id});
 }
 return {moving,receipts:receipts.sort((a,b)=>(b.at??0)-(a.at??0)).slice(0,3)};
}
