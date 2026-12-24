// F7 forces UI view models (claude/DESIGN-forces-layer.md package F7): forces-card-model, forces-hover-text, forces-overlay-model,
// plus source checks that the card mounts one DockSlot and renders nothing without state.forces. Pure: no DOM.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {placementFootprint} from '../src/game/buildingTraits.ts';
import {touchRoutes} from '../src/game/routeWear.ts';
import {queueRoadSurfacing,collapseStructure,reviewStructure,ensureForcesState} from '../src/game/forces/index.ts';
import {buildingHoverText,stressHoverText} from '../src/game/buildingHoverText.ts';
import {forcesCardModel,conditionsView,structureRows,bridgeRows,roadRows,compareStructure,splitCause,wetWord,ratingWord,STATE_WORD} from '../src/ui/forces/forcesModel.ts';

function fresh(seed,req={}){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}
function standing(g,type,dx,dz,extra={}){const h=g.campOf(0),b=g.makeBld(type,h.x+dx,h.z+dz,0);Object.assign(b,extra);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;}
function largeForge(g,dx=16){const f=placementFootprint('forge',{tier:'large'});return standing(g,'forge',dx,16,{tier:'large',w:f.w,d:f.d});}
function addBridge(g,span){const b=g.makeBld('bridge',(span.ax+span.bx)/2,(span.az+span.bz)/2,0,undefined,span);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;}
function road(g,trips=40){const s=g.state.routeWear??={version:1,enabled:true,nextId:1,corridors:[]};const pts=[];for(let i=0;i<=8;i++)pts.push(i*5,1);
 const c={id:s.nextId++,ax:0,az:1,bx:40,bz:1,pts,len:40,trips,count:10,last:g.state.time,byTeam:{0:trips}};s.corridors.push(c);touchRoutes(g);return c;}

