// F3 span, height, stress and failure (claude/DESIGN-forces-layer.md section 7, Phase 2): structure-span, structure-height,
// structure-wind, structure-stages, structure-repair, structure-loss-event, plus save, bridge-upkeep and carrier-routing follow-ups.
// Layer on with forcesVersion 1; default games never reach any of it.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {placementFootprint,tierEfficiency,ROOF_SPAN_METRES} from '../src/game/buildingTraits.ts';
import {buildingCareEnabled,tickBuildingMaintenance} from '../src/game/buildingMaintenance.ts';
import {planBridge} from '../src/game/transport.ts';
import {findPath} from '../src/game/navigation.ts';
import {incentiveValues} from '../src/game/methods/incentives.ts';
import {methodDef} from '../src/game/methods/defs.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {STRUCTURE_RULES,wallMaterial,storeysOf,nextStructureState,windMargin,spanCapacity,applySpan,assessStructure,reviewStructure,reviewStructures,
 failingCountdown,structureLossEvents,raiseIssue,queueRaise,reinforceIssue,queueReinforce,forcesBuildingsTick,forcesFoundationsTick,exposure,carrierCutter,carrierWalkGrid} from '../src/game/forces/index.ts';

function fresh(seed,req={}){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}
function working(g,id){const teams=g.state.methods.teams;teams['0']??={};teams['0'][id]={v:1,stage:'working',insight:1,ceiling:1,trials:1,failures:0,holders:[],provenance:[],firstAt:0,workingAt:0,lastPractisedAt:0};}
function standing(g,type,dx,dz,extra={}){const h=g.campOf(0),b=g.makeBld(type,h.x+dx,h.z+dz,0);Object.assign(b,extra);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;}
function largeForge(g,dx=16){const f=placementFootprint('forge',{tier:'large'});return standing(g,'forge',dx,16,{tier:'large',w:f.w,d:f.d});}
function care(b){b.maintenance={version:1,condition:1,graceRemaining:0,wearSeconds:0,totalWear:0,lastRate:0,wearEnabled:true,repairedHp:0,repairWork:0,repairsCompleted:0,materialsPaid:{wood:0,stone:0}};}
const tick=(g,s=1)=>{g.state.time+=s;forcesBuildingsTick(g,s);};
const level={ok:true,issue:null,label:'Level',tier:'level',colour:'#4caf50',detail:'no extra work',extraWood:0,extraStone:0,extraWork:0,workPct:0,foundation:'none',type:'forge'};
/** A game whose terrain is a 40 m cone at `peak` (exposure 1 on top, 0 on the flat). Set before any exposure read. */
function hilly(seed,req){const g=fresh(seed,req),h=g.campOf(0),peak={x:h.x+40,z:h.z+40},base=g.height(h.x,h.z);
 g.height=(x,z)=>base+Math.max(0,40-Math.hypot(x-peak.x,z-peak.z)*.3);return{g,peak,flat:{x:h.x-150,z:h.z-150}};}

