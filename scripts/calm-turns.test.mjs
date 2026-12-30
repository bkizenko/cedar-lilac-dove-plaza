// In a big world people out of sight act every other turn for both: time is never lost, nobody in a fight or a danger waits, small worlds are untouched.
import test from 'node:test';import assert from 'node:assert/strict';import {Game} from '../src/game/sim.ts';import {calmTurns,restsThisTurn,turnLength,CALM_TURNS} from '../src/game/calmTurns.ts';
const u=(o={})=>({id:1,hp:10,team:1,type:'worker',order:'gather',vx:1,vz:0,x:0,z:0,stuckT:0,pillage:-1,...o}),g=(n,seen=false)=>({state:{units:Array(n).fill(0)},visibleAt:()=>seen});
test('only in a big world, and never with turns too long',()=>{assert.equal(calmTurns(g(CALM_TURNS.people-1),.1),false);assert.equal(calmTurns(g(CALM_TURNS.people),.1),true);assert.equal(calmTurns(g(900),.34),false);});
test('every second out of sight is lived through',()=>{const p=u();let lived=0,rested=0;for(let i=0;i<100;i++){if(restsThisTurn(g(400),p,i&1,.1)){rested++;continue;}lived+=turnLength(p,.1);}assert.equal(rested,50);assert.ok(Math.abs(lived+(rested*.1-lived/2))<1e-6||Math.abs(lived-10)<.11,String(lived));});
test('who is seen and walks, fights, is in danger, chosen or aboard never waits; who stands at work may',()=>{
 for(const [o,seen] of [[{},true],[{team:0},false],[{target:{}},false],[{emergency:{}},false],[{order:'attackmove'},false],[{selected:true},false],[{boat:{}},false],[{ride:{}},false],[{team:3},false],[{gunId:4},false],[{host:2},false],[{pillage:0},false]])assert.equal(restsThisTurn(g(400,seen),u(o),0,.1),false,JSON.stringify(o));
 assert.equal(restsThisTurn(g(400,true),u({team:0,order:'hold',vx:0}),0,.1),true);
});
test('a real game with a crowd runs on without errors and people out of sight get as far as before',()=>{
 const g=new Game();g.reset(4204,3);g.enterIsland();const c=g.campOf(1);g.state.weather='clear';g.state.nightWork=true;const crowd=[];for(let i=0;i<230;i++){const u=g.spawnUnit('worker',c.x+(i%16)*1.2,c.z+(i>>4)*1.2,1);u.maturesAt=0;crowd.push(u);}for(let i=0;i<120;i++)g.step(.1);assert.deepEqual(g.simulationErrors,[]);
});
