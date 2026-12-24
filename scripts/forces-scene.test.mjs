// F8 forces scene: pure planners (stress states, collapse animation, ghost overlays, route grades, stress map, sound cues), the placement
// card model, and capped THREE layers. Nothing renders or plays without state.forces. No WebGL: layers only fill instance buffers.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {Game} from '../src/game/sim.ts';
import {placementFootprint} from '../src/game/buildingTraits.ts';
import {collapseStructure,reviewStructure,footprintBearing,footingSkip,FORCES} from '../src/game/forces/index.ts';
import {leanFor,buildingLean,stressVisuals,ruinVisuals,collapseAnim,debrisPieces,crackPieces,propPieces,hatchStripes,ghostPlan,gradeBand,corridorSegments,routeSegments,stressPins,hash01,FORCES_VIS,STATE_COLOUR,floodLevel} from '../src/scene/forces/forcesVisuals.ts';
import {newCueMemory,nextCues,CUE_RULES,CUE_SFX} from '../src/scene/forces/forcesCues.ts';
import {StressLayer,STRESS_CAPS} from '../src/scene/forces/stressLayer.ts';
import {GhostOverlayLayer,GHOST_CAPS} from '../src/scene/forces/ghostLayer.ts';
import {RouteGradeLayer,StressMapLayer} from '../src/scene/forces/overlayLayers.ts';
import {ForcesScene} from '../src/scene/forces/index.ts';
import {placementCardModel,toggleFootingSkip} from '../src/ui/forces/placementModel.ts';

function fresh(seed,req={}){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}
function standing(g,type,dx,dz,extra={}){const h=g.campOf(0),b=g.makeBld(type,h.x+dx,h.z+dz,0);Object.assign(b,extra);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;}
const stress=(b,state,g)=>{b.stress={v:1,state,cause:'test · to improve: fix it',since:g.state.time,ev:0};};
function addBridge(g,span){const b=g.makeBld('bridge',(span.ax+span.bx)/2,(span.az+span.bz)/2,0,undefined,span);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;}

