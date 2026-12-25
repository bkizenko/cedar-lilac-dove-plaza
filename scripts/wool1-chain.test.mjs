// WOOL1: the Auto sheep chain (pen, bait capture, keeper, shear, wash, felt, cordage) on a flat shared-routes world. Each test fails when woolRuntime.on is false.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{tickAutoWool,woolBuildWanted,woolStep,woolRuntime,penPlan,reachableSheep}from'../src/game/autoWool.ts';import{autoGrowthWants}from'../src/game/autoGrowth.ts';
import*as hunt from'../src/game/hunting.ts';import{newFleece}from'../src/game/sheep.ts';import{productionIssue}from'../src/game/production.ts';import{reserveSeconds}from'../src/game/settlement.ts';import{atSupplyDrop}from'../src/game/campAnchor.ts';import{initializeSurvival}from'../src/game/survivalNeeds.ts';import{HERD}from'../src/game/husbandry.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.livestock=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.survivalVersion=1;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;Object.assign(g.tribe(0),{wood:200,stone:120,seeds:100,food:1500,foodLots:{provisions:1500},cultivated:['grain'],items:{}});g.vision.fill(2);
 const fin=(type,x,z)=>{const b=g.makeBld(type,x,z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 const store=fin('warehouse',0,30),hearth=fin('hearth',12,30);g.rebuildWalk();
 for(let i=0;i<8;i++)fin('hut',-60+i*8,-10);g.rebuildWalk();
 for(let i=0;i<22;i++){const u=g.spawnUnit('worker',-6+i,26,0);u.order='idle';u.ageT=40000;}
 return{g,store,hearth,fin};}
const wildSheep=(g,x,z,id)=>{const a={id:id??g.id(),species:'sheep',x,y:4,z,facing:0,vx:0,vz:0,wanderT:0,hp:2,maxHp:2,fly:0,scale:1,grazing:{x,z},fleece:newFleece(2)};g.state.wildlife.push(a);return a;};
const drive=(g,seconds,until=()=>false)=>{const end=g.state.time+seconds;while(g.state.time<end&&!until()){g.state.paused=false;g.step(.2);assert.deepEqual(g.simulationErrors,[]);}};
const sheepIn=g=>g.state.livestock.filter(a=>a.species==='sheep'&&a.hp>0);
const off=fn=>{woolRuntime.on=false;try{return fn();}finally{woolRuntime.on=true;}};

test('WOOL1: a pen is wanted only when wild sheep are in reach, and only in shared-routes Auto worlds',()=>{
 const{g}=fixture();g.state.buildings.push(...[]);assert.equal(woolBuildWanted(g),null,'no sheep known: no pen');
 wildSheep(g,60,30);g.state.time+=20;assert.equal(woolBuildWanted(g),null,'one alone cannot breed');wildSheep(g,62,30);g.state.time+=20;assert.equal(reachableSheep(g).length,2);assert.equal(woolBuildWanted(g),'pen');assert.ok(autoGrowthWants(g,0).includes('pen'));
 assert.equal(off(()=>woolBuildWanted(g)),null);
 g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:0};assert.equal(woolBuildWanted(g),null,'default worlds untouched');
 g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.autoWorkEnabled=false;assert.equal(woolBuildWanted(g),null,'Auto off');
 g.state.autoWorkEnabled=true;wildSheep(g,900,30);for(const a of g.state.wildlife)a.x=900;g.state.time+=20;assert.equal(woolBuildWanted(g),null,'sheep out of range');
});
test('WOOL1: the pen plan is a 14 m pen on real pasture near the hearths',()=>{
 const{g}=fixture();const p=penPlan(g,{x:0,z:30});assert.ok(p&&p.w===14&&p.d===14,JSON.stringify(p));
});
test('WOOL1: a hand walks to a wild sheep, the paid bait capture leads it into the pen and the handler keeps it',()=>{
 const{g,fin}=fixture();const pen=fin('pen',30,30);pen.w=18;pen.d=18;g.rebuildWalk();wildSheep(g,80,30);wildSheep(g,82,34);g.vision.fill(1);
 const food=g.tribe(0).food;
 const run=()=>{drive(g,600,()=>sheepIn(g).length>=1&&!g.state.units.some(u=>u.tamingWork)&&sheepIn(g).every(a=>a.x>pen.x-8&&a.x<pen.x+8));};
 off(()=>{g.state.time=100;tickAutoWool(g);drive(g,60);assert.equal(g.state.units.some(u=>u.tamingWork),false,'disabled: nothing starts');});
 g.state.time=g.state.time;run();
 assert.ok(sheepIn(g).length>=1,'a sheep reached the pen '+JSON.stringify([g.state.time,sheepIn(g).map(a=>[a.x,a.z,a.pen]),pen.x,pen.z,g.state.units.filter(u=>u.tamingWork).map(u=>[u.x,u.z,u.order,u.tamingWork.progress,u.tamingWork.paused,u.workReason]),g.state.wildlife.map(a=>[a.x,a.z,a.hp])]));assert.ok(g.tribe(0).food<food,'bait was paid');
 assert.ok(g.state.units.some(u=>u.husbandryWork?.pen===pen.id&&u.husbandryWork.action==='care'),'a keeper tends the herd');
});
test('WOOL1: ripe fleece is sheared and carried to the stores',()=>{
 const{g,fin}=fixture();const pen=fin('pen',30,30);pen.w=18;pen.d=18;g.rebuildWalk();
 const a={id:g.id(),species:'sheep',x:pen.x,y:4,z:pen.z,facing:0,vx:0,vz:0,wanderT:0,hp:24,maxHp:24,fly:0,scale:1,fleece:newFleece(4),team:0,pen:pen.id,sex:'female',born:g.state.time-HERD.maturity-10,tamedAt:0,hunger:5,milk:0,pregnancy:0};g.state.livestock.push(a);
 off(()=>{tickAutoWool(g);drive(g,120);assert.equal(g.tribe(0).items.rawWool||0,0);assert.equal(a.fleece.units,4);});
 drive(g,400,()=>(g.tribe(0).items.rawWool||0)>=3);assert.ok((g.tribe(0).items.rawWool||0)>=3,'raw wool delivered: '+JSON.stringify(g.tribe(0).items));
});
test('WOOL1: raw fleece is washed, clean wool felted, bast twisted to cordage; stock decides the step',()=>{
 const{g,fin}=fixture();fin('fibreWorkshop',-20,30);g.rebuildWalk();
 g.tribe(0).items={rawWool:8};assert.equal(woolStep(g).recipe,'washWool');
 g.tribe(0).items={cleanWool:4};assert.equal(woolStep(g).recipe,'feltWool');
 g.tribe(0).items={cleanWool:2};assert.equal(woolStep(g),null);
 g.tribe(0).items={plantFibre:4};assert.equal(woolStep(g).recipe,'twistCordageHand');
 g.tribe(0).items={plantFibre:4,cordage:9};assert.equal(woolStep(g),null,'enough cordage');
 g.tribe(0).items={rawWool:8};initializeSurvival(g);g.tribe(0).survival.waterLiters=100;
 const projects=()=>(g.state.production?.projects||[]).filter(p=>p.recipe==='washWool');
 off(()=>{for(const u of g.state.units){const s=g.interactionSpot(u,g.state.buildings[0]);u.x=s.x;u.z=s.z;}tickAutoWool(g);});
 // a pen must exist for the chain to run at all
 fin('pen',40,30);
 for(const u of g.state.units){const s=g.interactionSpot(u,g.state.buildings[0]);u.x=s.x;u.z=s.z;}
 g.state.time+=10;tickAutoWool(g);const fw=g.state.buildings.find(b=>b.type==='fibreWorkshop'),u0=g.state.units[0];assert.equal(projects().length,1,'wash batch started '+productionIssue(g,'washWool',fw.id,u0.id)+' reserve '+reserveSeconds(g,0)+' atStores '+atSupplyDrop(g,u0,0)+' order '+u0.order);
 drive(g,200,()=>(g.tribe(0).items.cleanWool||0)>=3);assert.ok((g.tribe(0).items.cleanWool||0)>=3,JSON.stringify(g.tribe(0).items));
});
test('WOOL1: team 0 hunters leave wild sheep alone in a big shared-routes Auto village until the pen holds a herd',()=>{
 const{g}=fixture();const a=wildSheep(g,60,30);const{huntable}=hunt;
 assert.equal(huntable(g,a,0),false,'protected');assert.equal(huntable(g,a,1),true,'other societies unaffected');
 off(()=>assert.equal(huntable(g,a,0),true,'switch off: huntable'));
 g.state.autoWorkEnabled=false;assert.equal(huntable(g,a,0),true,'Auto off: huntable');g.state.autoWorkEnabled=true;
 for(let i=0;i<8;i++)g.state.livestock.push({id:g.id(),species:'sheep',hp:10,pen:1,team:0});assert.equal(huntable(g,a,0),true,'herd of eight: huntable again');
});

