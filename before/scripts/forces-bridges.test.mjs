// F1 bridge ladder part two (claude/DESIGN-forces-layer.md section 7): bridge-ladder-methods, bridge-maintenance,
// bridge-flood-scour, bridge-load-rating, bridge-truss-suspension, bridge-legacy-save. Layer on with forcesVersion 1.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {planBridge,MAX_BRIDGE_SPAN} from '../src/game/transport.ts';
import {findPath} from '../src/game/navigation.ts';
import {bridgeTechniqueLock,maxBridgeSpanFor,attachBridgeTechnique,bridgeRating,bridgeQuote,suspensionBankIssue,archCentringReturn,layoutPiers,BRIDGE_TECHNIQUES,TRESTLE_BUILDER_SECONDS,SUSPENSION_CORDAGE_BATCHES,BUILDABLE_BRIDGE_KINDS,bridgeKindsFor} from '../src/game/bridgeSpans.ts';
import {carrierClass,bridgeClosedReason,carrierWalkGrid,bridgeStepRefused,floodDamage,floodCheckBridge,reviewBridgeFloods,returnArchCentring,bridgeState} from '../src/game/forces/index.ts';
import {runExtensionTicks} from '../src/game/extensions.ts';
import * as M from '../src/game/methods/index.ts';

const len=s=>Math.hypot(s.bx-s.ax,s.bz-s.az);
function fresh(seed,req={}){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}
const demo=n=>({batches:n,failedBatches:0,usefulOutputs:n,firstAt:0,lastAt:0,makers:[]});
function teachRope(g,n=1){const t=g.tribe(0);t.productionPractice={...(t.productionPractice||{}),twistCordageHand:demo(n)};
 const u=g.state.units.find(u=>u.team===0&&u.type==='worker'&&u.hp>0&&!u.prisoner);u.skills??={v:1,g:1,x:{}};u.skills.x.building=[TRESTLE_BUILDER_SECONDS+50,0,TRESTLE_BUILDER_SECONDS+50,0,0];}
function teachMasonry(g){const t=g.tribe(0);t.age=Math.max(t.age,2);t.productionPractice={...(t.productionPractice||{}),dressStone:demo(1)};}
function addBridge(g,span,team=0){const b=g.makeBld('bridge',(span.ax+span.bx)/2,(span.az+span.bz)/2,team,undefined,span);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.state.walkDirty=true;g.rebuildWalk();g.workBoard.reset();return b;}
const synthetic=(kind,L=40,piers=[])=>({ax:0,az:0,bx:L,bz:0,kind,piers});
function working(g,id){const teams=g.state.methods.teams;teams['0']??={};teams['0'][id]={v:1,stage:'working',insight:1,ceiling:1,trials:1,failures:0,holders:[],provenance:[],firstAt:0,workingAt:0,lastPractisedAt:0};}

test('bridge-ladder-methods: each technique opens only when its method works; legacy lock without state.methods',()=>{
 assert.deepEqual(M.methodTableProblems(),[]);
 for(const k of ['trestle','arch','truss','suspension'])assert.ok(M.methodForGate(`bridge:${k}`),k);
 const g=fresh(1234,{forcesVersion:1,methodsVersion:1});g.state.methods.teams['0']??={};
 assert.equal(bridgeTechniqueLock(g,0,'beam'),null);
 teachRope(g);teachMasonry(g); // B2's practice gates would open trestle and arch; with methods they do not
 for(const k of ['trestle','arch','truss','suspension'])assert.match(bridgeTechniqueLock(g,0,k),/Nobody here can do/,k);
 assert.equal(maxBridgeSpanFor(g,0),MAX_BRIDGE_SPAN);
 working(g,'build.pileBent');assert.equal(bridgeTechniqueLock(g,0,'trestle'),null);assert.equal(maxBridgeSpanFor(g,0),80);
 working(g,'build.stoneArch');assert.equal(bridgeTechniqueLock(g,0,'arch'),null);
 working(g,'build.timberTruss');assert.equal(maxBridgeSpanFor(g,0),150);
 working(g,'build.ropeSuspension');assert.equal(maxBridgeSpanFor(g,0),200);
 g.state.methods.teams['0']['build.pileBent'].stage='lapsed';assert.match(bridgeTechniqueLock(g,0,'trestle'),/lost/);
 // Methods game without the forces layer: B2's gates unchanged, rows inert.
 const m=fresh(1234,{methodsVersion:1});assert.match(bridgeTechniqueLock(m,0,'trestle'),/rope/);teachRope(m);assert.equal(bridgeTechniqueLock(m,0,'trestle'),null);
 assert.equal(bridgeTechniqueLock(m,0,'truss'),BRIDGE_TECHNIQUES.truss.locked);
 // Forces game without methods: B2's trestle/arch gates, practice gates for truss and suspension.
 const f=fresh(1234,{forcesVersion:1});assert.match(bridgeTechniqueLock(f,0,'trestle'),/rope/);
 assert.match(bridgeTechniqueLock(f,0,'truss'),/Iron Age/);assert.match(bridgeTechniqueLock(f,0,'suspension'),/twist cordage 6 times \(0 so far\)/);
});

