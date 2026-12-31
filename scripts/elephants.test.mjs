// An elephant treads people down at a walk, whoever leads it; its rider looks out over the tower, not out of its ribs; nobody walks through one.
import test from 'node:test';import assert from 'node:assert/strict';import {Game} from '../src/game/sim.ts';import {TRAMPLE,TREAD,trample} from '../src/game/charge.ts';import {asHorse} from '../src/game/ordnance.ts';import {seatUp} from '../src/game/horseKinds.ts';import {towerOf} from '../src/scene/haul/models.ts';import {EYE} from '../src/game/fighterHands.ts';import {stride} from '../src/game/walkMove.ts';
const field=()=>{const g=new Game();g.reset(77,3);g.enterIsland();const c=g.campOf(0);g.isFoe=(a,b)=>a!==b;const at={x:c.x+20,z:c.z};g.canStep=()=>true;g.state.units=g.state.units.filter(u=>Math.hypot(u.x-at.x,u.z-at.z)>30);return{g,at};};
const rider=(g,x,z,k)=>{const u=g.spawnUnit('cavalry',x,z,0);if(k)asHorse(u,k);u.facing=0;return u;};
const rank=(g,at,n=5)=>Array.from({length:n},(_,i)=>{const o=g.spawnUnit('spearman',at.x-1.6+i*.8,at.z+2,1);o.order='move';o.facing=0;o.hp=o.maxHp=400;return o;});
const mark=(g)=>g.grid?.rebuild?.();
test('at a walk an elephant strikes the whole rank before it, a horse nobody',()=>{
 for(const [k,least] of [['elephant',4],['lancer',0]]){const {g,at}=field(),u=rider(g,at.x,at.z,k),men=rank(g,at);mark(g);g.step(.02);u.x=at.x;u.z=at.z;men.forEach((o,i)=>{o.x=at.x-1.6+i*.8;o.z=at.z+2;o.hp=400;});const n=trample(g,u,0,2.5);assert.ok(least?n>=least:n===0,k+' '+n);if(least)if(least)assert.ok(men.filter(o=>o.hp<=300).length>=least);}
 assert.ok(TREAD.pace<2&&TRAMPLE.pace>5);
});
test('the eye of the rider is above the parapet and over the tower floor',()=>{
 const t=towerOf('elephant'),s=seatUp({type:'cavalry',horse:'elephant'});assert.ok(Math.abs(s.up-t.y)<.1);assert.ok(Math.abs(s.ahead-t.z)<.05);assert.ok(s.up+EYE.stand>t.y+1.25,'over the tower wall');assert.equal(seatUp({type:'worker'}).up,0);
});
test('a rider does not pass through an elephant, his own side or not, and foot soldiers do not stop one',()=>{
 const {g,at}=field(),e=rider(g,at.x,at.z+6,'elephant'),u=rider(g,at.x,at.z);g.step(.02);e.x=at.x;e.z=at.z+6;u.x=at.x;u.z=at.z;let near=9;for(let i=0;i<60;i++){stride(g,u,0,.25,0,[]);near=Math.min(near,Math.hypot(u.x-e.x,u.z-e.z));}assert.ok(near>=1.9,'came to '+near);
 const b=field(),big=rider(b.g,b.at.x,b.at.z,'elephant');rank(b.g,b.at);b.g.step(.02);big.x=b.at.x;big.z=b.at.z;let gone=0;for(let i=0;i<20;i++)gone+=stride(b.g,big,0,.25,0,[]);assert.ok(gone>4.5&&big.z-b.at.z>4.5,'went '+gone);
});
test('in battle it goes through the ranks and out behind, and most of a company falls or runs',{timeout:200000},async()=>{
 const {buildField,plainField,setEnemy,rosterOf}=await import('../src/game/battleField.ts');const army=o=>({skill:2,groups:Object.entries(o).map(([type,count])=>({type,count}))});
 const set={...plainField(),age:2,armies:[army({elephant:4}),army({swordsman:40})],enemy:'attack'},g=buildField(set);g.fieldPlace='field2';setEnemy(g,set);const r=rosterOf(g);for(const u of g.state.units)u.selected=r.mine.includes(u);g.issueMove(r.theirs[0].x,r.theirs[0].z,true);
 let through=0;for(let i=0;i<1100;i++){g.state.paused=false;g.step(.05);if(r.mine.some(u=>u.workReason==='Trampling through them'))through++;}assert.deepEqual(g.simulationErrors,[]);assert.ok(through>100,'through '+through);
 const out=r.theirs.filter(u=>u.hp<=0||u.rout).length;assert.ok(out>=14,'out of the fight '+out);
});
