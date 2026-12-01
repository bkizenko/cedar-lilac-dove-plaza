import test from'node:test';import assert from'node:assert/strict';
import{Game}from'../src/game/sim.ts';
import{planBridge,bridgeDeckTop,MAX_BRIDGE_SPAN}from'../src/game/transport.ts';
import{chooseBridgeTechnique,bridgeItems,bridgeCost,layoutPiers,maxBridgeSpanFor,BRIDGE_TECHNIQUES,TRESTLE_BUILDER_SECONDS}from'../src/game/bridgeSpans.ts';
import{findPath}from'../src/game/navigation.ts';
import{tickBuildingMaintenance,buildingCareEnabled,BUILDING_MAINTENANCE}from'../src/game/buildingMaintenance.ts';
/** B3: a stone arch placed and finished with dressed stone and lime in the stores, goods consumed, deck routes bank to bank. */
const len=s=>Math.hypot(s.bx-s.ax,s.bz-s.az);
function fresh(seed){const g=new Game();g.reset(seed,21,{});g.enterIsland();g.vision.fill(2);return g;}
const demo=()=>({batches:1,failedBatches:0,usefulOutputs:1,firstAt:0,lastAt:0,makers:[]});
function teach(g){const t=g.tribe(0);t.age=Math.max(t.age,2);t.productionPractice={...(t.productionPractice||{}),twistCordageHand:demo(),dressStone:demo()};
 const u=g.state.units.find(u=>u.team===0&&u.type==='worker'&&u.hp>0&&!u.prisoner);u.skills??={v:1,g:1,x:{}};u.skills.x.building=[TRESTLE_BUILDER_SECONDS+50,0,TRESTLE_BUILDER_SECONDS+50,0,0];}
function archSpans(g){
 const home=g.campOf(0),out=[];
 for(let x=home.x-300;x<home.x+300&&!out.length;x+=7)for(let z=home.z-300;z<home.z+300&&!out.length;z+=7){
  if(g.height(x,z)>g.waterAt(x,z)+.12)continue;
  const s=planBridge(g,x,z,{maxSpan:120,accept:c=>len(c)>BRIDGE_TECHNIQUES.trestle.maxSpan&&layoutPiers(g,c,'arch').ok});
  if(s)out.push(s);
 }
 return out;
}
let cached;function world(){if(cached)return cached;for(const seed of[1234,77,5,9,31,2,3,4,6,7,8,10,11,12]){const g=fresh(seed);const spans=archSpans(g);if(spans.length)return cached={seed,spans};}return cached={seed:0,spans:[]};}
function finish(g,b){b.build=1;b.hp=b.maxHp;g.state.walkDirty=true;g.rebuildWalk();g.workBoard.reset();return b;}

test('stone arch: placed with dressed stone and lime, goods consumed, finished, deck routes bank to bank',()=>{
 const{seed,spans}=world();assert.ok(spans.length,'a world with a river only an arch can cross');
 const g=fresh(seed);teach(g);const s=spans[0],L=len(s);assert.equal(maxBridgeSpanFor(g,0),120);
 const choice=chooseBridgeTechnique(g,0,s);assert.ok(choice.ok&&choice.kind==='arch',JSON.stringify(choice));
 const need=bridgeItems({...s,kind:'arch',piers:choice.piers});assert.ok(need.some(i=>i.kind==='dressedStone')&&need.some(i=>i.kind==='lime'));
 const t=g.tribe(0);t.wood=9999;t.stone=9999;t.items={...(t.items||{}),dressedStone:0,lime:0};
 const mx=(s.ax+s.bx)/2,mz=(s.az+s.bz)/2;
 assert.match(g.placementIssue('bridge',mx,mz,0,undefined,undefined,s),/dressed stone/,'refused with empty stores');
 t.items.dressedStone=need.find(i=>i.kind==='dressedStone').amount+3;t.items.lime=need.find(i=>i.kind==='lime').amount+2;
 const ds=t.items.dressedStone,lime=t.items.lime,wood=t.wood,stone=t.stone;g.state.weather='clear';
 assert.equal(g.placementIssue('bridge',mx,mz,0,undefined,undefined,s),null);
 assert.ok(g.placeBuilding('bridge',mx,mz,0,undefined,s));
 const b=g.state.buildings.find(b=>b.type==='bridge'&&b.team===0);assert.equal(b.bridge.kind,'arch');assert.ok(b.bridge.piers.length>=1);
 const cost=bridgeCost(b.bridge);
 assert.equal(ds-t.items.dressedStone,need.find(i=>i.kind==='dressedStone').amount,'dressed stone consumed');
 assert.equal(lime-t.items.lime,need.find(i=>i.kind==='lime').amount,'lime consumed');
 assert.equal(wood-t.wood,cost.wood);assert.equal(stone-t.stone,cost.stone);
 assert.ok(!g.finished(b));finish(g,b);assert.ok(g.finished(b),'bridge completes');
 const ux=(s.bx-s.ax)/L,uz=(s.bz-s.az)/L;
 for(let d=0;d<=L;d+=.5)assert.ok(g.walkable(s.ax+ux*d,s.az+uz*d),`deck ${d}/${L.toFixed(1)} walkable`);
 const W=g.walkW,cell=g.world.size/W,half=g.world.size/2,idx=(x,z)=>Math.floor((z+half)/cell)*W+Math.floor((x+half)/cell);
 const end=(x,z,sx,sz)=>{for(let r=3;r<=9;r++){const i=idx(x+sx*r,z+sz*r);if(g.walk[i])return i;}return -1;};
 const A=end(s.ax,s.az,-ux,-uz),B=end(s.bx,s.bz,ux,uz);assert.ok(A>=0&&B>=0);const p=findPath(g.walk,W,A,B,400000);
 assert.ok(p&&p.length<=(L+18)/cell*1.5+4,`route over the deck (${p?p.length:'none'})`);
 assert.ok(bridgeDeckTop(g,s)>g.waterAt(mx,mz));
});

test('bridge wear follows the technique multiplier and uses the maintenance path',()=>{
 const{seed,spans}=world();const g=fresh(seed);teach(g);const s=spans[0];
 const t=g.tribe(0);t.wood=9999;t.stone=9999;
 const arch=finish(g,(()=>{const c=chooseBridgeTechnique(g,0,s);t.items={...(t.items||{}),dressedStone:99,lime:99,cordage:99};g.state.weather='clear';g.placeBuilding('bridge',(s.ax+s.bx)/2,(s.az+s.bz)/2,0,undefined,s);return g.state.buildings.find(b=>b.type==='bridge'&&b.team===0);})());
 assert.ok(buildingCareEnabled(g,arch),'bridges are now maintained');
 const rate=()=>{g.state.weather='clear';tickBuildingMaintenance(g,BUILDING_MAINTENANCE.graceSeconds+10);return arch.maintenance.lastRate;};
 const archRate=rate();
 arch.bridge={...arch.bridge,kind:'trestle'};arch.maintenance.graceRemaining=0;const trestleRate=rate();
 arch.bridge={ax:arch.bridge.ax,az:arch.bridge.az,bx:arch.bridge.bx,bz:arch.bridge.bz};const beamRate=rate();
 assert.ok(archRate>0&&trestleRate>0&&beamRate>0);
 assert.ok(trestleRate>beamRate,'trestle wears faster than a beam');
 const ratio=r=>r/BUILDING_MAINTENANCE.timberWearPerSecond;
 assert.ok(Math.abs(ratio(trestleRate)/ratio(beamRate)-1.25)<1e-6,'trestle 1.25x a beam of the same material');
});