test('structure-span: a large forge is Strained before the truss method and Sound after; placement charges posts or refuses',()=>{
 assert.ok(registeredExtensions().ticks.includes('forces:buildings'));assert.ok(registeredExtensions().sanitizers.includes('forces:buildings'));
 const g=fresh(91,{forcesVersion:1,methodsVersion:1});g.state.methods.teams['0']??={};
 assert.equal(spanCapacity(g,0).metres,ROOF_SPAN_METRES.postAndThatch);
 working(g,'build.lookout');g.state.time+=1;assert.equal(spanCapacity(g,0).method,'timberFrame');
 const b=largeForge(g);assert.ok(Math.min(b.w,b.d)>ROOF_SPAN_METRES.timberFrame&&Math.min(b.w,b.d)<ROOF_SPAN_METRES.timberTruss);
 const a=assessStructure(g,b);assert.equal(a.kind,'span');assert.equal(a.state,'strained');assert.match(a.cause,/Clear span .* timber frame roof/);
 assert.equal(reviewStructure(g,b).after,'strained');assert.equal(b.stress.state,'strained');
 assert.ok(tierEfficiency(b)<tierEfficiency({...b,stress:undefined}),'posts in the way: slower work');
 const small=standing(g,'forge',-20,16);assert.equal(reviewStructure(g,small).after,'sound');assert.equal(small.stress,undefined);
 working(g,'build.pileBent');working(g,'metal.ironSmelting');working(g,'build.timberTruss');g.state.time+=1;
 assert.equal(spanCapacity(g,0).method,'timberTruss');
 assert.equal(reviewStructure(g,b).after,'sound','truss learned: Sound at once');assert.equal(b.stress,undefined);
 // Placement: posts when Strained, refusal below the Failing line, identity without the layer.
 const p=fresh(91,{forcesVersion:1,methodsVersion:1});p.state.methods.teams['0']??={};const {w,d}=placementFootprint('forge',{tier:'large'});
 const refused=applySpan(p,level,'forge',w,d);assert.equal(refused.ok,false);assert.match(refused.issue,/too wide/);
 working(p,'build.lookout');p.state.time+=1;const posts=applySpan(p,level,'forge',w,d);
 assert.equal(posts.ok,true);assert.equal(posts.extraWood,Math.ceil(Math.min(w,d)*STRUCTURE_RULES.postsWoodPerMetre));assert.match(posts.label,/^Strained/);
 assert.equal(applySpan(p,level,'forge',6,6),level,'within the span: unchanged');
 const off=fresh(91);assert.equal(applySpan(off,level,'forge',w,d),level);
 const ob=largeForge(off);assert.equal(reviewStructure(off,ob),null);forcesBuildingsTick(off,5);assert.equal(ob.stress,undefined);
});

test('structure-height: a house rises a storey at a time; timber is refused above its limit, stone goes higher',()=>{
 const g=fresh(91,{forcesVersion:1}),t=g.tribe(0);t.wood=2000;t.stone=2000;
 const house=standing(g,'house',14,14);assert.equal(wallMaterial(house),'timberFrame');assert.equal(storeysOf(house),1);
 for(const n of [2,3]){assert.equal(raiseIssue(g,house.id),null);const r=queueRaise(g,house.id);assert.ok(r.accepted,r.reason);
  assert.equal(house.frameJob,'raise');assert.match(raiseIssue(g,house.id),/existing building work/);
  tick(g);assert.equal(storeysOf(house),n-1,'not until the job completes');delete house.repair;tick(g);assert.equal(house.storeys,n);assert.equal(house.frameJob,undefined);}
 assert.match(raiseIssue(g,house.id),/Timber frame walls stand at most 3 storeys/);assert.equal(queueRaise(g,house.id).accepted,false);
 const tower=standing(g,'watchtower',30,14);assert.equal(storeysOf(tower),3);assert.match(raiseIssue(g,tower.id),/at most 3/);
 tower.faced=true;assert.equal(wallMaterial(tower),'dressedStone');assert.equal(raiseIssue(g,tower.id),null);
 const hut=standing(g,'hut',-14,14);assert.match(raiseIssue(g,hut.id),/cannot be raised/);
 assert.match(raiseIssue(fresh(91),1),/not part of this world/);
});

