// AUTO1 autopilot soak: Full Hearthwild flags (or --flags=none), several seeds, the player on autopilot (Auto work on, the novice bot's building
// decisions, volunteer parties answered by the autopilot, a steward policy for every village). Reports starvation, idle stalls and war.
// Usage (always under `flock /tmp/hw.lock`): node --import ./scripts/game-loader.mjs scripts/autopilot-soak.mjs [--seeds=1,2] [--years=2] [--flags=full|none] [--verbose] [--dt=0.34]
import {Game} from '../src/game/sim.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {makeNovicePlayerBot} from './novice-player-bot.mjs';
import {reserveSeconds} from '../src/game/settlement.ts';
import {answerParty,foundHearth,suggestSite} from '../src/game/settlements/index.ts';

const arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith(`--${k}=`));return a?a.slice(k.length+3):d;};
const SEEDS=arg('seeds','1,2').split(',').map(Number),YEARS=Number(arg('years',2)),DT=Number(arg('dt',0.34)),FLAGS=arg('flags','full'),VERBOSE=process.argv.includes('--verbose'),FOUND=!process.argv.includes('--no-found'),PARTY=!process.argv.includes('--no-party'),YEAR=1800;
const seeded=(seed,fn)=>{const old=Math.random;let n=seed>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};try{return fn();}finally{Math.random=old;}};
const mine=s=>s.units.filter(u=>u.team===0&&u.hp>0);
const halls=s=>s.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&b.build>=1);

