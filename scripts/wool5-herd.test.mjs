// WOOL5: a second pen once the first is full and wool is short; bast gathered to a higher floor by two hands. Switch: WOOL5_RULES.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{initializeSurvival}from'../src/game/survivalNeeds.ts';import{reserveSeconds}from'../src/game/settlement.ts';import{woolBuildWanted,fibreHandsWanted,tickAutoWool,WOOL5_RULES}from'../src/game/autoWool.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.livestock=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.survivalVersion=1;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;
 Object.assign(g.tribe(0),{wood:200,stone:120,seeds:100,food:3000,foodLots:{provisions:3000},cultivated:['grain'],items:{}});g.vision.fill(2);
 const fin=(type,x,z,team=0,done=true)=>{const b=g.makeBld(type,x,z,team);b.build=done?1:.3;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 fin('warehouse',0,30);fin('hearth',12,30);const pen=fin('pen',40,30);fin('fibreWorkshop',20,30);
 for(let i=0;i<24;i++){const u=g.spawnUnit('worker',-6+i,26,0);u.order='idle';u.ageT=40000;}
 for(let i=0;i<8;i++)fin('house',-30,10+i*6);
 g.rebuildWalk();return{g,fin,pen};}
const sheep=(g,pen,n)=>{for(let i=0;i<n;i++)g.state.livestock.push({id:g.id(),species:'sheep',x:40+i%3,y:4,z:30+i%4,facing:0,vx:0,vz:0,hp:10,maxHp:10,scale:1,adultScale:1,team:0,pen:pen.id,sex:i%2?'female':'male',born:-99999,hunger:5,milk:0,pregnancy:0});};
const wild=(g,n)=>{for(let i=0;i<n;i++)g.state.wildlife.push({id:g.id(),species:'sheep',x:60+i*3,y:4,z:60,facing:0,vx:0,vz:0,hp:10,maxHp:10,scale:1,adultScale:1,team:-1,sex:'female',born:-99999,hunger:5,milk:0,pregnancy:0});};
test('WOOL5: a full first pen with wild sheep in reach and little felt asks for a second pen; a part-full pen, no wild sheep, plenty of felt or a switch-off do not',()=>{
 const{g,pen}=fixture();g.state.time=1000;
 sheep(g,pen,40);wild(g,4);
 const want=()=>woolBuildWanted(g);
 const full=want()==='pen';
 // a part-full pen does not ask
 g.state.livestock.length=0;sheep(g,pen,2);assert.notEqual(want(),'pen','part-full pen');
 g.state.livestock.length=0;sheep(g,pen,40);
 g.tribe(0).items.felt=20;assert.notEqual(want(),'pen','plenty of felt');g.tribe(0).items.felt=0;
 const w=g.state.wildlife.splice(0);assert.notEqual(want(),'pen','no wild sheep');g.state.wildlife.push(...w);
 if(full){WOOL5_RULES.herd=false;try{assert.notEqual(want(),'pen','switch off');}finally{WOOL5_RULES.herd=true;}}
 assert.ok(full,'full pen asks for a second pen');
});
test('WOOL5: a second pen is never wanted once maxPens stand',()=>{
 const{g,fin,pen}=fixture();g.state.time=1000;sheep(g,pen,40);wild(g,4);const p2=fin('pen',40,60);sheep(g,p2,40);g.rebuildWalk();
 assert.notEqual(woolBuildWanted(g),'pen');
});
test('WOOL5: bast is wanted below the new floor (fibre 6, felt waiting) by two hands when fibre is short; off keeps the old floor of 4',()=>{
 const{g,pen}=fixture();sheep(g,pen,4);const it=g.tribe(0).items;
 Object.assign(it,{plantFibre:6,felt:6,cordage:0});assert.equal(fibreHandsWanted(g),1,'below floor 8');
 it.plantFibre=2;assert.equal(fibreHandsWanted(g),2,'short of bast with felt waiting: two hands');
 it.plantFibre=8;assert.equal(fibreHandsWanted(g),0,'at the floor');
 WOOL5_RULES.fibre=false;try{it.plantFibre=6;assert.equal(fibreHandsWanted(g),0,'6 is above the old floor of 4: none');}finally{WOOL5_RULES.fibre=true;}
});
test('WOOL5: a wash step starts at a thin larder (reserve 150-300 s); with the switch off it waits for 300 s',()=>{
 const run=(off)=>{const{g,pen}=fixture();sheep(g,pen,4);g.tribe(0).items.rawWool=8;g.state.time=1000;initializeSurvival(g);g.tribe(0).survival.waterLiters=100;for(const u of g.state.units){const s=g.interactionSpot(u,g.state.buildings[0]);u.x=s.x;u.z=s.z;}
  const per=reserveSeconds(g,0)/g.tribe(0).food;const f=220/per;g.tribe(0).food=f;g.tribe(0).foodLots={provisions:f};
  const r=reserveSeconds(g,0);if(off)WOOL5_RULES.craft=false;
  try{for(let i=0;i<6;i++){tickAutoWool(g);g.state.time+=6;}}finally{WOOL5_RULES.craft=true;}
  return{r,n:(g.state.production?.projects||[]).filter(p=>p.recipe==='washWool').length,w:g.state.units.filter(u=>u.workReason==='Walking to the stores for wool work').length};};
 const on=run(false),off=run(true);assert.ok(on.r>150&&on.r<300,'reserve '+on.r);
 assert.ok(on.n+on.w>0,'on: wash or walk to stores '+JSON.stringify(on));assert.equal(off.n+off.w,0,'off: nothing '+JSON.stringify(off));
});
