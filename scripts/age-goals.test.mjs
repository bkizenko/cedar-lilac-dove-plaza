// One goal at a time for every age, up to another star: only work really done closes it, and it is kept in the save.
import test from 'node:test';import assert from 'node:assert/strict';
import {town,saved} from './helpers/future.mjs';
import {AGE_GOALS,ensureQuestsState,reviewQuests,questsView,declineQuest,QUEST_RULES} from '../src/game/quests/index.ts';
import {PRODUCTION_RECIPES} from '../src/game/production.ts';import {BUILDINGS} from '../src/game/constants.ts';import {EVENT_VALUE} from '../src/game/glory.ts';
const goalOf=g=>g.state.quests.open.find(q=>q.kind==='ageGoal');
const ready=age=>{const f=town(0,age,12);ensureQuestsState(f.g.state);f.g.state.time=Math.max(f.g.state.time,QUEST_RULES.firstOfferSeconds+5);return f;};
const later=(g,s)=>{g.state.time+=s;return reviewQuests(g,true);};
test('every age has a goal, and each names work, a building and a reward that exist',()=>{
 for(let a=0;a<=10;a++)assert.ok(AGE_GOALS.some(x=>x.age===a),`age ${a}`);assert.equal(new Set(AGE_GOALS.map(x=>x.id)).size,AGE_GOALS.length);
 for(const x of AGE_GOALS){assert.ok(EVENT_VALUE[x.glory],x.title);assert.ok(x.text.length<=400&&x.title.length<=80);assert.ok(x.count||x.ways.length);
  for(const w of x.ways??[]){const[k,n]=w.split(':');if(k==='practice'){const r=PRODUCTION_RECIPES[n];assert.ok(r,n);assert.ok(!BUILDINGS[r.workplace]||BUILDINGS[r.workplace].age<=(x.away?10:x.age),`${n} can be done in age ${x.age}`);}else assert.ok(k==='built'&&BUILDINGS[n],w);}}
});
test('in each age one goal is open at a time; only the work closes it, then the next one comes',()=>{
 for(let age=0;age<=8;age++){const {g,t}=ready(age);t.productionPractice={};reviewQuests(g,true);const q=goalOf(g);assert.ok(q,`age ${age}`);assert.equal(g.state.quests.open.filter(x=>x.kind==='ageGoal').length,1);
  const a=AGE_GOALS.find(x=>x.id===q.target);assert.equal(a.age,age);const row=questsView(g).open.find(x=>x.id===q.id);assert.equal(row.where,null);assert.equal(row.progress,`0/${a.need}`);
  later(g,500);assert.equal(goalOf(g)?.id,q.id,'waiting closes nothing');
  t.productionPractice[a.ways[0].split(':')[1]]={batches:a.need,failedBatches:0};const r=later(g,5);assert.ok(r.closed.some(x=>x.id===q.id&&x.status==='done'),a.title);
  later(g,QUEST_RULES.goalGapSeconds+1);const n=goalOf(g);if(AGE_GOALS.some(x=>x.age===age&&x.id>a.id))assert.ok(n&&n.target>a.id);
 }
});
test('a goal turned down stays away, and goals are kept in the save',()=>{
 const {g}=ready(6);reviewQuests(g,true);const q=goalOf(g);assert.ok(saved(g).state.quests.open.some(x=>x.kind==='ageGoal'&&x.target===q.target));
 declineQuest(g,q.id);later(g,QUEST_RULES.goalGapSeconds+400);assert.notEqual(goalOf(g)?.target,q.target);
});
