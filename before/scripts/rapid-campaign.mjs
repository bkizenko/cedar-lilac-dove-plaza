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
let s=g.state;
assert.ok(applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true}).accepted);
Object.assign(s,{speed:512,paused:false});
import {isDependent,reserveSeconds} from '../src/game/settlement.ts';
import {isRivalTeam} from '../src/game/factions.ts';
import {readyFoodStock} from '../src/game/pantry.ts';
import {encodeGame} from '../src/game/persistence.ts';
import {writeFileSync} from 'node:fs';
assert.equal(s.yearLength,600);
let next=0,checkpoint=0;
function observe(){
 const teams=s.tribes.filter(t=>t.id===0||isRivalTeam(t.id)).map(t=>{
  const p=s.units.filter(u=>u.team===t.id&&u.hp>0&&u.type!=='leader');
  const count=f=>p.filter(f).length;
  const sites=s.buildings.filter(b=>b.team===t.id&&b.hp>0&&g.finished(b));
  const n=type=>sites.filter(b=>b.type===type).length;
  return {pens:n('pen'),stock:(s.livestock||[]).filter(a=>a.team===t.id&&a.hp>0).length,rivalHerd:s.rivalCompetence?.herds?.[t.id],id:t.id,name:t.name,p:p.length,age:t.age,alive:t.alive,hostile:t.hostile,water:Math.floor(t.survival?.waterLiters??-1),food:Math.floor(t.food),ready:Math.floor(readyFoodStock(t).units),cover:Math.floor(reserveSeconds(g,t.id)),wood:Math.floor(t.wood),stone:Math.floor(t.stone),farms:n('farm'),area:Math.round(sites.filter(b=>b.type==='farm').reduce((sum,b)=>sum+b.w*b.d,0)),hearth:n('hearth'),halls:n('townhall'),barracks:n('barracks'),children:count(u=>isDependent(g,u)),hurt:count(u=>u.hp<u.maxHp*.5),hungry:count(u=>u.hunger>10),thirsty:count(u=>u.thirstSeconds>10),cold:count(u=>u.coldSeconds>10),alarm:count(u=>u.emergency),shelter:count(u=>u.emergency&&u.shelterId!=null),armed:count(u=>u.militia||u.type!=='worker'),jobs:count(u=>u.job==='food'),working:count(u=>u.job==='food'&&!u.emergency&&!u.shelterId&&['gather','return'].includes(u.order)),orders:p.reduce((a,u)=>{a[u.order]=(a[u.order]||0)+1;return a},{}),kitchens:(s.production?.projects??[]).filter(x=>x.team===t.id&&!['complete','lost'].includes(x.phase)).slice(0,10).map(x=>[x.recipe,x.phase,x.blockedReason])};
 });
 console.log(JSON.stringify({seed,time:s.time,year:1+Math.floor(s.time/600),weather:s.weather,wave:s.raidWave,raiding:s.units.filter(u=>u.team===3&&u.hp>0&&u.seaRaid?.phase==='raid').length,teams,losses:s.villageLosses?.filter(x=>x.at>s.time-60),end:s.ended}));
}
while(s.time<until&&!s.ended){
 if(s.time>=next){observe();next=s.time+25;}
 if(process.env.HW_CHECKPOINTS&&s.time>=checkpoint+3000){checkpoint=s.time;writeFileSync(process.env.HW_CHECKPOINTS+'/'+seed+'-'+Math.floor(s.time/600)+'.json',JSON.stringify(encodeGame(g)));}
 const t=s.time;g.step(1/30);if(s!==g.state){console.error("state replaced",t,g.state.time);s=g.state;}assert.deepEqual(g.simulationErrors,[]);if(!(s.time>t||s.ended)){observe();console.error({paused:s.paused,started:g.started,auto:s.autoWorkEnabled,encounter:s.encounter,banner:s.banner});throw Error("stalled");}assert.equal(s.speed,512);
}
observe();
