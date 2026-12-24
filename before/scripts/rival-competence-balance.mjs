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
 const {reserveSeconds}=await import('../src/game/settlement.ts');const {findRivalFarmSpot}=await import('../src/game/rivalFarming.ts');const {fieldTerrain}=await import('../src/game/fieldTerrain.ts');
 const {answerEncounter}=await import('../src/game/encounters.ts');const {overallOf,tierOf}=await import('../src/game/rivalCompetence.ts');
 let n=(seed*2654435761)>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
 const {makeNovicePlayerBot}=await import('./novice-player-bot.mjs');
 const g=new Game();g.reset(seed*101+7,14,{size:1040,layout:'pangaea',difficulty});g.enterAsBand();g.checkVictory=()=>{};
 if(flag('legacy'))delete g.state.rivalCompetence;
 g.state.autoWorkEnabled=true;
 const home=g.campOf(0),food=[...g.state.forage].sort((a,b)=>Math.hypot(a.x-home.x,a.z-home.z)-Math.hypot(b.x-home.x,b.z-home.z))[0];
 g.stampVision(home.x,home.z,110,2);g.updateVision(0); // the founders have walked the ground around their camp, as any player's first minutes do
 // A person founds the hall on open ground beside food, not in a thicket: among valid sites near the camp and the nearest wild food, take the one
 // with the fewest trees within 14 m (clearing is real labour for five hands), then the nearest to food. Falls back to any valid site.
 const trees=g.state.trees.filter(t=>t.amount>0),around=(x,z)=>trees.reduce((n,t)=>n+(Math.hypot(t.x-x,t.z-z)<14?1:0),0);
 const sites=[];for(const [c,radii] of [[food,[8,12,16,22,30,40]],[home,[6,12,18,24,30,36,48,60,80,100,120,150]]])for(const r of radii)for(let i=0;i<24;i++){const a=i/24*Math.PI*2,x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r;if(g.placementValid('townhall',x,z,0))sites.push({x,z,trees:around(x,z),food:Math.hypot(x-food.x,z-food.z)});}
 sites.sort((p,q)=>p.trees-q.trees||p.food-q.food);
 let placed=false;for(const site of sites.slice(0,40)){if(g.placeBuilding('townhall',site.x,site.z,0)){placed=true;break;}}
 const rivals=g.state.tribes.filter(t=>isRivalTeam(t.id)).map(t=>t.id);
 const prof=g.state.rivalCompetence?.profiles||{};
 const bot=opt('player','bot')==='bot'?makeNovicePlayerBot(g,{seed}):null;
 // Site quality: the grain factor of the best field spot beside each rival's founding camp (fertile about 1, scree and hills about 0.25).
 // A poor site cannot feed itself from fields whatever its ability, so the summary reports fertile and poor sites apart.
 const siteGrain=Object.fromEntries(rivals.map(t=>{const c=g.campOf(t),sp=findRivalFarmSpot(g,t,c.x,c.z);if(!sp)return [t,null];const b=g.makeBld('farm',sp.x,sp.z,t);return [t,Math.round(fieldTerrain(g,b).grain*100)/100];}));
 const rows=[];
 const sample=()=>({t:Math.round(g.state.time),player:g.popNow(0),playerReserve:Math.round(reserveSeconds(g,0)),playerWater:Math.round(g.tribe(0).survival?.waterLiters??-1),playerThirst:Math.round(Math.max(0,...g.state.units.filter(u=>u.team===0&&u.hp>0).map(u=>u.thirstSeconds||0))),playerBuildings:g.state.buildings.filter(b=>b.team===0&&b.hp>0).length,
  rivals:rivals.map(t=>{const h=g.state.rivalCompetence?.herds?.[String(t)];return {team:t,alive:g.tribe(t).alive,pop:g.popNow(t),herd:h?{head:h.goat+h.sheep,tamed:h.tamed,born:h.born,culled:h.culled}:null,buildings:g.state.buildings.filter(b=>b.team===t&&b.hp>0).length,age:g.tribe(t).age};})});
 for(let i=0;i<seconds*3;i++){
  if(g.state.encounter)answerEncounter(g,'observe');
  g.step(1/3);bot?.tick();
  if(i%(every*3)===every*3-1){rows.push(sample());if(process.env.TRACE)console.error('player t='+Math.round(g.state.time),JSON.stringify(g.state.units.filter(u=>u.team===0&&u.hp>0).map(u=>[u.type,u.order,u.job,Math.round(u.hp),u.workReason])),'food',Math.round(g.tribe(0).food),'policy',g.state.laborPolicy);}
 }
 const annexed=g.state.rivalCompetence?.annexed||[];
 return {seed,difficulty,legacy:flag('legacy'),player:bot?'bot':'flat',botPlaced:bot?bot.log.length:0,placed,profiles:rivals.map(t=>({team:t,overall:prof[t]?overallOf(prof[t]):null,tier:prof[t]?tierOf(overallOf(prof[t])):'legacy',siteGrain:siteGrain[t],...(prof[t]||{})})),rows,annexed};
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
  lines.push(`\nseed ${r.seed} (${r.difficulty}${r.legacy?', legacy':''}) rivals: `+r.profiles.map(p=>`#${p.team} ${p.tier}${p.overall!==null?' '+p.overall.toFixed(2):''} soil ${p.siteGrain??'-'}`).join(', ')+(r.annexed.length?`  annexed: ${r.annexed.map(a=>`#${a.winner} took #${a.loser} @${Math.round(a.time)}s`).join(', ')}`:''));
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
 const sitePop=(poor)=>{const v=[];for(const r of ok)for(const p of r.profiles){if(p.siteGrain===null||(p.siteGrain<.5)!==poor)continue;const x=r.rows[r.rows.length-1].rivals.find(q=>q.team===p.team);v.push(x.alive?x.pop:0);}return v;};
 const stat=v=>v.length?`n=${v.length} mean ${(v.reduce((a,b)=>a+b,0)/v.length).toFixed(1)} min ${Math.min(...v)} max ${Math.max(...v)} dead ${v.filter(x=>x===0).length}`:'n=0';
 lines.push('Final-sample rival people on fertile sites (grain factor >= 0.5): '+stat(sitePop(false)));
 lines.push('Final-sample rival people on poor sites (grain factor < 0.5):     '+stat(sitePop(true)));
 // Poor-site survival (rival herding, rivalHerding.ts): alive, and "viable" = at least 5 people, at the mid and final samples; plus what the herds did.
 const survival=(poor,row)=>{const v=[];for(const r of ok)for(const p of r.profiles){if(p.siteGrain===null||(p.siteGrain<.5)!==poor)continue;const rr=row==='final'?r.rows[r.rows.length-1]:r.rows.reduce((b,x)=>Math.abs(x.t-mid)<Math.abs(b.t-mid)?x:b),x=rr.rivals.find(q=>q.team===p.team);v.push(x.alive?x.pop:0);}return v;};
 for(const [label,row] of [['mid','mid'],['final','final']]){const v=survival(true,row);lines.push(`Poor-site survival at ${label} sample: alive ${v.filter(x=>x>0).length}/${v.length}, 5+ people ${v.filter(x=>x>=5).length}/${v.length}, mean ${v.length?(v.reduce((a,b)=>a+b,0)/v.length).toFixed(1):'-'}`);}
 {const hs=[];for(const r of ok){const last=r.rows[r.rows.length-1];for(const x of last.rivals)if(x.herd){const p=r.profiles.find(q=>q.team===x.team);hs.push({poor:p.siteGrain!==null&&p.siteGrain<.5,...x.herd});}}
  const sum=(a,k)=>a.reduce((n,x)=>n+x[k],0);
  lines.push(`Herds at final sample: ${hs.length} rivals herded (${hs.filter(x=>x.poor).length} on poor sites); tamed ${sum(hs,'tamed')}, born ${sum(hs,'born')}, slaughtered ${sum(hs,'culled')}, head now ${sum(hs,'head')}`);}
 const strongFertile=[];for(const r of ok){const last=r.rows[r.rows.length-1],cand=r.profiles.filter(p=>p.siteGrain!==null&&p.siteGrain>=.5).sort((a,b)=>(b.overall??0)-(a.overall??0))[0];if(!cand)continue;const x=last.rivals.find(q=>q.team===cand.team);strongFertile.push({seed:r.seed,tier:cand.tier,rival:x.alive?x.pop:0,player:last.player});}
 lines.push('Best-ability rival on a fertile site vs player at the final sample: '+(strongFertile.map(x=>`seed ${x.seed} ${x.tier} ${x.rival} vs ${x.player}`).join(' | ')||'none'));
 lines.push('Annexations in the run: '+ok.reduce((n,r)=>n+r.annexed.length,0)+' in '+ok.filter(r=>r.annexed.length).length+' worlds');
 const midRows=ok.map(r=>r.rows.reduce((b,x)=>Math.abs(x.t-mid)<Math.abs(b.t-mid)?x:b));
 const midBeat=midRows.filter(x=>Math.max(...x.rivals.map(v=>v.pop))>x.player).length;
 lines.push(`Mid-game (t~${mid}s): strongest rival out-grew the unguided player in ${midBeat}/${ok.length} worlds (${Math.round(100*midBeat/Math.max(1,ok.length))}%)`);
 console.log(lines.join('\n'));
}
