// Where the hands go: to the ripe crop while it stands, and never to waiting for an order that will not come.
import test from 'node:test';import assert from 'node:assert/strict';
import {village,bothPeoples} from './one-auto-world.mjs';
import {reviewSeasonalFields} from '../src/game/cerealProcessing.ts';
import {crop,yearSeconds,calendar} from '../src/game/settlement.ts';
import {releaseWaiting,RELEASE} from '../src/game/autoRelease.ts';
const autumn=(team,food)=>{const v=village(team,{people:20,food:900}),{g}=v;g.state.time=yearSeconds(g)*.68;const fields=[];for(let i=0;i<4;i++){const b=v.put('farm',-60+i*24,64);const c=crop(g,b);Object.assign(c,{planted:1,tended:1,ripened:true,remaining:food/4});fields.push(b);}g.rebuildWalk();
 const reap=()=>v.crew.filter(u=>u.node?.type==='farm').length;for(let i=0;i<8;i++){reviewSeasonalFields(g,team);g.state.time+=10.5;}return{...v,reap,fields};};
bothPeoples(test,'late in autumn everybody who can be spared brings in what stands ripe',team=>{
 const much=autumn(team,3000);assert.equal(calendar(much.g).phase,2);assert.ok(much.reap()>=12,`${much.reap()} of 20 reap: ${much.crew.map(u=>u.workReason).join('; ')}`);
 const little=autumn(team,40);assert.ok(little.reap()<=8,`a small crop needs few: ${little.reap()}`);assert.ok(much.reap()<=16,'the fires and the watch keep their people');
});
test('whom Auto sent out goes back to work; whom the player posted stays',()=>{
 const {g,crew}=village(0,{people:4});releaseWaiting(g);const [sent,posted]=crew;for(const u of [sent,posted])Object.assign(u,{order:'hold',stationOnArrival:true});posted.selected=true;g.state.time+=3;releaseWaiting(g);posted.selected=false;
 for(let i=0;i<RELEASE.patience/2+3;i++){g.state.time+=2.1;releaseWaiting(g);}
 assert.equal(sent.order,'idle');assert.ok(!sent.stationOnArrival);assert.equal(posted.order,'hold');assert.equal(posted.stationOnArrival,true);
 g.state.autoWorkEnabled=false;Object.assign(sent,{order:'hold',stationOnArrival:true});for(let i=0;i<40;i++){g.state.time+=2.1;releaseWaiting(g);}assert.equal(sent.order,'hold','with Auto off nothing moves by itself');
});
test('whoever stood at a post when the game was opened keeps it',()=>{const {g,crew}=village(0,{people:3});Object.assign(crew[0],{order:'hold',stationOnArrival:true});for(let i=0;i<40;i++){g.state.time+=2.1;releaseWaiting(g);}assert.equal(crew[0].order,'hold');});
import {autoMayStartBuilding} from '../src/game/autoScope.ts';
test('a field being cleared holds up nobody\'s roof, and many hands keep more than one building going',()=>{
 const v=village(0,{people:13}),{g}=v;assert.equal(autoMayStartBuilding(g,0),true);v.put('farm',-60,64,0);assert.equal(autoMayStartBuilding(g,0),true,'fields do not count');
 v.put('hut',-30,64,.2);assert.equal(autoMayStartBuilding(g,0),true,'thirteen hands can start a second');v.put('hut',-30,80,.2);assert.equal(autoMayStartBuilding(g,0),false,'not a third');
 const few=village(0,{people:7});few.put('hut',-30,64,.2);assert.equal(autoMayStartBuilding(few.g,0),false,'a small band finishes what it has begun');
});
