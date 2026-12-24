/** Do raiders reach the village they set out for? One line per band: how near they came, why they turned, what became of them. */
import {Game} from '../src/game/sim.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {ensureFireState} from '../src/game/forces/fire.ts';
import {launchFrontierRaid,RAIDER_CLANS} from '../src/game/frontierRaids.ts';
const [seeds='11,42',clans='0,1,2,3',limit='1500',extra='14',age='1']=process.argv.slice(2);
for(const seed of seeds.split(',').map(Number))for(const clan of clans.split(',').map(Number)){
 let r=seed;const original=Math.random;Math.random=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296;};
 try{
  const g=new Game();g.reset(seed,2);g.enterIsland();const s=g.state;s.conflict='balanced';ensureFireState(s);s.raidWar=1;g.tribe(0).age=Number(age);s.time=1000;s.raidT=1e9;
  const home=g.campOf(0);
  for(let i=0;i<Number(extra);i++)g.spawnUnit('worker',home.x+4+i%8,home.z+4+Math.floor(i/8),0);
  g.tribe(0).food+=400;
  s.units=s.units.filter(u=>u.team!==3);
  s.raidWave=Number(age)?5:4;while(((s.seed+s.raidWave+1)>>>0)%RAIDER_CLANS.length!==clan||Number(age)&&s.raidWave%2===0)s.raidWave++;
  const t0=s.time;if(!launchFrontierRaid(g)){console.log(JSON.stringify({seed,clan:RAIDER_CLANS[clan].name,launched:false}));continue;}
  const band=s.units.filter(u=>u.team===3&&u.seaRaid&&u.frontierArrival),info=band.map(u=>({u,near:1e9,why:'',start:Math.hypot(u.x-u.seaRaid.goalX,u.z-u.seaRaid.goalZ)}));
  const folk=s.units.filter(u=>u.team===0).length;
  const fires=new Set(),types={};for(const u of band)types[u.type]=(types[u.type]||0)+1;let rode=0;const hurt=new Set();
  while(s.time-t0<Number(limit)&&!s.ended){
   if(s.encounter)answerEncounter(g,'observe');s.raidT=1e9;g.step(.2);let live=0;for(const u of s.units)if(u.team===0&&u.hp<u.maxHp*.6)hurt.add(u.id);for(const f of s.fires?.burning||[])fires.add(f.bid);if(band.some(u=>u.workReason==='Riding through'))rode++;
   for(const i of info){const u=i.u;if(!s.units.includes(u)){i.end??=(u.hp<=0?'dead':'gone')+'@'+Math.round(s.time-t0);continue;}live++;
    if(u.seaRaid){const d=Math.hypot(u.x-u.seaRaid.goalX,u.z-u.seaRaid.goalZ);i.near=Math.min(i.near,d);
     if(!i.why&&u.seaRaid.phase==='retreat')i.why=(u.seaRaid.plan?.reason||u.workReason||'?')+` @${Math.round(s.time-t0)}s ${Math.round(d)}m hp${Math.round(u.hp/u.maxHp*100)}`;}}
   if(!live)break;
  }
  console.log(JSON.stringify({seed,clan:RAIDER_CLANS[clan].name,n:band.length,types,hurt:hurt.size,dead:band.filter(u=>u.hp<=0).length,fires:fires.size,rode,houses:s.buildings.filter(b=>b.team===0).length,last:Math.round(s.time-t0),sea:band[0].frontierArrival?.sea,folk:folk+'>'+s.units.filter(u=>u.team===0&&u.hp>0).length,errors:g.simulationErrors.length}));
  for(const i of info)console.log('  ',Math.round(i.start)+'m near',Math.round(i.near),'|',i.why,'|',i.end??'still '+i.u.workReason);
 }finally{Math.random=original;}
}
