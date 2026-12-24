// FAM9: extra hearths wait while the reserve is urgent and a hearth has a free cook slot.
import test from'node:test';import assert from'node:assert/strict';import{Game}from'../src/game/sim.ts';
import{FULL_HEARTHWILD_FLAGS}from'../src/game/startOptions.ts';
import{FAM9_RULES}from'../src/game/foodSafeguards.ts';
import{holdExtraHearths}from'../src/game/cerealProcessing.ts';
import{foodDemand}from'../src/game/settlement.ts';
function world(flow=true){
 const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...(flow?FULL_HEARTHWILD_FLAGS:{})});g.enterIsland();g.setAutoWork(true);
 for(let i=0;i<30;i++){const u=g.spawnUnit('worker',-6+i%10,2+Math.floor(i/10),0);u.ageT=40000;}
 const home=g.campOf(0);const h=g.makeBld('hearth',home.x+8,home.z+8,0);h.build=1;g.state.buildings.push(h);
 return g;
}
const setReserve=(g,s)=>{g.tribe(0).food=foodDemand(g,0)*s;g.tribe(0).foodLots={};};
test('FAM9: urgent reserve with an idle finished hearth holds extra hearths; switch off or healthy reserve does not',()=>{
 const g=world();const hs=g.state.buildings.filter(b=>b.team===0&&b.type==='hearth'&&b.hp>0&&g.finished(b));
 assert.equal(hs.length,1);
 setReserve(g,100);
 assert.equal(holdExtraHearths(g,5,30),true);
 FAM9_RULES.holdHearthsWhenUrgent=false;try{assert.equal(holdExtraHearths(g,5,30),false,'disabled');}finally{FAM9_RULES.holdHearthsWhenUrgent=true;}
 assert.equal(holdExtraHearths(g,1,30),false,'below the floor still builds');
 setReserve(g,600);assert.equal(holdExtraHearths(g,5,30),false,'healthy reserve builds');
 setReserve(g,100);assert.equal(holdExtraHearths(g,5,30),true);
 // saturated: every finished hearth has its slot taken, so the extra hearth is laid
 g.state.production={version:1,projects:[],metrics:{}};for(let i=0;i<8;i++)g.state.production.projects.push({team:0,workplace:hs[0].id,phase:'working',actorId:1,recipe:'cookFish'});
 const sat=holdExtraHearths(g,5,30);g.state.production.projects=[];
 assert.equal(sat,false,'all hearths saturated builds');
 g.state.autoWorkEnabled=false;assert.equal(holdExtraHearths(g,5,30),false,'Auto off');
});
test('FAM9: legacy (non shared-routes) world never holds',()=>{const g=world(false);setReserve(g,100);assert.equal(holdExtraHearths(g,5,30),false);});
