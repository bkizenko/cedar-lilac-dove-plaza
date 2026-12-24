/** Run under Node 22 with --experimental-strip-types --import ./scripts/game-loader.mjs.
 * Arguments: 123456 1250 --attack hard or --control hard. Both add settlers to 18 after
 * one rapid year. Only --attack inserts four spearmen and an archer with
 * real combat AI. No grants, horn calls or healing. Omit both for natural play.
 * 512x samples every ~17 game seconds. Events between samples may be missed.
 */
import {defenseMobilizationStatus} from '../src/game/defense.ts';
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {mulberry32} from '../src/game/rng.ts';
import assert from 'node:assert/strict';
const seed=Number(process.argv[2]||123456),until=Number(process.argv[3]||1200);
Math.random=mulberry32(seed);
const g=new Game();
g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:process.argv[5]||'normal',yearLength:600})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
g.enterIsland();enableWildCraft(g);
const s=g.state;
assert.ok(applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true}).accepted);
Object.assign(s,{speed:512,paused:false});
const scenario=process.argv.includes('--attack')||process.argv.includes('--control');
let prepared=false,clearedAt,foodAtClear,recovered=false;
const band=[];
assert.ok(Number.isFinite(seed)&&Number.isFinite(until)&&until>0);
assert.ok(!(process.argv.includes('--attack')&&process.argv.includes('--control')));
function prepare(){
 const h=g.campOf(0);
 g.rebuildWalk();
 const spot=(radius,i)=>{
  for(let j=0;j<360;j++){
   const a=i+j*.017453293,x=h.x+radius*Math.cos(a),z=h.z+radius*Math.sin(a);
   if(g.walkable(x,z)&&g.workBoard.connected(g,h.x,h.z,x,z))return {x,z};
  }
  throw Error('No route');
 };
 const n=s.units.filter(u=>u.team===0&&u.hp>0).length;
 assert.ok(n<=18);
 for(let i=n;i<18;i++){const p=spot(9,i);g.spawnUnit('worker',p.x,p.z,0);}
 s.raidT=until+100;
 if(process.argv.includes('--attack')){
  for(let i=0;i<5;i++){
   const p=spot(75,i*.018),u=g.spawnUnit(i===4?'archer':'spearman',p.x,p.z,3);
   band.push(u);
   u.seaRaid={...p,goalX:h.x,goalZ:h.z,phase:'raid',thinkAt:s.time,departAt:s.time+480};
   u.tx=h.x;u.tz=h.z;u.order='attackmove';
  }
 }
 prepared=true;
}
if(process.argv.includes('--quiet'))s.conflict='quiet';
let last='',next=0;
function log(){
 const people=s.units.filter(u=>u.team===0&&u.hp>0),t=g.tribe(0);
 const raids=s.units.filter(u=>u.team===3&&u.hp>0&&!u.prisoner&&u.seaRaid);
 const militia=people.filter(u=>u.militia).length;
 if(band.length&&clearedAt===undefined&&band.every(u=>u.hp<=0||u.prisoner||!s.units.includes(u)||(!u.seaRaid&&u.homeCamp!=null&&!u.target))){
  clearedAt=s.time;foodAtClear=t.food;
 }
 if(clearedAt!==undefined&&t.food>foodAtClear&&people.some(u=>u.job==='food'&&!u.militia&&!u.emergency))recovered=true;
 const key=[people.length,s.raidWave,raids.length,militia].join();
 if(key===last&&s.time<next&&!s.ended)return;
 last=key;next=s.time+60;
 console.log(JSON.stringify({time:Math.round(s.time),pop:people.length,wave:s.raidWave,raiders:raids.length,militia,food:Math.round(t.food),water:Math.round(t.survival.waterLiters),jobs:people.reduce((o,u)=>{o[u.job]=(o[u.job]||0)+1;return o},{}),defenders:people.filter(u=>u.emergency?.defending).length,sheltered:people.filter(u=>u.shelterId!=null).length,losses:s.villageLosses,end:s.ended}));
}
while(s.time<until&&!s.ended){
 if(scenario&&!prepared&&s.time>=600)prepare();
 log();const time=s.time;g.step(1/30);
 assert.deepEqual(g.simulationErrors,[]);assert.ok(s.time>time||s.ended,'unexpected pause at '+time+' '+s.banner);
}
next=0;log();assert.ok(g.popNow(0)>0);

console.log(JSON.stringify({seed,difficulty:s.difficulty,survivors:band.filter(u=>u.hp>0&&s.units.includes(u)).map(u=>({team:u.team,home:u.homeCamp,order:u.order,reason:u.workReason})),clearedAt,recovered,defense:defenseMobilizationStatus(g)}));
if(scenario)assert.ok(prepared,'run through the second year');
if(band.length){
 assert.equal(band.length,5);
 assert.ok(clearedAt!==undefined,'attack unresolved');
 assert.ok(recovered,'no post-raid food recovery');
}