test('forces-scene: nothing without state.forces (planners, cues, scene, card)',()=>{
 const g=fresh(3);standing(g,'house',8,8);
 assert.deepEqual(stressVisuals(g),[]);assert.deepEqual(ruinVisuals(g),[]);assert.deepEqual(routeSegments(g),[]);assert.deepEqual(stressPins(g),[]);
 assert.equal(ghostPlan(g,{type:'house',x:0,z:0,w:4,d:4}),null);assert.deepEqual(nextCues(newCueMemory(),g,{x:0,z:0}),[]);
 assert.equal(placementCardModel(g,{type:'house',x:0,z:0,w:4,d:4}),null);
 const scene=new THREE.Scene(),fs=new ForcesScene(scene,()=>{throw new Error('no sound without forces');});fs.sync(g,{x:0,z:0},1000);
 const st=fs.stats();assert.equal(st.cracks+st.props+st.debris+st.dust+st.ghostDrawCalls+st.routes+st.pins,0);
 assert.equal(fs.setGhost(g,{type:'house',x:0,z:0,w:4,d:4}),null);fs.dispose();
});
test('forces-scene: lean and tint by state, deterministic, collapse animation hook',()=>{
 assert.deepEqual(leanFor('sound',5),{pitch:0,roll:0});assert.deepEqual(leanFor(undefined,5),{pitch:0,roll:0});assert.deepEqual(leanFor('collapsed',5),{pitch:0,roll:0});
 const mag=l=>Math.hypot(l.pitch,l.roll);
 for(let id=1;id<40;id++){const a=mag(leanFor('strained',id)),b=mag(leanFor('failing',id));assert.ok(a>0&&a<.04,'strained lean is slight');assert.ok(b>=.05&&b<.09,'failing lean is clear');assert.ok(b>a);}
 assert.deepEqual(leanFor('failing',9),leanFor('failing',9));assert.deepEqual(buildingLean({id:9,stress:{state:'failing'}}),leanFor('failing',9));assert.deepEqual(buildingLean({id:9}),{pitch:0,roll:0});
 assert.ok(STATE_COLOUR.strained!==STATE_COLOUR.failing);
 let last=-1;for(const t of [0,.5,1,2,2.2,3]){const a=collapseAnim(t);assert.ok(a.fall>=last&&a.fall<=1);last=a.fall;}
 assert.equal(collapseAnim(0).fall,0);assert.equal(collapseAnim(2.2).fall,1);assert.equal(collapseAnim(0).done,false);assert.equal(collapseAnim(FORCES_VIS.collapseSeconds).done,true);assert.equal(collapseAnim(FORCES_VIS.collapseSeconds).dust,0);
 assert.ok(collapseAnim(.4).dust>.9);assert.equal(collapseAnim(NaN).done,true);
 assert.equal(debrisPieces(7,6,6,5).length,FORCES_VIS.debrisPerRuin);assert.equal(crackPieces(7,6,6,5,3).length,3);assert.equal(propPieces(7,6,6,5,2).length,2);
 for(const p of propPieces(7,6,6,5,2))assert.ok(p.tilt!==0&&Math.abs(p.z)>3);
 assert.ok(hash01(1,1)>=0&&hash01(1,1)<1);
});
test('forces-scene: stress visuals list standing stressed buildings worst first; collapsed ones become heaps',()=>{
 const g=fresh(91,{forcesVersion:1});g.state.time=100;
 const a=standing(g,'house',8,8),b=standing(g,'forge',16,8),c=standing(g,'hut',-8,8);
 stress(a,'strained',g);stress(b,'failing',g);
 let v=stressVisuals(g);assert.deepEqual(v.map(x=>x.state),['failing','strained']);assert.equal(v[0].id,b.id);assert.equal(v[0].cracks,FORCES_VIS.cracksPerFailing);assert.equal(v[1].cracks,0);assert.equal(v[1].props,0);
 assert.ok(v[0].lean.pitch!==0||v[0].lean.roll!==0);assert.equal(ruinVisuals(g).length,0);
 collapseStructure(g,c,'test');g.state.time=102;
 const r=ruinVisuals(g);assert.equal(r.length,1);assert.equal(r[0].id,c.id);assert.equal(r[0].age,2);
 g.state.time=100+FORCES_VIS.heapSeconds+5;assert.equal(ruinVisuals(g).length,0,'old heaps fade out');
 assert.equal(stressVisuals(g,1).length,1);
});
test('forces-scene: ghost plan names bridge piers and the weakest, plants the flood line, hatch stripes stay capped',()=>{
 const g=fresh(91,{forcesVersion:1});const h=g.campOf(0);
 const span={ax:h.x,az:h.z,bx:h.x+30,bz:h.z,kind:'trestle',piers:[10,20]};
 const p=ghostPlan(g,{type:'bridge',x:h.x+15,z:h.z,w:30,d:4,bridge:span});
 assert.equal(p.piers.length,2);assert.ok(p.piers.every(x=>x.kind==='trestle'));assert.equal(p.piers.filter(x=>x.weakest).length,1);assert.ok(p.flood&&Math.abs(p.flood.y-floodLevel(g))<1e-9);assert.equal(p.flood.yaw,Math.atan2(1,0));
 const arch=ghostPlan(g,{type:'bridge',x:h.x+15,z:h.z,w:30,d:4,bridge:{...span,kind:'arch'}});assert.equal(arch.piers.filter(x=>x.weakest).length,0,'an arch pier is not the weak one');
 assert.equal(ghostPlan(g,{type:'bridge',x:0,z:0,w:1,d:1,bridge:null}).piers.length,0);
 for(const [w,d] of [[4,4],[12,9],[40,30],[1,1]]){const s=hatchStripes(w,d);assert.ok(s.length>=2&&s.length<=FORCES_VIS.maxHatch);for(const q of s)assert.ok(Math.abs(q.x)<=w/2+1e-9);}
 const q=ghostPlan(g,{type:'house',x:h.x+6,z:h.z+6,w:4,d:4});assert.ok(q&&Array.isArray(q.piers)&&q.piers.length===0);
 if(q.hatch){assert.ok(['soft','wet'].includes(q.hatch.bearing));assert.equal(footprintBearing(g,h.x+6,h.z+6,4,4),q.hatch.bearing);}
 // a site beneath the flood line says it floods
 let low=null;for(let dx=-60;dx<=60&&!low;dx+=4)for(let dz=-60;dz<=60;dz+=4)if(g.height(h.x+dx,h.z+dz)<floodLevel(g)-.3){low={x:h.x+dx,z:h.z+dz};break;}
 if(low){const lp=ghostPlan(g,{type:'house',x:low.x,z:low.z,w:4,d:4});assert.ok(lp.flood&&lp.flood.reaches);}
});
test('forces-scene: wheel-grade bands and route segments',()=>{
 assert.equal(gradeBand(0),'easy');assert.equal(gradeBand(.1),'easy');assert.equal(gradeBand(.15),'steep');assert.equal(gradeBand(-.19),'steep');assert.equal(gradeBand(.2),'blocked');assert.equal(gradeBand(.3),'blocked');
 assert.equal(gradeBand(.22,FORCES.slope.wheelGradeLimit.draftCart),'steep');assert.equal(gradeBand(.9,Infinity),'easy');assert.equal(gradeBand(NaN),'easy');
 const height=(x)=>x>=20?(x-20)*.4:0,pts=[];for(let i=0;i<=40;i++)pts.push(i,0);
 const segs=corridorSegments({height:(x,z)=>height(x)},{pts});assert.ok(segs.length>=10);
 assert.equal(segs[0].band,'easy');assert.equal(segs.at(-1).band,'blocked');for(const s of segs)assert.ok(s.len>0&&Math.abs(s.yaw-Math.PI/2)<1e-9);
 const g=fresh(91,{forcesVersion:1});const st=g.state.routeWear??={version:1,enabled:true,nextId:1,corridors:[]};
 for(let k=0;k<30;k++){const p=[];for(let i=0;i<=200;i++)p.push(i,k);st.corridors.push({id:k+1,ax:0,az:k,bx:200,bz:k,pts:p,len:200,trips:20,count:5,last:0,byTeam:{0:20}});}
 const all=routeSegments(g);assert.ok(all.length>0&&all.length<=FORCES_VIS.maxRouteSegments,'capped, step widens for long networks');
});
test('forces-scene: stress map pins are worst first and capped',()=>{
 const g=fresh(91,{forcesVersion:1});g.state.time=50;
 const hs=[];for(let i=0;i<60;i++){const b=standing(g,'hut',-40+(i%10)*8,-40+Math.floor(i/10)*8);stress(b,i%3===0?'failing':'strained',g);hs.push(b);}
 collapseStructure(g,hs[1],'x');
 const pins=stressPins(g);assert.equal(pins.length,FORCES_VIS.stressMapCap);assert.equal(pins[0].state,'collapsed');
 for(let i=1;i<pins.length;i++)assert.ok(['collapsed','failing','strained'].indexOf(pins[i].state)>=['collapsed','failing','strained'].indexOf(pins[i-1].state));assert.deepEqual(pins.map(p=>p.rank),pins.map((_,i)=>i));
});
test('forces-scene: sound cues — silent on load, creak while failing, one collapse, one gale, mapping',()=>{
 const g=fresh(91,{forcesVersion:1});g.state.time=100;g.state.weather='clear';
 const f=standing(g,'forge',10,10),mem=newCueMemory();stress(f,'failing',g);
 assert.deepEqual(nextCues(mem,g,{x:0,z:0}),[],'first scan records silently');
 g.state.time+=CUE_RULES.creakEvery+1;let c=nextCues(mem,g,{x:0,z:0});assert.deepEqual(c.map(x=>x.kind),['creak']);assert.equal(c[0].id,f.id);
 g.state.time+=5;assert.deepEqual(nextCues(mem,g,{x:0,z:0}),[],'creak cadence');
 g.state.time+=CUE_RULES.creakEvery;assert.equal(nextCues(mem,g,{x:0,z:0}).length,1);
 collapseStructure(g,f,'gale');c=nextCues(mem,g,{x:0,z:0});assert.deepEqual(c.map(x=>x.kind),['collapse']);assert.deepEqual(nextCues(mem,g,{x:0,z:0}),[]);
 assert.deepEqual(CUE_SFX.collapse,['thunder','clash']);
 g.state.weather='storm';const gc=nextCues(mem,g,{x:3,z:4});if(gc.length){assert.equal(gc[0].kind,'gale');assert.deepEqual([gc[0].x,gc[0].z],[3,4]);assert.deepEqual(nextCues(mem,g,{x:3,z:4}),[],'one cue per gale');}
 const big=fresh(7,{forcesVersion:1}),m2=newCueMemory();for(let i=0;i<8;i++)stress(standing(big,'forge',i*6,12),'failing',big);nextCues(m2,big,{x:0,z:0});big.state.time+=60;
 assert.ok(nextCues(m2,big,{x:0,z:0}).length<=CUE_RULES.maxPerScan);
});
test('forces-scene: placement card — bridge rows, building rows with state word and remedy, footing switch',()=>{
 const g=fresh(91,{forcesVersion:1});const h=g.campOf(0);
 const span={ax:h.x,az:h.z,bx:h.x+30,bz:h.z,kind:'trestle',piers:[10,20]};
 const bc=placementCardModel(g,{type:'bridge',x:h.x+15,z:h.z,w:30,d:4,bridge:span});assert.ok(bc);assert.deepEqual(bc.rows.map(r=>r.key),['span','rating','flood']);for(const r of bc.rows){assert.ok(r.word&&r.detail);if(r.state!=='sound')assert.ok(r.remedy,'a remedy beside every non-sound row');}
 assert.equal(placementCardModel(g,{type:'bridge',x:0,z:0,w:1,d:1,bridge:null}),null);
 const lf=placementFootprint('forge',{tier:'large'});const m=placementCardModel(g,{type:'forge',x:h.x+10,z:h.z+10,w:lf.w,d:lf.d});
 const span_=m.rows.find(r=>r.key==='span');assert.ok(span_&&['strained','failing'].includes(span_.state)&&/m clear span/.test(span_.detail)&&span_.remedy,'large forge before the truss method is Strained or worse, with a remedy');
 assert.notEqual(m.worst,'sound');assert.equal(placementCardModel(g,{type:'field',x:0,z:0,w:4,d:4}),null);
 // footing switch: scan for a site whose ground calls for a footing
 let hit=null;for(let dx=-80;dx<=80&&!hit;dx+=3)for(let dz=-80;dz<=80;dz+=3){const x=h.x+dx,z=h.z+dz,c=placementCardModel(g,{type:'forge',x,z,w:lf.w,d:lf.d});if(c?.footing){hit={x,z};break;}}
 assert.equal(footingSkip(g),false);
 if(hit){const a=placementCardModel(g,{type:'forge',x:hit.x,z:hit.z,w:lf.w,d:lf.d});assert.equal(a.footing.on,false);assert.equal(toggleFootingSkip(g),true);
  const b=placementCardModel(g,{type:'forge',x:hit.x,z:hit.z,w:lf.w,d:lf.d});assert.equal(b.footing.on,true);const gr=b.rows.find(r=>r.key==='bearing');assert.equal(gr.state,'strained');assert.ok(gr.remedy);assert.equal(toggleFootingSkip(g),false);}
 else assert.equal(toggleFootingSkip(g),true);
 toggleFootingSkip(g);
});
test('forces-scene: stress layer stays inside its caps and its draw-call budget',()=>{
 const g=fresh(91,{forcesVersion:1});g.state.time=500;
 for(let i=0;i<80;i++){const b=standing(g,'hut',-60+(i%10)*6,-60+Math.floor(i/10)*6);stress(b,i%2?'failing':'strained',g);}
 for(let i=0;i<30;i++){const b=standing(g,'hut',-60+(i%10)*6,40+Math.floor(i/10)*6);collapseStructure(g,b,'x');}
 const scene=new THREE.Scene(),layer=new StressLayer(scene);layer.sync(g,1000);const s=layer.stats();
 assert.ok(s.cracks<=STRESS_CAPS.cracks&&s.props<=STRESS_CAPS.props&&s.debris<=STRESS_CAPS.debris&&s.dust<=STRESS_CAPS.dust);
 assert.ok(s.cracks>0&&s.props>0);assert.ok(!scene.children.some(m=>m.material.transparent&&m.geometry.type==='BoxGeometry'),'no coloured box is ever drawn round a building');assert.equal(s.debris,STRESS_CAPS.debris);assert.ok(s.drawCalls<=5);
 assert.equal(scene.children.length,5);for(const m of scene.children)assert.equal(m.raycast(),undefined,'never blocks picking');
 g.state.time+=1;layer.sync(g,1100);layer.sync(g,2000);layer.clear();assert.equal(layer.stats().cracks,0);layer.dispose();assert.equal(scene.children.length,0);
});
test('forces-scene: ghost, route and stress-map layers: capped, off by default, nothing leaks',()=>{
 const g=fresh(91,{forcesVersion:1});const h=g.campOf(0),scene=new THREE.Scene();
 const gl=new GhostOverlayLayer(scene);const piers=[];for(let i=1;i<40;i++)piers.push(i*.7);
 const plan=gl.set(g,{type:'bridge',x:h.x+15,z:h.z,w:30,d:4,bridge:{ax:h.x,az:h.z,bx:h.x+30,bz:h.z,kind:'trestle',piers}});
 assert.ok(plan&&plan.piers.length<=GHOST_CAPS.piers&&gl.piers.count<=GHOST_CAPS.piers);assert.ok(gl.drawCalls()<=5);
 const again=gl.set(g,{type:'bridge',x:h.x+15,z:h.z,w:30,d:4,bridge:{ax:h.x,az:h.z,bx:h.x+30,bz:h.z,kind:'trestle',piers}});assert.equal(again,plan,'same placement reuses the plan');
 gl.set(g,null);assert.equal(gl.drawCalls(),0);gl.dispose();
 const rl=new RouteGradeLayer(scene),ml=new StressMapLayer(scene);
 const st=g.state.routeWear??={version:1,enabled:true,nextId:1,corridors:[]};const p=[];for(let i=0;i<=60;i++)p.push(h.x+i,h.z);st.corridors.push({id:1,ax:h.x,az:h.z,bx:h.x+60,bz:h.z,pts:p,len:60,trips:30,count:5,last:0,byTeam:{0:30}});
 const b=standing(g,'hut',8,8);stress(b,'failing',g);
 rl.sync(g,false,5000);ml.sync(g,false,5000);assert.equal(rl.count()+ml.count(),0,'off by default');
 rl.sync(g,true,5000);ml.sync(g,true,5000);assert.ok(rl.count()>0&&rl.count()<=FORCES_VIS.maxRouteSegments);assert.equal(ml.count(),1);
 rl.sync(g,false,9000);ml.sync(g,false,9000);assert.equal(rl.count()+ml.count(),0);rl.dispose();ml.dispose();assert.equal(scene.children.length,0);
});
test('forces-scene: ForcesScene plays cues through the sfx hook and clears when the layer goes away',()=>{
 const g=fresh(91,{forcesVersion:1});g.state.time=100;const heard=[];const scene=new THREE.Scene(),fs=new ForcesScene(scene,(k,x,z,id)=>heard.push(k));
 const f=standing(g,'forge',10,10);fs.sync(g,{x:0,z:0},1000);collapseStructure(g,f,'wind');fs.sync(g,{x:0,z:0},2000);
 assert.deepEqual(heard,['thunder','clash']);assert.equal(fs.stats().debris,FORCES_VIS.debrisPerRuin);
 fs.setOverlay('stress',true);assert.deepEqual(fs.overlays(),{stress:true,routes:false});
 delete g.state.forces;fs.sync(g,{x:0,z:0},4000);const s=fs.stats();assert.equal(s.debris+s.cracks+s.pins+s.routes,0);fs.dispose();
});
test('forces-scene: wiring — opt-in only, SAVE_VERSION stays 17, no fire visuals, world creates the scene only with state.forces',()=>{
 const world=readFileSync(new URL('../src/scene/world.ts',import.meta.url),'utf8'),eng=readFileSync(new URL('../src/game/engine.ts',import.meta.url),'utf8');
 assert.match(world,/if\(game\.state\.forces!==undefined\)\{this\.forcesScene\?\?=new ForcesScene/);assert.match(world,/b\.stress&&!fort&&!scalable&&game\.state\.forces!==undefined/);
 assert.match(eng,/if\(this\.game\.state\.forces!==undefined\)\{const dm=this\.forcesPlacementDims/);
 for(const f of ['forcesVisuals','stressLayer','ghostLayer','overlayLayers','forcesCues','index']){const src=readFileSync(new URL(`../src/scene/forces/${f}.ts`,import.meta.url),'utf8');assert.ok(!/fireGrid|state\.fires|burn/i.test(src),`${f} leaves fire visuals to D2`);}
 const ui=readFileSync(new URL('../src/ui/forces/PlacementForces.tsx',import.meta.url),'utf8');assert.match(ui,/if\(!type\|\|!m\|\|!engine\)return null/);
 const save=readFileSync(new URL('../src/game/constants.ts',import.meta.url),'utf8');assert.match(save,/SAVE_VERSION\s*=\s*17\b/);
});
