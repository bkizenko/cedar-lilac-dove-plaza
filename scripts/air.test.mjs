import test from 'node:test';import assert from 'node:assert/strict';
import {beginFight,buildField,plainField,rosterOf,kindsAt,armySize,reinforce} from '../src/game/battleField.ts';
import {AIR_KINDS,AIRCRAFT,airOrder,craftOf,hurtCraft,pickedCraft,spotted} from '../src/game/air/index.ts';
import {gameSnapshot} from '../src/game/persistence.ts';
const field=(age,a,b,enemy='still')=>{const s=plainField();s.age=age;s.enemy=enemy;s.armies[0].groups=a;s.armies[1].groups=b;const g=buildField(s);return{g,s,r:rosterOf(g)};};
const run=(g,sec,each)=>{for(let i=0;i<sec*10;i++){g.state.paused=false;g.step(.1);if(each?.()===false)break;}assert.deepEqual(g.simulationErrors,[]);};
const men=(n,type='spearman')=>({type,count:n});
test('each craft can be picked in its age and takes no room among the men',()=>{
 for(const k of AIR_KINDS){const d=AIRCRAFT[k];assert.ok(kindsAt(d.age).includes(k)&&!kindsAt(d.age-1).includes(k),k);}assert.equal(armySize({skill:2,groups:[men(20),{type:'biplane',count:3}]}),20);
});
test('a bomber told to go there flies there, bombs those who stand there, and goes home for more',{timeout:120000},()=>{
 const {g,s,r}=field(7,[men(10),{type:'biplaneBomber',count:2}],[men(40)]);beginFight(g,s);const c=craftOf(g,0);assert.equal(c.length,2);const at=r.theirs[20];airOrder(g,c,{at});let least=9,home=false;run(g,70,()=>{least=Math.min(least,...c.map(x=>x.bombs));home||=c.some(x=>x.homeward);});
 assert.ok(least===0&&home,`bombs ${least}`);const hurt=r.theirs.filter(u=>u.hp<u.maxHp).length;assert.ok(hurt>=4,`${hurt} hurt`);console.log('bombed',hurt,'down',r.theirs.filter(u=>u.hp<=u.maxHp*.2).length);
});
test('a fighter strafes low and climbs away; troops with rifles shoot back',{timeout:120000},()=>{
 const {g,s,r}=field(8,[men(8),{type:'fighter',count:2}],[men(20),men(20,'boltRifle'),men(3,'machineGun')]);beginFight(g,s);const c=craftOf(g,0);airOrder(g,c,{at:r.theirs[5]});let low=99,high=0,hit=0;run(g,45,()=>{for(const x of c){low=Math.min(low,x.y-g.height(x.x,x.z));high=Math.max(high,x.y-g.height(x.x,x.z));if(x.hp<AIRCRAFT.fighter.hp)hit=1;}});
 const hurt=r.theirs.filter(u=>u.hp<u.maxHp).length;assert.ok(low<12&&high>20,`${low} ${high}`);assert.ok(hurt>=4&&hit,`${hurt} hurt, craft hit ${hit}`);console.log('strafed',hurt,'craft',c.map(x=>x.phase+Math.round(x.hp)).join());
});
test('fighters fight each other until somebody comes down and lies there',{timeout:120000},()=>{
 const {g,s}=field(7,[men(8),{type:'biplane',count:3}],[men(8),{type:'biplane',count:3}],'hold');beginFight(g,s);let wreck=0;run(g,120,()=>{wreck=Math.max(wreck,g.state.air.list.filter(c=>c.phase==='wreck').length);return wreck<1;});assert.ok(wreck>=1,'one came down');console.log('first down after',Math.round(g.state.time-300));
});
test('the anti-aircraft gun brings bombers down, a balloon helps the guns until it burns',{timeout:120000},()=>{
 const {g,s,r}=field(7,[men(8),{type:'biplaneBomber',count:3},{type:'balloon',count:1}],[men(12),{type:'airGun',count:3}],'hold');beginFight(g,s);const b=craftOf(g,0).find(c=>c.kind==='balloon'),x=craftOf(g,0).filter(c=>c.kind!=='balloon');assert.ok(spotted(g,0,r.theirs[0]));airOrder(g,x,{at:r.theirs[3]});run(g,60);assert.ok(x.some(c=>c.hp<AIRCRAFT.biplaneBomber.hp),'hit');console.log('bombers',x.map(c=>c.phase+Math.round(c.hp)).join(),'balloon',b.phase);
 if(b.phase==='up')hurtCraft(g,b,999);assert.ok(!spotted(g,0,r.theirs[0]));
});
test('picked by hand, let go with the rest; more can be called in; a save keeps them',()=>{
 const {g,s}=field(8,[men(8),{type:'fighter',count:1}],[men(8)]);const c=craftOf(g,0)[0];c.picked=true;assert.equal(pickedCraft(g).length,1);g.clearSelect();assert.equal(pickedCraft(g).length,0);assert.equal(reinforce(g,s,1,'bomber',2,{x:-75,z:8}),2);
 const snap=gameSnapshot(g);assert.equal(snap.state?.air?.list.length??snap.air?.list.length,3);
});
