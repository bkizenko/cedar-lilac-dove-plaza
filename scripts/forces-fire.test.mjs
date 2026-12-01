// F6 fire (claude/DESIGN-forces-layer.md 5.3): fire-no-ignition-when-wet, fire-spreads-downwind, fire-breaks, fire-rain-ends, fire-cap,
// fire-bucket-line, fire-determinism, fire-save, plus lightning, raid torch, forest reset, rival gating. Layer on = state.forces.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {FORCES,ensureForcesState,spreadStep,spreadChance,fireDryness,buildIndex,igniteAt,raidArson,advanceFires,fireCheck,forcesFireTick,activeFires,burningCells,
 cellOf,cellCentre,gridSize,sanitizeFireState,bucketLine,waterSource} from '../src/game/forces/index.ts';
import {touchRoutes} from '../src/game/routeWear.ts';

const R=FORCES.fire;
function fixture(on=true){
 const g=new Game();g.reset(345,2);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.trees=[];g.state.stones=[];g.vision.fill(2);g.waterAt=()=>-10;
 g.height=()=>4;g.state.weather='drought';g.state.routeWear={version:1,enabled:true,nextId:1,corridors:[]};
 if(on){ensureForcesState(g.state);g.state.forces.wet=0;}else delete g.state.forces;
 g.state.walkDirty=true;g.rebuildWalk();return g;
}
function stand(g,type,x,z,extra={}){const b=g.makeBld(type,x,z,0);Object.assign(b,extra);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;}
const mid=(g,x,z)=>{const c=cellCentre(g,cellOf(g,x,z));return c;};
/** run checks, advancing the clock by one check each */
function run(g,n,fn){for(let i=0;i<n;i++){g.state.time+=R.checkSeconds;fireCheck(g,Math.floor(g.state.time/R.checkSeconds),R.checkSeconds);if(fn&&fn(i)===false)break;}}
function grid(n,fuel=()=>1){return{n,toward:0,strength:1,dryness:1,seed:7,key:1,fuel,blocked:()=>false};}
function simulate(ctx,start,steps){const cells=[start],seen=new Set(cells);for(let s=0;s<steps;s++){const fresh=spreadStep({...ctx,key:ctx.key+s,blocked:c=>seen.has(c)},cells,64-cells.length);for(const c of fresh){cells.push(c);seen.add(c);}}return cells;}

test('fire-no-ignition-when-wet: wet ground or wet weather never ignites; dry, windy ground does with a named cause',()=>{
 assert.ok(registeredExtensions().ticks.includes('forces:fire'));
 const g=fixture();g.state.weather='golden';const kiln=stand(g,'kiln',60,60);void kiln;
 g.state.forces.wet=.9;assert.ok(fireDryness(g)<R.ignitionDryFrom);
 run(g,400);assert.equal(activeFires(g).length,0,'wet ground: nothing starts');assert.equal(g.state.forces.fires,undefined,'and no record is made');
 g.state.forces.wet=0;g.state.weather='rain';assert.ok(fireDryness(g)<R.ignitionDryFrom,'rain: not dry');run(g,400);assert.equal(activeFires(g).length,0);
 g.state.weather='clear';assert.ok(fireDryness(g)<R.ignitionDryFrom,'plain clear weather is not dry enough');
 g.state.weather='golden';g.state.forces.wet=0;let fire=null;run(g,4000,()=>{fire=activeFires(g)[0];return !fire;});
 assert.ok(fire,'dry golden weather, untended kiln: it catches in time');assert.equal(fire.cause,'kiln');assert.equal(fire.cells.length,1);
 // tended: a worker beside it, no ignition
 const g2=fixture();g2.state.weather='golden';stand(g2,'kiln',60,60);g2.spawnUnit('worker',62,60,0);run(g2,1500);assert.equal(activeFires(g2).length,0,'tended workplace is safe');
 // stone does not catch
 const g3=fixture();g3.state.weather='golden';const k3=stand(g3,'kiln',60,60,{faced:true});run(g3,1500);assert.equal(activeFires(g3).length,0,'a faced stone kiln does not ignite');void k3;
});

test('fire-lightning: a storm on still-dry ground strikes a tree; wet ground does not',()=>{
 const mk=wet=>{const g=fixture();g.state.weather='storm';g.state.forces.wet=wet;for(let i=0;i<30;i++)g.state.trees.push({id:9000+i,kind:'tree',x:(i%6)*3-40,z:Math.floor(i/6)*3-40,y:4,amount:5,maxAmt:5,regenT:0,scale:1,rich:1});return g;};
 const g=mk(0);let f=null;run(g,3000,()=>{f=activeFires(g)[0];return !f;});assert.ok(f);assert.equal(f.cause,'lightning');
 const w=mk(.5);run(w,1500,()=>true);assert.equal(w.state.forces.fires?.fires.length??0,0);
});

