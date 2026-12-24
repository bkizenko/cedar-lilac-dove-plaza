/** Natural Full Auto witness; no scenario grants or game edits.
 * node --import ./scripts/game-loader.mjs scripts/year100-witness.mjs --out=/tmp/hw-witness --seeds=5,42,777,123456,34567 --years=100
 * Optional --wall-seconds=N limits EACH seed, and records a partial, never a pass.
 * --reload-yearly uses the native write path, validates strictly, and actually resumes from every checkpoint.
 * --resume-from=/tmp/previous-run starts a new segment from that run’s last validated annual checkpoint.
 * Saves/checkpoints are disposable synthetic campaigns, not the player's saves.
 */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,appendFileSync,renameSync,readFileSync,existsSync,copyFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {yearSecondsOf} from '../src/game/calendarPacing.ts';
import {readyNourishment} from '../src/game/pantry.ts';
import {deathCauseOf} from '../src/game/deathCause.ts';
import {serializeStoredSave,parseStoredSave} from '../src/game/storageCodec.ts';
import {gameSnapshot,decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';

export const CAUSES=['hunger','thirst','cold','illness','combat','age','unrest','wildlife','other'];
export const csvCell=v=>'"'+String(v??'').replaceAll('"','""')+'"';
export const csvRow=values=>values.map(csvCell).join(',')+'\n';
export function seededRandom(seed){
 let state=seed>>>0;
 return {next:()=>{state=(state+0x6d2b79f5)|0;let t=Math.imul(state^(state>>>15),1|state);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;},get state(){return state>>>0;},restore:v=>{state=v>>>0;}};
}
const blank=()=>({births:0,arrivals:0,departures:0,deaths:0,confirmed:{},inferred:{},raids:0,raidWaves:0,warStarts:0,trades:0,tradeGoods:{},tradeReceived:{}});
const inc=(obj,key,n=1)=>{obj[key]=(obj[key]??0)+n;};
export function population(g,team){return g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type!=='leader').length;}
export const CSV_FIELDS=['seed','calendar_year','sample','sim_seconds','team','society','people','births','arrivals','departures','deaths',...CAUSES.map(c=>'confirmed_'+c),...CAUSES.map(c=>'inferred_'+c),'food','ready_nourishment','water_liters','war_starts','active_wars','incoming_raid_campaigns','player_raid_waves','completed_needs_trades','completed_trade_goods_qty_json','trade_received_qty_json','finished_towns','finished_buildings','highest_age'];
// Read-only instrumentation. Keep a reference to each living body across the native slice;
// disappearing alive bodies are departures, never silently counted as deaths.
export function makeWitness(g,events=[]){
 const measures=new Map(), lastDeaths=new Map(), combat=new WeakSet(), births=new Set(), seenTrade=new Set(), receipts=new Map(), seenRaid=new Set(), wars=new Set(), lastPop=new Map();
 const get=t=>{if(!measures.has(t))measures.set(t,blank());return measures.get(t);};
 const pairKey=(a,b)=>[a,b].sort((x,y)=>x-y).join(':');
 const activePairs=()=>{const ts=g.state.tribes.filter(t=>t.id!==3&&t.alive);return ts.flatMap((a,i)=>ts.slice(i+1).filter(b=>g.isFoe(a.id,b.id)).map(b=>pairKey(a.id,b.id)));};
 for(const p of activePairs())wars.add(p);
 for(const t of g.state.tribes)lastPop.set(t.id,population(g,t.id));
 const origBirth=g.attemptBirth.bind(g);
 g.attemptBirth=tr=>{const before=g.state.nextId;const result=origBirth(tr);if(result){get(tr.id).births++;for(const u of g.state.units)if(u.id>=before&&u.team===tr.id&&u.maturesAt!==undefined)births.add(u.id);}return result;};
 const origDamage=g.applyCombatDamage.bind(g);
 g.applyCombatDamage=(team,target,...rest)=>{const alive=target.kind==='unit'&&target.hp>0;const r=origDamage(team,target,...rest);if(alive&&target.hp<=0)combat.add(target);return r;};
 // Keep the ruler's bounded native log before it rotates; never manufacture
 // intent from a hypothetical alternative or a hostile pair.
 const lastDeed=new Map(),activePlans=new Map(),priorDecisions=new Map();
 const captureStrategy=(record=true)=>{
  for(const [id,mind] of Object.entries(g.state.strategy?.teams??{})){
   const team=Number(id),step=mind.steps?.[mind.at],deeds=mind.deeds??[],last=deeds.at(-1);
   const old=lastDeed.get(team);if(last===old)continue;lastDeed.set(team,last);
   const index=old?deeds.findIndex(d=>d===old||d.t===old.t&&d.text===old.text):-1;
   for(const d of deeds.slice(index+1)){
    const evidence={kind:'ruler-deed',team,at:d.t,text:d.text};
    if(record)events.push(evidence);
   }
   const signature=step&&['raid','take','demand'].includes(step.v)&&Number.isInteger(step.to)?`${step.v}:${step.to}:${mind.stepAt}`:null;
   if(signature&&signature!==activePlans.get(team)){
    const name=g.state.tribes.find(t=>t.id===step.to)?.name??'';
    const phrase=step.v==='demand'?`make ${name} pay tribute`:`${step.v} ${name}`;
    const matches=d=>{
     if(d.t>g.state.time||d.t<mind.stepAt-1)return false;
     const enacted=d.text.split('. The other thought')[0];
     return ['resolved to ','now to '].some(prefix=>enacted.includes(prefix+phrase+',')||enacted.endsWith(prefix+phrase));
    };
    const decision=deeds.findLast(matches),match=!!decision;
    if(match&&name){const evidence={kind:'ruler-conflict-resolution',team,target:step.to,verb:step.v,at:decision.t,text:decision.text};priorDecisions.set(team+':'+step.to,evidence);if(record)events.push(evidence);}
   }
   activePlans.set(team,signature);
  }
 };
 // Earlier segment decisions are still valid evidence after a native reload.
 for(const e of events)if(e.kind==='ruler-conflict-resolution')priorDecisions.set(e.team+':'+e.target,e);
 captureStrategy(false);
 const conflictEvidence=(a,b,at)=>[priorDecisions.get(a+':'+b),priorDecisions.get(b+':'+a)].filter(d=>d&&d.at<=at);
 const initialReceipts=g.state.tradeNeeds?.receipts??[];let receiptHigh=initialReceipts.at(-1)?.id??0;
 for(const r of initialReceipts)if(['paid','delivered'].includes(r.stage)){const list=receipts.get(r.offerId)??[];list.push(r);receipts.set(r.offerId,list);}
 for(const o of g.state.tradeNeeds?.offers??[])if(o.phase==='complete')seenTrade.add(o.id);
 for(const c of g.state.rivalInvasion?.campaigns??[])if(['marching','siege','won'].includes(c.phase))seenRaid.add(c.id);
 let lastWave=g.state.raidWave??0;
 let nextHealth=Math.floor(g.state.time/60)*60+60;
 const beforeSlice=()=>new Map(g.state.units.filter(u=>u.hp>0&&u.type!=='leader').map(u=>[u.id,{u,team:u.team}]));
 function afterSlice(before){
  const st=g.state, now=beforeSlice();captureStrategy();
  // Engine-native player loss journal reports exact marked causes, including age and combat.
  const previous=st.villageLosses??[];
  for(const r of previous){const key=r.at+'|'+r.cause, old=lastDeaths.get(key)??0;if(r.count>old){inc(get(0).confirmed,r.cause,r.count-old);lastDeaths.set(key,r.count);}}
  // Avoid recounting pre-observer records when replaying a checkpoint.
  for(const [id,{u,team}] of before){
   if(u.hp<=0){get(team).deaths++;let cause='other';
    if(team!==0){cause=combat.has(u)?'combat':deathCauseOf(u);inc(combat.has(u)?get(team).confirmed:get(team).inferred,cause);}
    events.push({kind:'death',at:st.time,team,id,cause:team===0?'see native player loss journal':cause,hunger:u.hunger??0,thirst:u.thirstSeconds??0,cold:u.coldSeconds??0,job:u.job,order:u.order,reason:u.workReason});
   }else if(!now.has(id)||now.get(id).team!==team)get(team).departures++;
  }
  for(const [id,{team}] of now)if((!before.has(id)||before.get(id).team!==team)&&!births.has(id))get(team).arrivals++;
  births.clear();
  const current=new Set(activePairs());for(const key of current)if(!wars.has(key)){for(const t of key.split(':').map(Number))get(t).warStarts++;const [a,b]=key.split(':').map(Number);events.push({kind:'war-start',at:st.time,pair:key,priorResolutions:conflictEvidence(a,b,st.time)});}wars.clear();for(const key of current)wars.add(key);
  // Count an invasion once when it actually leaves preparation, not merely on proposal.
  for(const c of st.rivalInvasion?.campaigns??[])if(!seenRaid.has(c.id)&&['marching','siege','won'].includes(c.phase)){seenRaid.add(c.id);get(c.target).raids++;events.push({kind:'invasion-marches',at:st.time,id:c.id,team:c.team,target:c.target,createdAt:c.createdAt,reason:c.reason,priorResolutions:conflictEvidence(c.team,c.target,st.time).filter(d=>d.team===c.team)});}
  if((st.raidWave??0)>lastWave){get(0).raidWaves+=st.raidWave-lastWave;events.push({kind:'raid-wave',at:st.time,wave:st.raidWave,attribution:'frontier wave: no initiating ruler ID on wave counter'});lastWave=st.raidWave;}
  if(st.time>=nextHealth){nextHealth+=60;for(const t of st.tribes){const us=st.units.filter(u=>u.team===t.id&&u.hp>0&&u.type!=='leader');if(us.length)events.push({kind:'health-sample',at:st.time,team:t.id,people:us.length,food:t.food,ready:readyNourishment(t,t.id),water:t.survival?.waterLiters??null,hungry:us.filter(u=>(u.hunger??0)>60).length,thirsty:us.filter(u=>(u.thirstSeconds??0)>60).length,injured:us.filter(u=>u.hp<u.maxHp/2).length,sheltered:us.filter(u=>u.shelterId!==undefined).length,foodWorkers:us.filter(u=>u.job==='food'&&!u.emergency&&!u.militia).length});}}
  for(const r of st.tradeNeeds?.receipts??[])if(r.id>receiptHigh){receiptHigh=r.id;if(['paid','delivered'].includes(r.stage)){const list=receipts.get(r.offerId)??[];list.push(r);receipts.set(r.offerId,list);inc(get(r.team).tradeReceived,r.kind,r.amount);}}
  for(const o of st.tradeNeeds?.offers??[])if(o.phase==='complete'&&!seenTrade.has(o.id)){seenTrade.add(o.id);for(const t of [o.from,o.to])get(t).trades++;for(const r of receipts.get(o.id)??[])inc(get(r.team).tradeGoods,r.kind,r.amount);receipts.delete(o.id);}
  for(const t of st.tribes){const n=population(g,t.id),prior=lastPop.get(t.id);if(prior>0&&!n)events.push({kind:'extinction',team:t.id,at:st.time,year:Math.floor(st.time/yearSecondsOf(st))+1,food:t.food,ready:readyNourishment(t,t.id),water:t.survival?.waterLiters??null});lastPop.set(t.id,n);}
 }
 for(const r of g.state.villageLosses??[])lastDeaths.set(r.at+'|'+r.cause,r.count);
 // Wrapper observes every actual production slice, even within one 512x frame.
 const slice=g.stepSlice.bind(g);
 g.stepSlice=(...args)=>{const before=beforeSlice();const r=slice(...args);afterSlice(before);return r;};
 const sample=(seed,year,kind,reset=true)=>{const st=g.state,rows=st.tribes.map(t=>{const m=get(t.id),bs=st.buildings.filter(b=>b.team===t.id&&b.hp>0&&g.finished(b));const active=[...wars].filter(p=>p.split(':').includes(String(t.id))).length;return [seed,year,kind,st.time.toFixed(3),t.id,t.name,population(g,t.id),m.births,m.arrivals,m.departures,m.deaths,...CAUSES.map(c=>m.confirmed[c]??0),...CAUSES.map(c=>m.inferred[c]??0),t.food.toFixed(3),readyNourishment(t,t.id).toFixed(3),t.survival?.waterLiters?.toFixed(3)??'',m.warStarts,active,m.raids,m.raidWaves,m.trades,JSON.stringify(m.tradeGoods),JSON.stringify(m.tradeReceived),bs.filter(b=>b.type==='townhall').length,bs.length,t.age];});if(reset)measures.clear();return rows;};
 return{sample,events,measures};
}
export function checkpoint(g,rng,path,healthyPath,reload=false){
 // On reload trials encode the actual disposable game exactly as manual save
 // does. No lenient validation or repair before the strict check.
 const savedRng=rng.state;
 let raw,stage='snapshot';
 try{
  raw=JSON.parse(JSON.stringify(reload?encodeGame(g):gameSnapshot(g)));
  stage='strict write';validateGameSnapshotForWrite(raw);
  stage='stored codec';const parsed=parseStoredSave(serializeStoredSave(raw));assert.deepEqual(parsed,raw,'lossless stored codec');
  stage='decode';const restored=decodeGame(parsed);
  stage='continuity';assert.equal(restored.state.time,g.state.time,'checkpoint clock');assert.equal(restored.state.speed,g.state.speed,'saved speed');assert.equal(restored.state.fullAutonomy,g.state.fullAutonomy,'saved Auto mode');
  for(const t of g.state.tribes){assert.equal(population(restored,t.id),population(g,t.id),'checkpoint population team '+t.id);const stock=restored.tribe(t.id);for(const k of ['food','wood','stone','copper','iron'])assert.equal(stock[k],t[k],`team ${t.id} ${k}`);}
  stage='second strict write';const normalized=JSON.parse(JSON.stringify(encodeGame(restored)));validateGameSnapshotForWrite(normalized);
  const envelope={rng:savedRng,save:raw};writeFileSync(path+'.tmp',JSON.stringify(envelope));renameSync(path+'.tmp',path);
  const residents=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type!=='leader'), t=g.tribe(0);
  const healthy=residents.length>0&&readyNourishment(t,0)>0&&(t.survival?.waterLiters??1)>0&&residents.filter(u=>(u.hunger??0)>60||(u.thirstSeconds??0)>60).length<residents.length/4;
  if(healthy){copyFileSync(path,healthyPath+'.tmp');renameSync(healthyPath+'.tmp',healthyPath);}
  return {result:{ok:true,file:path,time:g.state.time,people:population(g,0),healthy},loaded:restored};
 }catch(e){
  // Keep the first exact rejected synthetic checkpoint, never overwrite a
  // healthy checkpoint, and never disguise a strict failure as a reload pass.
  const failed=path+'.rejected.json';if(raw&&!existsSync(failed))writeFileSync(failed,JSON.stringify({rng:savedRng,stage,error:String(e?.reason??e?.message??e),save:raw}),{flag:'wx'});
  return{result:{ok:false,time:g.state.time,stage,error:String(e?.reason??e?.message??e),rejected:raw?failed:undefined}};
 }finally{rng.restore(savedRng);}
}
export function runSeed(seed,years,out,wallSeconds=Infinity,resumeFrom,reloadYearly=false){
 const rng=seededRandom(seed),oldRandom=Math.random;Math.random=rng.next;
 const started=performance.now(),csv=join(out,`seed-${seed}.csv`),eventPath=join(out,`seed-${seed}.events.json`),save=join(out,`seed-${seed}.checkpoint.json`),summaryPath=join(out,`seed-${seed}.summary.json`),healthySave=join(out,`seed-${seed}.healthy.json`);
 try{
  const args=newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal',yearLength:600}));
  let g;
  if(resumeFrom){const env=JSON.parse(readFileSync(join(resumeFrom,`seed-${seed}.checkpoint.json`),'utf8'));g=decodeGame(env.save);rng.restore(env.rng);assert.equal(g.state.seed,seed);assert.equal(yearSecondsOf(g.state),600);assert.equal(g.state.speed,512);assert.equal(g.state.fullAutonomy,true);assert.ok(!g.state.ended);g.state.paused=false;}
  else{g=new Game();g.reset(seed,21,args.request);g.enterIsland();if(args.wildCraft)enableWildCraft(g);assert.ok(applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true}).accepted);g.state.speed=512;g.state.paused=false;}
  const actualStartTime=g.state.time,startingYear=Math.floor(g.state.time/yearSecondsOf(g.state));
  const events=[];let w=makeWitness(g,events),year=startingYear+1,stop='target',lastCheck=null,saveFailures=[],annual=[],checkpointCount=0,reloadCount=0,stepMs=0;
  writeFileSync(csv,csvRow(CSV_FIELDS));const write=(kind,y,reset=true)=>{const rows=w.sample(seed,y,kind,reset);appendFileSync(csv,rows.map(csvRow).join(''));const mine=rows.find(r=>r[4]===0);console.log(JSON.stringify({seed,year:y,sample:kind,time:+mine[3],people:mine[6],food:+mine[CSV_FIELDS.indexOf('food')],water:mine[CSV_FIELDS.indexOf('water_liters')],deaths:mine[10]}));return mine;};
  const doCheckpoint=()=>{
   const {result,loaded}=checkpoint(g,rng,save,healthySave,reloadYearly);checkpointCount++;
   if(!result.ok){saveFailures.push(result);if(reloadYearly)stop='strict-save-failed';return false;}
   lastCheck=result;
   if(reloadYearly){g=loaded;g.state.paused=false;w=makeWitness(g,events);reloadCount++;}
   return true;
  };
  write(resumeFrom?'resume':'start',startingYear);doCheckpoint();
  const Y=yearSecondsOf(g.state);
  while(g.state.time<years*Y&&!g.state.ended&&stop!=='strict-save-failed'){
   if((performance.now()-started)/1000>=wallSeconds){stop='wall-limit';break;}
   const t=g.state.time,stepStart=performance.now();g.step(1/30);stepMs+=performance.now()-stepStart;
   if(g.simulationErrors.length){stop='simulation-error';break;}
   if(g.state.time<=t&&!g.state.ended){stop='paused-or-stalled';break;}
   if(g.state.time>=year*Y){const row=write('year-end',year);annual.push({year,people:row[6],food:+row[CSV_FIELDS.indexOf('food')]});year++;if(population(g,0)>0&&!g.state.ended)doCheckpoint();}
  }
  if(g.state.ended)stop=population(g,0)===0?'player-extinct':'game-ended';
  write('terminal',Math.floor(g.state.time/Y)+1,false);
  const summary={seed,stop,startingYear,checkpointCount,reloadCount,stepWallSeconds:stepMs/1000,simulationSecondsPerStepWallSecond:stepMs>0?(g.state.time-actualStartTime)/(stepMs/1000):null,yearsCompleted:year-1,simSeconds:g.state.time,wallSeconds:(performance.now()-started)/1000,people:population(g,0),annual,extinctions:w.events.filter(e=>e.kind==='extinction'),recentNativePlayerLosses:g.state.villageLosses??[],lastCheckpoint:lastCheck,saveFailures,simulationErrors:g.simulationErrors,endReason:g.state.endReason,year35:year>35?'observed; inspect annual rows':'not reached',replay:'not run'};
  // A terminal loss warrants a bounded checkpoint replay, and must not be declared reproduced unless it actually matches.
  if(stop==='player-extinct'&&lastCheck?.ok&&existsSync(save)){
   try{const replayFrom=existsSync(healthySave)?healthySave:save;const env=JSON.parse(readFileSync(replayFrom,'utf8'));const fromTime=env.save.state.time;const replay=decodeGame(env.save);rng.restore(env.rng);const rw=makeWitness(replay);const deadline=started+wallSeconds*1000;while(replay.state.time<g.state.time&&!replay.state.ended&&performance.now()<deadline){const t=replay.state.time;replay.step(1/30);if(replay.state.time<=t||replay.simulationErrors.length)break;}
    summary.replay={from:fromTime,to:replay.state.time,people:population(replay,0),reproduced:population(replay,0)===0&&Math.abs(replay.state.time-g.state.time)<30,nativeLosses:replay.state.villageLosses??[],events:rw.events};
   }catch(e){summary.replay={error:String(e?.message??e)};}
  }
  writeFileSync(eventPath,JSON.stringify(w.events,null,2));writeFileSync(summaryPath,JSON.stringify(summary,null,2));return summary;
 }finally{Math.random=oldRandom;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const opt=(key,d)=>process.argv.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)??d;
 const resumeFrom=opt('resume-from',undefined),reloadYearly=process.argv.includes('--reload-yearly');
 const seeds=opt('seeds','5,42,777,123456,34567').split(',').map(Number),years=Number(opt('years',100)),seconds=Number(opt('wall-seconds','Infinity')),out=resolve(opt('out','/tmp/hearthwild-year100'));
 assert.ok(seeds.every(Number.isSafeInteger)&&Number.isInteger(years)&&years>=1&&years<=100&&seconds>0);
 mkdirSync(out,{recursive:true});assert.ok(!existsSync(join(out,'run.json')),'choose a new output directory; existing witness is preserved');
 const meta={base:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),node:process.version,seeds,years,wallSeconds:seconds===Infinity?null:seconds,mode:'Normal Rapid 512x native Full Auto; no grants',resumeFrom:resumeFrom??null,reloadYearly,results:[]};writeFileSync(join(out,'run.json'),JSON.stringify(meta,null,2));
 for(const seed of seeds){try{const {replay,recentNativePlayerLosses,...summary}=runSeed(seed,years,out,seconds,resumeFrom,reloadYearly);meta.results.push({...summary,replay:typeof replay==='object'?{from:replay.from,to:replay.to,reproduced:replay.reproduced,error:replay.error}:replay});}catch(e){meta.results.push({seed,stop:'error',error:String(e?.stack??e)});}writeFileSync(join(out,'run.json'),JSON.stringify(meta,null,2));}
 console.log(JSON.stringify(meta,null,2));
 if(meta.results.some(r=>!['target','player-extinct'].includes(r.stop)||r.saveFailures?.length))process.exitCode=1;
}
