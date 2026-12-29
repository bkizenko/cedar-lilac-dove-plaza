import test from 'node:test';import assert from 'node:assert/strict';
const {Game}=await import('../src/game/sim.ts');const {setupSeaBattle,startSeaBattle}=await import('../src/game/sea/sandbox.ts');const {tickSeaWar,armsOf}=await import('../src/game/sea/war.ts');
const {bunkerIssue,enginePace}=await import('../src/game/sea/bunkers.ts');const {runExtensionTicks}=await import('../src/game/extensions.ts');const {isSubmarine,underWater,seenFiring}=await import('../src/game/sea/sight.ts');
const {PLAN_TEMPLATES}=await import('../src/game/ships/sections.ts');const {HULL_RECIPES,shipHullGeometry}=await import('../src/scene/shipHulls.ts');
const {channel}=await import('./helpers/channel-villages.mjs');const sea=()=>{const g=channel();g.waterAt=()=>0;g.visibleAt=()=>true;g.onSfx=()=>{};g.banner=()=>{};g.state.units=[];g.state.boats=[];g.state.buildings=[];for(const t of g.state.tribes){t.items??={};Object.assign(t.items,{shell:200,gunpowder:200,motorFuel:100,coal:100});}return g;};
test('every steel fighting ship has arms, a fuel and a hull of its own',()=>{
 for(const id of ['ironclad','destroyer','battleship','submarine']){const p=PLAN_TEMPLATES[id];assert.ok(p.war&&p.fuel>0,id);assert.ok(armsOf({planId:id}),id+' shoots');assert.ok(Object.hasOwn(HULL_RECIPES,p.art),id);const n=shipHullGeometry(p.art).getAttribute('position').count;assert.ok(n>300&&n<96000,`${id} ${n}`);}
 for(const id of ['steamer','freighter','oceanShip','gunShip'])assert.ok(Object.hasOwn(HULL_RECIPES,PLAN_TEMPLATES[id].art),id);
});
test('a fighting ship burns fuel as she goes and crawls when it is gone',()=>{
 const g=sea(),{ships}=setupSeaBattle(g,[{team:0,ships:['destroyer'],at:{x:0,z:0},facing:0},{team:1,ships:[],at:{x:0,z:80},facing:0}]);const b=ships[0][0],it=g.tribe(0).items;it.motorFuel=4;
 let left=[];for(let i=0;i<80;i++){g.state.time+=1;b.z+=20;runExtensionTicks(g,1);left.push(it.motorFuel);}
 assert.equal(it.motorFuel,0);assert.ok(enginePace(b)<.5);assert.match(bunkerIssue(g,b),/motor fuel/);it.motorFuel=20;g.state.time+=1;runExtensionTicks(g,1);assert.equal(enginePace(b),1);
});
test('a submarine is met only close by, sooner by a destroyer, and gives herself away when she fires',()=>{
 const g=sea(),s={id:1,team:1,planId:'submarine',x:0,z:0};assert.ok(isSubmarine(s));assert.equal(underWater(g,s,40,{planId:'battleship'}),true);assert.equal(underWater(g,s,40,{planId:'destroyer'}),false);assert.equal(underWater(g,s,10,{}),false);seenFiring(s,g.state.time);assert.equal(underWater(g,s,40,{}),false);
});
test('big guns reach farther than broadsides, and shells are spent',()=>{
 const g=sea(),{ships}=setupSeaBattle(g,[{team:0,ships:['battleship'],at:{x:0,z:0},facing:0},{team:1,ships:['gunShip'],at:{x:0,z:110},facing:Math.PI}]);g.isFoe=(a,b)=>a!==b;const [a]=ships[0],[b]=ships[1],hp=b.hp,own=a.hp,shells=g.tribe(0).items.shell;
 for(let i=0;i<30;i++){g.state.time+=.5;tickSeaWar(g);}assert.ok(b.hp<hp,'hit at 110 m');assert.equal(a.hp,own,'and cannot answer');assert.ok(g.tribe(0).items.shell<shells);
});