test('Auto seeds a missing sire even when two same-sex sheep already occupy the pen',()=>{
 const {g,fin}=fixture(),pen=fin('pen',30,30);pen.w=18;pen.d=18;g.rebuildWalk();g.state.time=100;
 for(let i=0;i<2;i++)g.state.livestock.push({id:g.id(),species:'sheep',team:0,pen:pen.id,sex:'female',x:pen.x,z:pen.z,y:4,hp:24,maxHp:24,scale:1,facing:0,vx:0,vz:0,wanderT:10,fly:0,born:-900,tamedAt:0,hunger:0,milk:0,pregnancy:0});
 let id=g.id();if(!(id%2))id=g.id();const wrong=wildSheep(g,40,30,id);
 id=g.id();if(id%2)id=g.id();const sire=wildSheep(g,46,30,id);
 const food=g.tribe(0).food;tickAutoWool(g);
 assert.ok(g.state.units.some(u=>u.tamingWork?.animal===sire.id),'missing sex targeted rather than nearer same sex');
 assert.ok(!g.state.units.some(u=>u.tamingWork?.animal===wrong.id));assert.ok(g.tribe(0).food<food,'ordinary paid taming');
});

test('A village without sheep pays for and brings home a breeding pair of dairy goats',()=>{
 const {g,fin}=fixture();
 for(const x of [65,68]){const a=wildSheep(g,x,30);a.species='goat';delete a.fleece;}
 assert.equal(woolBuildWanted(g),'pen');
 const pen=fin('pen',30,30);pen.w=pen.d=18;pen.penPolicy='surplus';g.rebuildWalk();g.vision.fill(1);
 g.state.time=100;pen.keeperPaused=true;tickAutoWool(g);
 assert.ok(!g.state.units.some(u=>u.tamingWork));
 pen.keeperPaused=false;
 const goats=()=>g.state.livestock.filter(a=>a.pen===pen.id&&a.species==='goat'&&a.hp>0&&a.ledBy===undefined&&Math.abs(a.x-pen.x)<9&&Math.abs(a.z-pen.z)<9);
 const start=g.tribe(0).food;
 drive(g,600,()=>goats().length>=2);
 assert.deepEqual(new Set(goats().map(a=>a.sex)),new Set(['male','female']));
 assert.ok(g.tribe(0).food<start);
});
