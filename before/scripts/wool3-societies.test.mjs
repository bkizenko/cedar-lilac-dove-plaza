// WOOL3: the wool chain also runs for rival societies (society-level, from their herd), and the player chain gets parallel shearers and a second craft step. Switch: WOOL3_RULES.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{tickAutoWool,woolSteps,woolStep,WOOL3_RULES}from'../src/game/autoWool.ts';import{tickRivalWool,rivalFleece}from'../src/game/rivalWool.ts';
import{newFleece}from'../src/game/sheep.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.livestock=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.survivalVersion=1;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;
 Object.assign(g.tribe(0),{wood:200,stone:120,seeds:100,food:1500,foodLots:{provisions:1500},cultivated:['grain'],items:{}});g.vision.fill(2);
 const fin=(type,x,z,team=0)=>{const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 fin('warehouse',0,30);fin('hearth',12,30);g.rebuildWalk();
 for(let i=0;i<22;i++){const u=g.spawnUnit('worker',-6+i,26,0);u.order='idle';u.ageT=40000;}
 return{g,fin};}
function rival(g,fin,sheep=6,food=1500){
 const team=1;Object.assign(g.tribe(team),{alive:true,food,foodLots:{provisions:food},items:{}});
 fin('hearth',300,300,team);fin('townhall',290,300,team);
 for(let i=0;i<5;i++){const u=g.spawnUnit('worker',295+i,300,team);u.ageT=40000;u.order='idle';}
 g.state.rivalCompetence={version:1,profiles:{[String(team)]:{economy:.5,growth:.5,military:.5,expansion:.5,diplomacy:.5}},herds:{[String(team)]:{goat:0,sheep,nextTame:1e9,nextBreed:1e9,nextCull:1e9,last:0,milk:0,fodder:0,tamed:0,born:0,culled:0}}};
 return team;}
const run=(g,team,secs)=>{for(let i=0;i<secs;i+=10){g.state.time+=10;tickRivalWool(g,team);}};
test('WOOL3: a rival with sheep shears, washes and felts, within the real ratios',()=>{
 const{g,fin}=fixture();const team=rival(g,fin);g.state.time=100;tickRivalWool(g,team);
 run(g,team,4000);const i=g.tribe(team).items;
 const total=(i.rawWool||0)+(i.cleanWool||0)*4/3+(i.felt||0)*2;
 assert.ok((i.felt||0)>0,'felt made '+JSON.stringify(i));
 // 6 sheep, 4000 s: fleece cannot exceed what 6 sheep grow (4 units per 1200 s each) plus nothing free
 assert.ok(total<=6*4000*4/1200+1e-6+ (rivalFleece(g,team)*0),'no free wool '+total);
});
test('WOOL3: no sheep, thin larder, default world, switch off: no society wool',()=>{
 let{g,fin}=fixture();let team=rival(g,fin,0);g.state.time=100;run(g,team,3000);assert.ok(!g.tribe(team).items.rawWool&&!g.tribe(team).items.felt,'no sheep');
 ({g,fin}=fixture());team=rival(g,fin,6,10);g.state.time=100;run(g,team,3000);assert.ok(!g.tribe(team).items.rawWool&&!g.tribe(team).items.felt,'thin larder');
 ({g,fin}=fixture());team=rival(g,fin);g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:0};g.state.time=100;run(g,team,3000);assert.ok(!g.tribe(team).items.rawWool&&!g.tribe(team).items.felt,'default world');
 ({g,fin}=fixture());team=rival(g,fin);g.state.time=100;WOOL3_RULES.societies=false;try{run(g,team,3000);}finally{WOOL3_RULES.societies=true;}assert.ok(!g.tribe(team).items.rawWool&&!g.tribe(team).items.felt,'switch off');
 ({g,fin}=fixture());team=rival(g,fin);g.state.time=100;run(g,0,10);assert.equal(tickRivalWool(g,0),false,'team 0 is not a society here');
});
test('WOOL3: stock waits for cordage first; speed off restores the single step order',()=>{
 const{g,fin}=fixture();fin('fibreWorkshop',20,30);g.rebuildWalk();Object.assign(g.tribe(0).items,{plantFibre:8,felt:4,cordage:0,rawWool:4,cleanWool:4});
 assert.equal(woolSteps(g)[0].recipe,'twistCordageHand');assert.ok(woolSteps(g).length>=3);
 WOOL3_RULES.speed=false;try{assert.equal(woolStep(g).recipe,'washWool');}finally{WOOL3_RULES.speed=true;}
});
test('WOOL3: ripe flock gets several shearers, one when few are ripe; off keeps one',()=>{
 const mk=(n,off)=>{const{g,fin}=fixture();const pen=fin('pen',40,30);g.rebuildWalk();
  for(let i=0;i<n;i++)g.state.livestock.push({id:g.id(),species:'sheep',x:40+i%3,y:4,z:30+i%2,facing:0,vx:0,vz:0,hp:10,maxHp:10,scale:1,adultScale:1,team:0,pen:pen.id,sex:i%2?'female':'male',born:-99999,hunger:5,milk:0,pregnancy:0,fleece:{...newFleece(4)}});
  g.state.time=1000;if(off)WOOL3_RULES.speed=false;try{tickAutoWool(g);g.state.time+=6;tickAutoWool(g);g.state.time+=6;tickAutoWool(g);}finally{WOOL3_RULES.speed=true;}
  return g.state.units.filter(u=>u.husbandryWork?.action==='shear').length;};
 assert.ok(mk(8,false)>=2,'several shearers');assert.equal(mk(2,false),1,'few ripe: one');assert.equal(mk(8,true),1,'off: one');
});