test('bridge-maintenance: trestle wears faster than arch, truss and rope bridges cost upkeep; new forces beams carry a kind, old ones stay bare',()=>{
 const W=k=>BRIDGE_TECHNIQUES[k].wear;
 assert.ok(W('trestle')>W('beam')&&W('beam')>W('arch'));assert.equal(W('truss'),1.5);assert.equal(W('suspension'),2);
 const find=g=>{const h=g.campOf(0);for(let x=h.x-200;x<h.x+200;x+=6)for(let z=h.z-200;z<h.z+200;z+=6){const p=planBridge(g,x,z);if(p)return p;}return null;};
 const on=fresh(77,{forcesVersion:1}),off=fresh(77),s=find(on);assert.ok(s,'a short crossing');
 assert.equal(attachBridgeTechnique(off,0,{...s}).kind,undefined,'legacy game: beam stays bare (and exempt)');
 assert.equal(attachBridgeTechnique(on,0,{...s}).kind,'beam','forces game: a new beam carries its kind (flood and upkeep apply)');
});

test('bridge-flood-scour: trestle pier in current is damaged, arch less, truss none; one state per check; old bridges exempt',()=>{
 const v=[1.5,1.5,1.5];
 const t=floodDamage('trestle',v),a=floodDamage('arch',v),tr=floodDamage('truss',v),s=floodDamage('suspension',[]);
 assert.ok(t.scour>a.scour&&a.scour>0,'trestle scours more than arch');assert.equal(tr.scour,0,'truss: no scour');assert.equal(s.total,0,'suspension untouched');
 assert.equal(a.deck,0,'arch deck clears the flood');assert.ok(t.deck>0,'trestle deck goes under');
 const g=fresh(5,{forcesVersion:1});
 const trestle=addBridge(g,{...synthetic('trestle',40,[12,24,36]),ax:g.campOf(0).x,az:g.campOf(0).z,bx:g.campOf(0).x+40,bz:g.campOf(0).z});
 const seen=[bridgeState(trestle)];assert.equal(seen[0],'sound');
 for(let i=0;i<8&&trestle.hp>0;i++){const r=floodCheckBridge(g,trestle,[4,4,4]);seen.push(r.after);
  assert.ok(['sound','strained','failing','collapsed'].indexOf(r.after)-['sound','strained','failing','collapsed'].indexOf(r.before)<=1,`${r.before} -> ${r.after}`);}
 assert.deepEqual([...new Set(seen)],['sound','strained','failing','collapsed'],'warning stages precede collapse');
 const old=addBridge(g,{ax:g.campOf(0).x,az:g.campOf(0).z+60,bx:g.campOf(0).x+20,bz:g.campOf(0).z+60});delete old.bridge.kind;
 assert.equal(floodCheckBridge(g,old,[4]),null,'kindless (old) bridge exempt');
 const arch=addBridge(g,{...synthetic('arch',40,[20]),ax:g.campOf(0).x,az:g.campOf(0).z-60,bx:g.campOf(0).x+40,bz:g.campOf(0).z-60});
 const hp=arch.hp;floodCheckBridge(g,arch,[1]);assert.ok(arch.hp<hp&&arch.hp>hp*.9,'arch scoured a little');
 // Review: once at flood start, not again until the recheck interval.
 g.state.weather='clear';reviewBridgeFloods(g);g.state.weather='flood';
 assert.ok(reviewBridgeFloods(g).length>=1,'checked at flood start');assert.equal(reviewBridgeFloods(g).length,0,'not every tick');
 g.state.time+=61;assert.ok(reviewBridgeFloods(g).length>=1,'re-checked while the flood lasts');
});

