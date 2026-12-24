import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {labourPriorities,SITE_LABOUR_RULES} from '../src/game/autoLabour.ts';
import {populate} from './population-fixture.mjs';

function world(t){
 const random=Math.random;t.after(()=>{Math.random=random;});
 const g=new Game();populate(g,100);
 const s=g.state;
 s.autoWorkEnabled=true;s.survivalVersion=1;
 s.worldOptions={...s.worldOptions,flowFieldVersion:1};
 s.units.length=22;s.buildings.length=1;s.forage=[];
 for(const u of s.units)Object.assign(u,{ageT:40000,jobLock:false,order:'idle',node:null});
 g.rebuildWalk();g.workBoard.reset();
 return {g,s,u:s.units[0],home:g.tribe(0),board:g.workBoard};
}

test('urgent labour skips population only below the site threshold without a fuel backlog',t=>{
 const {g,u,home}=world(t);
 Object.assign(home,{food:0,foodLots:{},wood:0,stone:0});
 let pops=0;
 const pop=g.popNow.bind(g);g.popNow=id=>{pops++;return pop(id);};
 const min=SITE_LABOUR_RULES.minReserve;
 const urgent=seconds=>labourPriorities(g,u,()=>seconds,false);
 assert.equal(urgent(min-1),null);
 assert.equal(pops,0);
 assert.deepEqual(labourPriorities(g,u,()=>0),{short:true,boost:null});
 assert.equal(pops,1);
 assert.deepEqual(urgent(min),labourPriorities(g,u,()=>min));
 Object.assign(home,{food:3000,foodLots:{fish:3000}});
 assert.ok(urgent(0).boost.wood>0);
 assert.deepEqual(urgent(0),labourPriorities(g,u,()=>0));
});

test('a board rebuild checks herd protection once per species and still checks each animal',t=>{
 const {g,s,u,home,board}=world(t);
 const pen=g.makeBld('pen',20,30,0);pen.build=1;pen.hp=pen.maxHp;
 s.buildings.push(pen);s.livestock=[];
 home.food=500;
 const animal=species=>({id:g.id(),species,x:25,z:50,y:4,hp:10,maxHp:10});
 let pops=0;
 const pop=g.popNow.bind(g);g.popNow=id=>{pops++;return pop(id);};
 const refresh=()=>{
  board.reset();pops=0;board.refresh(g);
  return board.tasks.get(0).map(task=>task.node);
 };
 const sheep=animal('sheep'),goat=animal('goat');
 s.wildlife=[sheep,goat];
 let list=refresh();
 assert.ok(!list.includes(sheep)&&!list.includes(goat));
 const one=pops;
 for(let i=0;i<30;i++)s.wildlife.push(animal('goat'),animal('sheep'));
 list=refresh();
 assert.equal(pops,one);
 assert.ok(!s.wildlife.some(c=>list.includes(c)));
 const dead=Object.assign(animal('sheep'),{hp:0,carcass:{meat:2,diedAt:s.time}});
 s.wildlife.push(dead);
 assert.ok(refresh().includes(dead));
 home.food=0;
 u.tamingWork={animal:goat.id};
 s.livestock=Array.from({length:8},()=>animal('sheep'));
 list=refresh();
 assert.ok(list.includes(sheep)&&list.includes(s.wildlife[2]));
 assert.ok(!list.includes(goat));
 delete u.tamingWork;
 dead.carcass.meat=0;
 list=refresh();
 assert.ok(list.includes(goat)&&!list.includes(dead));
});

