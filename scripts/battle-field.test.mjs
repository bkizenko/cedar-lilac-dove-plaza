import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {useScratchStores,isFieldPage} from '../src/game/fieldStore.ts';
import {applyTune,beginFight,buildField,deployArmies,enemyTeam,FIELD,fieldText,PLACES,plainField,plainTune,outOfIt,reinforce,resultOf,rosterOf,setEnemy,STANDS,stirred,tally} from '../src/game/battleField.ts';

const small=(place='field',n=8)=>{const s=plainField();s.place=place;for(const a of s.armies)a.groups=[{type:'spearman',count:n},{type:'archer',count:Math.ceil(n/2)}];return s;};
const run=(g,seconds)=>{for(let i=0;i<seconds*10&&!g.state.paused;i++)g.step(.1);};

test('the field page cannot reach the real village: every store is swapped for paper, and the page stays shut when that fails',()=>{
 const touched=[],real=name=>new Proxy({},{get:(_,k)=>{touched.push(name+'.'+String(k));return ()=>{throw Error('the real store was used');};},set:()=>{touched.push(name+' set');return true;}});
 const stores={localStorage:real('localStorage'),sessionStorage:real('sessionStorage'),indexedDB:real('indexedDB'),caches:real('caches')},w={};
 for(const k of Object.keys(stores))Object.defineProperty(w,k,{configurable:true,get:()=>stores[k]});
 assert.equal(useScratchStores(w),true);assert.equal(useScratchStores(w),true,'asking twice is harmless');
 w.localStorage.setItem('hearthwild-save','field');assert.equal(w.localStorage.getItem('hearthwild-save'),'field');assert.equal(w.localStorage.length,1);assert.equal(w.localStorage.key(0),'hearthwild-save');
 w.localStorage.removeItem('hearthwild-save');assert.equal(w.localStorage.getItem('hearthwild-save'),null);w.sessionStorage.setItem('x','1');
 assert.equal(w.indexedDB,undefined);assert.equal(w.caches,undefined);assert.deepEqual(touched,[]);
 assert.throws(()=>Object.defineProperty(w,'localStorage',{value:1}),'nobody can put the real one back');
 const stuck={};for(const k of Object.keys(stores))Object.defineProperty(stuck,k,{configurable:false,get:()=>stores[k]});
 assert.equal(useScratchStores(stuck),false,'a browser that will not swap them gets no field');
 assert.ok(isFieldPage('?sandbox=battle'));assert.ok(!isFieldPage('?quick=1'));assert.ok(!isFieldPage(''));
});
test('the swap comes before every other import of the page, the page is the game itself and checks it, and the engine it starts never saves',()=>{
 const app=readFileSync(new URL('../src/ui/GameApp.tsx',import.meta.url),'utf8'),open=readFileSync(new URL('../src/game/battleOpen.ts',import.meta.url),'utf8'),engine=readFileSync(new URL('../src/game/engine.ts',import.meta.url),'utf8');
 assert.match(app.split('\n')[0],/^import \{fieldStoreSafe\} from '@\/game\/fieldStore'/);
 const check=app.indexOf('if(field&&!fieldStoreSafe())throw');assert.ok(check>0&&check<app.indexOf('await hydrateSaveStorage()')&&check<app.indexOf('import("@/game/engine")'),'nothing is read before the check');
 assert.match(app,/sandbox==='battle'\)return <Campaign field\/>/,'the page is the game itself');assert.ok(app.indexOf('openField(engine)')<app.indexOf('engine.begin({ skipRestore })')&&/openField\(engine\);[^\n]*return;/.test(app),'no village is ever opened there');assert.match(open,/beginSandbox\(/);assert.match(engine,/allowed:\(\)=>!this\.disposed&&!this\.sandbox/);assert.match(engine,/if\(this\.titleOpen\|\|this\.sandbox\)return;/);
});
test('every place sets out two armies that can reach each other, his picked and ready, and nobody moves until he does',()=>{
 for(const [place] of PLACES){
  const set=small(place),g=buildField(set),r=rosterOf(g);
  assert.equal(r.mine.length,12);assert.equal(r.theirs.length,12);assert.ok(r.mine.every(u=>u.selected&&u.team===0));assert.ok(r.theirs.every(u=>u.team===enemyTeam(place)&&g.isFoe(0,u.team)));
  for(const u of place==='boat'?r.mine:[...r.mine,...r.theirs].filter(u=>!u.wallStand?.top))assert.ok(g.walkable(u.x,u.z),`${place}: ${u.type} stands at ${u.x},${u.z}`);
  if(!STANDS[place].walls&&STANDS[place].walls!==0)assert.ok(g.workBoard.connected(g,r.mine[0].x,r.mine[0].z,r.theirs[0].x,r.theirs[0].z),place+' has a way across');
  assert.equal(g.state.paused,false,'the field is live at once');if(enemyTeam(place)===FIELD.raiders)continue;const before=[...r.mine,...r.theirs].map(u=>[u.x,u.z]);run(g,3);assert.ok([...r.mine,...r.theirs].every((u,i)=>Math.hypot(u.x-before[i][0],u.z-before[i][1])<1.5),place+': both sides stand');assert.equal(stirred(g),false);
 }
});
test('they fight under the game\'s own orders, and nothing of village life happens',()=>{
 const set=small(),g=buildField(set),r=rosterOf(g);beginFight(g,set);const food=g.tribe(0).food;
 run(g,4);assert.ok(r.theirs.reduce((n,u)=>n+u.z,0)/12>STANDS.field.theirs.z+8,'the rival host comes on by itself');
 assert.ok(g.issueAssault()>0);run(g,170);
 const end=resultOf(g);assert.ok(end,'it ends: '+JSON.stringify([tally(g,r.mine),tally(g,r.theirs)]));
 for(const t of [end.mine,end.theirs])assert.equal(t.up+t.ran+t.fell,12,'everyone is counted once');
 assert.equal(g.tribe(0).food,food);assert.deepEqual([...r.mine,...r.theirs].filter(u=>u.hunger||u.job).map(u=>[u.team,u.hunger,u.job,u.workReason]),[]);
});
test('a village keeps its own clock: the field step is only for a field',()=>{
 const g=buildField(small());assert.equal(g.fieldOnly,true);
 assert.match(readFileSync(new URL('../src/game/sim.ts',import.meta.url),'utf8'),/fieldOnly = false/);
});
test('more people can join either side where he points, never past the limit',()=>{
 const set=small(),g=buildField(set),r=rosterOf(g);
 assert.equal(reinforce(g,set,0,'swordsman',6,{x:-90,z:95}),6);assert.equal(r.mine.length,18);beginFight(g,set);run(g,2);
 assert.equal(reinforce(g,set,1,'cavalry',4,{x:-100,z:10}),4);assert.ok(r.theirs.slice(-4).every(u=>u.order==='attackmove'),'the rival sends them straight in');
 assert.equal(reinforce(g,set,1,'spearman',5,{x:30,z:20}),0,'not in the river');
 assert.ok(reinforce(g,set,0,'spearman',500,{x:-95,z:100})<=FIELD.most-18);
});
test('a dial bends the numbers from the same start every time and back to the game exactly',()=>{
 const set=small(),g=buildField(set),r=rosterOf(g),was=[...r.mine,...r.theirs].map(u=>[u.speed,u.range,u.dmg,u.rof,u.maxHp]);
 const t={...plainTune(),walk:1.5,damage:2,health:.5,bowRange:1.5};applyTune(g,t);applyTune(g,t);
 assert.ok(Math.abs(r.mine[0].speed-was[0][0]*1.5)<1e-9);assert.ok(Math.abs(r.mine[0].dmg-was[0][2]*2)<1e-9);
 applyTune(g,plainTune());assert.deepEqual([...r.mine,...r.theirs].map(u=>[u.speed,u.range,u.dmg,u.rof,u.maxHp]),was);
 assert.match(fieldText({...set,tune:t}),/walk=1.5.*bowRange=1.5.*damage=2.*health=0.5|walk=1.5/);assert.match(fieldText(set),/numbers as in the game/);
});
test('200 a side stand in two lines of companies on dry land with their bows behind them',()=>{
 const set=plainField();for(const a of set.armies)a.groups=[{type:'spearman',count:140},{type:'archer',count:60}];
 const g=buildField(set),r=rosterOf(g),groups=g.state.formations.filter(f=>f.team===0);assert.equal(r.mine.length,200);assert.equal(groups.length,6);assert.ok(r.mine.every(u=>Math.max(Math.abs(u.x),Math.abs(u.z))<130),'none stands at the shore');
 for(const f of groups){assert.ok(f.memberIds.length<=48);const of=t=>r.mine.filter(u=>u.type===t&&f.memberIds.includes(u.id)),mid=l=>l.reduce((n,u)=>n+u.z,0)/l.length;assert.ok(mid(of('archer'))>mid(of('spearman'))+3,'bows behind (north is -z)');}
 const spots=r.mine.map(u=>[u.x,u.z]);let close=0;for(let i=0;i<spots.length;i++)for(let j=i+1;j<spots.length;j++)if(Math.hypot(spots[i][0]-spots[j][0],spots[i][1]-spots[j][1])<1)close++;assert.ok(close<4,'nobody stands in another: '+close);
 deployArmies(g,set);assert.equal(rosterOf(g).mine.length,200);
});

