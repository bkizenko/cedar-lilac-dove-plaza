// Other worlds: a town that dies there does not end the people, its ground is unknown until walked over or seen by a satellite, and every town can be reached from the map.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {town} from './helpers/future.mjs';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {found,COLONY} from '../src/game/eras/solar/colony.ts';import {land,report,resume,takeReport,townsOf,worldRequest,worldSeed} from '../src/game/eras/solar/world.ts';
import {choicesFor,answerEraChoice} from '../src/game/eras/choices.ts';
const share=g=>g.vision.reduce((n,v)=>n+(v?1:0),0)/g.vision.length,go=(g,s)=>{for(let i=0;i<s*5;i++){g.state.paused=false;g.step(.2);}};
function there(mapped){const home=town(0,10,30),c=found(home.g,0,'mars',9,{...COLONY.load},3);c.air=60;if(mapped)home.g.state.future.mapped={mars:1};const g=new Game();g.reset(worldSeed(home.g.state.seed,'mars',c.id),21,worldRequest(home.g.state,'mars'));land(g,home.g.state,c,'old');return{home,c,g};}
test('a new world lies in the dark but for the landing ground; a satellite sent before shows all of it',()=>{
 const a=there(false),s=share(a.g);assert.ok(s>.01&&s<.15,'seen: '+s);const camp=a.g.campOf(0);assert.ok(a.g.exploredAt(camp.x+60,camp.z));const b=there(true);assert.equal(share(b.g),1);
 // sent later, it shows the rest at the next visit
 a.home.g.state.future.mapped={mars:5};resume(a.g,a.c,a.home.g.state);assert.equal(share(a.g),1);
});
test('the satellite is paid for at the spaceport, once, and kept in the save',()=>{
 const f=town(0,10,40),{g,t}=f;f.power(4);const port=f.add('spaceport');Object.assign(t.items,{rocket:2,motorFuel:20,microchip:6});go(g,3);const c=choicesFor(g,port).find(c=>/:map-/.test(c.id));assert.ok(c);assert.equal(c.blocked,null);assert.ok(answerEraChoice(g,c.id).ok);assert.equal(t.items.rocket,1);assert.equal(t.items.microchip,4);const world=c.id.split('map-')[1];
 assert.ok(!choicesFor(g,port).some(q=>q.id===c.id));const h=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.ok(h.state.future.mapped[world]>=0);
});
test('everybody on Mars dies: the game goes on, home learns of it, and lives',()=>{
 const {home,c,g}=there(false);for(const u of g.state.units)if(u.team===0)u.hp=0;go(g,3);assert.equal(g.popNow(0),0);g.checkVictory();assert.ok(!g.state.ended,'not the end');assert.ok(g.state.away.lost!==undefined);
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.ok(!back.state.ended);assert.ok(back.state.away.lost!==undefined);const r=report(g);assert.equal(r.people,0);assert.ok(takeReport(home.g.state,r,'map'));go(home.g,3);home.g.checkVictory();assert.ok(!home.g.state.ended);assert.ok(home.g.popNow(0)>10);assert.deepEqual(townsOf(home.g.state),[],'and nobody can go to a dead town');void c;
});
test('home dies while a town lives out there: that is not the end either; without one it is',()=>{
 const f=town(0,10,12),{g}=f,c=found(g,0,'mars',9,{...COLONY.load},3);assert.equal(townsOf(g.state)[0].id,c.id);for(const u of g.state.units)if(u.team===0)u.hp=0;g.checkVictory();assert.ok(!g.state.ended);c.people=0;g.checkVictory();assert.equal(g.state.ended,'lose');
});