test('structure-wind: an exposed timber tower is Strained in a gale, a sheltered one is not; calm weather clears it',()=>{
 const {g,peak,flat}=hilly(91,{forcesVersion:1});
 assert.ok(exposure(g,peak.x,peak.z)>.9);assert.equal(exposure(g,flat.x,flat.z),0);
 const h=g.campOf(0),top=standing(g,'watchtower',peak.x-h.x,peak.z-h.z),low=standing(g,'watchtower',flat.x-h.x,flat.z-h.z);
 assert.equal(wallMaterial(top),'timberFrame');
 g.state.weather='clear';for(const b of [top,low])assert.equal(reviewStructure(g,b).after,'sound');
 g.state.weather='storm';
 assert.equal(assessStructure(g,top).kind,'wind');assert.equal(assessStructure(g,low).kind,null);
 assert.equal(reviewStructure(g,top).after,'strained');assert.match(top.stress.cause,/Gale on an exposed 9 m timber/);
 assert.equal(reviewStructure(g,low).after,'sound');
 const stone=standing(g,'keep',peak.x-h.x+4,peak.z-h.z);assert.equal(wallMaterial(stone),'rubbleStone');assert.notEqual(assessStructure(g,stone).kind,'wind','stone takes the gale (its wide hall may still strain the roof)');
 g.state.weather='rain';assert.equal(reviewStructure(g,top).after,'sound','rain is not a gale');
 // Pure: only tall, exposed, storm-strength cases
 assert.equal(windMargin('timberFrame',2,1,2),Infinity);assert.equal(windMargin('timberFrame',3,.2,2),Infinity);assert.equal(windMargin('timberFrame',3,1,1.2),Infinity);
 assert.ok(windMargin('timberFrame',3,1,1.8)<1&&windMargin('timberFrame',3,1,1.8,true)>windMargin('timberFrame',3,1,1.8));
});

test('structure-stages: one state per event, Failing with a countdown always precedes collapse',()=>{
 assert.equal(nextStructureState('sound','collapsed',true),'strained');assert.equal(nextStructureState('strained','collapsed',true),'failing');
 assert.equal(nextStructureState('failing','collapsed',true),'collapsed');assert.equal(nextStructureState('sound','collapsed',false),'sound');
 assert.equal(nextStructureState('failing','sound',false),'sound','improvement applies at once');
 const {g,peak}=hilly(91,{forcesVersion:1}),h=g.campOf(0);
 const tower=standing(g,'watchtower',peak.x-h.x,peak.z-h.z,{site:{v:1,tier:'level',foundation:'none',slope:1,fall:.1,extraWork:0,wood:0,stone:0,bearing:{c:'soft',need:'footing',laid:false}}});care(tower);
 g.state.weather='clear';tick(g,3);assert.equal(tower.stress.state,'strained');assert.match(tower.stress.cause,/settling/);
 tick(g,3);assert.equal(tower.stress.state,'strained','no new event: no further step');
 g.state.weather='storm';const seen=[];
 tick(g,1);seen.push(tower.stress.state);assert.equal(tower.stress.state,'failing','gale on a settling tower: Failing, not collapsed');
 assert.ok(failingCountdown(g,tower)>0);const c0=tower.maintenance.condition;
 tick(g,STRUCTURE_RULES.failingSeconds/2);assert.equal(tower.stress.state,'failing');assert.ok(tower.maintenance.condition<c0,'condition falls while Failing');
 // A completed repair restarts the countdown
 tower.maintenance.repairsCompleted++;tick(g,3);assert.ok(failingCountdown(g,tower)>STRUCTURE_RULES.failingSeconds-10);
 // Calm weather: back to Strained (the footing cause remains)
 g.state.weather='clear';tick(g,3);assert.equal(tower.stress.state,'strained');
 g.state.weather='storm';tick(g,3);assert.equal(tower.stress.state,'failing');
 const wood=g.tribe(0).wood;
 for(let i=0;i<STRUCTURE_RULES.failingSeconds/50+2;i++){tick(g,50);seen.push(tower.stress.state);}
 assert.equal(tower.stress.state,'collapsed');assert.equal(tower.hp,0,'a ruin stays in place');assert.ok(g.state.buildings.includes(tower));
 assert.ok(g.tribe(0).wood>wood,'part of the timber recovered');
 assert.deepEqual([...new Set(seen)],['failing','collapsed'],'only failing then collapsed');
 // A sound building whose target is collapse moves only to Strained on its first event
 const t2=standing(g,'watchtower',peak.x-h.x-3,peak.z-h.z);g.state.weather='storm';assert.ok(assessStructure(g,t2).margin<.5);
 assert.equal(reviewStructure(g,t2).after,'strained');assert.equal(reviewStructure(g,t2).after,'strained');
});

