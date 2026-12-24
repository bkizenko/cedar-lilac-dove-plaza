import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {tickHomes,HOMES} from '../src/game/homesForAll.ts';
import {buildingCost} from '../src/game/construction.ts';

function crowded(){
 const g=new Game();g.reset(42,2);g.enterIsland();
 Object.assign(g.world,{rivers:[],features:[],waterHeights:undefined,waterBodies:[],ecology:undefined});
 g.world.heights.fill(4);
 Object.assign(g.state,{units:[],buildings:[],autoWorkEnabled:true,slopeModel:'graded',
  campSites:[{team:0,x:0,z:30}],weather:'clear'});
 for(const k of ['trees','stones','forage','fish','copper','iron','wildlife'])g.state[k]=[];
 const h=g.makeBld('townhall',0,30,0);
 g.state.buildings.push(h);
 for(let i=0;i<24;i++)g.spawnUnit('worker',0,37+i*.1,0).homeHall=h.id;
 Object.assign(g.tribe(0),{age:0,food:0,foodLots:{},wood:buildingCost('hut',g).wood+HOMES.woodLeft,stone:0});
 g.rebuildWalk();g.vision.fill(2);
 g.workBoard.connected=()=>true;
 const assess=g.siteAssessment.bind(g);
 let first;
 g.siteAssessment=(type,x,z,...rest)=>{
  const a=assess(type,x,z,...rest);
  if(type!=='hut')return a;
  first??={x,z};
  const bill=g.price(x===first.x&&z===first.z);
  return {...a,ok:true,issue:null,tier:'moderate',extraWood:bill.wood,extraStone:bill.stone};
 };
 g.price=()=>({wood:0,stone:5});
 return g;
}

test('unaffordable foundations, including the fallback site, leave no unpaid Auto huts',()=>{
 const g=crowded(),wood=g.tribe(0).wood;
 let fallback=false;
 g.findOpenSpot=()=>{fallback=true;return {x:25,z:30};};
 assert.equal(tickHomes(g),0);
 assert.ok(fallback);
 assert.equal(g.state.buildings.length,1);
 assert.equal(g.tribe(0).wood,wood);
 assert.ok(g.state.units.every(u=>u.buildOrder===undefined));
 // The player can still draw an unpaid plan.
 assert.ok(g.placeBuilding('hut',25,30));
 assert.equal(g.state.buildings.at(-1).plannedCost.stone,5);
});
test('at a crowded hall Auto finds a payable alternative and pays for its foundation once',()=>{
 const g=crowded();
 g.tribe(0).stone=3;g.tribe(0).wood+=2;
 g.price=first=>({wood:2,stone:first?5:3});
 assert.equal(tickHomes(g),1);
 const hut=g.state.buildings.at(-1);
 assert.equal(hut.type,'hut');assert.equal(hut.plannedCost,undefined);
 assert.equal(g.tribe(0).wood,HOMES.woodLeft);
 assert.equal(g.tribe(0).stone,0);
});
test('extra timber respects the reserve and storms defer automatic huts',()=>{
 const g=crowded();
 g.price=()=>({wood:1,stone:0});
 assert.equal(tickHomes(g),0);
 g.tribe(0).wood++;g.state.time+=HOMES.every;g.state.weather='storm';
 assert.equal(tickHomes(g),0);
 g.state.time+=HOMES.every;g.state.weather='clear';
 assert.equal(tickHomes(g),1);
 assert.equal(g.tribe(0).wood,HOMES.woodLeft);
});
