// Trade between peoples by boat: the hold sets the cargo, the river and the hull set the pace, and every good stays accounted for.
import test from 'node:test';import assert from 'node:assert/strict';
import {SEGS} from '../src/game/constants.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {launchRiverboat} from '../src/game/boats.ts';
import {proposeTradeOffer,answerTradeOffer,tradeStock,TRADE_GOODS} from '../src/game/tradeNeeds.ts';
import {holdLoads,holdOf,freightLoads} from '../src/game/shipHold.ts';
import {chooseWay,courseSeconds,idleHulls} from '../src/game/tradeByWater.ts';
import {waterNavigation} from '../src/game/waterNavigation.ts';
import {channel,shape} from './helpers/channel-villages.mjs';
import {knownSettlementSite} from '../src/game/barter.ts';

const hull=(g,kind,team=1)=>{assert.ok(launchRiverboat(g,g.state.buildings.find(b=>b.team===team&&b.type==='dock'),kind));return g.state.boats.at(-1);};
/** Everything of one kind: stores, escrow, on backs, in the hold, parcels, and what the books say was lost. */
function total(g,k){let n=0;for(const t of g.state.tribes)n+=tradeStock(g,t.id,k);for(const o of g.state.tradeNeeds.offers){if(o.reserved)for(const s of [o.give,o.get])if(s.kind===k)n+=s.amount;for(const l of [...o.lines,...(o.water?.hold??[])])if(l.kind===k)n+=l.amount;}
 for(const p of g.state.droppedCargo?.parcels||[])if(p.kind===k)n+=p.amount;for(const u of g.state.units)if(u.tradeNeedsId===undefined&&u.carryType===k)n+=u.carry;return n;}
function drive(g,seconds,until=()=>false){const end=g.state.time+seconds;while(g.state.time<end&&!until()){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);}
/** Stone and wood move only by trade here, so any change in the sum is a leak. */
const strike=g=>{const r=proposeTradeOffer(g,1,2,'wood','stone',120);assert.ok(r.ok,r.reason);r.offer.firm=true;assert.ok(answerTradeOffer(g,r.offer.id,true,false));assert.equal(r.offer.phase,'loading',r.offer.reason);return r.offer;};

test('water-hold: a bigger hull holds more at once; the bargain itself may be larger than any hold',()=>{
 const g=channel();assert.equal(proposeTradeOffer(g,1,2,'wood','stone').reason,'no-land-route');
 const seen=[],crossings=[];for(const kind of ['scoutCanoe',undefined,'freightPunt']){g.state.boats=[];hull(g,kind);const r=proposeTradeOffer(g,1,2,'wood','stone',400);assert.ok(r.ok,r.reason);seen.push(r.offer.give.amount);
  crossings.push(r.offer.give.amount/holdOf(holdLoads(g.state.boats[0]),'wood'));assert.doesNotThrow(()=>decodeGame(structuredClone(encodeGame(g))));g.state.tradeNeeds.offers=[];}
 assert.ok(crossings[0]>crossings[1]&&crossings[1]>crossings[2],crossings.join());assert.ok(seen.every(n=>n>3*TRADE_GOODS.wood.maxLot),seen.join());
 assert.ok(holdLoads({hullClass:'freightPunt',planId:'sailTrader'})>holdLoads({hullClass:'freightPunt'}));
});

test('water-voyage: a full hold crosses, is paid for, comes home and balances, through saves at every stage',{timeout:200000},()=>{
 let g=channel();hull(g,undefined);const before={wood:total(g,'wood'),stone:total(g,'stone')};let o=strike(g);const id=o.id,legs=new Set();let heavy=0;
 const give=o.give.amount,get=o.get.amount;assert.ok(give>TRADE_GOODS.wood.maxLot);
 for(let i=0;i<9000&&!['complete','failed'].includes(o.phase);i++){g.state.paused=false;g.step(.1);heavy=Math.max(heavy,freightLoads(g,o.water.boatId));
  const leg=o.water.leg+(o.lines.length?'+':'');if(i%50===0){assert.ok(Math.abs(total(g,'stone')-before.stone)<1e-6,`stone at ${leg}`);}
  if(!legs.has(leg)){legs.add(leg);g=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));shape(g);g.seaT=1e9;g.calamityT=1e9;o=g.state.tradeNeeds.offers.find(o=>o.id===id);}}
 assert.deepEqual(g.simulationErrors,[]);assert.equal(o.phase,'complete',o.reason);for(const l of ['load+','out','deal+','back','unload+'])assert.ok(legs.has(l),`${l} of ${[...legs]}`);
 assert.ok(heavy>2);assert.equal(o.getDelivered,get);assert.equal(o.giveDelivered,give);assert.equal(tradeStock(g,1,'stone'),get);assert.equal(tradeStock(g,2,'stone'),700-get);
 assert.ok(g.tribe(1).boatPractice.deliveredGoods>=give,'the voyage teaches boat building');assert.equal(idleHulls(g,1).length,1,'the hull is free again');
 assert.ok(g.state.units.every(u=>u.tradeNeedsId===undefined&&!u.boat));
});

test('water-wreck: a hull lost in mid-water takes its hold with it and nothing else',{timeout:120000},()=>{
 const g=channel(),b=hull(g,undefined),stone=total(g,'stone');const o=strike(g);drive(g,400,()=>o.water.leg==='out'&&Math.abs(b.z)<5);assert.equal(o.water.leg,'out');
 const aboard=o.water.hold.reduce((n,l)=>n+l.amount,0);assert.ok(aboard>0);b.hp=0;g.step(.1);assert.equal(o.phase,'failed');assert.equal(o.lostAmount,aboard);assert.equal(total(g,'stone'),stone,'the partner keeps its goods');
 assert.doesNotThrow(()=>decodeGame(structuredClone(encodeGame(g))));
});

test('water-choice: the short dry walk is walked; across the water, or with more than people can carry, the boat goes',()=>{
 const g=channel();hull(g,undefined);const hall=knownSettlementSite(g,2,1);assert.ok(chooseWay(g,1,hall,'stone',10).water);
 // dry land everywhere but the channel's middle stretch: now one can walk round
 const size=g.world.size;for(let z=0;z<=SEGS;z++)for(let x=0;x<=SEGS;x++){const wx=x/SEGS*size-size/2,wz=z/SEGS*size-size/2;if(Math.abs(wx)>60&&Math.abs(wz)<8)g.world.heights[z*(SEGS+1)+x]=4;}
 g.rebuildWalk();waterNavigation(g,true);g.state.time+=100;assert.equal(chooseWay(g,1,hall,'stone',10).water,undefined);
});

test('water-current: the same course is quicker with the river than against it',()=>{
 const g=channel(),b=hull(g,undefined),course=[{x:-100,z:0},{x:100,z:0}];
 const still=courseSeconds(g,course,b,2);g.world.waterBodies=[{kind:'river',id:'r',name:'r',width:16,pts:[{x:-300,y:g.world.waterY,z:0,w:16},{x:300,y:g.world.waterY,z:0,w:16}]}];
 const flat=g.waterAt.bind(g);g.waterAt=(x,z)=>flat(x,z)-x*.0004;const down=courseSeconds(g,course,b,2),up=courseSeconds(g,course,b,2,true);
 assert.ok(down<still&&up>still,`${down} ${still} ${up}`);
 g.waterAt=(x,z)=>flat(x,z)-x*.02;g.height=()=>-20;assert.ok(courseSeconds(g,course,b,2,true)>2*courseSeconds(g,course,b,2),'goods float down a strong river and are hard won up it');
});
