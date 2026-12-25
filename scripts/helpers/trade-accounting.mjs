import {buildingCost} from '../../src/game/construction.ts';

// These scenarios start with no homes. Count only real, funded foundations
// (including those still under construction) at the standard hut price.
export function housingTimber(g,team){
 return g.state.buildings.filter(b=>b.type==='hut'&&b.hp>0&&!b.plannedCost&&(team===undefined||b.team===team))
  .reduce((n,b)=>n+buildingCost(b.type,g,b.team).wood,0);
}
export function unminedGold(g){
 return (g.state.lodes??[]).filter(n=>n.kind==='gold').reduce((n,l)=>n+l.amount,0);
}
