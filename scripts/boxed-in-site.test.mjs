import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');
const {coreStartOptions,defaultStartOptions,newWorldArgs}=await import('../src/game/startOptions.ts');
const {orderConstruction,noWayIn}=await import('../src/game/construction.ts');
const world=()=>{const g=new Game();g.reset(2005,21,newWorldArgs(coreStartOptions(defaultStartOptions())).request);g.enterIsland();return g;};
for(const team of [0,1])test(`one try at a boxed-in site is enough: nobody of team ${team} stands by it`,()=>{
 const g=world();for(const k of ['trees','stones','forage'])g.state[k]=[];const c=g.campOf(team),b=g.makeBld('palisade',c.x+30,c.z+30,team);b.build=0;delete b.plannedCost;g.state.buildings.push(b);
 const spot=g.interactionSpot.bind(g);g.interactionSpot=(u,s)=>s===b?null:spot(u,s);g.buildingWorkReached=(orig=>(u,s)=>s!==b&&orig(u,s))(g.buildingWorkReached.bind(g));
 const people=g.state.units.filter(u=>u.team===team&&u.type==='worker'&&u.hp>0);assert.ok(people.length>1);
 const [a,...rest]=people;a.buildOrder=team===0?b.id:undefined;a.order='build';a.node=b;a.carry=0;g.buildAI(a,.25);
 assert.equal(a.buildOrder,undefined,'the order is given up, not held for ever');assert.notEqual(a.node,b);assert.ok(noWayIn(g,b));
 if(team===0)assert.equal(orderConstruction(g,b,rest),false,'others are not sent after it');
 g.assignBuilders(b);assert.ok(rest.every(u=>u.node!==b));assert.notEqual(g.nearestUnbuilt(a),b);
 g.state.time+=120;assert.equal(noWayIn(g,b),false,'tried again later: the ground may have been cleared');
});
