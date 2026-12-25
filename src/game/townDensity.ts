/** What building up costs a town: homes one above another crowd people and burn from the bottom up. And what it gives: homes over the shops. */
import type {Game} from './sim';
import type {Building} from './types';
import {buildingHousingPlaces,homeStoreys} from './buildingFabric';
import {addedFloors,canLodge,lodgings,LODGING_BEDS} from './tallBuildings';
import {productionSlots} from './production';
export const DENSITY=Object.freeze({/** floors that are still airy: people carry water up and slops down past them without harm */airy:2,/** fever passes this much faster where every bed lies higher than that, and illness begins that much more often */fever:.5,illness:.35,/** a waterworks washes the yards */drained:.4,
 /** a burning tall house throws sparks this much further and more often for each floor above the first, and catches them that much more easily */spark:.12,catch:.08,mostFloors:5,/** a hearth on every floor: chance of a fire starting in a home of more than two floors, against one fire workplace */hearth:.25,
 /** a bucket has to be carried up: each floor above the second takes this much off what water does */buckets:.08,/** people asleep upstairs when it burns: hurt this much more for each floor above the second */stairs:.15});
const D=DENSITY;
/** Floors a fire can climb. */
export const floorsOf=(b:Pick<Building,'type'|'fabric'|'storeys'>)=>b.type==='house'?homeStoreys(b):1+addedFloors(b);
const above=(b:Pick<Building,'type'|'fabric'|'storeys'>,n:number)=>Math.max(0,Math.min(D.mostFloors,floorsOf(b)-n));
export const sparkFactor=(b:Pick<Building,'type'|'fabric'|'storeys'>)=>1+D.spark*above(b,1);
export const catchHigh=(b:Pick<Building,'type'|'fabric'|'storeys'>)=>1+D.catch*above(b,1);
export const bucketFactor=(b:Pick<Building,'type'|'fabric'|'storeys'>)=>1-D.buckets*above(b,2);
export const stairHurt=(b:Pick<Building,'type'|'fabric'|'storeys'>)=>1+D.stairs*above(b,2);
export const hearthsAbove=(b:Pick<Building,'type'|'fabric'|'storeys'>)=>b.type==='house'?D.hearth*above(b,D.airy):0;
/** Share of a town's beds, 0 to 1, that lie above the airy floors. `inTown` limits it to one town. */
export function stackedShare(g:Game,team:number,inTown?:(b:Building)=>boolean):number{
 let beds=0,high=0;for(const b of g.state.buildings){if(b.team!==team||b.hp<=0||!g.finished(b)||inTown&&!inTown(b))continue;const n=buildingHousingPlaces(b);if(!n)continue;beds+=n;
  if(b.type==='house'){const f=homeStoreys(b);if(f>D.airy)high+=n*(f-D.airy)/f;}else{const up=Math.max(0,floorsOf(b)-D.airy);high+=Math.min(up,lodgings(b))*LODGING_BEDS;}}
 return beds?Math.min(1,high/beds):0;
}
/** Give one upper floor of a workplace to a family, or take it back for work. It costs nothing: the floor is there. */
export function useFloor(g:Game,id:number,home:boolean,team:number):{accepted:boolean;reason:string}{
 const no=(reason:string)=>({accepted:false,reason}),b=g.state.buildings.find(b=>b.id===id&&b.team===team&&b.hp>0);if(!b||!g.finished(b))return no('Choose a finished building of yours');
 if(!canLodge(b))return no('It has no upper floor to live on');const n=lodgings(b);
 if(home){if(n>=addedFloors(b))return no('People already live on every upper floor');
  const busy=g.state.production?.projects.filter(p=>p.workplace===b.id&&p.phase!=='complete'&&p.phase!=='lost').length??0;if(busy>=productionSlots(b))return no('Every work place is in use. Wait until a piece is finished');b.lodging=n+1;return{accepted:true,reason:`A family moves in upstairs: ${LODGING_BEDS} beds`};}
 if(!n)return no('Nobody lives upstairs');if(n>1)b.lodging=n-1;else delete b.lodging;return{accepted:true,reason:'The floor is a workroom again'};
}
/** Beds are short: people move in above the shop that has least to do. Auto and every other people alike. */
export function lodgeAbove(g:Game,team:number,load:(b:Building)=>number,hall?:(b:Building)=>boolean):boolean{
 const b=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&g.finished(b)&&canLodge(b)&&lodgings(b)<addedFloors(b)&&load(b)<.5&&(!hall||hall(b))).sort((a,c)=>load(a)-load(c)||a.id-c.id)[0];
 return !!b&&useFloor(g,b.id,true,team).accepted;
}
