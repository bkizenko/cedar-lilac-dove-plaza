// F6 fire (claude/DESIGN-forces-layer.md 5.3): fire-no-ignition-when-wet, fire-spreads-downwind, fire-breaks, fire-rain-ends, fire-cap,
// fire-bucket-line, fire-determinism, fire-save, plus lightning, raid torch, forest reset, rival gating. Layer on = state.forces.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {FORCES,ensureFireState,ensureForcesState,tickFire,igniteBuilding,isBurning,burningBuildings,gridSpreadStep,gridSpreadChance,gridDryness,buildGridIndex,igniteGridAt,raidArson,raidTorch,callCrew,advanceGridFires,gridFireCheck,forcesFireGridTick,activeGridFires,burningGridCells,
 cellOf,cellCentre,gridSize,sanitizeGridFireState,bucketLine,waterSource} from '../src/game/forces/index.ts';
import {touchRoutes} from '../src/game/routeWear.ts';

const R=FORCES.fireGrid;
function fixture(on=true){
 const g=new Game();g.reset(345,2);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.trees=[];g.state.stones=[];g.vision.fill(2);g.waterAt=()=>-10;
 g.height=()=>4;g.state.weather='drought';g.state.routeWear={version:1,enabled:true,nextId:1,corridors:[]};
 if(on){ensureFireState(g.state);g.state.forces.wet=0;}else{delete g.state.forces;delete g.state.fires;}
 g.state.walkDirty=true;g.rebuildWalk();return g;
}
function stand(g,type,x,z,extra={}){const b=g.makeBld(type,x,z,0);Object.assign(b,extra);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;}
const mid=(g,x,z)=>{const c=cellCentre(g,cellOf(g,x,z));return c;};
/** run checks, advancing the clock by one check each */
function run(g,n,fn){for(let i=0;i<n;i++){g.state.time+=R.checkSeconds;tickFire(g,R.checkSeconds);gridFireCheck(g,Math.floor(g.state.time/R.checkSeconds),R.checkSeconds);if(fn&&fn(i)===false)break;}}
function grid(n,fuel=()=>1){return{n,toward:0,strength:1,dryness:1,seed:7,key:1,fuel,blocked:()=>false};}
function simulate(ctx,start,steps){const cells=[start],seen=new Set(cells);for(let s=0;s<steps;s++){const fresh=gridSpreadStep({...ctx,key:ctx.key+s,blocked:c=>seen.has(c)},cells,64-cells.length);for(const c of fresh){cells.push(c);seen.add(c);}}return cells;}

test('fire-no-ignition-when-wet: wet ground or wet weather never ignites; dry, windy ground does with a named cause',()=>{
 assert.ok(registeredExtensions().ticks.includes('forces:fireGrid'));
 const ripe=()=>({year:0,planted:1,tended:0,remaining:5,ripened:true});
 const g=fixture();g.state.weather='golden';stand(g,'farm',60,60,{w:12,d:12,crop:ripe()});
 g.state.forces.wet=.9;assert.ok(gridDryness(g)<R.ignitionDryFrom);
 run(g,600);assert.equal(activeGridFires(g).length,0,'wet ground: nothing starts');assert.equal(g.state.forces.fires,undefined,'and no record is made');
 g.state.forces.wet=0;g.state.weather='rain';assert.ok(gridDryness(g)<R.ignitionDryFrom,'rain: not dry');run(g,600);assert.equal(activeGridFires(g).length,0);
 g.state.weather='clear';assert.ok(gridDryness(g)<R.ignitionDryFrom,'plain clear weather is not dry enough');
 g.state.weather='golden';g.state.forces.wet=0;let fire=null;run(g,6000,()=>{fire=activeGridFires(g)[0];return !fire;});
 assert.ok(fire,'dry golden weather, ripe field: stubble catches in time');assert.equal(fire.cause,'field');assert.equal(fire.cells.length,1);
 assert.equal(burningBuildings(g).length,0,'a field is a crop, not a D1 building burn');
});

test('fire-lightning: a storm on still-dry ground strikes a tree; wet ground does not',()=>{
 const mk=wet=>{const g=fixture();g.state.weather='storm';g.state.forces.wet=wet;for(let i=0;i<30;i++)g.state.trees.push({id:9000+i,kind:'tree',x:(i%6)*3-40,z:Math.floor(i/6)*3-40,y:4,amount:5,maxAmt:5,regenT:0,scale:1,rich:1});return g;};
 const g=mk(0);let f=null;run(g,3000,()=>{f=activeGridFires(g)[0];return !f;});assert.ok(f);assert.equal(f.cause,'lightning');
 const w=mk(.5);run(w,1500,()=>true);assert.equal(w.state.forces.fires?.fires.length??0,0);
});

