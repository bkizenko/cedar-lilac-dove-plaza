import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {raiderOccupationAI,tickRaiderOccupations,raiderGarrison} from '../src/game/raiderOccupation.ts';
import {tickOccupation,secureVillage,integrateOccupiedVillage} from '../src/game/conflictIntent.ts';
import {gameSnapshot,validateGameSave,encodeGame,decodeGame} from '../src/game/persistence.ts';

function fixture(){
 const g=new Game();g.reset(42,10,{size:1040,layout:'continents'});g.enterIsland();g.world.heights.fill(4);g.world.rivers=[];g.world.waterBodies=[];g.world.waterHeights=undefined;
 g.state.units=[];g.state.buildings=[];g.state.conflict='balanced';g.state.contacts=[1,2,3];
 const hall=g.makeBld('townhall',20,20,0),hut=g.makeBld('hut',32,20,0),other=g.makeBld('townhall',120,20,0);
 g.state.buildings=[hall,hut,other];for(const b of g.state.buildings)b.build=1;
 const resident=g.spawnUnit('worker',25,22,0),guards=Array.from({length:4},(_,i)=>g.spawnUnit('spearman',10+i,22,3));
 for(const u of guards){u.conflictIntent='occupy';u.frontierArrival={origin:{x:-200,z:20},landing:{x:-100,z:20},sea:false,phase:'raid',clan:3};u.seaRaid={x:-100,z:20,goalX:20,goalZ:20,phase:'raid',thinkAt:0,departAt:500};}
 g.rebuildWalk();g.state.occupations=[];g.state.time=100;g.state.communities=[{hall:hall.id,team:0,name:'East village',founded:0,emptySince:null,status:'growing'}];
 g.tribe(3).alive=true;g.tribe(0).alive=true;
 return {g,hall,hut,other,resident,guards};
}
test('conquest band must hold unopposed, then local assets transfer without global stock or civilian annexation',()=>{
 const {g,hall,hut,other,resident,guards}=fixture();
 assert.equal(raiderOccupationAI(g,guards[0],0),true);
 const c=g.state.occupations[0];assert.ok(c);
 const defender=g.spawnUnit('spearman',22,23,0);
 tickOccupation(g,30);assert.notEqual(c.phase,'held');assert.equal(hall.team,0);
 defender.hp=0;
 // the player's people do not give up the hall while one of them can stand there
 tickOccupation(g,30);assert.equal(hall.team,0);assert.notEqual(c.phase,'integrated');resident.x+=90;
 tickOccupation(g,29);assert.equal(hall.team,0);
 tickOccupation(g,1);tickRaiderOccupations(g);
 const result=g.state.occupations.find(o=>o.id===c.id);
 assert.equal(result.phase,'integrated',result.blockedReason);
 assert.equal(g.state.buildings.find(b=>b.id===hall.id).team,3);
 assert.equal(g.state.buildings.find(b=>b.id===hut.id).team,3);
 assert.equal(g.state.buildings.find(b=>b.id===other.id).team,0);
 assert.equal(g.state.units.find(u=>u.id===resident.id).team,0);
 assert.ok(raiderGarrison(g,g.state.units.find(u=>u.id===guards[0].id)));
 validateGameSave(gameSnapshot(g));
 assert.equal(g.state.communities[0].team,3);
 // The player can retake the same physical buildings with an ordinary secure-village order.
 for(const u of g.state.units.filter(u=>u.team===3))u.hp=0;
 const liberator=g.spawnUnit('spearman',11,21,0);liberator.selected=true;g.vision.fill(2);
 const secured=secureVillage(g,hall.id);assert.equal(secured.accepted,true,secured.reason);
 tickOccupation(g,30);
 const recovered=integrateOccupiedVillage(g,secured.occupationId);assert.equal(recovered.accepted,true,recovered.reason);
 assert.equal(g.state.buildings.find(b=>b.id===hall.id).team,0);
 assert.equal(g.state.communities[0].team,0);
 validateGameSave(gameSnapshot(g));
});
test('fewer than three living raiders withdraw and cannot annex',()=>{
 const {g,hall,guards}=fixture();raiderOccupationAI(g,guards[0],0);
 guards[0].hp=0;guards[1].hp=0;
 tickOccupation(g,30);tickRaiderOccupations(g);
 assert.equal(g.state.occupations[0].phase,'withdrawn');assert.equal(hall.team,0);
});
