// SHP1 sectional ships core: design data, build in sections at a dock with goods per section and real work, the ship
// record in state.ships, method gating, save round trip, and old saves / default games unchanged.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {ensureNaval} from '../src/game/navalPorts.ts';
import {methodTableProblems,methodDef} from '../src/game/methods/index.ts';
import * as S from '../src/game/ships/index.ts';

const roundTrip=g=>decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
function harbour(request={shipsVersion:1},age=3){
 const g=new Game();g.reset(4242,21,request);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.boats=[];g.state.trails=[];g.state.trees=[];
 g.world.waterY=0;g.world.baseWaterY=0;g.world.waterfalls=[];g.height=x=>Math.abs(x)<10?-2:1.5;g.state.conflict='quiet';g.state.weather='clear';g.vision.fill(2);g.rebuildWalk();
 const add=(type,x,z,team=0)=>{const b=g.makeBld(type,x,z,team);b.build=1;g.state.buildings.push(b);g.rebuildWalk();return b;};
 add('townhall',-40,0);const dock=add('dock',-12,0);
 Object.assign(g.tribe(0),{wood:500,stone:100,copper:20,food:500,age});g.tribe(0).items={cordage:60,cloth:10};
 const worker=(x=-14,z=4)=>g.spawnUnit('worker',x,z,0);
 const slipway=()=>{const s=ensureNaval(g);s.ports.push({dockId:dock.id,team:0,works:{slipway:{builtAt:0}}});};
 const run=(seconds,dt=1)=>{for(let t=0;t<seconds;t+=dt){g.state.time+=dt;g.steerBudget=50;S.shipsTick(g,dt);}};
 return {g,dock,worker,slipway,run};
}
const stock=g=>({wood:g.tribe(0).wood,stone:g.tribe(0).stone,copper:g.tribe(0).copper,cordage:g.tribe(0).items.cordage||0,cloth:g.tribe(0).items.cloth||0});

test('design data: every plan is sound, every section names a real method, the method table stays clean',()=>{
 assert.deepEqual(methodTableProblems(),[]);
 for(const p of Object.values(S.PLAN_TEMPLATES))assert.deepEqual(S.planProblems(p),[]);
 for(const d of Object.values(S.SECTION_DEFS)){assert.ok(methodDef(d.method),`${d.id} method ${d.method}`);assert.ok(d.workSeconds>0&&d.cost.wood>=0);assert.ok(S.SHIP_SLOTS.includes(d.slot));}
 assert.equal(methodDef('hull.keelOnSlipway').effect.kind,'openSection');
 const h=S.deriveHull(S.PLAN_TEMPLATES.sailTrader.sections);assert.equal(h.lengthM,6.5);assert.ok(h.cargo>S.deriveHull(S.PLAN_TEMPLATES.plankBoat.sections).cargo);
});

test('default games and old saves: no state.ships, every call refuses, the tick is inert, save unchanged',()=>{
 const {g,dock,worker,slipway,run}=harbour({});slipway();
 assert.equal(g.state.ships,undefined);
 assert.match(S.sectionalBuildIssue(g,dock.id,'plankBoat',[worker().id]),/not part of this game/);
 run(5);const back=roundTrip(g);assert.equal(back.state.ships,undefined);
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));assert.ok(!JSON.stringify(raw).includes('"ships"'));
});

test('a hull is built section by section at the slip: goods per section, real work at the dock, launched with its sections',()=>{
 const {g,dock,worker,slipway,run}=harbour();
 const a=worker(),b=worker(-15,6);
 assert.match(S.sectionalBuildIssue(g,dock.id,'plankBoat',[a.id]),/slipway/);
 slipway();
 const before=stock(g),boats=g.state.boats.length;
 const r=S.beginSectionalBuild(g,dock.id,'plankBoat',[a.id,b.id]);assert.equal(r.accepted,true,r.reason);
 assert.deepEqual(stock(g),before,'nothing is paid when the keel is laid down');
 assert.match(S.sectionalBuildIssue(g,dock.id,'plankBoat',[worker().id]),/already has a hull/);
 a.x=b.x=-14;a.z=b.z=60;run(1);
 const build=g.state.ships.builds[0];assert.equal(build.sectionPaid,true);assert.equal(g.tribe(0).wood,before.wood-S.SECTION_DEFS['keel.timber'].cost.wood,'the keel pays only for itself');
 assert.equal(build.phase,'laying');assert.equal(build.progress,0,'no work until the builders reach the dock');
 run(400);
 assert.equal(g.state.ships.builds.length,0,'launched');assert.equal(g.state.boats.length,boats+1);
 const boat=g.state.boats.at(-1),hull=S.shipHullOf(g,boat.id);
 assert.equal(boat.planId,'plankBoat');assert.equal(boat.hullClass,'freightPunt');
 assert.deepEqual(hull.sections,[...S.PLAN_TEMPLATES.plankBoat.sections]);
 const c=S.planCost(S.PLAN_TEMPLATES.plankBoat),after=stock(g);
 assert.equal(before.wood-after.wood,c.wood);assert.equal(before.cordage-after.cordage,c.items.cordage||0);assert.equal(before.stone-after.stone,c.stone);
 assert.equal(a.shipSectionId,undefined);assert.equal(b.shipSectionId,undefined);
 const card=S.shipCardView(g,boat.id);assert.equal(card.rows.length,4);assert.ok(card.rows.every(r=>r.state==='done'));
 const back=roundTrip(g);assert.deepEqual(back.state.ships.hulls,g.state.ships.hulls);assert.equal(back.state.boats.at(-1).planId,'plankBoat');
});