test('fire-spreads-downwind: downwind spreads far, upwind barely; chance table is monotone',()=>{
 const n=61,start=30*n+30;
 const east=simulate({...grid(n),toward:Math.PI/2},start,7);// +x
 const dx=east.map(c=>c%n-30),dz=east.map(c=>Math.floor(c/n)-30);
 const meanX=dx.reduce((a,b)=>a+b,0)/dx.length;assert.ok(meanX>1.5,`drifts downwind: ${meanX}`);
 const up=dx.filter(v=>v<-1).length,down=dx.filter(v=>v>1).length;assert.ok(down>=5*Math.max(1,up),`downwind ${down} vs upwind ${up}`);
 assert.ok(gridSpreadChance(1,1,1,1)>gridSpreadChance(1,0,1,1)&&gridSpreadChance(1,0,1,1)>gridSpreadChance(1,-1,1,1));
 assert.ok(gridSpreadChance(1,-1,1,1)<.001,'upwind is near zero');
 assert.equal(gridSpreadChance(0,1,1,1),0);assert.ok(gridSpreadChance(1,1,1,0)<gridSpreadChance(1,1,1,1),'drier burns faster');
 assert.ok(gridSpreadChance(1,1,1.4,1)>gridSpreadChance(1,1,.3,1),'stronger wind burns faster');
 // same seed, wind turned 180 degrees: the mirror image
 for(const t of [0,Math.PI/2,Math.PI/4]){
  const a=simulate({...grid(n),toward:t},start,6),b=simulate({...grid(n),toward:t+Math.PI},start,6),mirror=c=>(60-c%n)+(60-Math.floor(c/n))*n;
  assert.deepEqual(b.slice().sort((x,y)=>x-y),a.map(mirror).sort((x,y)=>x-y),`mirrored for wind ${t}`);
 }
});

test('fire-breaks: water, stone, a road and a ploughed strip stop a fire; thatch and standing crop and grass feed it',()=>{
 const n=41,wall=c=>c%n===22?0:1;
 const cells=simulate({...grid(n,wall),toward:Math.PI/2},20*n+20,25);
 assert.ok(cells.length>4,'it burns on its own side');assert.ok(cells.every(c=>c%n<22),'and never crosses a zero-fuel column');
 const g=fixture(),idx=buildGridIndex(g),fuelAt=(x,z)=>idx.fuel(cellOf(g,x,z));
 assert.equal(fuelAt(-100,-100),FORCES.fireGrid.fuel.grass,'dry open ground is grass');
 const hut=stand(g,'hut',30,30);assert.equal(buildGridIndex(g).fuel(cellOf(g,30,30)),hut.w>0?Math.max(FORCES.fireGrid.fuel.thatch,FORCES.fireGrid.fuel.timber):0);
 const wallB=stand(g,'stonewall',-60,-60);void wallB;
 const crop=stand(g,'farm',60,-60,{w:12,d:12,crop:{year:0,planted:1,tended:0,remaining:5,ripened:false}});void crop;
 const plough=stand(g,'farm',-60,60,{w:12,d:12});void plough;
 const trench=stand(g,'trench',90,90);void trench;
 const i2=buildGridIndex(g),f2=(x,z)=>i2.fuel(cellOf(g,x,z));
 assert.equal(f2(-60,-60),0,'stone wall');assert.equal(f2(-60,60),0,'ploughed strip (no standing crop)');assert.equal(f2(60,-60),FORCES.fireGrid.fuel.crop,'standing crop burns');
 assert.equal(f2(90,90),0,'trench');
 // water: the right half of the map is water
 const gw=fixture();gw.waterAt=x=>x>0?10:-10;assert.equal(buildGridIndex(gw).fuel(cellOf(gw,50,0)),0,'water');assert.ok(buildGridIndex(gw).fuel(cellOf(gw,-50,0))>0);
 // road: a beaten corridor
 const gr=fixture(),s=gr.state.routeWear,pts=[],zr=mid(gr,0,0).z;for(let i=0;i<=8;i++)pts.push(-40+10*i,zr);
 s.corridors.push({id:s.nextId++,ax:-40,az:zr,bx:40,bz:zr,pts,len:80,trips:40,count:10,last:0,byTeam:{0:40}});touchRoutes(gr);
 const ir=buildGridIndex(gr);assert.equal(ir.fuel(cellOf(gr,0,zr)),0,'a beaten road is a break');assert.ok(ir.fuel(cellOf(gr,0,40))>0);
});

