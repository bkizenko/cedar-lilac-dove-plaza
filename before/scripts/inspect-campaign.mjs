import {autoMayStartBuilding} from '../src/game/autoScope.ts';import {canStartReliefField} from '../src/game/foodPlan.ts';
import fs from 'node:fs';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {fieldNeed,fieldArea} from '../src/game/mind/runtime.ts';
import {foodDemand,reserveSeconds} from '../src/game/settlement.ts';
import {reachableSheep} from '../src/game/autoWool.ts';
import {surveyPenPasture} from '../src/game/penPasture.ts';
import {mulberry32} from '../src/game/rng.ts';
const raw=JSON.parse(fs.readFileSync(process.argv[2]));
Math.random=mulberry32(raw.state.seed);
const g=decodeGame(raw);
const until=g.state.time+Number(process.argv[3]||0);
function report(){
 const s=g.state,p=s.units.filter(u=>u.team===0&&u.hp>0);
 const stock=s.buildings.filter(b=>b.team===0&&b.hp>0&&b.type==='pen').map(b=>({id:b.id,capacity:surveyPenPasture(g,b).eligibleCapacity,sheep:reachableSheep(g,b).length,herd:s.livestock.filter(a=>a.pen===b.id&&a.hp>0).length}));
 console.log(JSON.stringify({at:s.time,freeBuild:autoMayStartBuilding(g,0),relief:canStartReliefField(g),pop:p.length,readySeconds:reserveSeconds(g,0),food:s.tribes[0].food,foodPerSeason:[0,1,2,3].map(i=>Math.ceil(foodDemand(g,0,i)*(s.yearLength||1800)/4)),plots:fieldArea(g,0),target:fieldNeed(g,0),stock,work:p.reduce((a,u)=>{a[u.order]=(a[u.order]||0)+1;return a},{}),deaths:s.campaignHistory?.at(-1)?.deaths}));
}
report();
if(until>g.state.time){
 g.state.paused=false;g.state.speed=512;
 let next=g.state.time+100;
 while(g.state.time<until&&!g.state.ended){
  const t=g.state.time;g.step(1/30);
  if(g.simulationErrors.length||g.state.time<=t)throw Error(JSON.stringify(g.simulationErrors));
  if(g.state.time>=next){report();next+=100;}
 }
 report();
}
validateGameSnapshotForWrite(JSON.parse(JSON.stringify(encodeGame(g))));
