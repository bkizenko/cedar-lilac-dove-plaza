/** Age-qualified fresh-world Full Auto audit, not a mature-world witness.
 * node --import ./scripts/game-loader.mjs scripts/age-production-audit.mjs --out=/path/to/new/evidence --seconds=600 --seed=42
 * Age zero is natural. Ages 1–7 stage age/method eligibility for every initial
 * civilization; no material, finished building, resident, or food grants.
 */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Game} from '../src/game/sim.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {AGE_NAMES} from '../src/game/ladder/industry.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {METHOD_DEFS} from '../src/game/methods/defs.ts';
import {methodInWorld,ensureMethodRecord,stageWorks,pushProvenance} from '../src/game/methods/state.ts';
import {PRODUCTION_RECIPES,paidItemInputs} from '../src/game/production.ts';
import {WORK_TOOLS} from '../src/game/workTools.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {seededRandom,csvRow} from './year100-witness.mjs';

export const ERA_GOODS=[
 ['flint','stoneAxe','flintAxe','stonePick','flintPick','pottery','basket','driedMeat','bread'],
 ['copperMetal','tinOre','tin','bronze','bronzeBlade','copperAxe','bronzeAxe','bronzePick'],
 ['ironOre','ironBloom','ironMetal','ironAxe','ironPick','ironBlade','dressedStone','lime','blueCloth'],
 ['purpleCloth','marbleSlab','sailcloth','heavyRope','pitch'],
 ['steel','steelBlade','broadcloth','glassPane'],
 ['paper','book','gunpowder','ink','saltpetre','sulphur'],
 ['coal','coke','pigIron','steamEngine','rifle','brick','fieldGun'],
 ['copperWire','dynamo','arcLamp','telegraphSet'],
];
const inc=(o,k,n=1)=>{if(Number.isFinite(n)&&n>0)o[k]=(o[k]??0)+n;};
const totals=(a,b)=>Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].sort().map(k=>[k,(b[k]??0)-(a[k]??0)]));
function snapshot(g,t){
 const us=g.state.units.filter(u=>u.team===t.id&&u.hp>0&&u.type!=='leader'),bs=g.state.buildings.filter(b=>b.team===t.id&&b.hp>0&&g.finished(b)),sites={},buffers={};
 for(const b of bs)inc(sites,b.type);
 for(const st of g.state.buildingStores?.stores??[])if(bs.some(b=>b.id===st.id))for(const [k,n] of Object.entries(st.outputs??{}))inc(buffers,k,n);
 return {age:t.age,people:us.length,food:t.food,water:t.survival?.waterLiters,sites,buffers,stock:{...t.items,copperMetal:t.copper,ironMetal:t.iron,...Object.fromEntries(Object.entries(t.foodLots??{}).map(([k,n])=>['food:'+k,n]))}};
}
export function stageAge(g,age){
 if(age===0)return {};
 const methods={};
 for(const t of g.state.tribes.filter(t=>t.id!==3&&t.alive)){
  t.age=age;methods[t.id]=[];
  for(const d of METHOD_DEFS){
   if(!d.parents.length||d.eraHint>age||!methodInWorld(g,d.id))continue;
   const m=ensureMethodRecord(g,t.id,d.id);if(!m||stageWorks(m.stage))continue;
   m.stage='working';m.insight=1;m.ceiling=1;m.workingAt=g.state.time;
   pushProvenance(m,{kind:'unrecorded',at:g.state.time,summary:'Granted by disposable age audit, eligibility only',method:d.id});methods[t.id].push(d.id);
  }
 }
 g.state.age=age;return methods;
}
export function productionObserver(g){
 const byTeam=new Map(),projects=new Set(),lost=new Set(),receipts=new Set(),deals=new Set(),priorTools=new Map(),deliveries=[];
 const row=team=>{if(!byTeam.has(team))byTeam.set(team,{made:{},foodMade:{},paidInputs:{},started:{},completed:{},lost:{},worksites:{},receivedTrade:{},completedDeals:0,toolIssued:{},toolWearSeconds:{},toolDisappearedWhileAlive:{},toolBreakSignals:{}});return byTeam.get(team);};
 const oldDelivery=g.onProductionDelivery;
 g.onProductionDelivery=d=>{const r=row(d.team),site=g.state.buildings.find(b=>b.id===d.workplaceId);
  inc(r.completed,d.recipe);inc(r.worksites,site?.type??PRODUCTION_RECIPES[d.recipe]?.workplace??'unknown');
  for(const[k,n]of Object.entries(d.items))inc(r.made,k,n);for(const[k,n]of Object.entries(d.foods))inc(r.foodMade,k,n);
  deliveries.push({...d,worksite:site?.type??null});oldDelivery(d);
 };
 const oldFloater=g.addFloater.bind(g);g.addFloater=(x,y,z,label,...rest)=>{for(const [id,spec] of Object.entries(WORK_TOOLS))if(label===spec.name+' broke')inc(row(0).toolBreakSignals,id);return oldFloater(x,y,z,label,...rest);};
 const observe=(initial=false)=>{
  const st=g.state;
  for(const p of st.production?.projects??[]){const r=row(p.team);
   if(!projects.has(p.id)){projects.add(p.id);if(!initial){inc(r.started,p.recipe);for(const[k,n]of Object.entries(paidItemInputs(p)))inc(r.paidInputs,k,n);}}
   if(p.phase==='lost'&&!lost.has(p.id)){lost.add(p.id);if(!initial)inc(r.lost,p.recipe);}
  }
  for(const r of st.tradeNeeds?.receipts??[])if(!receipts.has(r.id)){receipts.add(r.id);if(!initial&&['paid','delivered'].includes(r.stage))inc(row(r.team).receivedTrade,r.kind,r.amount);}
  for(const o of st.tradeNeeds?.offers??[])if(o.phase==='complete'&&!deals.has(o.id)){deals.add(o.id);if(!initial){row(o.from).completedDeals++;row(o.to).completedDeals++;}}
  const current=new Map();
  for(const u of st.units){if(u.hp<=0)continue;for(const cls of ['axe','pickaxe','fishing']){
   const key=u.id+':'+cls,p=priorTools.get(key),held=u.workTools?.[cls],r=row(u.team);
   if(held){current.set(key,{team:u.team,id:held.id,left:held.left});
    if(!initial&&p?.team===u.team&&p.id===held.id&&held.left<=p.left)inc(r.toolWearSeconds,held.id,p.left-held.left);
    else if(!initial&&(!p||p.team===u.team)){inc(r.toolIssued,held.id);inc(r.toolWearSeconds,held.id,(WORK_TOOLS[held.id]?.lifeSeconds??held.left)-held.left);}
   }else if(!initial&&p?.team===u.team)inc(r.toolDisappearedWhileAlive,p.id);
  }}
  priorTools.clear();for(const[k,v]of current)priorTools.set(k,v);
 };
 observe(true);const slice=g.stepSlice.bind(g);
 g.stepSlice=(...args)=>{const value=slice(...args);observe();return value;};
 return{row,deliveries};
}
export function runAge(age,seed,seconds){
 const rng=seededRandom(seed),oldRandom=Math.random;Math.random=rng.next;
 try{
  const g=new Game(),args=newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal',yearLength:600}));
  g.reset(seed,21,args.request);g.enterIsland();if(args.wildCraft)enableWildCraft(g);
  const stagedMethods=stageAge(g,age);
  assert.ok(applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true}).accepted);
  g.state.speed=512;g.state.paused=false;
  const start=g.state.tribes.map(t=>({team:t.id,name:t.name,...snapshot(g,t)})),observer=productionObserver(g),started=performance.now(),startT=g.state.time;
  let stop='target';while(g.state.time-startT<seconds&&!g.state.ended){const time=g.state.time;g.step(1/30);if(g.simulationErrors.length){stop='simulation-error';break;}if(g.state.time<=time&&!g.state.ended){stop='stalled';break;}}
  if(g.state.ended)stop='ended';
  let strictSave='pass',saveError=null;try{const raw=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSave(raw);const loaded=decodeGame(raw);assert.equal(loaded.state.time,g.state.time);assert.equal(loaded.state.fullAutonomy,true);}catch(e){strictSave='fail';saveError=String(e?.reason??e?.message??e);}
  const teams=g.state.tribes.map(t=>{const before=start.find(x=>x.team===t.id),after=snapshot(g,t);return{team:t.id,name:t.name,before,after,stockDelta:totals(before?.stock??{},after.stock),...observer.row(t.id),pending:(g.state.production?.projects??[]).filter(p=>p.team===t.id&&!['complete','lost'].includes(p.phase)).map(p=>({recipe:p.recipe,phase:p.phase,progress:p.progress,reason:p.blockedReason}))};});
  return{age,ageName:AGE_NAMES[age],seed,stage:age?'age and methods only; initial stock unchanged':'natural new world',stagedMethods,stop,time:g.state.time-startT,wallSeconds:(performance.now()-started)/1000,strictSave,saveError,errors:g.simulationErrors,teams,deliveries:observer.deliveries};
 }finally{Math.random=oldRandom;}
}
export function csvFor(results){
 const lines=[csvRow(['age','seed','team','society','start_age','end_age','sim_seconds','people_start','people_end','food_end','sites_json','era_goods_made_json','era_goods_paid_inputs_json','era_goods_trade_receipts_json','completed_deals','tool_issue_json','tool_wear_seconds_json','tool_break_signal_json','tool_disappearance_unconfirmed_json','batch_start_json','batch_complete_json','lost_json','pending_json','stock_delta_json','strict_save','stop'])];
 for(const r of results)for(const t of r.teams){const pick=s=>Object.fromEntries(ERA_GOODS[r.age].filter(k=>s[k]!==undefined).map(k=>[k,s[k]])),j=x=>JSON.stringify(x);
  lines.push(csvRow([r.ageName,r.seed,t.team,t.name,t.before?.age,t.after.age,r.time,t.before?.people,t.after.people,t.after.food,j(t.after.sites),j(pick({...t.made,...t.foodMade})),j(pick(t.paidInputs)),j(pick(t.receivedTrade)),t.completedDeals,j(t.toolIssued),j(t.toolWearSeconds),j(t.toolBreakSignals),j(t.toolDisappearedWhileAlive),j(t.started),j(t.completed),j(t.lost),j(t.pending),j(t.stockDelta),r.strictSave,r.stop]));
 }
 return lines.join('');
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const args=Object.fromEntries(process.argv.slice(2).map(x=>x.replace(/^--/,'').split('='))),out=resolve(args.out??'/tmp/hw-age-audit'),seed=Number(args.seed??42),seconds=Number(args.seconds??600),ages=(args.ages??'0,1,2,3,4,5,6,7').split(',').map(Number);
 assert.ok(Number.isFinite(seconds)&&seconds>0&&ages.every(x=>Number.isInteger(x)&&x>=0&&x<AGE_NAMES.length));
 mkdirSync(out,{recursive:true});const results=[];assert.ok(!existsSync(join(out,`seed-${seed}-age-audit.csv`)),'refusing to overwrite evidence');
 for(const age of ages){const result=runAge(age,seed,seconds);results.push(result);writeFileSync(join(out,`seed-${seed}-age-${age}.json`),JSON.stringify(result,null,2),{flag:'wx'});writeFileSync(join(out,`seed-${seed}-age-audit.csv`),csvFor(results));
 console.log(JSON.stringify({age,seed,time:result.time,wallSeconds:result.wallSeconds,stop:result.stop,strictSave:result.strictSave,player:result.teams[0]?.after.people,deliveries:result.deliveries.length,actualAges:result.teams.map(t=>[t.team,t.after.age]),saveError:result.saveError}));}
}