test('fire-rain-ends: rain on wetted ground puts every fire out; showers on dry ground do not; drought does not',()=>{
 const mk=()=>{const g=fixture();const f=igniteGridAt(g,-100,-100,'field');assert.ok(f);return g;};
 const g=mk();g.state.weather='rain';g.state.forces.wet=.1;g.state.time+=6;advanceGridFires(g,1,6);assert.equal(activeGridFires(g).length,1,'ground still dry: not out yet');
 g.state.forces.wet=.5;g.state.time+=6;advanceGridFires(g,2,6);assert.equal(activeGridFires(g).length,0,'rain on wet ground ends it');assert.equal(burningGridCells(g),0);
 const d=mk();d.state.forces.wet=.5;d.state.weather='clear';d.state.time+=6;advanceGridFires(d,1,6);assert.equal(activeGridFires(d).length,1,'clear weather does not end it');
});

test('fire-cap: never above 64 burning cells, 32 records; spent cells do not relight',()=>{
 const g=fixture();stand(g,'farm',0,0,{w:150,d:150,crop:{year:0,planted:1,tended:0,remaining:5,ripened:false}});
 const idx=buildGridIndex(g);assert.ok(igniteGridAt(g,0,0,'field',idx));let max=0;
 run(g,120,()=>{max=Math.max(max,burningGridCells(g));assert.ok(burningGridCells(g)<=R.maxCells);});
 assert.ok(max>3,'the crop field fire spreads');
 // pre-filled to the cap: nothing new lights, spread adds nothing, ignition refuses
 {const h=fixture();stand(h,'farm',0,0,{w:150,d:150,crop:{year:0,planted:1,tended:0,remaining:5,ripened:false}});const f=igniteGridAt(h,0,0,'field');const c0=cellOf(h,0,0);
  for(let i=1;i<R.maxCells;i++){f.cells.push(c0+i);f.at.push(h.state.time);}assert.equal(burningGridCells(h),R.maxCells);
  h.state.time+=6;advanceGridFires(h,1,6);assert.equal(burningGridCells(h),R.maxCells,'no room: no growth');assert.equal(igniteGridAt(h,-100,-100,'field'),null,'and no new fire');}
 const all=g.state.forces.fires.fires;assert.ok(all.length<=R.maxRecords);
 for(const f of all){const seen=new Set([...f.cells,...f.done]);assert.equal(seen.size,f.cells.length+f.done.length,'no cell burns twice');}
 // pure room cap
 assert.equal(gridSpreadStep(grid(41),[20*41+20],3).length<=3,true);
 // record cap
 const h=fixture();for(let i=0;i<40;i++)igniteGridAt(h,-150+i*7,-120,'field');assert.ok(h.state.forces.fires.fires.length<=R.maxRecords);
});

test('fire-bucket-line: villagers walk to the fire; people and water in reach save the building (D1 burn doused); without them D1 ruins it',()=>{
 const setup=(crew,well,far=0)=>{const g=fixture();const hut=stand(g,'hut',30,30);if(well)stand(g,'well',45,30);for(let i=0;i<crew;i++){const u=g.spawnUnit('worker',24+i+far,32,0);u.order='idle';}
  assert.ok(igniteBuilding(g,hut,'hearth'));return{g,hut};};
 {const{g,hut}=setup(3,true);assert.equal(bucketLine(g,hut).active,true);assert.equal(waterSource(g,hut).kind,'well');
  run(g,40,()=>burningBuildings(g).length>0);assert.equal(burningBuildings(g).length,0,'burn ended');assert.ok(hut.hp>0&&hut.stress===undefined,'saved');
  assert.equal(g.state.fires.log.at(-1).outcome,'saved');}
 {// idle workers far off are called and walk to it
  const{g,hut}=setup(4,true,50);const u=g.state.units[0];assert.equal(bucketLine(g,hut).active,false,'too far at first');
  assert.ok(callCrew(g,hut).length>=3);assert.equal(u.order,'move');assert.equal(u.workReason,'Fighting the fire');assert.ok(Math.hypot(u.tx-hut.x,u.tz-hut.z)<12);}
 {const{g,hut}=setup(2,true);assert.match(bucketLine(g,hut).reason,/3 people/);for(let i=0;i<60&&hut.hp>0&&burningBuildings(g).length;i++){g.state.units.forEach(u=>{u.x=24;u.z=32;});run(g,1);}
  assert.ok(hut.stress?.state==='collapsed'||hut.hp<hut.maxHp,'too few hands: D1 burns it');}
 {const{g,hut}=setup(4,false);assert.match(bucketLine(g,hut).reason,/well|water/);}
 {// open water counts; a dry cistern does not; a cistern is drawn down
  const g=fixture();const hut=stand(g,'hut',30,30);g.waterAt=(x,z)=>x>50?10:-10;for(let i=0;i<3;i++)g.spawnUnit('worker',28+i,30,0);
  assert.equal(waterSource(g,hut).kind,'water');const c=stand(g,'cistern',32,30,{cisternLiters:0});g.waterAt=()=>-10;assert.equal(waterSource(g,hut),null,'empty cistern');c.cisternLiters=1000;
  assert.equal(waterSource(g,hut).kind,'cistern');igniteBuilding(g,hut,'hearth');const before=c.cisternLiters;run(g,1);assert.ok(c.cisternLiters<before,'the cistern is drawn down');}
});