function runOne(seed){return seeded(seed*7919+13,()=>{
 const g=new Game(),out={seed,samples:[],warEvents:[],deaths:0,starveTicks:0,idleStalls:0,maxIdle:0,errors:[],townsFounded:0};
 g.reset(seed*7919+13,21,{size:1040,layout:'pangaea',rulersVersion:2,...(FLAGS==='full'?FULL_HEARTHWILD_FLAGS:{})});
 g.enterIsland();g.state.paused=false;g.state.speed=1;g.state.autoWorkEnabled=true;g.checkVictory=()=>{};
 {const c=g.campOf(0),sp=g.findOpenSpot(c.x,c.z,'townhall',0);if(!sp||!g.placeBuilding('townhall',sp.x,sp.z,0))out.errors.push('no hall placed');}
 const bot=makeNovicePlayerBot(g,{seed});
 const lastHit=new Map(),seen=new Map();out.deathsBy={combat:0,hunger:0,other:0};out.deathLog=[];
 {const orig=g.applyCombatDamage.bind(g);g.applyCombatDamage=(team,target,...rest)=>{if(target?.kind==='unit'&&target.team===0&&team!==0)lastHit.set(target.id,{team,t:g.state.time});return orig(team,target,...rest);};}
 const watchDeaths=()=>{const now=new Set();for(const u of g.state.units)if(u.team===0&&u.hp>0){now.add(u.id);seen.set(u.id,{hunger:u.hunger??0,x:Math.round(u.x),z:Math.round(u.z),order:u.order,why:u.workReason});}
  for(const [id,v] of [...seen]){if(now.has(id))continue;seen.delete(id);const h=lastHit.get(id),c=h&&g.state.time-h.t<30?'combat':v.hunger>50?'hunger':'other';out.deathsBy[c]++;if(out.deathLog.length<12)out.deathLog.push(`${Math.round(g.state.time)}s ${c} hunger=${Math.round(v.hunger)} ${v.order} ${String(v.why||'').slice(0,30)}`);}};
 {const mh=g.makeHostile.bind(g);g.makeHostile=function(team){const was=!!g.tribe(team)?.hostile;mh(team);if(!was&&g.tribe(team)?.hostile)out.hostileWhy=(out.hostileWhy||[]).concat([`${Math.round(g.state.time)}s team ${team}: `+new Error().stack.split('\n').slice(2,6).map(l=>l.trim().replace(/\(.*src\/game\//,'(')).join(' < ')]);};}
 let nextAuto=60,lastFound=-1e9,steps=0;
 // the player's autopilot: say yes to volunteer parties (chartered town, which runs itself), and found a town when the home hall is well fed and big
 const autopilot=()=>{
  const st=g.state;if(st.time<nextAuto||!st.settlements)return;nextAuto=st.time+60;
  if(PARTY)for(const p of [...(st.settlements.parties||[])]){const popBefore=mine(st).length,r=answerParty(g,p.id,'found-town');out.partyAnswers=(out.partyAnswers||0)+1;(out.partyLog??=[]).push(`${Math.round(st.time)}s pop${popBefore} members${p.members?.length} ${r.ok?'ok':'refused'}: ${String(r.reason).slice(0,90)}`);if(r.ok)out.townsFounded++;}
  const hs=halls(st);
  if(FOUND&&hs.length&&hs.length<4&&mine(st).length>=14&&reserveSeconds(g,0)>700&&st.time-lastFound>900){
   const site=suggestSite(g,hs[hs.length-1]);if(site){const r=foundHearth(g,{x:site.x,z:site.z},'town');lastFound=st.time;if(r.ok)out.townsFounded++;else out.foundRefused=r.reason;}
  }
 };
 const total=YEARS*YEAR,every=YEAR/6;let next=every,prevHostile=new Set(),lastPop=mine(g.state).length,idleRun=0,starveRun=0;
 while(g.state.time<total&&!g.state.ended){
  if(g.state.encounter)answerEncounter(g,'observe');
  g.step(DT);bot.tick();autopilot();if(steps++%3===0)watchDeaths();
  const s=g.state;
  // war watch: a society turning hostile to the player
  for(const t of s.tribes)if(t.id!==0&&t.id!==3){const h=!!t.hostile||g.isFoe(0,t.id);if(h&&!prevHostile.has(t.id)){out.warEvents.push({t:Math.round(s.time),team:t.id,name:t.name});prevHostile.add(t.id);}if(!h)prevHostile.delete(t.id);}
  if(s.time>=next){
   next+=every;const us=mine(s),reason={};let idle=0;
   for(const u of us)if(u.type==='worker'&&!u.prisoner){const r=(u.workReason||u.order||'?').replace(/[0-9.]+/g,'#').slice(0,40);reason[r]=(reason[r]||0)+1;if((u.order==='idle'||u.order==='hold')&&!u.job)idle++;}
   out.maxIdle=Math.max(out.maxIdle,idle);
   idleRun=idle>=3&&idle*2>=us.filter(u=>u.type==='worker').length?idleRun+1:0;if(idleRun===3)out.idleStalls++;
   const sm={t:Math.round(s.time),pop:us.length,workers:us.filter(u=>u.type==='worker').length,halls:halls(s).length,food:Math.round(g.tribe(0).food||0),reserve:Math.round(reserveSeconds(g,0)),idle,arm:us.filter(u=>u.militia||!['worker','leader'].includes(u.type)).length,
    towns:s.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&b.build<1).length,lab:s.laborPolicy,rv:s.tribes.filter(t=>t.id!==0&&t.id!==3).map(t=>s.units.filter(u=>u.team===t.id&&u.hp>0).length).join('/'),farms:s.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0).length,seeds:g.tribe(0).seeds||0,crops:(g.tribe(0).cultivated||[]).length,trial:!!g.tribe(0).cropTrial,huts:s.buildings.filter(b=>b.team===0&&b.type==='hut'&&b.hp>0).length,cap:g.popCap(0)};
   if(VERBOSE)sm.reasons=Object.entries(reason).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,v])=>`${k}:${v}`).join(' | ');
   out.samples.push(sm);if(VERBOSE)console.log(' ',JSON.stringify(sm));
  }
 }
 {const t=g.tribe(0);out.unfinished=g.state.buildings.filter(b=>b.team===0&&b.type==='townhall'&&b.hp>0&&b.build<1).map(b=>({id:b.id,build:+b.build.toFixed(2),x:Math.round(b.x),z:Math.round(b.z),plannedCost:b.plannedCost,builders:g.state.units.filter(u=>u.hp>0&&(u.node===b||u.homeHall===b.id)).map(u=>`${u.order}:${String(u.workReason||'').slice(0,50)}`),wood:Math.round(t.wood||0),stone:Math.round(t.stone||0)}));}
 out.campaigns=(g.state.rivalInvasion?.campaigns||[]).filter(c=>c.target===0).map(c=>`team${c.team} ${c.reason} ${c.phase}${c.outcome?' ('+c.outcome+')':''} from ${Math.round(c.createdAt)}s army${c.initialArmy}`);
 out.defence={barracks:g.state.buildings.filter(b=>b.team===0&&b.type==='barracks'&&b.hp>0).length,towers:g.state.buildings.filter(b=>b.team===0&&b.type==='watchtower'&&b.hp>0).length,weapons:(g.tribe(0).spears||0)+(g.tribe(0).bows||0)+(g.tribe(0).blades||0)};
 out.simTime=Math.round(g.state.time);out.ended=!!g.state.ended;out.finalPop=mine(g.state).length;out.finalHalls=halls(g.state).length;
 out.simErrors=g.simulationErrors.map(e=>`${e.scope}: ${e.message} x${e.count}`);
 return out;});}

let fail=false;
console.log(`autopilot-soak seeds=${SEEDS} years=${YEARS} flags=${FLAGS}`);
for(const seed of SEEDS){
 const t0=performance.now();let r;try{r=runOne(seed);}catch(e){console.log(`seed ${seed} CRASH ${String(e?.stack||e).split('\n').slice(0,5).join(' | ')}`);fail=true;continue;}
 console.log(`seed ${seed}: sim=${r.simTime}s wall=${((performance.now()-t0)/1000).toFixed(0)}s ended=${r.ended} pop=${r.finalPop} halls=${r.finalHalls} maxIdle=${r.maxIdle} idleStalls=${r.idleStalls} townsFounded=${r.townsFounded} partyAnswers=${r.partyAnswers||0} ${r.foundRefused?'foundRefused='+r.foundRefused:''}`);
 console.log('  samples:',r.samples.map(x=>`${x.t}:p${x.pop}/f${x.food}/r${x.reserve}/h${x.halls}/a${x.arm}/i${x.idle}/u${x.towns}/rv${x.rv}`).join(' '));
 console.log('  campaigns vs player:',r.campaigns.length?r.campaigns.join(' ; '):'none','| defence',JSON.stringify(r.defence));
 console.log('  war events:',r.warEvents.length?JSON.stringify(r.warEvents):'none');
 if(r.unfinished?.length)console.log('  unfinished halls:',JSON.stringify(r.unfinished));
 if(r.partyLog)console.log('  parties:',r.partyLog.join(' ; '));
 console.log('  deaths combat/hunger/other:',JSON.stringify(r.deathsBy),r.deathLog.join(' ; '));
 if(r.hostileWhy)console.log('  hostility via:',r.hostileWhy.join('\n    '));
 console.log('  sim errors:',r.simErrors.length?r.simErrors.join('; '):'none');
 if(r.ended||r.errors.length||r.simErrors.length||r.idleStalls||r.finalPop===0)fail=true;
}
console.log(fail?'AUTOPILOT SOAK FAILED':'AUTOPILOT SOAK OK');process.exit(fail?1:0);
