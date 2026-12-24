import test from'node:test';import assert from'node:assert/strict';
import{Game}from'../src/game/sim.ts';
import{planBridge,bridgeDeckTop,MAX_BRIDGE_SPAN,MAX_DECK_STEP}from'../src/game/transport.ts';
import{bridgeTechniqueLock,chooseBridgeTechnique,maxBridgeSpanFor,planTeamBridge,bridgeQuote,bridgeCost,bridgeWorkSeconds,bridgeCrew,layoutPiers,BRIDGE_TECHNIQUES,TRESTLE_BUILDER_SECONDS}from'../src/game/bridgeSpans.ts';
import{encodeGame,decodeGame,validateGameSave}from'../src/game/persistence.ts';
import{findPath}from'../src/game/navigation.ts';
/** Span ladder (B2) on the worlds new games get (worldgen 21, owned local water). */
const len=s=>Math.hypot(s.bx-s.ax,s.bz-s.az);
function fresh(seed){const g=new Game();g.reset(seed,21,{});g.enterIsland();g.vision.fill(2);return g;}
const demo=g=>({batches:1,failedBatches:0,usefulOutputs:1,firstAt:0,lastAt:0,makers:[]});
function teachRope(g){const t=g.tribe(0);t.productionPractice={...(t.productionPractice||{}),twistCordageHand:demo(g)};
 const u=g.state.units.find(u=>u.team===0&&u.type==='worker'&&u.hp>0&&!u.prisoner);u.skills??={v:1,g:1,x:{}};u.skills.x.building=[TRESTLE_BUILDER_SECONDS+50,0,TRESTLE_BUILDER_SECONDS+50,0,0];return u;}
function teachMasonry(g){const t=g.tribe(0);t.age=Math.max(t.age,2);t.productionPractice={...(t.productionPractice||{}),dressStone:demo(g)};}
/** Wide crossings near home that no beam can carry but the given technique can. */
function wideCrossings(g,kind,count=4){
 const home=g.campOf(0),out=[];
 for(let x=home.x-260;x<home.x+260&&out.length<count;x+=7)for(let z=home.z-260;z<home.z+260&&out.length<count;z+=7){
  if(g.height(x,z)>g.waterAt(x,z)+.12||planBridge(g,x,z))continue;
  const s=planBridge(g,x,z,{maxSpan:BRIDGE_TECHNIQUES[kind].maxSpan,accept:c=>len(c)>MAX_BRIDGE_SPAN&&layoutPiers(g,c,kind).ok});
  if(s&&!out.some(o=>Math.hypot(o.ax-s.ax,o.az-s.az)<30))out.push(s);
 }
 return out;
}
function finish(g,b){b.build=1;b.hp=b.maxHp;g.state.walkDirty=true;g.rebuildWalk();g.workBoard.reset();return b;}
let cached;function trestleWorld(){if(cached)return cached;for(const seed of[1234,77,5,9,31]){const g=fresh(seed);const spans=wideCrossings(g,'trestle');if(spans.length)return cached={seed,spans};}return cached={seed:0,spans:[]};}

test('a beam is all a new society can build: longer spans name the rope and builder they need',()=>{
 const g=fresh(1234);
 assert.equal(maxBridgeSpanFor(g,0),MAX_BRIDGE_SPAN);
 assert.match(bridgeTechniqueLock(g,0,'trestle'),/rope/);
 assert.match(bridgeTechniqueLock(g,0,'arch'),/Iron Age|masonry/);
 assert.ok(bridgeTechniqueLock(g,0,'truss'),'later spans are named but locked');
 const{spans}=trestleWorld();assert.ok(spans.length,'a world with a river wider than a beam span');
 const s=spans[0],c=chooseBridgeTechnique(g,0,s);assert.equal(c.ok,false);assert.match(c.reason,/too long for a beam bridge.*rope/);
 assert.match(bridgeQuote(g,0,s),/too long for a beam bridge/);
 assert.ok(g.placementIssue('bridge',(s.ax+s.bx)/2,(s.az+s.bz)/2,0,undefined,undefined,s),'drawn wide span refused without the technique');
});

