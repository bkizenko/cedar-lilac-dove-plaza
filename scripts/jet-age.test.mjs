/** What flies after the propeller: jets with rockets that find other planes, a wing that is seen late, helicopters and drones that stand in the air. */
import test from 'node:test';import assert from 'node:assert/strict';
import {beginFight,buildField,plainField,rosterOf} from '../src/game/battleField.ts';import {AIRCRAFT,AIR_KINDS,airOrder,craftOf} from '../src/game/air/index.ts';
import {planeKinds} from '../src/game/ordnance.ts';import {planeBody,planePaint} from '../src/scene/vehicles.ts';import {gameSnapshot} from '../src/game/persistence.ts';
const field=(age,a,b,enemy='still')=>{const s=plainField();s.age=age;s.enemy=enemy;s.armies[0].groups=a;s.armies[1].groups=b;const g=buildField(s);return{g,s,r:rosterOf(g)};};
const run=(g,sec,each)=>{for(let i=0;i<sec*10;i++){g.state.paused=false;g.step(.1);if(each?.()===false)break;}assert.deepEqual(g.simulationErrors,[]);},men=(n,type='spearman')=>({type,count:n});
test('every age from the World Wars on has its planes, and none flies a wreck of a former one',()=>{
 for(const age of [7,8,9,10]){const l=planeKinds(age);assert.ok(l.length>=2);for(const k of l)assert.ok(AIRCRAFT[k].age<=age&&age<=AIRCRAFT[k].until,`${k} at ${age}`);}
 for(const k of AIR_KINDS){const n=planeBody[k]().getAttribute('position').count/3+planePaint[k]().getAttribute('position').count/3;assert.ok(n>300&&n<7000,`${k} ${n}`);const g=planeBody[k]();g.computeBoundingBox();for(const v of [g.boundingBox.min,g.boundingBox.max])assert.ok(Number.isFinite(v.x+v.y+v.z)&&Math.abs(v.z)<9,k);}
});
test('jets send rockets after each other from far off, and somebody comes down',{timeout:120000},()=>{
 const {g,s}=field(9,[men(8),{type:'jet',count:3}],[men(8),{type:'jet',count:3}],'hold');beginFight(g,s);let darts=0,wreck=0;run(g,120,()=>{darts=Math.max(darts,g.state.air.darts?.length??0);wreck=g.state.air.list.filter(c=>c.phase!=='up').length;return wreck<1;});assert.ok(darts>0,'a rocket flew');assert.ok(wreck>=1,'one came down');console.log('first down after',Math.round(g.state.time-300));
 const snap=gameSnapshot(g);assert.equal(snap.state?.air?.list.length??snap.air?.list.length,g.state.air.list.length);
});
test('a helicopter stops short of its mark, stands there and fires; it can kill a tank',{timeout:120000},()=>{
 const {g,s,r}=field(9,[men(8),{type:'helicopter',count:3}],[men(6),men(2,'tank')],'still');beginFight(g,s);const tanks=r.theirs.filter(u=>u.type==='tank'),c=craftOf(g,0);assert.equal(tanks.length,2);airOrder(g,c,{at:tanks[0]});let slow=0,near=99;run(g,60,()=>{for(const q of c)if(q.phase==='up'){const d=Math.hypot(q.x-tanks[0].x,q.z-tanks[0].z);if(d<45){near=Math.min(near,d);if(q.speed<7)slow++;}}return tanks[0].hp>0;});
 assert.ok(slow>30,`stood ${slow}`);assert.ok(near>12,`came to ${near|0} m`);assert.ok(tanks[0].hp<tanks[0].maxHp*.6,`tank ${tanks[0].hp|0} of ${tanks[0].maxHp}`);console.log('tank',tanks[0].hp|0,'of',tanks[0].maxHp);
});
test('drones go for soldiers by themselves; rifles bring them down',{timeout:120000},()=>{
 const {g,s,r}=field(10,[men(6),{type:'drone',count:6}],[men(30,'assaultRifle')],'hold');beginFight(g,s);for(const c of craftOf(g,0))c.free=true;const n=r.theirs.length;run(g,70);const hurt=r.theirs.filter(u=>u.hp<u.maxHp).length;assert.ok(hurt>=4,`${hurt} hurt`);console.log('hurt',hurt,'of',n,'drones left',craftOf(g,0).length);
});
test('the flying wing drops its bombs under more guns than the old bomber lives through',{timeout:180000},()=>{
 const left=k=>{let hp=0;for(let seed=0;seed<3;seed++){const {g,s,r}=field(k==='bomber'?8:9,[men(8),{type:k,count:3}],[men(12),{type:'airGun',count:3}],'hold');g.state.seed=40+seed;beginFight(g,s);const c=craftOf(g,0);airOrder(g,c,{at:r.theirs[3]});run(g,40);hp+=c.reduce((q,x)=>q+(x.phase==='up'?x.hp:0),0)/AIRCRAFT[k].hp/3;}return hp/3;};
 const old=left('bomber'),now=left('wingBomber');console.log('left of the bomber',old.toFixed(2),'of the wing',now.toFixed(2));assert.ok(now>old,`${now} against ${old}`);
});
