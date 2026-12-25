import test from 'node:test';import assert from 'node:assert/strict';
import {craftOf,lessonsFor,LESSONS,PLAIN_CRAFT} from '../src/game/battleCraft.ts';
const a=(foot,bows=0,riders=0,guns=0)=>({foot,bows,riders,guns});
test('every answer is a sane number for any age, arms and temper',()=>{
 for(let age=0;age<=8;age++)for(const m of [a(0),a(8),a(40,10,6,4),a(200,80,60,40)])for(const t of [a(0),a(12,30),a(60,0,30),a(20,0,0,30)])for(const bold of [0,.5,1,NaN]){const c=craftOf(age,m,t,bold);for(const [k,v] of Object.entries(c))assert.ok(Number.isFinite(v)&&v>=0,`${age} ${k} ${v}`);assert.ok(c.wingShare+c.reserveShare<.8);}
 assert.deepEqual(Object.keys(craftOf(2,a(20),a(20),.5)).sort(),Object.keys(PLAIN_CRAFT).sort());
});
test('an age does not know what was learned later',()=>{for(let age=0;age<7;age++)for(const l of lessonsFor(age,a(60,30,20,20),a(40,5,2,0))){const q=LESSONS.find(q=>q.id===l.id);assert.ok(q.from<=age&&(q.until===undefined||age<q.until));}});
test('judgement follows the field',()=>{
 const stone=craftOf(0,a(20,8),a(20,8),.5),classic=craftOf(3,a(60,8,10),a(40,8,2),.5);assert.ok(stone.reserveShare<.02&&stone.lost>classic.lost,'a band goes home sooner and keeps nobody back');assert.ok(classic.reserveShare>.1&&classic.wingShare>stone.wingShare);assert.equal(craftOf(3,a(50),a(50),.5).reserveShare,0,'nobody idle in an even fight');
 const bowless=craftOf(2,a(40),a(20,20),.5),even=craftOf(2,a(40),a(40),.5);assert.ok(bowless.shoot<even.shoot&&bowless.wingShare<even.wingShare&&bowless.pin<=even.pin,'under their arrows nobody waits for a heavy wing');
 const longbows=craftOf(4,a(15,40),a(50,4),.5);assert.ok(longbows.shoot>craftOf(4,a(50,4),a(50,4),.5).shoot*1.8,'archers hold their ground');
 const horse=craftOf(4,a(50,6),a(20,4,30),.5);assert.ok(horse.wingShare<craftOf(4,a(50,6),a(50,4),.5).wingShare,'nobody goes wide before much horse');
 assert.ok(craftOf(6,a(10,0,0,50),a(60),.5).close<craftOf(3,a(60),a(60),.5).close,'rifles do not run at them');
 assert.ok(craftOf(3,a(40,10),a(40),1).shoot<craftOf(3,a(40,10),a(40),0).shoot);
});