test('structure-repair: reinforce braces a strained span to Sound; a settling footing is reinforced by the retrofit',()=>{
 const g=fresh(91,{forcesVersion:1}),t=g.tribe(0);t.wood=2000;t.stone=2000;t.age=Math.max(t.age,1);
 const b=largeForge(g);reviewStructures(g);assert.equal(b.stress.state,'strained');
 assert.equal(reinforceIssue(g,b.id),null);const wood=t.wood,r=queueReinforce(g,b.id);assert.ok(r.accepted,r.reason);
 assert.ok(t.wood<wood,'paid');assert.equal(b.frameJob,'brace');assert.ok(b.repair);
 delete b.repair;tick(g,3);assert.equal(b.braced,true);assert.equal(b.stress,undefined,'braced span carries it: Sound');
 assert.match(reinforceIssue(g,b.id),/sound/);
 const s=standing(g,'workshop',-16,16,{site:{v:1,tier:'level',foundation:'none',slope:1,fall:.1,extraWork:0,wood:0,stone:0,bearing:{c:'soft',need:'footing',laid:false}}});
 reviewStructures(g);assert.equal(s.stress.state,'strained');assert.equal(assessStructure(g,s).kind,'foundation');
 const q=queueReinforce(g,s.id);assert.ok(q.accepted,q.reason);assert.equal(s.site.bearing.retro,true,'delegated to the footing retrofit');
 delete s.repair;forcesFoundationsTick(g,1);assert.equal(s.site.bearing.laid,true);tick(g,3);assert.equal(s.stress,undefined);
});

test('structure-loss-event: a collapse is a loss event for its Method family and leaves a tagged ruin',()=>{
 const {g,peak}=hilly(91,{forcesVersion:1}),h=g.campOf(0);
 const truss=methodDef('build.timberTruss'),fortDef=methodDef('fort.keep');
 const lossOf=d=>incentiveValues(g,0,d).loss??0;const before=lossOf(truss);
 const tower=standing(g,'watchtower',peak.x-h.x,peak.z-h.z),hut=standing(g,'workshop',20,20);
 tower.stress={v:1,state:'failing',cause:'test',since:g.state.time,ev:0};g.state.weather='storm';
 hut.stress={v:1,state:'failing',cause:'test',since:g.state.time,ev:0};hut.braced=true;
 g.state.time+=STRUCTURE_RULES.failingSeconds+1;reviewStructure(g,tower);
 assert.equal(tower.stress.state,'collapsed');assert.equal(tower.stress.tag,'fort');assert.equal(structureLossEvents(g,0,'fort'),1);
 assert.equal(structureLossEvents(g,0,'build'),0);
 // the workshop's cause is gone (no strain): it recovers instead of collapsing
 assert.equal(reviewStructure(g,hut).after,'sound');
 const fortLoss=incentiveValues(g,0,fortDef).loss??0;assert.ok(fortLoss>0,'fort family sees the loss');
 assert.equal(lossOf(truss),before,'a fort collapse is not a build loss');
 g.state.time+=5000;assert.equal(structureLossEvents(g,0,'fort'),0,'the event fades');
});

test('forces-buildings save: stress, storeys and bracing round trip; games without the layer strip them; old saves load unchanged',()=>{
 const g=fresh(91,{forcesVersion:1}),b=standing(g,'house',14,14,{storeys:2,braced:true});b.stress={v:1,state:'strained',cause:'Clear span',since:3,ev:123};
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(g)))),bb=back.state.buildings.find(x=>x.id===b.id);
 assert.deepEqual(bb.stress,b.stress);assert.equal(bb.storeys,2);assert.equal(bb.braced,true);
 const bad=JSON.parse(JSON.stringify(encodeGame(g)));const raw=(bad.state??bad).buildings?.find?.(x=>x.id===b.id);
 if(raw){raw.stress={state:'wobbly'};raw.storeys=99;raw.braced='yes';const r=decodeGame(bad).state.buildings.find(x=>x.id===b.id);
  assert.equal(r.stress,undefined);assert.equal(r.storeys,10);assert.equal(r.braced,undefined);}
 const o=fresh(91),ob=standing(o,'house',14,14);const ob2=decodeGame(JSON.parse(JSON.stringify(encodeGame(o)))).state.buildings.find(x=>x.id===ob.id);
 assert.equal(ob2.stress,undefined);assert.equal(ob2.storeys,undefined);assert.equal(ob2.forces,undefined);
});

