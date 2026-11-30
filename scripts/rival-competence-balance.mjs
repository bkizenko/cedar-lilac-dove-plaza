// Balance harness for the rival competence profile (src/game/rivalCompetence.ts).
// Simulates N seeded worlds and reports each rival's size over time against an unguided player (a founded hall on default auto work, never ordered).
//   node --import ./scripts/game-loader.mjs scripts/rival-competence-balance.mjs [--worlds 6] [--seconds 4800] [--every 600] [--difficulty normal]
//        [--seed 1] [--jobs 2] [--legacy] [--mid 3600] [--player bot|flat] [--json]
// --player bot (default) plays the baseline as a plausible unguided human (scripts/novice-player-bot.mjs: Auto work plus a novice's huts, fields,
// threshing floor and store, placed through the public calls); --player flat is the old baseline that only founds a hall and never orders anything.
// --legacy deletes the profile after the world is built, so rivals behave as they did before the feature (baseline for comparison).
// Each world replaces Math.random with a seeded generator, so a run is reproducible. Output: one table per world, then a summary with the
// share of worlds where the strongest rival out-grew the player at the mid-game checkpoint. Constants in rivalCompetence.ts are guesses: re-run after tuning.
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];},flag=k=>args.includes('--'+k);
const worlds=Number(opt('worlds',6)),seconds=Number(opt('seconds',4800)),every=Number(opt('every',600)),difficulty=opt('difficulty','normal'),seed0=Number(opt('seed',1)),jobs=Number(opt('jobs',2)),mid=Number(opt('mid',3600));

async function runWorld(seed){
 const {Game}=await import('../src/game/sim.ts');const {isRivalTeam}=await import('../src/game/factions.ts');
 const {answerEncounter}=await import('../src/game/encounters.ts');const {overallOf,tierOf}=await import('../src/game/rivalCompetence.ts');
 let n=(seed*2654435761)>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
 const {makeNovicePlayerBot}=await import('./novice-player-bot.mjs');
 const g=new Game();g.reset(seed*101+7,14,{size:1040,layout:'pangaea',difficulty});g.enterAsBand();g.checkVictory=()=>{};
 if(flag('legacy'))delete g.state.rivalCompetence;
 g.state.autoWorkEnabled=true;
 const home=g.campOf(0),food=[...g.state.forage].sort((a,b)=>Math.hypot(a.x-home.x,a.z-home.z)-Math.hypot(b.x-home.x,b.z-home.z))[0];
 let placed=false;for(const r of [8,12,16,22])for(let i=0;i<16&&!placed;i++){const a=i/16*Math.PI*2;placed=g.placeBuilding('townhall',food.x+Math.cos(a)*r,food.z+Math.sin(a)*r,0);}
 const rivals=g.state.tribes.filter(t=>isRivalTeam(t.id)).map(t=>t.id);
 const prof=g.state.rivalCompetence?.profiles||{};
 const bot=opt('player','bot')==='bot'?makeNovicePlayerBot(g,{seed}):null;
 const rows=[];
 const sample=()=>({t:Math.round(g.state.time),player:g.popNow(0),playerBuildings:g.state.buildings.filter(b=>b.team===0&&b.hp>0).length,
  rivals:rivals.map(t=>({team:t,alive:g.tribe(t).alive,pop:g.popNow(t),buildings:g.state.buildings.filter(b=>b.team===t&&b.hp>0).length,age:g.tribe(t).age}))});
 for(let i=0;i<seconds*3;i++){
  if(g.state.encounter)answerEncounter(g,'observe');
  g.step(1/3);bot?.tick();
  if(i%(every*3)===every*3-1)rows.push(sample());
 }
 const annexed=g.state.rivalCompetence?.annexed||[];
 return {seed,difficulty,legacy:flag('legacy'),player:bot?'bot':'flat',botPlaced:bot?bot.log.length:0,placed,profiles:rivals.map(t=>({team:t,overall:prof[t]?overallOf(prof[t]):null,tier:prof[t]?tierOf(overallOf(prof[t])):'legacy',...(prof[t]||{})})),rows,annexed};
}

