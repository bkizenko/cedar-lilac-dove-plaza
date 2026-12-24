// WOOL4: more fibre workshops when wool piles up (also beside a couple of open sites) and parallel wash/felt steps. Switch: WOOL4_RULES.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{woolSteps,woolBuildWanted,WOOL4_RULES}from'../src/game/autoWool.ts';
function fixture(){const g=new Game();g.reset(345,2);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;g.state.units=[];g.state.buildings=[];for(const key of['trees','stones','forage','fish','copper','iron','wildlife'])g.state[key]=[];g.state.livestock=[];g.state.campSites=[{team:0,x:0,z:30}];g.state.autoWorkEnabled=true;g.state.worldOptions={...g.state.worldOptions,flowFieldVersion:1};g.state.survivalVersion=1;g.state.weather='clear';g.state.weatherT=1e9;g.state.raidT=1e9;g.state.visitorTimer=900;g.state.birthT=1e9;g.calamityT=1e9;for(const t of g.state.tribes)t.thinkT=1e9;
 Object.assign(g.tribe(0),{wood:200,stone:120,seeds:100,food:3000,foodLots:{provisions:3000},cultivated:['grain'],items:{}});g.vision.fill(2);
 const fin=(type,x,z,team=0,done=true)=>{const b=g.makeBld(type,x,z,team);b.build=done?1:.3;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 fin('warehouse',0,30);fin('hearth',12,30);const pen=fin('pen',40,30);fin('fibreWorkshop',20,30);
 for(let i=0;i<24;i++){const u=g.spawnUnit('worker',-6+i,26,0);u.order='idle';u.ageT=40000;}
 for(let i=0;i<8;i++)fin('house',-30,10+i*6);
 g.rebuildWalk();return{g,fin,pen};}
const setWool=(g,raw,cl)=>Object.assign(g.tribe(0).items,{rawWool:raw,cleanWool:cl});
const sheep=(g,pen)=>{g.state.livestock.push({id:g.id(),species:'sheep',x:40,y:4,z:30,facing:0,vx:0,vz:0,hp:10,maxHp:10,scale:1,adultScale:1,team:0,pen:pen.id,sex:'female',born:-99999,hunger:5,milk:0,pregnancy:0});};
test('WOOL4: piled wool asks for a second workshop even beside one open site; little wool does not',()=>{
 const{g,fin,pen}=fixture();sheep(g,pen);g.state.time=1000;
 setWool(g,3,2);assert.notEqual(woolBuildWanted(g),'fibreWorkshop','little wool');
 setWool(g,30,15);assert.equal(woolBuildWanted(g),'fibreWorkshop','piled wool, no open site');
 fin('house',-40,10,0,false);assert.equal(woolBuildWanted(g),'fibreWorkshop','one open site');
 fin('house',-40,20,0,false);fin('house',-40,30,0,false);assert.equal(woolBuildWanted(g),null,'three open sites');
});
test('WOOL4: switch off restores WOOL3 (a bigger stock is needed and no open site is allowed)',()=>{
 const{g,fin,pen}=fixture();sheep(g,pen);g.state.time=1000;setWool(g,8,6);
 WOOL4_RULES.shops=false;try{assert.notEqual(woolBuildWanted(g),'fibreWorkshop','below the WOOL3 stock');setWool(g,10,8);fin('house',-40,10,0,false);assert.equal(woolBuildWanted(g),null,'open site blocks');}finally{WOOL4_RULES.shops=true;}
});
test('WOOL4: wash and felt steps repeat per finished workshop; off gives one of each',()=>{
 const{g,fin}=fixture();fin('fibreWorkshop',24,30);g.rebuildWalk();setWool(g,12,12);Object.assign(g.tribe(0).items,{plantFibre:0});
 const n=(r)=>woolSteps(g).filter(s=>s.recipe===r).length;
 assert.equal(n('washWool'),2);assert.equal(n('feltWool'),2);
 WOOL4_RULES.parallel=false;try{assert.equal(n('washWool'),1);assert.equal(n('feltWool'),1);}finally{WOOL4_RULES.parallel=true;}
 setWool(g,4,0);assert.equal(n('washWool'),1,'only one batch of raw wool');
});