test('bridge-load-rating: handcarts cross ordinary spans while heavy traffic reroutes',()=>{
 assert.equal(bridgeRating({ax:0,az:0,bx:10,bz:0}),'cart');assert.equal(bridgeRating({ax:0,az:0,bx:20,bz:0}),'pack');
 assert.equal(bridgeRating(synthetic('trestle')),'cart');assert.equal(bridgeRating(synthetic('arch')),'heavy');
 assert.equal(bridgeRating(synthetic('truss')),'heavy');assert.equal(bridgeRating(synthetic('suspension')),'pack');
 assert.equal(carrierClass({haulage:'cart'}),'cart');assert.equal(carrierClass({haulage:'pack'}),'pack');assert.equal(carrierClass({}),'foot');
 assert.equal(carrierClass({siegeRamId:3}),'heavy');assert.equal(carrierClass({draftCart:{id:1},carry:2}),'heavy');
 let g,span;
 for(const seed of [1234,77,5,9,31]){g=fresh(seed,{forcesVersion:1});const home=g.campOf(0);
  for(let x=home.x-260;x<home.x+260&&!span;x+=5)for(let z=home.z-260;z<home.z+260&&!span;z+=5){const s=planBridge(g,x,z);if(s&&len(s)>14)span=s;}
  if(span)break;}
 assert.ok(span,'a beam crossing longer than 12 m');
 const b=addBridge(g,span);assert.equal(b.bridge.kind,'beam','forces game: new beams carry their kind');assert.equal(bridgeRating(b.bridge),'pack');
 const L=len(span),ux=(span.bx-span.ax)/L,uz=(span.bz-span.az)/L,mx=(span.ax+span.bx)/2,mz=(span.az+span.bz)/2;
 const cart=g.spawnUnit('worker',span.ax-ux*3,span.az-uz*3,0);cart.haulage='cart';
 const walker=g.spawnUnit('worker',span.ax-ux*3,span.az-uz*3,0);
 assert.equal(bridgeClosedReason(g,b,'cart'),null);assert.match(bridgeClosedReason(g,b,'heavy'),/Rated for pack/);assert.equal(bridgeClosedReason(g,b,'foot'),null);
 assert.equal(carrierWalkGrid(g,walker),null,'people use the shared grid');
 assert.equal(carrierWalkGrid(g,cart),null);
 const grid=carrierWalkGrid(g,{...cart,siegeRamId:1});assert.ok(grid&&grid!==g.walk);
 const W=g.walkW,cell=g.world.size/W,half=g.world.size/2,idx=(x,z)=>Math.floor((z+half)/cell)*W+Math.floor((x+half)/cell);
 assert.equal(g.walk[idx(mx,mz)],1,'deck open to walkers');assert.equal(grid[idx(mx,mz)],0,'deck closed to heavy traffic');
 assert.equal(bridgeStepRefused(g,cart,mx,mz),false);assert.equal(bridgeStepRefused(g,walker,mx,mz),false);
 const onX=span.ax+ux*1.5,onZ=span.az+uz*1.5;cart.x=walker.x=span.ax-ux*.3;cart.z=walker.z=span.az-uz*.3;cart.y=walker.y=g.travelHeight(cart.x,cart.z);
 assert.equal(g.canStep(walker,onX,onZ),true,'walker steps onto the deck');assert.equal(g.canStep(cart,onX,onZ),true,'cart steps onto the deck');
 // Reroute: whatever route a ram gets between the banks never uses the deck.
 const end=(x,z,sx,sz,gr)=>{for(let r=3;r<=9;r++){const i=idx(x+sx*r,z+sz*r);if(gr[i])return i;}return -1;};
 const A=end(span.ax,span.az,-ux,-uz,g.walk),B=end(span.bx,span.bz,ux,uz,g.walk);
 assert.ok(findPath(g.walk,W,A,B,400000),'walkers route over the deck');
 const p=findPath(grid,W,A,B,400000);if(p)for(const i of p)assert.equal(grid[i],1);
 const deckCells=new Set();for(let d=1;d<L-1;d+=.5)deckCells.add(idx(span.ax+ux*d,span.az+uz*d));
 if(p)assert.ok(!p.some(i=>deckCells.has(i)),'ram route avoids the deck');
 // A unit already on the deck may always walk off it.
 cart.x=mx;cart.z=mz;assert.equal(bridgeStepRefused(g,cart,mx+ux,mz+uz),false);
});