test('fire-spreads-downwind: downwind spreads far, upwind barely; chance table is monotone',()=>{
 const n=61,start=30*n+30;
 const east=simulate({...grid(n),toward:Math.PI/2},start,7);// +x
 const dx=east.map(c=>c%n-30),dz=east.map(c=>Math.floor(c/n)-30);
 const meanX=dx.reduce((a,b)=>a+b,0)/dx.length;assert.ok(meanX>1.5,`drifts downwind: ${meanX}`);
 const up=dx.filter(v=>v<-1).length,down=dx.filter(v=>v>1).length;assert.ok(down>=5*Math.max(1,up),`downwind ${down} vs upwind ${up}`);
 assert.ok(spreadChance(1,1,1,1)>spreadChance(1,0,1,1)&&spreadChance(1,0,1,1)>spreadChance(1,-1,1,1));
 assert.ok(spreadChance(1,-1,1,1)<.001,'upwind is near zero');
 assert.equal(spreadChance(0,1,1,1),0);assert.ok(spreadChance(1,1,1,0)<spreadChance(1,1,1,1),'drier burns faster');
 assert.ok(spreadChance(1,1,1.4,1)>spreadChance(1,1,.3,1),'stronger wind burns faster');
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
 const g=fixture(),idx=buildIndex(g),fuelAt=(x,z)=>idx.fuel(cellOf(g,x,z));
 assert.equal(fuelAt(-100,-100),FORCES.fire.fuel.grass,'dry open ground is grass');
 const hut=stand(g,'hut',30,30);assert.equal(buildIndex(g).fuel(cellOf(g,30,30)),hut.w>0?Math.max(FORCES.fire.fuel.thatch,FORCES.fire.fuel.timber):0);
 const wallB=stand(g,'stonewall',-60,-60);void wallB;
 const crop=stand(g,'farm',60,-60,{w:12,d:12,crop:{year:0,planted:1,tended:0,remaining:5,ripened:false}});void crop;
 const plough=stand(g,'farm',-60,60,{w:12,d:12});void plough;
 const trench=stand(g,'trench',90,90);void trench;
 const i2=buildIndex(g),f2=(x,z)=>i2.fuel(cellOf(g,x,z));
 assert.equal(f2(-60,-60),0,'stone wall');assert.equal(f2(-60,60),0,'ploughed strip (no standing crop)');assert.equal(f2(60,-60),FORCES.fire.fuel.crop,'standing crop burns');
 assert.equal(f2(90,90),0,'trench');
 // water: the right half of the map is water
 const gw=fixture();gw.waterAt=x=>x>0?10:-10;assert.equal(buildIndex(gw).fuel(cellOf(gw,50,0)),0,'water');assert.ok(buildIndex(gw).fuel(cellOf(gw,-50,0))>0);
 // road: a beaten corridor
 const gr=fixture(),s=gr.state.routeWear,pts=[],zr=mid(gr,0,0).z;for(let i=0;i<=8;i++)pts.push(-40+10*i,zr);
 s.corridors.push({id:s.nextId++,ax:-40,az:zr,bx:40,bz:zr,pts,len:80,trips:40,count:10,last:0,byTeam:{0:40}});touchRoutes(gr);
 const ir=buildIndex(gr);assert.equal(ir.fuel(cellOf(gr,0,zr)),0,'a beaten road is a break');assert.ok(ir.fuel(cellOf(gr,0,40))>0);
});

test('fire-rain-ends: rain on wetted ground puts every fire out; showers on dry ground do not; drought does not',()=>{
 const mk=()=>{const g=fixture();const f=igniteAt(g,-100,-100,'field');assert.ok(f);return g;};
 const g=mk();g.state.weather='rain';g.state.forces.wet=.1;g.state.time+=6;advanceFires(g,1,6);assert.equal(activeFires(g).length,1,'ground still dry: not out yet');
 g.state.forces.wet=.5;g.state.time+=6;advanceFires(g,2,6);assert.equal(activeFires(g).length,0,'rain on wet ground ends it');assert.equal(burningCells(g),0);
 const d=mk();d.state.forces.wet=.5;d.state.weather='clear';d.state.time+=6;advanceFires(d,1,6);assert.equal(activeFires(d).length,1,'clear weather does not end it');
});

