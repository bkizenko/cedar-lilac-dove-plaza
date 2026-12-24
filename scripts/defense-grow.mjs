import {Game} from '../src/game/sim.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {seededRandom} from './year100-witness.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const seed=Number(process.argv[2]??-1173128550);
const out=process.argv[3];
assert.ok(out);
const g=new Game();
Math.random=seededRandom(seed).next;
const args=newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal'}));
g.reset(seed,21,args.request);g.enterIsland();
assert.ok(applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true}).accepted);
g.state.speed=128;g.state.paused=false;
let next=0;
const started=performance.now();
let saved=false;
while(g.state.time<8000 && !g.state.ended && performance.now()-started<300000){
 g.step(1/30);
 assert.deepEqual(g.simulationErrors,[]);
 if(g.state.paused)break;
 if(g.state.time<next)continue;
 next+=100;
 const halls=g.state.buildings.filter(b=>b.type==='townhall'&&b.team===0&&g.finished(b));
 const t=g.tribe(0);
 const status={seed,time:Math.floor(g.state.time),people:g.popNow(),halls:halls.map(b=>[b.id,Math.round(b.x),Math.round(b.z),g.state.units.filter(u=>u.team===0&&u.hp>0&&u.homeHall===b.id).length]),weapons:[t.spears,t.bows,t.blades],militia:g.state.units.filter(u=>u.team===0&&u.militia).length,food:Math.floor(t.food)};
 console.log(JSON.stringify(status));
 if(halls.length>=2&&g.popNow()>=24){
  const save=encodeGame(g);decodeGame(save);
  writeFileSync(out,JSON.stringify(save),{flag:'wx'});
  saved=true;break;
 }
}
console.log(JSON.stringify({saved,time:g.state.time,ended:g.state.ended,reason:g.state.endReason,paused:g.state.paused}));
if(!saved)process.exitCode=2;