test('trestle crosses a river wider than 28 m on a fresh world, routes deck to bank, and a person walks it',()=>{
 const{seed,spans}=trestleWorld();const g=fresh(seed);teachRope(g);
 assert.equal(bridgeTechniqueLock(g,0,'trestle'),null);assert.equal(maxBridgeSpanFor(g,0),80);
 const s=spans.reduce((a,b)=>len(b)>len(a)?b:a),L=len(s);assert.ok(L>MAX_BRIDGE_SPAN);
 const choice=chooseBridgeTechnique(g,0,s);assert.ok(choice.ok&&choice.kind==='trestle',JSON.stringify(choice));
 assert.ok(choice.piers.length>=2,'span set by piers');
 assert.ok(bridgeDeckTop(g,s)-g.height(s.ax,s.az)<=MAX_DECK_STEP&&bridgeDeckTop(g,s)-g.height(s.bx,s.bz)<=MAX_DECK_STEP,'no unclimbable ledge');
 const quote=bridgeQuote(g,0,s);assert.match(quote,/Trestle bridge · \d+ m · \d+ piers · \d+ logs/);assert.match(quote,/Longer than 80 m: Stone arch/);
 // Boat channel: no pier inside the clear channel around the deepest water.
 let deepT=0,deep=-1e9;for(let t=0;t<=L;t+=.5){const x=s.ax+(s.bx-s.ax)*t/L,z=s.az+(s.bz-s.az)*t/L,d=g.waterAt(x,z)-g.height(x,z);if(d>deep){deep=d;deepT=t;}}
 for(const p of choice.piers)assert.ok(Math.abs(p-deepT)>=BRIDGE_TECHNIQUES.trestle.channel/2,'pier clear of the channel');
 const t=g.tribe(0);t.wood=9999;t.stone=9999;t.items={...(t.items||{}),cordage:200};
 const mx=(s.ax+s.bx)/2,mz=(s.az+s.bz)/2;
 assert.equal(g.placementIssue('bridge',mx,mz,0,undefined,undefined,s),null);
 const before=t.wood,cordage=t.items.cordage;g.state.weather='clear';
 assert.ok(g.placeBuilding('bridge',mx,mz,0,undefined,s));
 const b=g.state.buildings.find(b=>b.type==='bridge'&&b.team===0);
 assert.equal(b.bridge.kind,'trestle');assert.deepEqual(b.bridge.piers,choice.piers);
 assert.equal(before-t.wood,bridgeCost(b.bridge).wood,'cost scales with the span and its piers');assert.ok(bridgeCost(b.bridge).wood>BRIDGE_TECHNIQUES.beam.woodPerM*MAX_BRIDGE_SPAN);
 assert.ok(t.items.cordage<cordage,'rope taken from the stores');
 assert.ok(bridgeWorkSeconds(b.bridge)>40*MAX_BRIDGE_SPAN/16,'longer build');assert.ok(bridgeCrew(b.bridge)>2,'bigger crew');
 assert.ok(b.maxHp>260);
 finish(g,b);
 const ux=(s.bx-s.ax)/L,uz=(s.bz-s.az)/L;
 for(let d=0;d<=L;d+=.5)assert.ok(g.walkable(s.ax+ux*d,s.az+uz*d),`deck ${d}/${L.toFixed(1)} walkable`);
 const W=g.walkW,cell=g.world.size/W,half=g.world.size/2,idx=(x,z)=>Math.floor((z+half)/cell)*W+Math.floor((x+half)/cell);
 const end=(x,z,sx,sz)=>{for(let r=3;r<=9;r++){const i=idx(x+sx*r,z+sz*r);if(g.walk[i])return i;}return -1;};
 const A=end(s.ax,s.az,-ux,-uz),B=end(s.bx,s.bz,ux,uz);assert.ok(A>=0&&B>=0);const p=findPath(g.walk,W,A,B,400000);
 assert.ok(p&&p.length<=(L+18)/cell*1.5+4,`route over the deck (${p?p.length:'none'})`);
 const sx=s.ax-ux*5,sz=s.az-uz*5,ex=s.bx+ux*5,ez=s.bz+uz*5;
 const u=g.spawnUnit('worker',sx,sz,0);u.order='move';u.tx=ex;u.tz=ez;let deckSeen=false,steps=0;
 for(;steps<4000&&Math.hypot(u.x-ex,u.z-ez)>1.5;steps++){g.state.time+=.1;g.navBudget=4;g.steer(u,.1);if(Math.hypot(u.x-mx,u.z-mz)<2.5)deckSeen=true;}
 assert.ok(deckSeen,'crossed on the deck');assert.ok(Math.hypot(u.x-ex,u.z-ez)<=1.6,'arrived on the far bank');
});