test('fire-cap: never above 64 burning cells, 32 records; spent cells do not relight',()=>{
 const g=fixture();stand(g,'farm',0,0,{w:150,d:150,crop:{year:0,planted:1,tended:0,remaining:5,ripened:false}});
 const idx=buildIndex(g);assert.ok(igniteAt(g,0,0,'field',idx));let max=0;
 run(g,120,()=>{max=Math.max(max,burningCells(g));assert.ok(burningCells(g)<=R.maxCells);});
 assert.ok(max>3,'the crop field fire spreads');
 // pre-filled to the cap: nothing new lights, spread adds nothing, ignition refuses
 {const h=fixture();stand(h,'farm',0,0,{w:150,d:150,crop:{year:0,planted:1,tended:0,remaining:5,ripened:false}});const f=igniteAt(h,0,0,'field');const c0=cellOf(h,0,0);
  for(let i=1;i<R.maxCells;i++){f.cells.push(c0+i);f.at.push(h.state.time);}assert.equal(burningCells(h),R.maxCells);
  h.state.time+=6;advanceFires(h,1,6);assert.equal(burningCells(h),R.maxCells,'no room: no growth');assert.equal(igniteAt(h,-100,-100,'field'),null,'and no new fire');}
 const all=g.state.forces.fires.fires;assert.ok(all.length<=R.maxRecords);
 for(const f of all){const seen=new Set([...f.cells,...f.done]);assert.equal(seen.size,f.cells.length+f.done.length,'no cell burns twice');}
 // pure room cap
 assert.equal(spreadStep(grid(41),[20*41+20],3).length<=3,true);
 // record cap
 const h=fixture();for(let i=0;i<40;i++)igniteAt(h,-150+i*7,-120,'field');assert.ok(h.state.forces.fires.fires.length<=R.maxRecords);
});

test('fire-bucket-line: people and water in reach save the building; without them it burns to a ruin with salvage',()=>{
 const setup=(crew,well)=>{const g=fixture();const hut=stand(g,'hut',30,30);if(well)stand(g,'well',45,30);for(let i=0;i<crew;i++)g.spawnUnit('worker',24+i,32,0);
  g.state.units.forEach(u=>{u.hp=u.maxHp||1;});assert.ok(igniteAt(g,30,30,'hearth'));return{g,hut};};
 const hp0=h=>h.maxHp;
 {const{g,hut}=setup(3,true);assert.equal(bucketLine(g,hut).active,true);assert.equal(waterSource(g,hut).kind,'well');
  run(g,30,()=>true);assert.ok(hut.hp>0,'saved');assert.equal(hut.stress,undefined);assert.ok(hut.hp===hp0(hut),'no damage while the line works');assert.equal(burningCells(g)>=0,true);
  const cell=cellOf(g,30,30);assert.ok(!activeFires(g).some(f=>f.cells.includes(cell)),'its cells were put out');}
 {const{g,hut}=setup(2,true);assert.match(bucketLine(g,hut).reason,/3 people/);run(g,40,()=>hut.hp>0);assert.equal(hut.hp,0,'too few hands: ruin');assert.equal(hut.stress.state,'collapsed');}
 {const{g,hut}=setup(4,false);assert.match(bucketLine(g,hut).reason,/well|water/);run(g,40,()=>hut.hp>0);assert.equal(hut.hp,0,'no water: ruin');
  assert.equal(hut.stress.cause,'burned in a fire');}
 {// open water counts; a dry cistern does not
  const g=fixture();const hut=stand(g,'hut',30,30);g.waterAt=(x,z)=>x>50?10:-10;for(let i=0;i<3;i++)g.spawnUnit('worker',28+i,30,0);
  assert.equal(waterSource(g,hut).kind,'water');const c=stand(g,'cistern',32,30,{cisternLiters:0});g.waterAt=()=>-10;assert.equal(waterSource(g,hut),null,'empty cistern');c.cisternLiters=1000;
  assert.equal(waterSource(g,hut).kind,'cistern');g.state.forces=g.state.forces;igniteAt(g,30,30,'hearth');const before=c.cisternLiters;advanceFires(g,1,6);assert.ok(c.cisternLiters<before,'the cistern is drawn down');}
});