test('a fresh danger check sees peace, war and deaths between assignments at the same time',t=>{
 const {g,s,u,home,board}=world(t);
 s.autoWorkEnabled=false;home.food=0;home.foodLots={};
 const berry={id:g.id(),kind:'forage',x:10,z:50,y:4,amount:80,maxAmt:80,scale:1,rich:1,regenT:0};
 s.forage=[berry];
 const rival=g.tribe(1);
 const a=g.spawnUnit('worker',30,50,1),b=g.spawnUnit('worker',12,50,1);
 assert.equal(a.team,b.team);
 const check=expected=>{
  Object.assign(u,{x:0,z:50,y:4,order:'idle',jobLock:true,job:'food',node:null,searchJob:undefined,workCheckAt:0});
  board.occupancy.clear(); // Release the previous assignment without advancing time.
  board.assign(g,u);
  assert.equal(u.node===berry,expected,u.workReason);
 };
 rival.hostile=true;check(false);
 rival.hostile=false;check(true);
 rival.hostile=true;check(false);
 b.hp=0;check(true);
 a.x=24;check(true);
 a.x=23.99;check(false);
});

test('a food scout keeps the destination while other scouts, deaths and birthdays change the limit',t=>{
 const {g,s,u,home,board}=world(t);
 s.units.length=7;
 Object.assign(home,{food:0,foodLots:{}});
 s.laborPolicy='food';
 const scout=(p,searchJob)=>Object.assign(p,{order:'explore',searchJob,tx:130,tz:45});
 scout(u,'food');scout(s.units[1],'hunt');scout(s.units[2],'food');
 // A nearby food task triggers the hazard scan but both slots are occupied.
 const berry={id:g.id(),kind:'forage',x:10,z:50,y:4,amount:80,maxAmt:80,scale:1,rich:1,regenT:0};
 s.forage=[berry];
 for(const p of s.units.slice(3,5))Object.assign(p,{node:berry,order:'gather'});
 Object.assign(u,{x:0,z:50,job:'food',jobLock:true});
 board.reset();
 const check=allowed=>{
  u.workCheckAt=0;
  board.assign(g,u);
  assert.equal(u.node,null);
  assert.equal(u.order,'explore');
  assert.deepEqual([u.tx,u.tz],[130,45]);
  assert.match(u.workReason,allowed?/Searching unknown ground/:/search party is finding more/);
 };
 check(true);
 s.units[6].maturesAt=s.time+1;check(false);
 s.units[6].maturesAt=s.time;check(true);
 s.units[5].hp=0;check(false);
 s.units[1].order='hold';check(true);
 scout(s.units[1],'hunt');check(false);
 // Freeing a real site still ends the search as soon as the next check is due.
 board.invalidateTasks();s.units[3].order='idle';u.workCheckAt=0;
 board.assign(g,u);
 assert.equal(u.node,berry);assert.equal(u.searchJob,undefined);
});

test('stone excludes the current scout, timber counts the current cutter and fallback prefers the shorter supply',t=>{
 const {g,s,home,u,board}=world(t);
 Object.assign(home,{food:6000,foodLots:{provisions:6000},wood:80,stone:60});
 s.laborPolicy='balanced';
 g.findExploreTarget=()=>({x:90,z:40});
 const other=s.units[1],third=s.units[2];
 const scout=(p,job)=>Object.assign(p,{order:'explore',searchJob:job,job,jobLock:true,workCheckAt:0,tx:65,tz:25});
 scout(other,'wood');scout(u,'wood');board.assign(g,u);
 assert.match(u.workReason,/Two cutters/);
 scout(other,'stone');scout(u,'stone');board.assign(g,u);
 assert.match(u.workReason,/Searching unknown ground for stone/);
 scout(third,'stone');scout(u,'stone');board.assign(g,u);
 assert.match(u.workReason,/Two miners/);
 const fallback=()=>{
  Object.assign(u,{order:'idle',searchJob:undefined,job:null,jobLock:false,workCheckAt:0});
  board.assign(g,u);return u.searchJob;
 };
 assert.equal(fallback(),'wood');
 other.order='idle';third.order='idle';
 home.wood=130;
 assert.equal(fallback(),'stone');
 home.wood=80;
 assert.equal(fallback(),'wood');
 scout(other,'wood');scout(third,'wood');
 assert.equal(fallback(),'stone');
 scout(s.units[3],'stone');scout(s.units[4],'stone');
 assert.equal(fallback(),undefined);
 other.hp=0;
 assert.equal(fallback(),'wood');
});
