// S3: hearth capacity per hall. Births and arrivals go to the hall with room; at the ceiling growth stops there; with every hall full it stops.
import test from 'node:test';import assert from 'node:assert/strict';
import {hearthLedger,birthHall,rehome,crowdedLabel} from '../src/game/settlements/hearthCap.ts';
import {hearthCeiling,HEARTH_RULES} from '../src/game/settlements/capacity.ts';
import {Game} from '../src/game/sim.ts';
import {realmFixture} from './settlements-runtime-fixture.mjs';

const huts=(g,x,n)=>{for(let i=0;i<n;i++){const h=g.makeBld('hut',x+12+(i%4)*7,-20-Math.floor(i/4)*7,0);g.state.buildings.push(h);}};
const fill=(g,hall,x,n)=>{for(let i=0;i<n;i++){const u=g.spawnUnit('worker',x+(i%6)*2,14+Math.floor(i/6)*2,0);u.homeHall=hall.id;u.order='hold';}};

test('the ledger counts housing in each hall territory and caps it at the ceiling',()=>{
 const{g,cap,far}=realmFixture({capResidents:4,farResidents:8});
 const rows=hearthLedger(g);const c=rows.find(r=>r.hall===cap.id),f=rows.find(r=>r.hall===far.id);
 assert.equal(c.capital,true);assert.equal(c.housing,8+5,'hall plus the camp support');assert.equal(f.housing,8+5,'hall plus its hut');
 assert.equal(c.ceiling,HEARTH_RULES.baseCeiling);assert.equal(c.capacity,13);assert.equal(c.residents,4);assert.equal(f.residents,8);assert.equal(c.room,9);
 huts(g,-260,6);const c2=hearthLedger(g).find(r=>r.hall===cap.id);assert.equal(c2.housing,13+30);assert.equal(c2.capacity,HEARTH_RULES.baseCeiling,'housing beyond the ceiling does not count');
 assert.equal(hearthCeiling(3,2),HEARTH_RULES.baseCeiling+6+4);
});

test('births go to the hall with room; at the ceiling growth stops there, and with every hall crowded it stops altogether',()=>{
 const{g,cap,far}=realmFixture({capResidents:13,farResidents:4});
 const capRow=hearthLedger(g).find(r=>r.hall===cap.id);assert.equal(capRow.crowded,true);assert.equal(crowdedLabel(capRow),'Crowded: 13 of 13');
 assert.equal(birthHall(g,0)?.id,far.id,'the hall with room');
 // a real birth through sim.attemptBirth lands at the far hall
 const t=g.tribe(0);t.food=5000;t.foodLots={provisions:5000};huts(g,260,4);
 const before=g.state.units.length;const born=g.attemptBirth(t);
 if(born){const child=g.state.units[g.state.units.length-1];assert.equal(g.state.units.length,before+1);assert.equal(child.homeHall,far.id,'the child is housed where there is room');}
 fill(g,far,260,hearthLedger(g).find(r=>r.hall===far.id).room);
 assert.equal(birthHall(g,0),null,'every hall crowded');
 const n=g.state.units.length;assert.equal(g.attemptBirth(t),false);assert.equal(g.state.units.length,n,'no birth when every hall is full');
 assert.equal(birthHall(g,1),undefined,'rivals keep today\'s rule');
});

test('house people elsewhere moves their home to halls with room, and refuses when room is short',()=>{
 const{g,cap,far,capPeople}=realmFixture({capResidents:13,farResidents:4});
 const r=rehome(g,capPeople.slice(0,3).map(u=>u.id),cap.id);assert.equal(r.ok,true);assert.equal(r.moved.length,3);
 assert.ok(capPeople.slice(0,3).every(u=>u.homeHall===far.id));
 const big=rehome(g,capPeople.map(u=>u.id),cap.id);assert.equal(big.ok,false);assert.match(big.reason,/places free/);
});

test('inert without settlements: birthHall has no opinion',()=>{
 const g=new Game();g.reset(21,21,{});g.enterIsland();assert.equal(g.state.settlements,undefined);assert.equal(birthHall(g,0),undefined);
});

test('a worldgen-21 game with settlements runs the incentives hook without error and registers it',async()=>{
 const {registeredExtensions}=await import('../src/game/extensions.ts');
 const g=new Game();g.reset(21,21,{settlementsVersion:1});g.enterIsland();
 assert.ok(registeredExtensions().ticks.includes('settlements:incentives'));
 for(let i=0;i<300;i++)g.step(.1);
 assert.ok(g.state.settlements);
});
