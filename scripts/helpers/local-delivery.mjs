import {isDependent} from '../../src/game/settlement.ts';
import {closestHall,SCOPE_RADIUS} from '../../src/game/realm/hallGeometry.ts';
import {buildingsIn} from '../../src/game/realm/regions.ts';

export function localDeliveryHall(halls,actor){
 if(!actor||actor.hp<=0||actor.team!==0||actor.prisoner)return;
 const nearest=closestHall(halls,actor);
 if(nearest&&nearest.id===actor.homeHall&&Math.hypot(actor.x-nearest.x,actor.z-nearest.z)<=SCOPE_RADIUS)return nearest.id;
}

// Call once when the event arrives, before actors move or stores change hands.
// A load carried across town boundaries is still real cargo, but it cannot
// demonstrate that its carrier has resumed work for their own village.
export function localDeliveryReceipt(g,halls,actor,e){
 if(e.kind!=='cargo_delivered'||e.team!==0||!(e.amount>0)||!e.storeId||!actor||actor.id!==e.actorId)return;
 if(actor.type!=='worker'||actor.militia||actor.emergency||actor.demobilizing||isDependent(g,actor))return;
 const hall=localDeliveryHall(halls,actor);
 if(hall===undefined)return;
 const store=buildingsIn(g,{kind:'village',hallId:hall}).find(b=>b.id===e.storeId);
 if(!store||!g.finished(store)||!['townhall','warehouse','cornerstone'].includes(store.type))return;
 return {hall,storeId:store.id,storeType:store.type,actor:actor.id,at:e.timeSeconds,resource:e.resource,amount:e.amount};
}
