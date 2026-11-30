import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';import{fishingGrounds}from'../src/game/fishing.ts';
function fixture(auto){
 const g=new Game();g.reset(345,2);g.enterIsland();g.vision.fill(2);g.state.autoWorkEnabled=auto;g.checkVictory=()=>{};
 const home=g.campOf(0),site=[...g.world.dockSites].sort((a,b)=>Math.hypot(a.x-home.x,a.z-home.z)-Math.hypot(b.x-home.x,b.z-home.z)).find(p=>g.placementValid('dock',p.x,p.z,0));
 const dock=g.makeBld('dock',site.x,site.z,0);dock.build=1;dock.hp=dock.maxHp;g.state.buildings.push(dock);g.state.walkDirty=true;g.rebuildWalk();
 for(const u of g.state.units)if(u.team===0&&u.type==='worker'){u.x=dock.x+3;u.z=dock.z+3;u.y=g.height(u.x,u.z);u.order=auto?'idle':'hold';}
 return{g,dock};
}
test('with Auto work on, idle adults take up a finished dock on real terrain and fish it',()=>{
 const{g,dock}=fixture(true);assert.ok(fishingGrounds(g,dock).length>0,'the dock has known fishing grounds');
 let most=0;for(let i=0;i<1500;i++){g.navBudget=6;g.step(.1);if(i%25===0)most=Math.max(most,g.state.units.filter(u=>u.node===dock&&u.order==='gather').length);}
 assert.ok(most>=1,'at least one resident fished from the dock, saw '+most);
});
test('with Auto work off the dock stays manual: nobody is sent without an order (design, not a fault)',()=>{
 const{g,dock}=fixture(false);for(let i=0;i<600;i++){g.navBudget=6;g.step(.1);}
 assert.equal(g.state.units.filter(u=>u.node===dock).length,0);
});
