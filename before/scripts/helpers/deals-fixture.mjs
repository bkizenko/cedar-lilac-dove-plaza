import {Game} from '../../src/game/sim.ts';
import {endowSettlementSites} from './endowed-settlement-sites.mjs';

export const goods=(good,amount)=>({kind:'goods',good,amount});
export const offer=(from,to,a=32,b=6)=>({from,to,give:[goods('food',a)],get:[goods('wood',b)]});
export function fixture(from=0,to=1){
 const g=new Game();g.reset(345);g.enterIsland();g.world.heights.fill(4);g.state.units=[];
 g.state.buildings=[g.makeBld('townhall',0,0,from),g.makeBld('townhall',70,0,to)];
 for(const [team,x] of [[from,0],[to,70]]){
  Object.assign(g.tribe(team),{alive:true,age:0,food:team===from?1100:5,wood:team===from?0:160,stone:0,hostile:false,foodLots:{}});
  for(let i=0;i<6;i++)g.spawnUnit('worker',x+8+i,10,team);
 }
 g.state.weather='clear';g.rebuildWalk();g.vision.fill(2);
 endowSettlementSites(g,from,to);
 return g;
}