test('stone arch is gated by the Iron Age and dressed stone, and needs dressed stone in the stores',()=>{
 const{seed,spans}=trestleWorld();const g=fresh(seed);teachRope(g);
 assert.match(bridgeTechniqueLock(g,0,'arch'),/Iron Age/);
 g.tribe(0).age=2;assert.match(bridgeTechniqueLock(g,0,'arch'),/dress stone/);
 teachMasonry(g);assert.equal(bridgeTechniqueLock(g,0,'arch'),null);assert.equal(maxBridgeSpanFor(g,0),120);
 const s=spans[0];const c=chooseBridgeTechnique(g,0,s);assert.equal(c.kind,'trestle','cheapest technique that carries the span');
 const arch={...s,kind:'arch',piers:layoutPiers(g,s,'arch').piers};
 assert.ok(bridgeCost(arch).stone>bridgeCost({...s,kind:'trestle',piers:c.piers}).stone,'arches cost far more stone');
 assert.ok(bridgeWorkSeconds(arch)>bridgeWorkSeconds({...s,kind:'trestle',piers:c.piers}),'and more labour');
 assert.ok(BRIDGE_TECHNIQUES.arch.hpMul>BRIDGE_TECHNIQUES.trestle.hpMul&&BRIDGE_TECHNIQUES.arch.wear<BRIDGE_TECHNIQUES.trestle.wear,'very durable');
});

test('a trestle bridge survives a save round trip, and a legacy bare span still loads as a beam',()=>{
 const{seed,spans}=trestleWorld();const g=fresh(seed);teachRope(g);const s=spans[0];
 const t=g.tribe(0);t.wood=9999;t.stone=9999;t.items={...(t.items||{}),cordage:200};g.state.weather='clear';
 assert.ok(g.placeBuilding('bridge',(s.ax+s.bx)/2,(s.az+s.bz)/2,0,undefined,s));
 const beam=planTeamBridge(g,0,...(()=>{const home=g.campOf(0);for(let x=home.x-150;x<home.x+150;x+=5)for(let z=home.z-150;z<home.z+150;z+=5)if(g.height(x,z)<=g.waterAt(x,z)+.12&&planBridge(g,x,z))return[x,z];return[0,0];})());
 if(beam)assert.ok(g.placeBuilding('bridge',(beam.ax+beam.bx)/2,(beam.az+beam.bz)/2,0,undefined,beam));
 const data=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSave(data);const h=decodeGame(data);
 const tb=h.state.buildings.find(b=>b.type==='bridge'&&b.bridge.kind==='trestle');assert.ok(tb,'trestle restored');assert.ok(len(tb.bridge)>MAX_BRIDGE_SPAN);assert.ok(tb.bridge.piers.length>=1);
 if(beam){const bb=h.state.buildings.find(b=>b.type==='bridge'&&!b.bridge.kind);assert.ok(bb,'beam stays a bare legacy span');assert.equal(bb.bridge.piers,undefined);}
});