test('forces-buildings upkeep: old bare beam bridges are exempt in a forces game; kinded bridges and default games wear as before',()=>{
 const g=fresh(91,{forcesVersion:1}),o=fresh(91);
 const mk=(G,kind)=>{const h=G.campOf(0),span={ax:h.x+30,az:h.z,bx:h.x+40,bz:h.z,...(kind?{kind}:{})};const b=G.makeBld('bridge',h.x+35,h.z,0,undefined,span);b.build=1;b.hp=b.maxHp;if(!kind)delete b.bridge.kind;G.state.buildings.push(b);return b;};
 g.state.buildingMaintenanceVersion=1;o.state.buildingMaintenanceVersion=1;
 assert.equal(buildingCareEnabled(g,mk(g,null)),false,'forces: kindless beam exempt');assert.equal(buildingCareEnabled(g,mk(g,'trestle')),true);
 assert.equal(buildingCareEnabled(o,mk(o,null)),true,'default game: unchanged (B3 wear)');
 // Settling wear is now applied inside maintenance (x2), not by an extra hook
 const s=standing(g,'workshop',-16,16,{site:{v:1,tier:'level',foundation:'none',slope:1,fall:.1,extraWork:0,wood:0,stone:0,bearing:{c:'soft',need:'footing',laid:false}}}),p=standing(g,'workshop',-30,16);
 care(s);care(p);tickBuildingMaintenance(g,500);assert.ok(Math.abs(s.maintenance.lastRate/p.maintenance.lastRate-2)<1e-9);
});

test('forces-buildings routing: a loaded draft cart is not given work across a bridge closed to it (carrierCutter)',()=>{
 const len=s=>Math.hypot(s.bx-s.ax,s.bz-s.az);let g,span;
 for(const seed of [1234,77,5,9,31]){g=fresh(seed,{forcesVersion:1});const home=g.campOf(0);
  for(let x=home.x-260;x<home.x+260&&!span;x+=5)for(let z=home.z-260;z<home.z+260&&!span;z+=5){const s=planBridge(g,x,z);if(s&&len(s)>14)span=s;}
  if(span)break;}
 assert.ok(span);const b=g.makeBld('bridge',(span.ax+span.bx)/2,(span.az+span.bz)/2,0,undefined,span);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.state.walkDirty=true;g.rebuildWalk();g.workBoard.reset();
 const L=len(span),ux=(span.bx-span.ax)/L,uz=(span.bz-span.az)/L;
 const cart=g.spawnUnit('worker',span.ax-ux*3,span.az-uz*3,0);cart.haulage='cart';const walker=g.spawnUnit('worker',span.ax-ux*3,span.az-uz*3,0);
 assert.equal(carrierCutter(g,walker),null);assert.equal(carrierCutter(fresh(1234),cart),null);
 assert.equal(carrierCutter(g,cart),null,'an ordinary handcart can cross');
 cart.draftCart={id:1};cart.carry=2;
 const cut=carrierCutter(g,cart);assert.ok(cut);
 const far={x:span.bx+ux*4,z:span.bz+uz*4};
 assert.equal(cut(cart.x,cart.z),false,'own bank reachable');
 const W=g.walkW,cell=g.world.size/W,half=g.world.size/2,idx=(x,z)=>Math.floor((z+half)/cell)*W+Math.floor((x+half)/cell);
 const grid=carrierWalkGrid(g,cart);
 const routed=!!findPath(grid,W,idx(cart.x,cart.z),idx(far.x,far.z),400000);
 assert.equal(cut(far.x,far.z),!routed,'cut exactly when the cart grid has no route');
 assert.equal(g.workBoard.connected(g,cart.x,cart.z,far.x,far.z),true,'the shared board still links the banks');
});
