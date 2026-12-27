import test from 'node:test';import assert from 'node:assert/strict';
import {PLANS,planFor,widestGap} from '../src/game/battlePlans.ts';
import {buildField,beginFight,rosterOf,plainTune} from '../src/game/battleField.ts';
import {planForced,planOf} from '../src/game/fieldCommand.ts';
const A=(foot=0,bows=0,riders=0,guns=0)=>({foot,bows,riders,guns}),F=(age,mine,theirs,x={})=>({age,mine,theirs,bodies:3,odds:1,bold:.5,luck:.3,...x});
test('a general takes a plan his age knows and his arms allow',()=>{
 assert.equal(planFor(F(0,A(40,10),A(40,10))),null);assert.equal(planFor(F(2,A(50,8),A(50,8))),'strongWing');{const taken=new Set(Array.from({length:40},(_,i)=>planFor(F(3,A(40,8,16),A(56,8,3),{luck:i/40}))));assert.ok(taken.has('givingMiddle')&&taken.size>1,'not always the same: '+[...taken]);}
 assert.equal(planFor(F(2,A(8,0,30),A(50,8,2))),'falseFlight');assert.equal(planFor(F(3,A(40,8),A(56,8,3)))==='givingMiddle',false,'no horse, no closing wings');
 for(const k of Object.keys(PLANS))for(const age of[0,1,2,3,5,6,9])for(let i=0;i<40;i++){const q=planFor(F(age,A(i,i%7,i%31),A(40-i,i%9,i%5),{odds:.4+i/20,luck:i/40,bodies:1+i%5}));if(q)assert.ok(age>=PLANS[q].from,k);}
});
test('the hole in a line is found between bodies, not past its ends',()=>{const l=[...Array.from({length:12},(_,i)=>i),...Array.from({length:12},(_,i)=>24+i)];assert.deepEqual(widestGap(l),{at:17.5,wide:13});assert.equal(widestGap([...Array.from({length:20},(_,i)=>i),60]),null);assert.equal(widestGap([1,2,3]),null);});
const G=[{type:'spearman',count:18},{type:'swordsman',count:14},{type:'archer',count:6},{type:'lightHorse',count:12}];
for(const way of Object.keys(PLANS))test(`${way}: taken up in a real fight, which is fought out`,()=>{
 const set={place:'field',age:6,bold:1,enemy:'attack',tune:plainTune(),armies:[{skill:2,groups:G},{skill:2,groups:G}]},g=buildField(set);let host='';planForced.set(g,h=>{host=h;return way;});beginFight(g,set);const r=rosterOf(g);g.clearSelect();for(const u of r.mine)g.selectEntity(u,true);g.issueAssault();
 let seen=false;for(let i=0;i<800;i++){g.step(.1);const p=host&&planOf(g,host);if(p?.way===way)seen=true;}
 assert.ok(seen,'taken up');assert.deepEqual(g.simulationErrors,[]);assert.ok([...r.mine,...r.theirs].filter(u=>u.hp<=0).length>4,'they fought');
});
