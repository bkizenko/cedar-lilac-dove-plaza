import test from 'node:test';import assert from 'node:assert/strict';import {town} from './helpers/future.mjs';import {saved} from './helpers/age-buildings.mjs';
import {sendByNight,nightRaidAI} from '../src/game/nightRaid.ts';import {spyReport,spyWords,SPYING} from '../src/game/spies.ts';import {yearSecondsOf} from '../src/game/calendarPacing.ts';import {recordedGrievance} from '../src/game/societyRelations.ts';
const night=g=>{for(let i=0;i<600&&!g.isNight();i++)g.state.time+=5;assert.ok(g.isNight());};
const pair=(a,b)=>{const f=town(a,3,8),o=f.other(b,f.hall.x+90,f.hall.z,6,3);f.meet(a,b);f.g.state.raidWar=1;f.g.state.weather='clear';return{...f,o};};
for(const [a,b] of [[0,1],[1,0],[1,2]])test(`a spy of ${a} listens at the hall of ${b} and the news counts only once he is home`,()=>{
 const f=pair(a,b),{g,o}=f;night(g);const u=f.people[0];const armed=g.state.units.filter(x=>x.team===b&&x.type==='worker').slice(0,2);for(const x of armed)Object.assign(x,{type:'spearman',militia:true});
 for(const x of g.state.units)if(x.team===b){x.x=o.hall.x+70;x.z=o.hall.z+40;}
 const r=sendByNight(g,o.hall.id,'spy',f.people.slice(0,4),a);assert.ok(r.accepted,r.reason);assert.equal(g.state.units.filter(x=>x.prowl).length,1,'one goes');const s=g.interactionSpot(u,o.hall);u.x=s.x;u.z=s.z;
 for(let i=0;i<200&&!u.prowl?.news;i++)nightRaidAI(g,u,.1);assert.ok(u.prowl.news);assert.equal(spyReport(g,a,b),undefined);saved(g);
 const c=g.campOf(a);u.x=c.x+5;u.z=c.z+5;for(let i=0;i<20&&u.prowl;i++)nightRaidAI(g,u,.1);const got=spyReport(g,a,b);assert.equal(got.armed,2);assert.match(spyWords(g,got),/2 armed of \d+, .*food/);assert.equal(g.isFoe(a,b),false);assert.ok(saved(g).state.spyReports.length===1);
 g.state.time+=yearSecondsOf(g.state)*SPYING.fresh+1;assert.equal(spyReport(g,a,b),undefined,'old news is no news');
});
test('a spy who is caught tells nobody anything, and they hold it against his people',()=>{
 const f=pair(0,1),{g,o}=f;night(g);const u=f.people[0];sendByNight(g,o.hall.id,'spy',[u]);const s=g.interactionSpot(u,o.hall);u.x=s.x;u.z=s.z;for(const x of g.state.units)if(x.team===1){const q=g.nearestWalk(x,u.x+2,u.z+2);x.x=q.x;x.z=q.z;}
 for(let i=0;i<900&&!u.prisoner&&u.hp>u.maxHp*.5;i++){g.state.paused=false;g.step(.1);}
 assert.ok(u.prisoner||u.hp<=u.maxHp*.5,'caught');assert.equal(spyReport(g,0,1),undefined);assert.ok(recordedGrievance(g,1,0)>0);
});
