import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {seeded,world,rivals,run,extraHall} from './civs-fixture.mjs';
import {newAbroad,seasonAbroad,repairAbroad} from '../src/game/civs/abroad.ts';
import {peoplesRoom,roomFor} from '../src/game/civs/room.ts';
import {landArrival} from '../src/game/civs/landing.ts';
import {lastLeave,heirsTakeName} from '../src/game/civs/runtime.ts';
import {rumourReport} from '../src/game/civs/rumours.ts';
import {rulerOf} from '../src/game/rulersRuntime.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {ensureDecisions} from '../src/game/societyRuntime.ts';

test('people leave the lands abroad for a cause, they are gone from there, and in fifteen years several parties come but never on a beat',()=>{
 let parties=0,without=0;const why=new Set(),gaps=new Set();
 for(let seed=1;seed<=40;seed++){const A=newAbroad(seed);let last=0,n=0;for(let s=1;s<=60;s++){const before=Object.fromEntries(A.lands.map(c=>[c.side,c.people])),l=seasonAbroad(A,seed,.5,true,true);if(!l)continue;n++;why.add(l.why);gaps.add(s-last);last=s;assert.ok(l.people>=9&&l.people<=34);
   assert.ok(A.lands.find(c=>c.side===l.side).people<before[l.side],'the country they left is smaller');}parties+=n;if(!n)without++;}
 assert.ok(parties/40>=2.5&&parties/40<=9,'per fifteen years: '+parties/40);assert.ok(without<=4,'worlds that saw nobody: '+without);assert.ok(why.size>=3&&gaps.size>8,[...why].join());
 const a=newAbroad(9),b=newAbroad(9);for(let s=0;s<40;s++){assert.deepEqual(seasonAbroad(a,9,.4,true,false),seasonAbroad(b,9,.4,true,false));}assert.deepEqual(repairAbroad(JSON.parse(JSON.stringify(a))),a);assert.equal(repairAbroad({v:1,season:'x'}),undefined);
 const shut=newAbroad(3);for(let s=0;s<80;s++)assert.equal(seasonAbroad(shut,3,1,false,true),null,'no room, nobody comes');
});
test('a bigger map holds more peoples',()=>{const at=size=>peoplesRoom({worldOptions:{size},tribes:[]});assert.equal(at(1040),7);assert.ok(at(1560)>at(1040)&&at(2080)>at(1560)&&at(4160)<=20);});
test('those who land have a cause that is told, land, a name, a tongue, a look and a ruler; the save keeps it',()=>{seeded(71,()=>{
 const g=world(6),s=g.state,rumour={id:s.civs.nextId++,at:s.time,side:'n',kind:'landSeekers',lands:s.time,people:16,why:'hunger'};
 assert.match(rumourReport(rumour).text,/harvests failed/);assert.ok(roomFor(s)>0);
 const r=landArrival(g,rumour,undefined,16);assert.ok(r,'landed');assert.ok(r.people.length>=14);const t=g.tribe(r.team);
 assert.ok(t.name&&s.skins.slots[String(r.team)]&&s.languages.byTeam[String(r.team)]!==undefined&&rulerOf(g,r.team)?.ruler?.name);
 assert.ok(s.buildings.filter(b=>b.team===r.team&&b.type==='hut').length>=2,'roofs for them');
 assert.doesNotThrow(()=>decodeGame(JSON.parse(JSON.stringify(encodeGame(g)))));
});});
test('the last of a starving people walk to a neighbour who has room, and an heir takes up the name of the fallen',()=>{seeded(72,()=>{
 const g=world(6),s=g.state,[a,b]=rivals(g).filter(id=>g.tribe(id).alive);assert.ok(a!==undefined&&b!==undefined);if(!s.buildings.some(x=>x.team===b&&x.type==='townhall'&&x.hp>0))assert.ok(extraHall(g,b,20));
 let left=0;for(const u of s.units)if(u.team===a&&u.hp>0&&u.type!=='leader'&&++left>4)u.hp=0;run(g,1);
 const t=g.tribe(a);t.food=0;t.foodLots={};for(const id of [0,b]){g.tribe(id).food=9000;g.tribe(id).foodLots={provisions:9000};}
 const walls=s.buildings.length;const n=lastLeave(g,a);if(n){assert.ok(n<=4);for(const u of s.units.filter(u=>u.team===a&&u.hp>0&&u.type!=='leader'))assert.ok(u.scout||u.expedition||u.trade||/^Fetching our goods/.test(u.workReason),`only those out on a task may follow later: ${u.workReason}`);assert.equal(s.buildings.length,walls,'the village is left standing');}
 else assert.ok(![0,b].some(id=>{const h=s.buildings.find(x=>x.team===id&&x.type==='townhall'&&x.hp>0),c=g.campOf(a);return h&&g.finished(h)&&!g.isFoe(a,id)&&g.popNow(id)<g.popCap(id)&&g.workBoard.connected(g,c.x,c.z,h.x,h.z);}),'nobody could take them');
 const was=t.name;ensureDecisions(g).breakaways.push({hall:1,parent:a,since:0,stage:'breakaway',pressure:1,distance:100,reasons:[],newTeam:b,resolution:'recognised'});t.alive=false;
 while(g.popNow(b)<8){const c=g.campOf(b);g.spawnUnit('worker',c.x+3,c.z+3,b);}
 assert.equal(heirsTakeName(g,a),b);assert.equal(g.tribe(b).name,was);assert.equal(t.name,'Old '+was);
});});
// For a day nobody ever arrived in a new game: a newer building rule asked newcomers to have explored the shore before they landed, and the test world of this file did not have that rule.
test('in a world as the new game page starts it, people from abroad find a shore, quickly, and build on cleared ground',()=>{seeded(73,()=>{
 const g=new Game();g.reset(2000,21,{...newWorldArgs(coreStartOptions(defaultStartOptions())).request});g.enterIsland();const s=g.state,t0=performance.now();
 const r=landArrival(g,{id:900,at:0,lands:0,side:'n',kind:'landSeekers',people:16},undefined,16);assert.ok(r,'landed');assert.ok(performance.now()-t0<6000,`took ${performance.now()-t0} ms`);
 const own=s.buildings.filter(b=>b.team===r.team);assert.ok(own.length>=4);
 for(const b of own)assert.equal(s.trees.some(n=>n.amount>0&&Math.abs(n.x-b.x)<b.w/2&&Math.abs(n.z-b.z)<b.d/2),false,`a tree stands in the ${b.type}`);
});});
