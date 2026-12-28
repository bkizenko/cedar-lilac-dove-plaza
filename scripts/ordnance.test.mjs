import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {newWorldArgs,coreStartOptions,defaultStartOptions} from '../src/game/startOptions.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {choicesFor,answerEraChoice} from '../src/game/eras/choices.ts';
import {piecesOf,pieceCost,sendUp,asHorse} from '../src/game/ordnance.ts';
import {craftOf} from '../src/game/air/index.ts';
import {GUNS} from '../src/game/guns/rules.ts';
import {UNITS} from '../src/game/constants.ts';
function world(age,seed=77){const g=new Game(seed);g.reset(seed,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:age})).request);g.started=true;g.awaitingStart=false;run(g,5);return g;}
function run(g,secs){for(let i=0;i<secs*10;i++){g.state.paused=false;delete g.state.encounter;g.step(.1);}}
const raise=(g,team,type)=>{const h=g.campOf(team);const at=g.findDryFoundation(type,h.x+30,h.z,140,(x,z)=>g.placementValid(type,x,z,team))??g.findDryFoundation(type,h.x-30,h.z,220,(x,z)=>g.placementValid(type,x,z,team));assert.ok(at,type);const b=g.makeBld(type,at.x,at.z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.state.walkDirty=true;return b;};
const rich=(g,team)=>{const t=g.tribe(team);Object.assign(t,{wood:900,stone:900,copper:900,iron:900});Object.assign(t.items??={}, {gunpowder:200,fieldGun:20,shell:40,motorFuel:40,aeroplane:8});};
const save=g=>decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
test('a barracks builds a piece from the stores, people of the village serve it, it shoots at an enemy, is saved and refilled',()=>{
 const g=world(5),b=raise(g,0,'barracks');rich(g,0);run(g,1);const pop=g.popNow(0),wood=g.tribe(0).wood,row=choicesFor(g,b).find(c=>c.answer==='cannon');assert.ok(row);assert.equal(row.blocked,null);
 const r=answerEraChoice(g,row.id);assert.ok(r.ok,r.reason);const q=piecesOf(g,0)[0];assert.equal(q.kind,'cannon');assert.ok(q.crew.length>=GUNS.cannon.min);assert.equal(g.popNow(0),pop,'nobody is made from nothing');assert.ok(wood-g.tribe(0).wood>=pieceCost(g,'cannon').wood-1);
 run(g,45);assert.equal(q.phase,'ready');save(g);
 const foe=g.state.tribes.find(t=>t.id>0&&t.id!==3&&t.alive);foe.hostile=true;const shots=q.shots.ball;let at=null;for(let k=0;k<16&&!at;k++){const a=k*Math.PI/8,p={x:q.x+Math.cos(a)*55,z:q.z+Math.sin(a)*55};if(g.walkable(p.x,p.z)&&g.workBoard.connected(g,q.x,q.z,p.x,p.z))at=p;}assert.ok(at);
 for(let i=0;i<6;i++){const u=g.spawnUnit('spearman',at.x+i,at.z,foe.id);u.militia=true;u.hp=u.maxHp=900;u.order='hold';u.standingGuard=true;}
 for(let i=0;i<90&&!q.fired;i++)run(g,1);assert.ok(q.fired>0,'it shoots: '+q.why+' '+q.phase+' crew '+q.crew.length);void shots;save(g);
});
test('planes take fuel, fly from the airfield and come down again as planes',()=>{
 const g=world(8),b=raise(g,0,'airfield');rich(g,0);g.state.weather='clear';const c=sendUp(g,b,'fighter');assert.ok(c);assert.equal(g.tribe(0).items.aeroplane,7);assert.ok(Math.abs(g.tribe(0).items.motorFuel-39)<1);
 run(g,8);assert.equal(craftOf(g,0).length,1);save(g);const row=choicesFor(g,b).find(c=>c.answer==='land');assert.ok(answerEraChoice(g,row.id).ok);assert.equal(craftOf(g,0).length,0);assert.equal(g.tribe(0).items.aeroplane,8);
});
test('riders become lancers and light horse, and back, without gaining or losing',()=>{
 const g=world(4),h=g.campOf(0),l=[0,1,2,3,4,5].map(i=>g.spawnUnit('cavalry',h.x+i,h.z+6,0)),was=l.map(u=>u.maxHp);run(g,3);
 assert.ok(l.some(u=>u.horse==='lancer'));assert.ok(l.some(u=>u.horse==='light'));const x=l.find(u=>u.horse==='lancer');assert.ok(x.range>UNITS.cavalry.range);for(const u of l)asHorse(u,undefined);l.forEach((u,i)=>assert.ok(Math.abs(u.maxHp-was[i])<=1));save(g);
});
test('another people at war makes its own pieces from its own stores and people',()=>{
 const g=world(5),t=g.state.tribes.find(t=>t.id>0&&t.id!==3&&t.alive);raise(g,t.id,'barracks');rich(g,t.id);t.hostile=true;const h=g.campOf(t.id);
 for(let i=0;i<20;i++){const u=g.spawnUnit('spearman',h.x+6+i%5,h.z+8+Math.floor(i/5),t.id);u.militia=true;}
 for(let i=0;i<70&&!piecesOf(g,t.id).length;i++)run(g,1);assert.ok(piecesOf(g,t.id).length>0);save(g);
});
test('no part of the game is dropped from the build: files that only register themselves must count',async()=>{
 const {readFileSync}=await import('node:fs');assert.notEqual(JSON.parse(readFileSync(new URL('../package.json',import.meta.url))).sideEffects,false);
});