test('short goods hold the build without loss; a lost builder pauses it; resuming charges nothing again',()=>{
 const {g,dock,worker,slipway,run}=harbour();slipway();
 const a=worker();g.tribe(0).items.cordage=0;
 assert.equal(S.beginSectionalBuild(g,dock.id,'plankBoat',[a.id]).accepted,true);
 run(200);const b=g.state.ships.builds[0];
 assert.equal(b.index,1,'keel needs no cordage, the strakes do');assert.match(b.waiting,/cordage/);assert.equal(b.sectionPaid,false);assert.ok(g.tribe(0).items.cordage>=0);
 g.tribe(0).items.cordage=20;run(2);assert.equal(b.sectionPaid,true);assert.equal(b.waiting,undefined);
 const paid={...b.paid},wood=g.tribe(0).wood;a.hp=0;run(2);
 assert.equal(b.phase,'paused');assert.deepEqual(b.paid,paid);assert.equal(g.tribe(0).wood,wood);
 const saved=roundTrip(g);assert.equal(saved.state.ships.builds[0].phase,'paused');assert.equal(saved.state.ships.builds[0].index,1);
 const c=worker();const r=S.resumeSectionalBuild(g,b.id,[c.id]);assert.equal(r.accepted,true,r.reason);assert.equal(g.tribe(0).wood,wood);
 run(400);assert.equal(g.state.ships.builds.length,0);
 const total=S.planCost(S.PLAN_TEMPLATES.plankBoat);assert.equal(g.state.ships.hulls.length,1);
 assert.equal(paid.wood+S.SECTION_DEFS['propulsion.oars'].cost.wood+S.SECTION_DEFS['steering.oar'].cost.wood,total.wood,'every section paid exactly once');
});

test('method gating: legacy age without methods; the P1 methods table decides in a methods game',()=>{
 const low=harbour({shipsVersion:1},1);low.slipway();assert.match(S.sectionalBuildIssue(low.g,low.dock.id,'plankBoat',[low.worker().id]),/needs age 2/);
 const mid=harbour({shipsVersion:1},2);mid.slipway();assert.equal(S.sectionalBuildIssue(mid.g,mid.dock.id,'plankBoat',[mid.worker().id]),null);
 assert.match(S.sectionalBuildIssue(mid.g,mid.dock.id,'sailTrader',[mid.worker().id]),/needs age 3/);
 const m=harbour({shipsVersion:1,methodsVersion:1},5);m.slipway();m.g.state.methods.teams['0']??={};
 assert.match(S.sectionalBuildIssue(m.g,m.dock.id,'plankBoat',[m.worker().id]),/nobody here/);
 const work=id=>{m.g.state.methods.teams['0'][id]={v:1,stage:'working',insight:1,ceiling:1,trials:1,failures:0,holders:[],provenance:[],firstAt:0,lastPractisedAt:0,workingAt:0};};
 ['rig.sail','hull.plankedHull','hull.keelOnSlipway'].forEach(work);
 assert.equal(S.sectionalBuildIssue(m.g,m.dock.id,'plankBoat',[m.worker().id]),null);
 assert.match(S.sectionalBuildIssue(m.g,m.dock.id,'sailTrader',[m.worker().id]),/deck beams/);
});

test('sanitizer: malformed records are dropped, never a load failure',()=>{
 const {g}=harbour();const u=g.spawnUnit('worker',0,0,0);u.shipSectionId=999;
 g.state.ships={version:1,builds:[{id:5,team:0,planId:'nope',dockId:1},{id:6,team:9,planId:'plankBoat',dockId:1},{id:7,team:0,planId:'plankBoat',dockId:1,index:99,progress:1e9,builderIds:[u.id,u.id,-4],paid:{wood:-3,cordage:2},phase:'odd'}],hulls:[{boatId:1,team:0,planId:'plankBoat',sections:['bogus']},'x']};
 const back=roundTrip(g);const s=back.state.ships;assert.equal(s.builds.length,1);assert.equal(s.builds[0].index,4);assert.equal(s.builds[0].paid.wood,0);assert.equal(s.builds[0].paid.cordage,2);
 assert.equal(s.hulls.length,0);
 g.state.ships='junk';assert.equal(roundTrip(g).state.ships,undefined);
});