test('his first move is the signal: a step off the place or an attack begins it, picking and looking do not',()=>{
 const set=small(),g=buildField(set),r=rosterOf(g);g.clearSelect();g.selectEntity(r.mine[0],true);run(g,1);assert.equal(stirred(g),false);
 g.issueMove(-60,70);run(g,3);assert.equal(stirred(g),true);
 const h=buildField(set);assert.ok(h.issueAssault()>0);assert.equal(stirred(h),true);
});
test('the other side does what he sets, at any moment: stands still, holds its ground, attacks',()=>{
 const set=small(),g=buildField(set),r=rosterOf(g),mid=()=>r.theirs.reduce((n,u)=>n+u.z,0)/12,z=mid();
 setEnemy(g,set,'still');run(g,6);assert.ok(Math.abs(mid()-z)<1);setEnemy(g,set,'hold');run(g,6);assert.ok(Math.abs(mid()-z)<4);
 setEnemy(g,set,'attack');run(g,4);assert.ok(mid()>z+8);setEnemy(g,set,'still');const at=mid();run(g,4);assert.ok(Math.abs(mid()-at)<2,'and stops again');
});
test('it ends only when every fighter of one side is dead, taken or gone from the field; a runner who finds heart is still in it',()=>{
 const set=small(),g=buildField(set),r=rosterOf(g);beginFight(g,set);setEnemy(g,set,'still');
 for(const u of r.theirs.slice(1))u.hp=0;run(g,400);assert.equal(resultOf(g),null,'one man standing, and no clock');
 const last=r.theirs[0],run_=(x,z)=>{last.x=x;last.z=z;last.y=g.height(x,z);last.rout={since:g.state.time,feltAt:g.state.time,x,z,why:'x'};last.nerve=0;};
 run_(-75,40);run(g,1);assert.equal(resultOf(g),null,'running is not gone');delete last.rout;delete last.nerve;assert.equal(outOfIt(g,last),false,'he found heart');
 run_(-75,-139);run(g,1);assert.ok(outOfIt(g,last)&&!g.state.units.includes(last),'over the edge of the field he is gone');
 const end=resultOf(g);assert.equal(end.won,true);assert.deepEqual([end.theirs.up,end.theirs.ran,end.theirs.fell],[0,1,11]);
 deployArmies(g,set);assert.equal(resultOf(g),null);const r2=rosterOf(g);beginFight(g,set);for(const u of r2.mine)u.hp=0;assert.equal(resultOf(g).won,false);
});