test('fire-forest-and-crops: a burnt-out cell leaves stumps that regrow later, and a lost crop',()=>{
 const g=fixture();const T=(id,x,z)=>g.state.trees.push({id,kind:'tree',x,z,y:4,amount:5,maxAmt:5,regenT:0,scale:1,rich:1,planted:true,felledAt:3});
 for(let i=0;i<8;i++)T(100+i,-100+i*.5,-100);
 const f=igniteGridAt(g,-100,-100,'lightning');assert.ok(f);
 g.state.time+=R.burnSeconds;advanceGridFires(g,1,6);
 const burnt=g.state.trees.filter(t=>t.amount===0);assert.ok(burnt.length>=1);
 for(const t of burnt){assert.ok(t.regenT>=R.forestRegrowSeconds);assert.equal(t.felledAt,undefined);assert.equal(t.planted,false);}
 const g2=fixture(),farm=stand(g2,'farm',-100,-100,{w:6,d:6,crop:{year:0,planted:1,tended:0,remaining:5,ripened:false}});igniteGridAt(g2,-100,-100,'field');g2.state.time+=R.burnSeconds;advanceGridFires(g2,1,6);assert.equal(farm.crop.remaining,0);
});

test('fire-raid-torch and all teams: a torch lights a building through D1 or the ground; never on sodden ground; rival buildings are fuel too (PAR1)',()=>{
 const g=fixture();g.state.weather='clear';const hut=stand(g,'hut',30,30);const burn=raidArson(g,30,30);assert.ok(burn&&burn.bid===hut.id,'a building torch is a D1 burn');assert.equal(isBurning(g,hut.id),true);
 const f=raidArson(g,-100,-100);assert.ok(f&&f.cause==='raid','bare ground: a grid fire');assert.equal(raidArson(g,-100,-100),null,'already burning');
 const w=fixture();w.state.forces.wet=.6;assert.equal(raidArson(w,-100,-100),null,'sodden ground');
 const off=fixture(false);assert.equal(raidArson(off,-100,-100),null);assert.equal(igniteGridAt(off,-100,-100,'raid'),null,'no layer: no fire');
 const noFire=fixture(false);ensureForcesState(noFire.state);assert.equal(igniteGridAt(noFire,-100,-100,'raid'),null,'forces without state.fires: no grid fire');
 const r=fixture(),b=r.makeBld('hut',30,30,1);b.build=1;b.hp=b.maxHp;r.state.buildings.push(b);assert.ok(buildGridIndex(r).fuel(cellOf(r,30,30))>0,'a rival hut is fuel like any other (PAR1)');const rb=raidArson(r,30,30);assert.ok(rb&&rb.bid===b.id&&rb.team===1,'a torch on a rival hut is a D1 burn of that team');
 // sim hook: raiders torching what they plunder
 const h=fixture(),v=stand(h,'hut',30,30);let n=0;for(let i=0;i<40;i++){v.id=1000+i;if(raidTorch(h,v))n++;h.state.fires.burning.length=0;h.state.forces.fires=undefined;}assert.ok(n>5&&n<35,`chance applies: ${n}/40`);
 assert.equal(raidTorch(fixture(false),v),null);
});
// a burning D1 building lights the ground under it and a burning cell hands its building to D1
test('fire-grid-and-d1: a burning building lights its cell; a burning cell lights a building through igniteBuilding; one burn per building',()=>{
 const g=fixture();g.state.weather='drought';const a=stand(g,'hut',30,30),b=stand(g,'hut',36,30);
 const burn=igniteBuilding(g,a,'hearth');burn.progress=.5;g.state.time+=6;gridFireCheck(g,1,6);
 assert.ok(activeGridFires(g).some(f=>f.cells.includes(cellOf(g,30,30))),'its cell burns');
 for(let i=0;i<30&&!isBurning(g,b.id);i++){g.state.time+=6;gridFireCheck(g,i+2,6);}
 assert.ok(isBurning(g,b.id),'fire on the ground reached the next building, via D1');assert.equal(burningBuildings(g).filter(x=>x.bid===b.id).length,1);
 // the grid itself never damages a building
 const g2=fixture();const c=stand(g2,'hut',30,30);igniteGridAt(g2,-100,-100,'field');g2.state.time+=6;advanceGridFires(g2,1,6);assert.equal(c.hp,c.maxHp);
});

