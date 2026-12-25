import assert from 'node:assert/strict';import {mulberry32} from '../src/game/rng.ts';
import {Game} from '../src/game/sim.ts';import {enableWildCraft} from '../src/game/wildCraft.ts';import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';import {growOption,growStatus} from '../src/game/biggerTaller.ts';import {buildingCost} from '../src/game/construction.ts';
import {homeStoreys} from '../src/game/buildingFabric.ts';import {storeysOf,wallMaterial} from '../src/game/forces/buildings.ts';import {housingStatus} from '../src/game/housing.ts';
const Y=600;
export function tall(seed,age){Math.random=mulberry32(seed);const g=new Game();g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),yearLength:Y})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
 g.enterIsland();enableWildCraft(g);applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});g.checkVictory=()=>{};const T0=performance.now(),run=(secs,stop,done=()=>false)=>{const e=g.state.time+secs;while(g.state.time<e&&performance.now()<T0+stop*1000&&!done()){if(g.state.encounter)applyEngineCommand(g,{kind:'answer-encounter',choice:'observe'});g.state.paused=false;g.step(.2);}};
 run(5*Y,430);const t=g.tribe(0),log=[`Y${(g.state.time/Y).toFixed(1)} age ${t.age} people ${g.popNow(0)} wood ${t.wood|0} stone ${t.stone|0}`];if(age!==undefined)t.age=age;
 applyEngineCommand(g,{kind:'set-full-autonomy',enabled:false});g.setAutoWork(false);
 const words=b=>`${b.type}${b.faced?' faced':''} ${wallMaterial(b)} ${b.type==='house'?homeStoreys(b):storeysOf(b)}fl`,seen=new Set(),picks=[];
 for(const b of g.state.buildings)if(b.team===0&&b.hp>0&&g.finished(b)&&!['farm','palisade','gate','stonewall','trench','pen','bridge'].includes(b.type)&&!seen.has(words(b))){seen.add(words(b));picks.push(b);}
 const out=[];for(const b of picks){const o=growOption(g,b,'taller',0),c=buildingCost(b.type,g,0);out.push(`${words(b)}: ${o.why??`${o.cost.wood}w ${o.cost.stone}s`} (new ${c.wood??0}w ${c.stone??0}s)`);}log.push(out.join(' | '));
 const did=[];for(const b of picks){t.wood=Math.max(t.wood,300);t.stone=Math.max(t.stone,300);t.food=Math.max(t.food,3000);const f=()=>b.type==='house'?homeStoreys(b):storeysOf(b),was=f(),o=growOption(g,b,'taller',0);if(o.why!==null)continue;const r=applyEngineCommand(g,{kind:'grow-building',buildingId:b.id,way:'taller'}),at=g.state.time;run(400,800,()=>f()>was);
  did.push(`${b.type}: ${f()>was?`done in ${Math.round(g.state.time-at)}s`:`NOT done after ${Math.round(g.state.time-at)}s: ${r.reason} / ${growStatus(g,b)||housingStatus(g,b)||b.repair?.blockedReason||b.repair?.phase||'?'} / ${g.state.units.filter(u=>u.buildingRepairId===b.id||u.buildOrder===b.id).map(u=>u.order+' '+u.workReason).join(',')}`}`);if(performance.now()>T0+800000)break;}
 log.push(did.join(' | '));assert.fail(log.join('\n'));}
