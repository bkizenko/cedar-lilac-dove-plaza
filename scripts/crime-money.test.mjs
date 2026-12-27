import test from 'node:test';import assert from 'node:assert/strict';
import {town} from './helpers/future.mjs';
import {CRIME,commit,crimeRate,heldIn,inPrison,justice,lawOf,tickPrisons,watch} from '../src/game/eras/society/crime.ts';
import {EXCHANGE,crash,sharesOf,slumping} from '../src/game/eras/society/exchange.ts';
import {eraCards,eraChoice,eraMood,reviewEras} from '../src/game/eras/shared/core.ts';
import {societyRelation} from '../src/game/societyRelations.ts';import {ensureWays} from '../src/game/eras/shared/state.ts';
import {eraPace} from '../src/game/ages/serving.ts';import {gameSnapshot,validateGameSave,encodeGame,decodeGame} from '../src/game/persistence.ts';import {yearSecondsOf} from '../src/game/calendarPacing.ts';
const real=f=>{f.g.state.worldOptions={...f.g.state.worldOptions,flowFieldVersion:1};return f;};
const years=(g,team,n,each)=>{const s=yearSecondsOf(g.state)*n;for(let t=0;t<s;t+=20){g.state.time+=20;each?.();reviewEras(g,team,20);}};
const sure=v=>()=>v;
for(const team of[0,1])test(`people ${team}: hunger and few watchmen make thieves; soldiers and hard law make fewer`,()=>{
 const f=real(town(team,6,40)),{g,t}=f;t.food=0;t.foodLots={};const hungry=crimeRate(g,team);assert.equal(hungry.why,'hunger');for(const u of f.people.slice(0,6)){u.militia=true;u.type='spearman';}assert.ok(watch(g,team)>.5);assert.ok(crimeRate(g,team).year<hungry.year*.75);
 const mild=crimeRate(g,team).year;reviewEras(g,team,20);justice(g,team).law='body';assert.ok(crimeRate(g,team).year<mild);const small=real(town(team,1,8));assert.equal(crimeRate(small.g,team).year,0,'eight people know each other');
});
for(const team of[0,1])test(`people ${team}: a thief in prison stays there, does no work, and walks out when the time is up`,()=>{
 const f=real(town(team,6,30)),{g,hall}=f;const b=f.at('prison',hall.x+16,hall.z+16);b.build=1;b.hp=b.maxHp;ensureWays(g,team).justice={law:'prison',crimes:0,caught:0,recent:0,held:[]};const J=justice(g,team);J.law='prison';J.chosen=true;J.held=[];const by=f.people.find(u=>u.type==='worker');by.x=hall.x+2;by.z=hall.z+24; // the others stand still in a close block: he starts outside it
 assert.ok(commit(g,team,'theft',by,sure(0)).caught);assert.ok(inPrison(g,by));for(let i=0;i<600;i++){g.state.paused=false;g.step(.05);}assert.ok(Math.hypot(by.x-b.x,by.z-b.z)<12,'at the prison');assert.equal(by.workReason,'In prison');assert.ok(['hold','move'].includes(by.order));
 validateGameSave(gameSnapshot(g));const back=decodeGame(encodeGame(g));assert.equal(heldIn(back,team).length,1);
 g.state.time+=yearSecondsOf(g.state)*CRIME.years.theft+1;tickPrisons(g);assert.equal(heldIn(g,team).length,0);assert.equal(by.jobLock,false);
});
test('killers: blood money leaves a feud, the rope does not, and the prison burned down lets everybody out',()=>{
 const f=real(town(0,6,30)),{g,hall}=f;reviewEras(g,0,20);const J=justice(g,0);J.law='pay';J.chosen=true;const n=g.popNow(0);commit(g,0,'killing',f.people[2],sure(0));assert.equal(g.popNow(0),n-1);assert.ok(J.feud>0);assert.ok(eraMood(g,0).why.some(w=>/revenge/.test(w)));
 J.law='body';commit(g,0,'killing',f.people[3],sure(0));assert.ok(f.people[3].hp<=0);const b=f.at('prison',hall.x+16,hall.z+16);b.build=1;b.hp=b.maxHp;J.law='prison';commit(g,0,'theft',f.people[5],sure(0));assert.equal(heldIn(g,0).length,1);b.hp=0;tickPrisons(g);assert.equal(heldIn(g,0).length,0);
 const c=eraCards(g,hall).find(c=>c.title==='Law');assert.ok(c.choices.find(x=>x.id==='justice:prison').issue);assert.equal(eraChoice(g,0,hall.id,'justice:prison').accepted,false);assert.ok(eraChoice(g,0,hall.id,'justice:pay').accepted);assert.equal(lawOf(g,0),'pay');
});
test('booms end in crashes in the long run, fewer where the banks are watched; hard times pass',()=>{
 const count=tight=>{let n=0,boom=0;for(let s=0;s<6;s++){const f=real(town(0,7,40)),{g}=f;g.state.seed=1000+s;const b=f.at('exchange',f.hall.x+16,f.hall.z+16);b.build=1;b.hp=b.maxHp;reviewEras(g,0,20);const x=sharesOf(g,0);x.tight=tight;x.chosen=true;years(g,0,30,()=>{boom=Math.max(boom,x.hope);});n+=x.crashes??0;validateGameSave(gameSnapshot(g));}return{n,boom};};
 const open=count(false),tight=count(true);console.log(open,tight);assert.ok(open.n>=6&&open.n<=60,'crashes in 180 years: '+open.n);assert.ok(tight.n<open.n*.6);assert.ok(open.boom>EXCHANGE.high);
});
test('a crash empties purses, slows the shops, and reaches those who trade in the same shares',()=>{
 const f=real(town(0,7,40)),{g,t}=f;f.other(1,f.hall.x+200,f.hall.z,20,7);f.meet(0,1);for(const team of[0,1]){const h=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'),b=f.at('exchange',h.x+16,h.z+16,team);b.build=1;b.hp=b.maxHp;reviewEras(g,team,20);}
 g.state.societyRelations=[[0,1],[1,0]].map(([from,to])=>({from,to,known:true,trust:.3,grievance:0,hostile:false,peaceUntil:0,lastContactSeconds:g.state.time}));sharesOf(g,0).hope=1;sharesOf(g,1).hope=.9;t.items.coins=100;const pace=eraPace(g,0);crash(g,0);assert.ok(t.items.coins<100);assert.ok(slumping(g,0)&&slumping(g,1),'both fall');assert.ok(eraPace(g,0)<pace*.85);assert.ok(eraMood(g,0).calm<0);
 g.state.time=sharesOf(g,0).slumpUntil+1;assert.ok(!slumping(g,0));
});