test('fire-determinism: the same world and clock give the same fires',()=>{
 const go=()=>{const g=fixture();g.state.weather='golden';const k=stand(g,'hut',60,60);stand(g,'hut',66,60);stand(g,'hut',72,64);igniteBuilding(g,k,'hearth').progress=.5;run(g,60);return JSON.stringify([g.state.forces.fires||null,g.state.fires]);};
 const a=go(),b=go();assert.equal(a,b);assert.notEqual(a,'null','the scenario actually burns');
});

test('fire-save: absent field means no fire code runs; a record round-trips; junk is repaired',()=>{
 const off=fixture(false);off.state.weather='golden';stand(off,'hut',60,60);for(let i=0;i<400;i++){off.state.time+=6;forcesFireGridTick(off,6);gridFireCheck(off,i,6);}
 assert.equal(off.state.forces,undefined,'no layer: nothing created');assert.equal(off.state.fires,undefined);
 const fo=fixture(false);ensureForcesState(fo.state);fo.state.weather='golden';stand(fo,'farm',60,60,{w:12,d:12,crop:{year:0,planted:1,tended:0,remaining:5,ripened:true}});for(let i=0;i<2000;i++){fo.state.time+=6;forcesFireGridTick(fo,6);}assert.equal(fo.state.forces.fires,undefined,'forces without state.fires: no grid fire code runs');
 const on=fixture();for(let i=0;i<5;i++){on.state.time+=6;forcesFireGridTick(on,6);}assert.equal(on.state.forces.fires,undefined,'no ignition: no record');
 const f=igniteGridAt(on,-100,-100,'field');advanceGridFires(on,1,6);
 const d=decodeGame(encodeGame(on));assert.deepEqual(d.state.forces.fires,on.state.forces.fires);assert.equal(d.state.forces.fires.fires[0].cause,'field');
 // a save without the field loads unchanged
 const plain=fixture();const d2=decodeGame(encodeGame(plain));assert.equal(d2.state.forces.fires,undefined);
 // sanitizer
 assert.equal(sanitizeGridFireState(null),undefined);assert.equal(sanitizeGridFireState({fires:'x'}),undefined);
 const bad=sanitizeGridFireState({version:1,fires:[{id:1,cells:[1,2,-3,'x',1.5,...Array.from({length:100},(_,i)=>i+10)],at:[1],done:Array.from({length:500},(_,i)=>i),startedAt:0,cause:'nonsense'},null,{id:'q'},{id:2,cells:[],startedAt:1,cause:'hearth'}]});
 assert.equal(bad.fires.length,2);assert.ok(bad.fires[0].cells.length<=R.maxCells);assert.equal(bad.fires[0].at.length,bad.fires[0].cells.length);assert.ok(bad.fires[0].done.length<=R.maxDone);
 assert.equal(bad.fires[0].cause,'field');assert.equal(bad.fires[1].ended,true,'an emptied fire is ended');
 const s=fixture();s.state.forces.fires='junk';const {sanitizeForcesState}=await_import;void sanitizeForcesState;
 void f;
});
import * as await_import from '../src/game/forces/schema.ts';
test('fire-opt-in: default games have no forces state and the tick returns at once',()=>{
 const g=new Game();g.reset(5,2,{});g.enterIsland();assert.equal(g.state.forces,undefined);
 g.state.weather='golden';for(let i=0;i<50;i++){g.state.time+=6;forcesFireGridTick(g,6);}assert.equal(g.state.forces,undefined);
 const s=fixture();s.state.forces.fires='junk';await_import.sanitizeForcesState(s.state);assert.equal(s.state.forces.fires,undefined,'junk fires dropped, wet kept');
});
