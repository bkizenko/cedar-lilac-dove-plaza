/** Natural Full Auto witness; no scenario grants or game edits.
 * node --import ./scripts/game-loader.mjs scripts/year100-witness.mjs --out=/tmp/hw-witness --seeds=5,42,777,123456,34567 --years=100
 * Optional --wall-seconds=N limits EACH seed, and records a partial, never a pass.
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
import {gameSnapshot,decodeGame,encodeGame,validateGameSave} from '../src/game/persistence.ts';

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
export function makeWitness(g){
 const measures=new Map(), lastDeaths=new Map(), combat=new WeakSet(), births=new Set(), seenTrade=new Set(), receipts=new Map(), seenRaid=new Set(), wars=new Set(), lastPop=new Map(), events=[];
 const get=t=>{if(!measures.has(t))measures.set(t,blank());return measures.get(t);};
 const pairKey=(a,b)=>[a,b].sort((x,y)=>x-y).join(':');
 const activePairs=()=>{const ts=g.state.tribes.filter(t=>t.id!==3&&t.alive);return ts.flatMap((a,i)=>ts.slice(i+1).filter(b=>g.isFoe(a.id,b.id)).map(b=>pairKey(a.id,b.id)));};
 for(const p of activePairs())wars.add(p);
 for(const t of g.state.tribes)lastPop.set(t.id,population(g,t.id));
 const origBirth=g.attemptBirth.bind(g);
 g.attemptBirth=tr=>{const before=g.state.nextId;const result=origBirth(tr);if(result){get(tr.id).births++;for(const u of g.state.units)if(u.id>=before&&u.team===tr.id&&u.maturesAt!==undefined)births.add(u.id);}return result;};
 const origDamage=g.applyCombatDamage.bind(g);
 g.applyCombatDamage=(team,target,...rest)=>{const alive=target.kind==='unit'&&target.hp>0;const r=origDamage(team,target,...rest);if(alive&&target.hp<=0)combat.add(target);return r;};
 const initialReceipts=g.state.tradeNeeds?.receipts??[];let receiptHigh=initialReceipts.at(-1)?.id??0;
 for(const r of initialReceipts)if(['paid','delivered'].includes(r.stage)){const list=receipts.get(r.offerId)??[];list.push(r);receipts.set(r.offerId,list);}
 for(const o of g.state.tradeNeeds?.offers??[])if(o.phase==='complete')seenTrade.add(o.id);
 for(const c of g.state.rivalInvasion?.campaigns??[])if(['marching','siege','won'].includes(c.phase))seenRaid.add(c.id);
 let lastWave=g.state.raidWave??0;
 let nextHealth=Math.floor(g.state.time/60)*60+60;
 const beforeSlice=()=>new Map(g.state.units.filter(u=>u.hp>0&&u.type!=='leader').map(u=>[u.id,{u,team:u.team}]));
 function afterSlice(before){
  const st=g.state, now=beforeSlice();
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
  const current=new Set(activePairs());for(const key of current)if(!wars.has(key)){for(const t of key.split(':').map(Number))get(t).warStarts++;events.push({kind:'war-start',at:st.time,pair:key});}wars.clear();for(const key of current)wars.add(key);
  // Count an invasion once when it actually leaves preparation, not merely on proposal.
  for(const c of st.rivalInvasion?.campaigns??[])if(!seenRaid.has(c.id)&&['marching','siege','won'].includes(c.phase)){seenRaid.add(c.id);get(c.target).raids++;}
  if((st.raidWave??0)>lastWave){get(0).raidWaves+=st.raidWave-lastWave;events.push({kind:'raid-wave',at:st.time,wave:st.raidWave});lastWave=st.raidWave;}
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
function checkpoint(g,rng,path,healthyPath){
 // Standard save path on an isolated reconstructed copy: never invoke mutating save reconciliation on the uninterrupted witness.
 const savedRng=rng.state;
 try{const raw=JSON.parse(JSON.stringify(gameSnapshot(g)));const restored=decodeGame(raw);const normalized=JSON.parse(JSON.stringify(encodeGame(restored)));validateGameSave(normalized);const check=decodeGame(normalized);assert.equal(check.state.time,g.state.time,'checkpoint clock');for(const t of g.state.tribes)assert.equal(population(check,t.id),population(g,t.id),'checkpoint population team '+t.id);const envelope={rng:savedRng,save:normalized};writeFileSync(path+'.tmp',JSON.stringify(envelope));renameSync(path+'.tmp',path);
 const residents=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type!=='leader'), t=g.tribe(0);
 const healthy=residents.length>0&&readyNourishment(t,0)>0&&(t.survival?.waterLiters??1)>0&&residents.filter(u=>(u.hunger??0)>60||(u.thirstSeconds??0)>60).length<residents.length/4;
 if(healthy){copyFileSync(path,healthyPath+'.tmp');renameSync(healthyPath+'.tmp',healthyPath);}
 return {ok:true,file:path,time:g.state.time,people:population(g,0),healthy};}
 catch(e){return{ok:false,time:g.state.time,error:String(e?.reason??e?.message??e)};}finally{rng.restore(savedRng);}
}
export function runSeed(seed,years,out,wallSeconds=Infinity,resumeFrom){
 const rng=seededRandom(seed),oldRandom=Math.random;Math.random=rng.next;
 const started=performance.now(),csv=join(out,`seed-${seed}.csv`),eventPath=join(out,`seed-${seed}.events.json`),save=join(out,`seed-${seed}.checkpoint.json`),summaryPath=join(out,`seed-${seed}.summary.json`),healthySave=join(out,`seed-${seed}.healthy.json`);
 try{
  const args=newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal',yearLength:600}));
  let g;
  if(resumeFrom){const env=JSON.parse(readFileSync(join(resumeFrom,`seed-${seed}.checkpoint.json`),'utf8'));g=decodeGame(env.save);rng.restore(env.rng);assert.equal(g.state.seed,seed);assert.equal(yearSecondsOf(g.state),600);assert.equal(g.state.speed,512);assert.equal(g.state.fullAutonomy,true);assert.ok(!g.state.ended);g.state.paused=false;}
  else{g=new Game();g.reset(seed,21,args.request);g.enterIsland();if(args.wildCraft)enableWildCraft(g);assert.ok(applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true}).accepted);g.state.speed=512;g.state.paused=false;}
  const startingYear=Math.floor(g.state.time/yearSecondsOf(g.state));
  let w=makeWitness(g),year=startingYear+1,stop='target',lastCheck=null,saveFailures=[],annual=[];
  writeFileSync(csv,csvRow(CSV_FIELDS));const write=(kind,y,reset=true)=>{const rows=w.sample(seed,y,kind,reset);appendFileSync(csv,rows.map(csvRow).join(''));const mine=rows.find(r=>r[4]===0);console.log(JSON.stringify({seed,year:y,sample:kind,time:+mine[3],people:mine[6],food:+mine[CSV_FIELDS.indexOf('food')],water:mine[CSV_FIELDS.indexOf('water_liters')],deaths:mine[10]}));return mine;};
  write(resumeFrom?'resume':'start',startingYear);lastCheck=checkpoint(g,rng,save,healthySave);if(!lastCheck.ok)saveFailures.push(lastCheck);
  const Y=yearSecondsOf(g.state);
  while(g.state.time<years*Y&&!g.state.ended){
   if((performance.now()-started)/1000>=wallSeconds){stop='wall-limit';break;}
   const t=g.state.time;g.step(1/30);
   if(g.simulationErrors.length){stop='simulation-error';break;}
   if(g.state.time<=t&&!g.state.ended){stop='paused-or-stalled';break;}
   if(g.state.time>=year*Y){const row=write('year-end',year);annual.push({year,people:row[6],food:+row[CSV_FIELDS.indexOf('food')]});year++;if(population(g,0)>0&&!g.state.ended){const c=checkpoint(g,rng,save,healthySave);if(c.ok)lastCheck=c;else saveFailures.push(c);}}
  }
  if(g.state.ended)stop=population(g,0)===0?'player-extinct':'game-ended';
  write('terminal',Math.floor(g.state.time/Y)+1,false);
  const summary={seed,stop,startingYear,yearsCompleted:year-1,simSeconds:g.state.time,wallSeconds:(performance.now()-started)/1000,people:population(g,0),annual,extinctions:w.events.filter(e=>e.kind==='extinction'),recentNativePlayerLosses:g.state.villageLosses??[],lastCheckpoint:lastCheck,saveFailures,simulationErrors:g.simulationErrors,endReason:g.state.endReason,year35:year>35?'observed; inspect annual rows':'not reached',replay:'not run'};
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
 const resumeFrom=opt('resume-from',undefined);
 const seeds=opt('seeds','5,42,777,123456,34567').split(',').map(Number),years=Number(opt('years',100)),seconds=Number(opt('wall-seconds','Infinity')),out=resolve(opt('out','/tmp/hearthwild-year100'));
 assert.ok(seeds.every(Number.isSafeInteger)&&Number.isInteger(years)&&years>=1&&years<=100&&seconds>0);
 mkdirSync(out,{recursive:true});assert.ok(!existsSync(join(out,'run.json')),'choose a new output directory; existing witness is preserved');
 const meta={base:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),node:process.version,seeds,years,wallSeconds:seconds===Infinity?null:seconds,mode:'Normal Rapid 512x native Full Auto; no grants',resumeFrom:resumeFrom??null,results:[]};writeFileSync(join(out,'run.json'),JSON.stringify(meta,null,2));
 for(const seed of seeds){try{const {replay,recentNativePlayerLosses,...summary}=runSeed(seed,years,out,seconds,resumeFrom);meta.results.push({...summary,replay:typeof replay==='object'?{from:replay.from,to:replay.to,reproduced:replay.reproduced,error:replay.error}:replay});}catch(e){meta.results.push({seed,stop:'error',error:String(e?.stack??e)});}writeFileSync(join(out,'run.json'),JSON.stringify(meta,null,2));}
 console.log(JSON.stringify(meta,null,2));
 if(meta.results.some(r=>!['target','player-extinct'].includes(r.stop)))process.exitCode=1;
}