test('bridge-truss-suspension: span, bank-height rule, gale closure, centring',()=>{
 const g=fresh(1234,{forcesVersion:1});teachRope(g,SUSPENSION_CORDAGE_BATCHES);
 assert.deepEqual(bridgeKindsFor(g),['beam','trestle','arch','truss','suspension']);
 assert.equal(bridgeTechniqueLock(g,0,'suspension'),null);assert.equal(maxBridgeSpanFor(g,0),200);
 assert.match(bridgeTechniqueLock(g,0,'truss'),/Iron Age/);g.tribe(0).age=2;assert.match(bridgeTechniqueLock(g,0,'truss'),/finished trestle/);
 const home=g.campOf(0);addBridge(g,{...synthetic('trestle',30,[15]),ax:home.x+80,az:home.z+80,bx:home.x+110,bz:home.z+80});
 assert.equal(bridgeTechniqueLock(g,0,'truss'),null);
 // Bank-height rule: a span whose banks sit near the water is refused for rope.
 const s=planBridge(g,home.x,home.z)??(()=>{for(let x=home.x-200;x<home.x+200;x+=6)for(let z=home.z-200;z<home.z+200;z+=6){const p=planBridge(g,x,z);if(p)return p;}return null;})();
 assert.ok(s);const low=Math.min(g.height(s.ax,s.az)-g.waterAt(s.ax,s.az),g.height(s.bx,s.bz)-g.waterAt(s.bx,s.bz));
 if(low<1.6){assert.match(suspensionBankIssue(g,s),/both banks/);assert.equal(layoutPiers(g,s,'suspension').ok,false);}
 else assert.equal(suspensionBankIssue(g,s),null);
 // Gale closes a rope bridge to everyone; a truss stays open.
 const rope=addBridge(g,{...synthetic('suspension',60),ax:home.x-80,az:home.z-80,bx:home.x-20,bz:home.z-80});
 const truss=addBridge(g,{...synthetic('truss',60,[30]),ax:home.x-80,az:home.z-120,bx:home.x-20,bz:home.z-120});
 g.state.weather='clear';g.state.time+=1;assert.equal(bridgeClosedReason(g,rope,'foot'),null);assert.equal(bridgeClosedReason(g,rope,'cart'),null);assert.match(bridgeClosedReason(g,rope,'heavy'),/pack/);
 g.state.weather='storm';g.state.time+=1;assert.match(bridgeClosedReason(g,rope,'foot'),/gale/);assert.match(bridgeClosedReason(g,rope,'cart'),/gale/);assert.equal(bridgeClosedReason(g,truss,'heavy'),null);
 assert.match(bridgeQuote(g,0,{ax:0,az:0,bx:10,bz:0}),/carries/);
 // Centring: an arch seen under construction returns its share when finished.
 const arch=g.makeBld('bridge',home.x+60,home.z-60,0,undefined,{...synthetic('arch',60,[20,40]),ax:home.x+30,az:home.z-60,bx:home.x+90,bz:home.z-60});g.state.buildings.push(arch);
 arch.build=.5;returnArchCentring(g);const wood=g.tribe(0).wood;arch.build=1;arch.hp=arch.maxHp;
 assert.equal(returnArchCentring(g),archCentringReturn(arch.bridge));assert.ok(archCentringReturn(arch.bridge)>0);assert.equal(g.tribe(0).wood,wood+archCentringReturn(arch.bridge));
 assert.equal(returnArchCentring(g),0,'returned once');
});

test('bridge-legacy-save: default games unchanged; long kinds round-trip in a forces save',()=>{
 const off=fresh(1234);assert.equal(off.state.forces,undefined);
 assert.deepEqual(bridgeKindsFor(off),BUILDABLE_BRIDGE_KINDS);assert.equal(bridgeTechniqueLock(off,0,'truss'),BRIDGE_TECHNIQUES.truss.locked);
 assert.equal(bridgeTechniqueLock(off,0,'suspension'),BRIDGE_TECHNIQUES.suspension.locked);
 assert.doesNotMatch(bridgeQuote(off,0,{ax:0,az:0,bx:10,bz:0}),/carries/);
 const home=off.campOf(0),b=addBridge(off,{...synthetic('trestle',40,[12,24]),ax:home.x+50,az:home.z+50,bx:home.x+90,bz:home.z+50});
 off.state.weather='flood';const hp=b.hp;assert.deepEqual(reviewBridgeFloods(off),[]);runExtensionTicks(off,1);assert.equal(b.hp,hp,'no flood damage without the layer');
 const cart=off.spawnUnit('worker',home.x,home.z,0);cart.haulage='cart';assert.equal(carrierWalkGrid(off,cart),null);
 assert.doesNotThrow(()=>decodeGame(JSON.parse(JSON.stringify(encodeGame(off)))));
 const on=fresh(1234,{forcesVersion:1}),h=on.campOf(0);
 const t=addBridge(on,{...synthetic('truss',140,[40,80,120]),ax:h.x-70,az:h.z+150,bx:h.x+70,bz:h.z+150});
 const r=addBridge(on,{...synthetic('suspension',180),ax:h.x-90,az:h.z-150,bx:h.x+90,bz:h.z-150});
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(on))));
 assert.equal(back.state.buildings.find(x=>x.id===t.id).bridge.kind,'truss');assert.equal(back.state.buildings.find(x=>x.id===r.id).bridge.kind,'suspension');
 assert.deepEqual(back.state.forces,on.state.forces);
});

import {wheelSlopeGrid} from '../src/game/walkSlope.ts';
test('wheel grades use the deck, even with a sheer drop beside the crossing',()=>{
 const bridge={ax:-8,az:1,bx:8,bz:1};
 const g={state:{buildings:[{type:'bridge',bridge}]},world:{size:20},finished:()=>true,
   travelHeight:(x,z)=>z>1?-12:3};
 assert.equal(wheelSlopeGrid(g,10,.2)[5*10+5],1);
});