test('fire-forest-and-crops: a burnt-out cell leaves stumps that regrow later, and a lost crop',()=>{
 const g=fixture();const T=(id,x,z)=>g.state.trees.push({id,kind:'tree',x,z,y:4,amount:5,maxAmt:5,regenT:0,scale:1,rich:1,planted:true,felledAt:3});
 for(let i=0;i<8;i++)T(100+i,-100+i*.5,-100);
 const f=igniteAt(g,-100,-100,'lightning');assert.ok(f);
 g.state.time+=R.burnSeconds;advanceFires(g,1,6);
 const burnt=g.state.trees.filter(t=>t.amount===0);assert.ok(burnt.length>=1);
 for(const t of burnt){assert.ok(t.regenT>=R.forestRegrowSeconds);assert.equal(t.felledAt,undefined);assert.equal(t.planted,false);}
 const g2=fixture(),farm=stand(g2,'farm',-100,-100,{w:6,d:6,crop:{year:0,planted:1,tended:0,remaining:5,ripened:false}});igniteAt(g2,-100,-100,'field');g2.state.time+=R.burnSeconds;advanceFires(g2,1,6);assert.equal(farm.crop.remaining,0);
});

test('fire-raid-torch and rival gating: a torch lights fuel unless the ground is sodden; rival buildings are never fuel',()=>{
 const g=fixture();g.state.weather='clear';const f=raidArson(g,-100,-100);assert.ok(f);assert.equal(f.cause,'raid');assert.equal(raidArson(g,-100,-100),null,'already burning');
 const w=fixture();w.state.forces.wet=.6;assert.equal(raidArson(w,-100,-100),null,'sodden ground');
 const off=fixture(false);assert.equal(raidArson(off,-100,-100),null);assert.equal(igniteAt(off,-100,-100,'raid'),null,'no layer: no fire');
 const r=fixture(),b=r.makeBld('hut',30,30,1);b.build=1;b.hp=b.maxHp;r.state.buildings.push(b);assert.equal(buildIndex(r).fuel(cellOf(r,30,30)),0,'a rival hut is gated off');
});

test('fire-determinism: the same world and clock give the same fires',()=>{
 const go=()=>{const g=fixture();g.state.weather='golden';stand(g,'kiln',60,60);stand(g,'hut',66,60);stand(g,'hut',72,64);run(g,300);return JSON.stringify(g.state.forces.fires||null);};
 const a=go(),b=go();assert.equal(a,b);assert.notEqual(a,'null','the scenario actually burns');
});

test('fire-save: absent field means no fire code runs; a record round-trips; junk is repaired',()=>{
 const off=fixture(false);off.state.weather='golden';stand(off,'kiln',60,60);for(let i=0;i<400;i++){off.state.time+=6;forcesFireTick(off,6);fireCheck(off,i,6);}
 assert.equal(off.state.forces,undefined,'no layer: nothing created');
 const on=fixture();for(let i=0;i<5;i++){on.state.time+=6;forcesFireTick(on,6);}assert.equal(on.state.forces.fires,undefined,'no ignition: no record');
 const f=igniteAt(on,-100,-100,'field');advanceFires(on,1,6);
 const d=decodeGame(encodeGame(on));assert.deepEqual(d.state.forces.fires,on.state.forces.fires);assert.equal(d.state.forces.fires.fires[0].cause,'field');
 // a save without the field loads unchanged
 const plain=fixture();const d2=decodeGame(encodeGame(plain));assert.equal(d2.state.forces.fires,undefined);
 // sanitizer
 assert.equal(sanitizeFireState(null),undefined);assert.equal(sanitizeFireState({fires:'x'}),undefined);
 const bad=sanitizeFireState({version:1,fires:[{id:1,cells:[1,2,-3,'x',1.5,...Array.from({length:100},(_,i)=>i+10)],at:[1],done:Array.from({length:500},(_,i)=>i),startedAt:0,cause:'nonsense'},null,{id:'q'},{id:2,cells:[],startedAt:1,cause:'hearth'}]});
 assert.equal(bad.fires.length,2);assert.ok(bad.fires[0].cells.length<=R.maxCells);assert.equal(bad.fires[0].at.length,bad.fires[0].cells.length);assert.ok(bad.fires[0].done.length<=R.maxDone);
 assert.equal(bad.fires[0].cause,'field');assert.equal(bad.fires[1].ended,true,'an emptied fire is ended');
 const s=fixture();s.state.forces.fires='junk';const {sanitizeForcesState}=await_import;void sanitizeForcesState;
 void f;
});
import * as await_import from '../src/game/forces/schema.ts';
test('fire-opt-in: default games have no forces state and the tick returns at once',()=>{
 const g=new Game();g.reset(5,2,{});g.enterIsland();assert.equal(g.state.forces,undefined);
 g.state.weather='golden';for(let i=0;i<50;i++){g.state.time+=6;forcesFireTick(g,6);}assert.equal(g.state.forces,undefined);
 const s=fixture();s.state.forces.fires='junk';await_import.sanitizeForcesState(s.state);assert.equal(s.state.forces.fires,undefined,'junk fires dropped, wet kept');
});
