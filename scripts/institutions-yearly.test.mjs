// What a people pays for its council, rites, schools and offices is a yearly cost, whatever the length of the year.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {newWorldArgs,coreStartOptions,defaultStartOptions} from '../src/game/startOptions.ts';import * as R from '../src/game/societyCivicRuntime.ts';import {INSTITUTION_RULES} from '../src/game/societyCivic.ts';import {yearSecondsOf} from '../src/game/calendarPacing.ts';
test('an institution is paid for once a year',()=>{
 const g=new Game();g.reset(4242,21,newWorldArgs(coreStartOptions(defaultStartOptions())).request);g.enterIsland();const team=g.state.tribes.find(t=>t.id&&t.id!==3&&t.alive).id,t=g.tribe(team),at=g.campOf(team),year=yearSecondsOf(g.state);assert.equal(year,1800);
 g.state.buildings.push(g.makeBld('townhall',at.x,at.z,team),g.makeBld('grove',at.x+30,at.z,team));while(g.popNow(team)<16)g.spawnUnit('worker',at.x+3,at.z+8,team);
 let paid=0;const step=()=>{Object.assign(t,{food:900,wood:300,stone:100});const b=t.food+t.wood+t.stone;R.yearlyCivic(g);const n=b-(t.food+t.wood+t.stone);if(n>0)paid++;return n;};
 let cost=0;const start=g.state.time;for(let s=0;s<year*3;s+=90){g.state.time=start+s;cost+=step();}
 const list=R.peekCivic(g).institutions[String(team)]??[];assert.ok(list.length,'it has institutions');const yearly=list.reduce((n,i)=>n+Object.values(INSTITUTION_RULES[i.kind].yearly).reduce((a,b)=>a+b,0)*i.level,0);
 assert.ok(cost>0&&cost<=yearly*3+.01,`paid ${cost} in three years, ${yearly} a year`);assert.ok(list.every(i=>!i.lapsed));
});