test('forces-card-model: nothing without state.forces; with it, conditions and rows carry a state word, one cause and a remedy',()=>{
 const off=fresh(3);assert.equal(forcesCardModel(off),null);assert.equal(conditionsView(off),null);assert.deepEqual(structureRows(off),[]);assert.deepEqual(bridgeRows(off),[]);assert.deepEqual(roadRows(off),[]);
 assert.equal(forcesCardModel(null),null);
 const g=fresh(91,{forcesVersion:1});g.state.time=10;
 let m=forcesCardModel(g);assert.ok(m&&m.calm&&m.badge===0&&m.structures.length===0);
 const b=largeForge(g);reviewStructure(g,b);
 m=forcesCardModel(g);assert.equal(m.structures.length,1);const r=m.structures[0];
 assert.equal(r.state,'strained');assert.equal(r.word,'Strained');assert.match(r.cause,/Clear span/);assert.ok(r.remedy.length>5,'always a remedy line');assert.ok(!r.cause.includes('to improve'),'cause and remedy are split');
 assert.equal(m.calm,false);
 for(const k of Object.keys(STATE_WORD))assert.equal(STATE_WORD[k][0],STATE_WORD[k][0].toUpperCase());
});
test('forces-card-model: conditions read weather, wind, ground and add a remedy note for saturated ground, gale, flood',()=>{
 const g=fresh(5,{forcesVersion:1});g.state.weather='clear';g.state.forces.wet=0;
 let c=conditionsView(g);assert.equal(c.weather,'Clear');assert.equal(c.wetWord,'Dry');assert.match(c.wind,/from the/);assert.equal(c.saturated,false);
 g.state.weather='rain';g.state.forces.wet=.9;c=conditionsView(g);assert.equal(c.saturated,true);assert.equal(c.wetWord,'Saturated');assert.ok(c.notes.some(n=>/Saturated ground.*Surface/.test(n)));
 g.state.weather='flood';c=conditionsView(g);assert.ok(c.floodWater);assert.ok(c.notes.some(n=>/Flood water/.test(n)));
 assert.deepEqual([0,.1,.3,.6,.85,1].map(wetWord),['Dry','Dry','Damp','Wet','Saturated','Saturated']);
 assert.equal(wetWord(NaN),'Dry');
});
test('forces-overlay-model: structures list worst first (collapsed, failing by least time left, strained), capped',()=>{
 const rows=[
  {id:1,name:'Hut',state:'strained',countdown:null},{id:2,name:'Forge',state:'failing',countdown:600},{id:3,name:'Barn',state:'collapsed',countdown:null},
  {id:4,name:'Tower',state:'failing',countdown:120},{id:5,name:'Ash',state:'strained',countdown:null}];
 assert.deepEqual(rows.slice().sort(compareStructure).map(r=>r.id),[3,4,2,5,1]);
 const g=fresh(91,{forcesVersion:1});g.state.time=100;
 const strained=largeForge(g,16),failing=largeForge(g,-30);reviewStructure(g,strained);reviewStructure(g,failing);
 failing.stress={v:1,state:'failing',cause:'Clear span 20 m · to improve: learn a wider roof',since:g.state.time-60,ev:0,rep:0};
 const ruin=standing(g,'hut',30,-30);collapseStructure(g,ruin,'test cause');
 const out=structureRows(g);assert.deepEqual(out.map(r=>r.state),['collapsed','failing','strained']);
 assert.ok(out[1].countdown>0,'failing shows a countdown');assert.equal(out[0].canReinforce,false);
 assert.ok(out.every(r=>r.remedy.length>0&&r.cause.length>0));
 assert.equal(structureRows(g,0,2).length,2,'limit applies');assert.deepEqual(structureRows(g,1),[],'only the asked team');
});
test('forces-card-model: split cause and remedy; fallback remedy per state',()=>{
 assert.deepEqual(splitCause('A 9 m span · to improve: add posts or reinforce'),{cause:'A 9 m span',remedy:'Add posts or reinforce'});
 assert.match(splitCause('plain','failing').remedy,/now/);assert.match(splitCause('','collapsed').remedy,/Rebuild/);assert.equal(splitCause('x · to improve: ').remedy,'Repair or reinforce it');
});
test('forces-card-model: bridges show state, load rating, freeboard and a closure with a remedy',()=>{
 const g=fresh(5,{forcesVersion:1});const h=g.campOf(0);
 const beam=addBridge(g,{ax:h.x,az:h.z,bx:h.x+10,bz:h.z,kind:'beam'}),trestle=addBridge(g,{ax:h.x,az:h.z+40,bx:h.x+30,bz:h.z+40,kind:'trestle',piers:[10,20]});
 const old=addBridge(g,{ax:h.x,az:h.z+80,bx:h.x+10,bz:h.z+80});delete old.bridge.kind;
 let rows=bridgeRows(g);assert.equal(rows.length,3);assert.ok(rows.every(r=>r.word&&r.remedy&&r.cause));
 const t=rows.find(r=>r.id===trestle.id);assert.equal(t.state,'sound');assert.equal(typeof t.freeboard,'number');assert.equal(rows.find(r=>r.id===old.id).freeboard,null,'old kindless bridge: no flood readout');
 trestle.hp=trestle.maxHp*.7;rows=bridgeRows(g);assert.notEqual(rows[0].state,'sound','damaged bridge sorts first');assert.equal(rows[0].id,trestle.id);assert.match(rows[0].cause,/Damaged/);
 trestle.hp=0;assert.equal(bridgeRows(g)[0].state,'collapsed');
 assert.equal(ratingWord('cart'),'carts');assert.equal(bridgeRows(g,1).length,0);
 void beam;
});
test('forces-card-model: roads list beaten routes with cost, order button state, progress and an issue when blocked',()=>{
 const g=fresh(5,{forcesVersion:1});g.state.time=1;
 assert.deepEqual(roadRows(g),[]);
 const faint=road(g,3);assert.deepEqual(roadRows(g),[],'only beaten routes are offered');faint.trips=0;
 const c=road(g,60);const t=g.tribe(0);t.stone=0;t.wood=0;
 let r=roadRows(g).find(x=>x.id===c.id);assert.equal(r.status,'locked');assert.equal(r.canOrder,false);assert.match(r.issue,/Need \d+ stone/);assert.match(r.cost,/stone/);
 t.stone=500;t.wood=500;r=roadRows(g).find(x=>x.id===c.id);assert.equal(r.status,'open');assert.equal(r.canOrder,true);assert.equal(r.issue,null);assert.equal(r.metres,40);
 assert.equal(queueRoadSurfacing(g,0,c.id).accepted,true);
 r=roadRows(g).find(x=>x.id===c.id);assert.equal(r.status,'surfacing');assert.equal(r.progress,0);assert.equal(r.canOrder,false);
 c.surface.progress=c.surface.need;r=roadRows(g).find(x=>x.id===c.id);assert.equal(r.status,'surfaced');
 const d=road(g,50);t.stone=999;t.wood=999;assert.equal(roadRows(g)[0].id,d.id,'open orders list before finished roads');
});
test('forces-hover-text: stress shows after condition; sound, absent and long causes handled; layer off adds nothing',()=>{
 const base={hp:100,maxHp:100,build:1,team:0,type:'forge'};
 assert.equal(buildingHoverText(base,'Forge'),'Forge · sound');
 assert.equal(buildingHoverText({...base,stress:{state:'strained',cause:'Clear span 9 m: the timber frame roof carries 8 m · to improve: add posts'}},'Forge'),'Forge · sound · strained: Clear span 9 m: the timber frame roof carries 8 m');
 assert.equal(stressHoverText({state:'sound',cause:'x'}),'');assert.equal(stressHoverText(undefined),'');assert.equal(stressHoverText(null),'');
 assert.ok(stressHoverText({state:'failing',cause:'x'.repeat(200)}).length<=80);
 assert.equal(stressHoverText({state:'failing',cause:''}),'failing: under load');
});
test('forces card is wired: one DockSlot, no handle without state, mounted in the dock, no fire visuals',()=>{
 const read=p=>readFileSync(new URL('../src/ui/'+p,import.meta.url),'utf8');
 const c=read('forces/ForcesCard.tsx');assert.match(c,/<DockSlot id="forces"/);assert.match(c,/if\(!m\|\|!engine\?\.game\)return null/);assert.match(c,/!fp&&<button[^]*?>Look there/);
 assert.doesNotMatch(c,/smoke|flammab/i,'D2 owns fire visuals (BT2: the fire status/firebreak/steward controls are allowed here because the Hearth HUD had no other home for them)');assert.doesNotMatch(read('forces/forces.css'),/position:absolute|left:(84|64)px|top:164px/);
 assert.match(read('hearth/HudHearth.tsx'),/<VictoryCard[^]*<ForcesCard engine=\{engine\}\/>(<SiegeCard engine=\{engine\}\/>)?(<YearDockCard\/>)?(<RecapDockCards\/>)?<\/HandleDock>/);
 void ensureForcesState;
});