if(opt('world',null)!==null){
 const out=await runWorld(Number(opt('world')));
 console.log('RESULT '+JSON.stringify(out));
}else{
 const seeds=Array.from({length:worlds},(_,i)=>seed0+i),results=[];
 const passthrough=args.filter((a,i)=>!['--worlds','--seed','--jobs','--json'].includes(a)&&!['--worlds','--seed','--jobs'].includes(args[i-1]));
 const runOne=seed=>new Promise(res=>{
  const p=spawn(process.execPath,['--import',fileURLToPath(new URL('./game-loader.mjs',import.meta.url)),fileURLToPath(import.meta.url),'--world',String(seed),...passthrough],{stdio:['ignore','pipe','inherit']});
  let buf='';p.stdout.on('data',d=>buf+=d);p.on('close',()=>{const line=buf.split('\n').find(l=>l.startsWith('RESULT '));res(line?JSON.parse(line.slice(7)):{seed,error:true});});
 });
 const queue=[...seeds];await Promise.all(Array.from({length:Math.min(jobs,seeds.length)},async()=>{while(queue.length){const s=queue.shift();const r=await runOne(s);results.push(r);if(!flag('json'))console.error(`world ${s} done`);}}));
 results.sort((a,b)=>a.seed-b.seed);
 if(flag('json')){console.log(JSON.stringify(results));process.exit(0);}
 const lines=[];const pad=(s,n)=>String(s).padStart(n);
 for(const r of results){
  if(r.error){lines.push(`seed ${r.seed}: FAILED`);continue;}
  lines.push(`\nseed ${r.seed} (${r.difficulty}${r.legacy?', legacy':''}) rivals: `+r.profiles.map(p=>`#${p.team} ${p.tier}${p.overall!==null?' '+p.overall.toFixed(2):''}`).join(', ')+(r.annexed.length?`  annexed: ${r.annexed.map(a=>`#${a.winner} took #${a.loser} @${Math.round(a.time)}s`).join(', ')}`:''));
  lines.push('   t(s)  player  '+r.profiles.map(p=>pad('#'+p.team+' pop/bld',12)).join(' '));
  for(const row of r.rows)lines.push(pad(row.t,7)+pad(row.player+'/'+row.playerBuildings,8)+'  '+row.rivals.map(x=>pad(x.alive?`${x.pop}/${x.buildings}`:'dead',12)).join(' '));
 }
 // Summary: strongest rival (by total people + buildings) against the player, by checkpoint.
 const ok=results.filter(r=>!r.error);
 const checkpoints=ok[0]?.rows.map(r=>r.t)||[];
 lines.push('\nSUMMARY ('+ok.length+' worlds, '+difficulty+(flag('legacy')?', legacy':'')+')');
 lines.push('   t(s)  meanPlayer  meanStrongestRival  strongest>player  strongest>=2x  meanWeakest  anyRivalDead');
 for(const t of checkpoints){
  const at=ok.map(r=>r.rows.find(x=>x.t===t)).filter(Boolean);
  const strongest=at.map(x=>Math.max(...x.rivals.map(v=>v.pop))),weakest=at.map(x=>Math.min(...x.rivals.map(v=>v.pop))),player=at.map(x=>x.player);
  const mean=a=>a.length?(a.reduce((s,v)=>s+v,0)/a.length).toFixed(1):'-';
  const beat=at.filter((x,i)=>strongest[i]>x.player).length,twice=at.filter((x,i)=>strongest[i]>=2*Math.max(1,x.player)).length,dead=at.filter(x=>x.rivals.some(v=>!v.alive)).length;
  lines.push(pad(t,7)+pad(mean(player),12)+pad(mean(strongest),20)+pad(`${beat}/${at.length}`,18)+pad(`${twice}/${at.length}`,15)+pad(mean(weakest),13)+pad(`${dead}/${at.length}`,14));
 }
 const byTier={};for(const r of ok)for(const p of r.profiles){const last=r.rows[r.rows.length-1],v=last.rivals.find(x=>x.team===p.team);(byTier[p.tier]??=[]).push(v.alive?v.pop:0);}
 lines.push('\nFinal-sample rival people by tier: '+Object.entries(byTier).map(([k,v])=>`${k} n=${v.length} mean ${(v.reduce((s,x)=>s+x,0)/v.length).toFixed(1)}`).join(' | '));
 const midRows=ok.map(r=>r.rows.reduce((b,x)=>Math.abs(x.t-mid)<Math.abs(b.t-mid)?x:b));
 const midBeat=midRows.filter(x=>Math.max(...x.rivals.map(v=>v.pop))>x.player).length;
 lines.push(`Mid-game (t~${mid}s): strongest rival out-grew the unguided player in ${midBeat}/${ok.length} worlds (${Math.round(100*midBeat/Math.max(1,ok.length))}%)`);
 console.log(lines.join('\n'));
}
