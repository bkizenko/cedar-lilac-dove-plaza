// The Atomic Age played from both sides: a reactor and its cooling, waste, a weapon that can be answered, a screen that lies, a line to ask on, and wars fought by others.
import test from 'node:test';import assert from 'node:assert/strict';
import {town,run,work,saved} from './helpers/future.mjs';
import {gridOf} from '../src/game/ladder/power.ts';
import {serviceLine} from '../src/game/ages/runtime.ts';
import {FUTURE_NEEDS} from '../src/game/eras/work.ts';
import {cooling,proxiesAgainst,crateFor,ATOMIC} from '../src/game/eras/atomic/index.ts';
import {launch,launchIssue,canStrike,feared,warn,answerAlarm,ghostChance,ROCKETS} from '../src/game/eras/atomic/rockets.ts';
import {poisoned} from '../src/game/eras/strikes.ts';
import {inAir} from '../src/game/eras/flights.ts';
import {futureState,put} from '../src/game/eras/future.ts';
import {choicesFor,answerEraChoice} from '../src/game/eras/choices.ts';
import {invasionModifiers} from '../src/game/invasionModifiers.ts';
import {declareSocietyHostility,societyRelation,nudgeSocietyRelation} from '../src/game/societyRelations.ts';
import {farmYieldFactor} from '../src/game/extensions.ts';
import {eraIllness} from '../src/game/eras/hooks.ts';
const appetite=(g,a,b)=>invasionModifiers.reduce((n,m)=>n+m(g,a,b),0),serve=(b,g,s=900)=>{b.service={until:g.state.time+s};return b;};
const arm=t=>Object.assign(t.items,{rocket:2,warhead:2,motorFuel:Math.max(20,t.items.motorFuel??0)});
for(const team of [0,1]){const who=team?'a rival':'the player',foe=team?0:1;
test(`${who}: ore to rods to current, and the spent rods stay`,()=>{
 const f=town(team,8),{g,t}=f;f.power(2);f.at('uraniumMine',70,70);const n=f.seam('uranium',76,70,40),ill=eraIllness(g,team);assert.ok(ill>1,'dust');work(f,'digUranium');assert.equal(t.items.uraniumOre,8);assert.equal(n.amount,32);
 f.add('enrichmentWorks');t.items.steel=1;work(f,'enrichFuel');assert.equal(t.items.fuelRod,2);const r=f.add('reactor'),had=gridOf(g,team).supply;work(f,'tendReactor');assert.equal(t.items.spentFuel,1);assert.ok(gridOf(g,team).supply>=had+20);assert.equal(cooling(g,r),'grid');
 assert.match(serviceLine(g,r),/Working/);f.add('wasteVault');Object.assign(t.items,{spentFuel:3,lead:1});work(f,'sealWaste');assert.equal(t.items.spentFuel,0);
});
test(`${who}: a reactor that loses its cooling bursts and poisons the ground, unless an engine set keeps the pumps going`,()=>{
 const f=town(team,8),{g,t}=f;f.power();const r=serve(f.at('reactor',90,90),g,5000),hut=f.at('hut',100,90),farm=f.at('farm',90,130);t.survival.waterLiters=0;Object.assign(t.items,{engineSet:1,motorFuel:4});g.state.time+=1;
 const dry=()=>{t.survival.waterLiters=0;return false;};assert.equal(cooling(g,r),'engine');let end=g.state.time+20;run(g,30,()=>dry()||g.state.time>end);assert.ok(r.hp>0&&t.items.motorFuel<4);
 t.items.motorFuel=0;assert.equal(cooling(g,r),null);run(g,40,()=>dry()||(g.state.future.cores[r.id]??0)>.1);assert.match(serviceLine(g,r),/until it bursts/);assert.ok(saved(g).state.future.cores[r.id]>.1);
 g.state.future.cores[r.id]=.95;const crop=farmYieldFactor(g,farm,'grain');run(g,40,()=>dry()||r.hp<=0);assert.ok(hut.hp<hut.maxHp);assert.ok(poisoned(g,90,90));assert.ok(farmYieldFactor(g,farm,'grain')<crop*.5);
});
test(`${who}: spent fuel past what the pond holds leaks where people live`,()=>{
 const f=town(team,8),{g,t}=f;f.power();f.at('reactor',40,60);t.items.spentFuel=ATOMIC.pond+1;run(g,130,()=>poisoned(g,40,60));
});
test(`${who}: one rocket ends a town; those who are left can answer, and everybody remembers who fired`,()=>{
 const f=town(team,8),{g,t}=f,o=f.other(foe,320,40,10),w=f.other(2,-300,-300,3);f.meet(team,foe);f.power();f.add('rocketBase');assert.match(launchIssue(g,team,foe),/warhead/);arm(t);g.state.time+=1;assert.ok(canStrike(g,team)&&feared(g,team));
 const before=g.popNow(foe);assert.ok(launch(g,team,foe));assert.equal(t.items.warhead,1);assert.equal(inAir(saved(g),team,'rocket').length,1);run(g,80,()=>inAir(g,team).length===0);
 assert.ok(g.popNow(foe)<=before*.3,`${before} to ${g.popNow(foe)}`);assert.ok(o.hall.hp<=0);assert.ok(poisoned(g,320,40));assert.ok(societyRelation(g,2,team).grievance>=.29);void w;
});
test(`${who}: nobody marches on a people that can answer`,()=>{
 const f=town(team,8),{g,t}=f,o=f.other(2,320,40,10);f.power();f.add('rocketBase');const calm=appetite(g,2,team);arm(t);assert.ok(appetite(g,2,team)<calm-1);assert.ok(appetite(g,team,2)>=0,'the one who has it walks taller');
 o.at('rocketBase',20,20);arm(o.t);assert.equal(appetite(g,2,team),-Infinity);assert.equal(appetite(g,team,2),-Infinity);
});
test(`${who}: a tired radar sees ghosts; steady current and a second station make them rare`,()=>{
 const f=town(team,8),{g}=f;f.power();serve(f.add('radarStation'),g);const one=ghostChance(g,team);assert.ok(one>0);serve(f.add('radarStation'),g);g.state.time+=1;assert.ok(ghostChance(g,team)<one*.3);
 for(let i=0;i<2;i++)f.add('nitrogenWorks');g.state.time+=1;assert.ok(gridOf(g,team).share<.95);assert.ok(ghostChance(g,team)>=one*.8);
});
}
test('a false alarm on the player: a question with two answers; on a hotline it settles itself',()=>{
 const f=town(0,8),{g,t}=f,o=f.other(1,320,40,10);f.meet(0,1);f.power();f.add('rocketBase');const radar=serve(f.add('radarStation'),g);arm(t);o.at('rocketBase',20,20);arm(o.t);g.state.time+=1;
 const a=warn(g,0,1,g.state.time+70,0);let c=choicesFor(g,radar);assert.equal(c.length,2);assert.match(c[1].label,/Fire at/);assert.equal(answerEraChoice(g,`era:alarm:0:wait-${a.id}`).ok,true);assert.equal(a.said,'wait');assert.equal(answerEraChoice(g,`era:alarm:0:fire-${a.id}`).ok,false,'said is said');
 assert.equal(g.popNow(1)>0&&inAir(g,0).length,0);const b=warn(g,0,1,g.state.time+70,0);assert.equal(answerEraChoice(g,choicesFor(g,radar).find(x=>/Fire at/.test(x.label)).id).ok,true);assert.equal(b.said,'fire');assert.ok(inAir(g,0,'rocket').length>=1,'a war out of nothing');
 serve(f.add('hotline'),g);o.at('powerStation',30,0);Object.assign(o.t.items,{dynamo:1,steamEngine:1,coal:20,copperWire:9});serve(o.at('hotline',30,20),g);g.state.time+=1;assert.equal(warn(g,0,1,g.state.time+70,0).said,'wait');
});
test('the player aims first and fires second',()=>{
 const f=town(0,8),{g,t}=f;f.other(1,320,40,6);f.meet(0,1);f.power();const base=f.add('rocketBase');arm(t);g.state.time+=1;const aim=choicesFor(g,base);assert.ok(aim.every(c=>/^Aim/.test(c.label)));assert.equal(answerEraChoice(g,`era:launch:${base.id}:fire-1`).ok,false);
 answerEraChoice(g,aim[0].id);assert.equal(inAir(g,0).length,0);const fire=choicesFor(g,base).find(c=>/cannot be undone/.test(c.label));assert.equal(answerEraChoice(g,fire.id).ok,true);assert.equal(inAir(g,0,'rocket').length,1);
});
test('a rival with two stations that disagree waits; one hit without warning answers with what it has left',()=>{
 const f=town(1,8),{g,t}=f;const o=f.other(0,320,40,10);f.meet(1,0);f.power();f.add('rocketBase');serve(f.add('radarStation'),g);serve(f.add('radarStation'),g);arm(t);g.state.time+=1;
 let fired=0;for(let i=0;i<40;i++)if(answerAlarm(g,{id:i*13+1,team:1,foe:0,at:0,until:9,flight:0})==='fire')fired++;assert.ok(fired<=4,`${fired} of 40`);let real=0;for(let i=0;i<40;i++)if(answerAlarm(g,{id:i*13+1,team:1,foe:0,at:0,until:9,flight:5})==='fire')real++;assert.ok(real>fired+5,`${real} of 40`);
 for(const b of g.state.buildings)if(b.type==='radarStation')b.service.until=0;g.state.time+=1;o.at('powerStation',20,20);o.at('rocketBase',34,20);Object.assign(o.t.items,{dynamo:1,steamEngine:1,coal:20,copperWire:9});arm(o.t);t.items.rocket=3;f.at('rocketBase',-140,40);f.at('powerStation',-140,60);t.items.dynamo=2;g.state.time+=1;
 assert.ok(launch(g,0,1));run(g,90,()=>inAir(g,0).length===0);assert.ok(inAir(g,1,'rocket').length>=1,'the answer is in the air');
});
test('two who cannot fight each other arm a third; the arms stay with those who got them',()=>{
 const f=town(1,8),{g,t}=f,r=f.other(0,320,40,10),c=f.other(2,60,-300,8,6);f.power();f.add('rocketBase');const base=f.add('airfield');arm(t);r.at('rocketBase',20,20);arm(r.t);f.meet(1,0);f.meet(1,2);Object.assign(t.items,{aeroplane:1,motorFuel:20,rifle:6,gunpowder:14,steelBlade:6});
 nudgeSocietyRelation(g,1,0,{grievance:.6});nudgeSocietyRelation(g,1,2,{trust:.2});declareSocietyHostility(g,2,0);assert.deepEqual(proxiesAgainst(g,1,0),[2]);const crate=crateFor(g,1,2,4);assert.ok(crate);void base;
 run(g,150,()=>inAir(g,1,'bring').length===1);const flight=inAir(g,1,'bring')[0];assert.deepEqual(flight.goods,crate);run(g,60,()=>inAir(g,1).length===0);for(const[k,n]of Object.entries(crate))assert.equal(c.t.items[k],n);assert.ok(societyRelation(g,2,1).trust>0);assert.equal(t.items.aeroplane,1,'the plane came home');
});
test('who fears a neighbour with the bomb wants one too; who is at ease does not',()=>{
 const f=town(1,8),{g,t}=f;f.power();const o=f.other(2,320,40,10),c={g,team:1,pop:30,it:t.items,lots:{},iron:50,has:()=>0,done:()=>false};Object.assign(t.items,{bombCore:1});assert.equal(FUTURE_NEEDS.weaponsLab(c),false);
 o.at('rocketBase',20,20);arm(o.t);nudgeSocietyRelation(g,1,2,{trust:-1});assert.equal(FUTURE_NEEDS.weaponsLab(c),true);void ROCKETS;void futureState;void put;
});
