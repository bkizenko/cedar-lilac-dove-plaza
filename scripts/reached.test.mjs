// Nobody stands for years a hand's breadth from his work, and a broken-off raid goes home.
import test from 'node:test';import assert from 'node:assert/strict';import {reached,REACHED} from '../src/game/reached.ts';import {Game} from '../src/game/sim.ts';import {tickRivalActivity} from '../src/game/rivalActivity.ts';
test('near enough at once; a little short after standing a while; given up from far off',()=>{
 const u={x:0,z:0},at={x:2.4,z:0};assert.equal(reached({x:1,z:0},at,1.8,0),'there');
 assert.equal(reached(u,at,1.8,0),'going');assert.equal(reached(u,at,1.8,REACHED.stands-1),'going');assert.equal(reached(u,at,1.8,REACHED.stands),'there');
 const far={x:30,z:0},v={x:0,z:0};assert.equal(reached(v,far,1.8,0),'going');assert.equal(reached(v,far,1.8,20),'going');v.x=5;assert.equal(reached(v,far,1.8,39),'going','he got nearer');assert.equal(reached(v,far,1.8,39+REACHED.givesUp),'blocked');
});
const band=()=>{const g=new Game();g.reset(77,3);g.enterIsland();const c=g.campOf(1),us=[0,1].map(i=>Object.assign(g.spawnUnit('worker',c.x+90+i,c.z,1),{maturesAt:0,order:'idle',societyMissionId:900}));
 g.state.rivalMissions=[{id:900,team:1,partner:0,kind:'raid',targetId:1,phase:'suspended',actors:us.map(u=>({id:u.id,lastX:u.x,lastZ:u.z})),createdAt:g.state.time,talkSeconds:0,food:0,waterLiters:0,resolved:false,targetSite:{x:0,z:0,w:6,d:6}}];return{g,us,m:g.state.rivalMissions[0]};};
test('raiders who rallied go home after a while, also when one of them has died',()=>{
 const {g,us,m}=band();us[1].hp=0;tickRivalActivity(g);assert.equal(m.phase,'suspended');g.state.time+=16;tickRivalActivity(g);assert.equal(m.phase,'returning');assert.equal(us[0].order,'return');
});
test('not while one of them still runs or fights',()=>{const {g,us,m}=band();us[0].rout={since:0};tickRivalActivity(g);g.state.time+=40;tickRivalActivity(g);assert.equal(m.phase,'suspended');});
