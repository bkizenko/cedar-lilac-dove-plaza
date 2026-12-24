// Looking ahead: the worth of a work is what the coming years are like with it, less what they are like without.
import test from 'node:test';import assert from 'node:assert/strict';
import {village,bothPeoples} from './one-auto-world.mjs';
import {foresee,imagine,learn,believe,shield,PLAIN_REGARD} from '../src/game/mind/foresight.ts';
import {foresightOf,byForesight,placeInPlan,whyNow,layingBy,regardOf} from '../src/game/mind/ahead.ts';
import {reviewMind} from '../src/game/mind/runtime.ts';
import {emptyMindState,sanitizeMindState} from '../src/game/mind/state.ts';
import {mindTemperament} from '../src/game/mind/core.ts';
const base={phase:0,left:1,season:450,mouths:16,hands:12,ready:8,raw:0,fires:12,wood:60,stone:20,log:3,rock:6,woodNear:1500,stoneNear:400,fuel:.4,plots:8,yield:5,grain:1,till:120,reap:20,room:20,wild:1.7,wildMost:20,beds:16,dressed:1,keep:60,rot:.05,open:.2,tools:.2,wear:.05,ring:0,arms:4,towers:0,raids:.05,band:4,harm:1,births:.1,skill:1,carry:.2,herd:0,dry:0,towns:1};
const wall=v=>({kind:'wall',size:1-v.ring,wood:300*(1-v.ring),stone:0,toil:900*(1-v.ring),begun:v.ring>0});
const field={kind:'field',size:4,wood:0,stone:0,toil:160},store={kind:'store',size:60,wood:60,stone:0,toil:60},home={kind:'home',size:5,wood:40,stone:0,toil:40},arms={kind:'arms',size:3,wood:8,stone:3,toil:70};
const worth=(v,w,all=[w])=>foresee(v,all).worth.find(x=>x.work===w).gain;
test('plenty of anything lowers its worth',()=>{
 const poor={...base,plots:3,wildMost:8,ready:4},rich={...poor,ready:70,keep:400,rot:.01};assert.ok(worth(poor,field)>worth(rich,field)+.5,`${worth(poor,field)} ${worth(rich,field)}`);
 assert.ok(worth({...base,ready:90,raw:40,open:.4},store)>worth({...base,ready:6},store));
});
test('hands with nothing to do are lent to works, hungry ones are not',()=>{
 const full={...base,ready:70,keep:400,rot:.01,beds:20},f=foresee(full,[home,arms,store]);assert.ok(f.idle.seasons[0].idle>.4);assert.ok(f.plan.length>0);
 const starving={...base,ready:0,plots:0,wild:.8,wildMost:12};const big={...home,wood:400,toil:4000};assert.ok(!foresee(starving,[big]).plan.length,'nobody builds a great house while the children starve');
});
test('a wall protects when it is closed, so the last sections win over anything new',()=>{
 assert.ok(shield(.9)<.12&&shield(1)===1);const v={...base,raids:.3,band:7,ready:20,beds:18};
 const early=worth({...v,ring:0},wall({ring:0})),late=worth({...v,ring:.8},wall({ring:.8}));assert.ok(late/.2>early*2,`the last fifth brings most for what it costs: ${early} ${late}`);
 const half={...v,ring:.8},w=wall(half),f=foresee(half,[w,{...arms},{...store}]);assert.equal(f.plan[0].work.kind,'wall');assert.equal(f.plan[0].for,'raid');
});
test('raids to come make arms and walls worth their price, peace does not',()=>{
 assert.ok(worth({...base,raids:.5,band:8},arms)>.5);assert.ok(worth({...base,raids:0},arms)<.02);assert.ok(worth({...base,raids:0},wall({ring:0}))<.02);
});
test('experience and character change the choice, not the facts',()=>{
 const v={...base,raids:.12,band:6,ready:30,keep:100},w=[home,arms,wall(v)];
 const bad=foresee(v,w,PLAIN_REGARD,{home:{gives:.3,takes:3}}).worth.find(x=>x.work.kind==='home').gain;assert.ok(bad<foresee(v,w).worth.find(x=>x.work.kind==='home').gain);
 const timid=foresee(v,w,{...PLAIN_REGARD,fear:2}).worth.find(x=>x.work.kind==='arms').gain;assert.ok(timid>foresee(v,w,{...PLAIN_REGARD,fear:.5}).worth.find(x=>x.work.kind==='arms').gain);
 let l=learn(undefined,{gives:.5,takes:2});assert.ok(l.gives<1&&l.takes>1);l=learn(l,{gives:2,takes:.5});assert.ok(l.gives>.8);assert.deepEqual(believe({},{}),{});
});
test('looking ahead makes no goods: the same village without works never does better for looking',()=>{const a=imagine(base,[]),b=imagine(base,[]);assert.deepEqual(a,b);assert.equal(base.ready,8);});
const thinking=(team,o)=>{const v=village(team,o);v.g.state.mind=emptyMindState();v.put('hearth',6,20);v.g.rebuildWalk();return v;};
bothPeoples(test,'a people looks ahead, orders its works and says why',team=>{
 const v=thinking(team,{people:12,food:3000,wood:20,stone:0}),{g}=v;reviewMind(g,team);const f=foresightOf(g,team);assert.ok(f,'it has looked');assert.ok(f.plan.length>0,JSON.stringify(f.worth.slice(0,5)));
 assert.match(f.line,/^We .+: .+/);assert.equal(placeInPlan(g,team,f.plan[0].work.kind),0);const lay=layingBy(g,team);assert.ok(lay&&lay.wood>0);
 const order=byForesight(g,team,['workshop','warehouse','hut']);assert.ok(order.includes('hut')||f.worth.find(w=>w.work.kind==='home').gain<=-.05);assert.ok(whyNow(g,team,'hut')===null||whyNow(g,team,'hut').startsWith('We '));
});
bothPeoples(test,'what was learned is saved with the people and read back',team=>{
 const v=thinking(team,{people:12,food:3000}),{g}=v;reviewMind(g,team);const m=g.state.mind.teams[String(team)];m.ahead.people.home={gives:.7,takes:1.4};const s=JSON.parse(JSON.stringify({mind:g.state.mind}));sanitizeMindState(s);
 assert.deepEqual(s.mind.teams[String(team)].ahead.people.home,{gives:.7,takes:1.4});assert.equal(s.mind.teams[String(team)].ahead.held?.kind,m.ahead.held?.kind);
 const broken={mind:{version:1,teams:{0:{agenda:[],reviewAt:0,ahead:{people:{home:{gives:'x'}},bets:[{kind:'nonsense'}],held:5}}}}};sanitizeMindState(broken);assert.deepEqual(broken.mind.teams['0'].ahead,{people:{},bets:[]});
});
test('peoples differ in what they fear and want',()=>{const v=thinking(1,{people:8});const a=regardOf(v.g,1,mindTemperament(1,1)),b=regardOf(v.g,1,{boldness:.8,caution:.2,industry:.2,curiosity:.8,pride:.8});assert.notDeepEqual(a,b);});
test('without a saved mind the older order of works holds',()=>{const v=village(1);assert.equal(foresightOf(v.g,1),null);assert.deepEqual(byForesight(v.g,1,['hut','warehouse']),['hut','warehouse']);});
import {witOf,witsOf,misjudge,roomForMore} from '../src/game/mind/ahead.ts';
import {generateRivalProfiles,overallOf} from '../src/game/rivalCompetence.ts';
import {rivalDifficulty,difficulty} from '../src/game/difficulty.ts';
test('peoples are a little better than middling, with fools and masters among them',()=>{
 const all=[];for(let s=0;s<600;s++)for(const p of Object.values(generateRivalProfiles(s,[1,2,4])))all.push(overallOf(p));all.sort((a,b)=>a-b);const mid=all[all.length>>1];
 assert.ok(mid>.52&&mid<.68,String(mid));assert.ok(all[Math.floor(all.length*.05)]<.33,'some are hopeless');assert.ok(all[Math.floor(all.length*.95)]>.78,'some are brilliant');
});
test('competence is judgement, never a faster hand',()=>{
 const v=thinking(1,{people:8}),{g}=v;g.state.rivalCompetence={version:1,profiles:{1:{economy:.95,growth:.95,military:.9,expansion:.9,diplomacy:.9}}};const good=rivalDifficulty(g,1),wise=witOf(g,1);
 g.state.rivalCompetence.profiles['1']={economy:.1,growth:.1,military:.1,expansion:.1,diplomacy:.1};const bad=rivalDifficulty(g,1);assert.equal(good.work,bad.work);assert.equal(good.growth,bad.growth);assert.equal(good.work,difficulty(g).rivalWork);
 assert.ok(wise>witOf(g,1)+.3);assert.ok(witsOf(.9).seasons>witsOf(.1).seasons+3);
 const off=(w,own={})=>{const m=misjudge(7,1,'r',w,{},own);return Object.values(m).reduce((n,l)=>n+Math.abs(Math.log(l.gives)),0);};assert.ok(off(.1)>off(.9)*4);assert.ok(off(.1,Object.fromEntries(['field','home','store','wall','arms','fire','tools','smoke'].map(k=>[k,{gives:1,takes:1,tries:5}])))<off(.1),'what was tried is judged better');
});
bothPeoples(test,'no strangers are welcomed into a hunger that can be seen coming',team=>{
 const v=thinking(team,{people:14,food:20}),{g}=v;g.state.time=600;assert.equal(roomForMore(g,team),true,'before it has looked');reviewMind(g,team);const f=foresightOf(g,team);assert.ok(f.idle.seasons.slice(0,5).some(s=>s.pain.hunger>.1),JSON.stringify(f.idle.seasons.map(s=>s.pain.hunger)));assert.equal(roomForMore(g,team),false);
});
