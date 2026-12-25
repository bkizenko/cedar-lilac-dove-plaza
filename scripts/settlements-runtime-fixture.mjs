// Shared game fixtures for the S2 settlements runtime tests. Worldgen-21 world, flattened and cleared, with a capital and one far hall.
import {Game} from '../src/game/sim.ts';
import {newHallRecord} from '../src/game/settlements/daughter.ts';

export function flatWorld(seed=123457,request={}){
 const g=new Game();g.reset(seed,21,{settlementsVersion:1,...request});g.enterIsland();
 g.world.heights.fill(4);g.world.bankTerrain=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.waterHeights=undefined;g.world.ecology=undefined;
 g.state.units=[];g.state.buildings=[];for(const k of['trees','stones','forage','fish','wildlife','copper','iron'])g.state[k]=[];
 g.state.communities=[];g.state.observedSettlements=[];g.state.weather='clear';g.state.routes=[];
 for(const t of g.state.tribes)Object.assign(t,{hostile:false,food:400,foodLots:{provisions:400},wood:300,stone:200,copper:0,iron:0});
 return g;
}
/** Capital at (-260,0) with `capResidents` people, a far hall at (+260,0) (520 m) with `farResidents` people and a hut. */
export function realmFixture({seed=123457,request={},capResidents=4,farResidents=8,charter='colony',levy=0}={}){
 const g=flatWorld(seed,request),s=g.state;
 const cap=g.makeBld('townhall',-260,0,0),far=g.makeBld('townhall',260,0,0),hut=g.makeBld('hut',268,10,0);s.buildings.push(cap,far,hut);
 s.campSites=[{team:0,x:-260,z:30}];
 s.communities.push({hall:cap.id,team:0,name:'Old Hearth',founded:0,emptySince:null,status:'thriving'},{hall:far.id,team:0,name:'Far Hearth',founded:0,emptySince:null,status:'thriving'});
 const mk=(n,hall,x)=>Array.from({length:n},(_,i)=>{const u=g.spawnUnit('worker',x+(i%4)*2-3,8+Math.floor(i/4)*2,0);u.homeHall=hall.id;u.order='hold';return u;});
 const capPeople=mk(capResidents,cap,-260),farPeople=mk(farResidents,far,260);
 g.rebuildWalk();
 s.settlements={version:1,capital:cap.id,halls:[{...newHallRecord(far.id,charter,0),levy}],nextReviewIndex:0};
 return{g,cap,far,hut,capPeople,farPeople,rec:()=>g.state.settlements?.halls.find(h=>h.hall===far.id)};
}
/** Twenty years on, a far town that has been squeezed and wronged: nothing speaks for staying. It can feed itself. */
export function strain(f,o={}){
 const s=f.g.state;s.time=36000;f.rec().foundedAt=0;f.far.townBond={at:s.time,team:0,since:0,bread:0,out:4000,gift:0,wrongs:1.2,wrong:'hunger',sent:0,hp:f.far.hp,...o};
 return f;
}
export const totals=(g,teams)=>{const o={food:0,wood:0,stone:0};for(const t of teams){const tr=g.tribe(t);o.food+=tr.food;o.wood+=tr.wood;o.stone+=tr.stone;}
 for(const u of g.state.units)if(teams.includes(u.team)&&u.hp>0&&u.carry>0&&u.carryType&&u.carryType in o)o[u.carryType]+=u.carry;
 for(const b of g.state.buildings)if(teams.includes(b.team)&&b.townHold){for(const n of Object.values(b.townHold.food))o.food+=n;for(const [k,n] of Object.entries(b.townHold.goods))if(k in o)o[k]+=n;}return o;};
