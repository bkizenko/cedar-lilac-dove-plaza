// A colony ship that is ready is told to the player once, not over and over; without a ship nothing is said.
import test from 'node:test';import assert from 'node:assert/strict';import {Game} from '../src/game/sim.ts';import {tellShip} from '../src/game/eras/solar/index.ts';import {settleIssue} from '../src/game/eras/solar/colony.ts';import {solarSystem} from '../src/game/eras/solar/system.ts';import {registerCurrent} from '../src/game/ages/serving.ts';
test('told once when it can leave',()=>{
 registerCurrent(()=>true);const g=new Game();g.reset(4204,3);g.enterIsland();g.state.ladderG=1;const c=g.campOf(0),t=g.tribe(0),said=[];g.banner=m=>said.push(m);assert.equal(tellShip(g),false);
 for(const [k,x] of [['spaceport',30],['powerStation',50]]){const b=g.makeBld(k,c.x+x,c.z,0);b.build=1;g.state.buildings.push(b);}t.age=10;t.food=9000;t.foodLots={provisions:9000};t.items={starship:1,steel:200,airTank:60,microchip:90,solarPanel:60,fuelRod:20,motorFuel:60,rocket:8,dynamo:6,steamEngine:6,copperWire:90,coal:300,food:0};
 for(let i=0;i<40;i++){const u=g.spawnUnit('worker',c.x+i%8,c.z+(i>>3),0);u.maturesAt=0;}
 const why=solarSystem(g.state.seed).map(w=>settleIssue(g,0,w.id));if(why.every(Boolean)){assert.equal(tellShip(g),false);assert.equal(said.length,0);assert.fail('fixture cannot launch: '+why[0]);}
 assert.equal(tellShip(g),true);assert.match(said[0],/spaceport/);assert.equal(tellShip(g),false);assert.equal(said.length,1);
});
