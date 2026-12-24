/** One raid on a small village, watched body by body: how wide and how fast they come, who turns to fight, who hides and for how long.
 *  node --experimental-strip-types --no-warnings --import ./scripts/game-loader.mjs scripts/raid-scene.mjs [people=26] [clan=1] [seconds=150] */
import {warField} from './war-path.mjs';
import {mulberry32} from '../src/game/rng.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {launchFrontierRaid,RAIDER_CLANS,raidingClan} from '../src/game/frontierRaids.ts';
import {ensureInjuriesState} from '../src/game/injuries.ts';
import {ensureFireState} from '../src/game/forces/fire.ts';
import {enableCombatDoctrine} from '../src/game/combatDoctrine.ts';
import {isDependent} from '../src/game/settlement.ts';
import {isRunning} from '../src/game/running.ts';
export function raidScene({people=26,clan=1,seconds=150,seed=7,auto=true}={}){
 const old=Math.random;Math.random=mulberry32(seed*31);try{
 const {g,hall}=warField({from:1,to:0,host:0,guard:2,folk:people-3,seed}),s=g.state;enableCombatDoctrine(g);ensureInjuriesState(s);ensureFireState(s);s.raidWar=1;s.conflict='balanced';s.autoWorkEnabled=auto;s.fullAutonomy=auto||undefined;s.weather='clear';s.time=Math.max(s.time,1000);
 s.units.filter(u=>u.team===0&&u.type==='worker').forEach((u,i)=>{delete u.maturesAt;if(i%6===5)u.maturesAt=s.time+3000;});
 for(let w=0;w<40;w++)if(raidingClan(s.seed,w+1,s.units.filter(u=>u.team===0&&!isDependent(g,u)).length)===clan){s.raidWave=w;break;}
 const cues={},sfx=g.onSfx;g.onSfx=n=>{cues[n]=(cues[n]||0)+1;};
 if(!launchFrontierRaid(g))return {error:'no raid'};
 const band=s.units.filter(u=>u.team===3&&u.frontierArrival),home=s.units.filter(u=>u.team===0),adults=home.filter(u=>!isDependent(g,u)),t0=s.time;
 let near=null,widest=0,ran=0,ranOf=0,peak=0,faced=new Set(),hid=0,homeTicks=0,goneAt=null,lateHide=0,firstFight=null;const tools={};
 for(let k=0;k<seconds*4;k++){
  if(g.state.encounter)answerEncounter(g,'observe');g.state.paused=false;g.state.raidT=1e9;g.vision.fill(2);g.step(.25);const now=g.state.units;
  const b=band.filter(u=>u.hp>0&&!u.prisoner&&now.includes(u)&&u.seaRaid?.phase==='raid'&&u.frontierArrival?.phase!=='approach'),danger=now.some(u=>u.team===3&&u.hp>0&&!u.prisoner&&u.seaRaid?.phase==='raid'&&Math.hypot(u.x-hall.x,u.z-hall.z)<70);
  const d=b.map(u=>Math.hypot(u.x-hall.x,u.z-hall.z)),lead=Math.min(...d);
  if(near===null&&lead<70)near=g.state.time;
  if(near!==null&&lead<70&&lead>28&&b.length>2){const cx=b.reduce((n,u)=>n+u.x,0)/b.length,cz=b.reduce((n,u)=>n+u.z,0)/b.length,l=Math.hypot(hall.x-cx,hall.z-cz)||1,px=-(hall.z-cz)/l,pz=(hall.x-cx)/l,o=b.map(u=>(u.x-cx)*px+(u.z-cz)*pz);widest=Math.max(widest,Math.max(...o)-Math.min(...o));ran+=b.filter(isRunning).length;ranOf+=b.length;}
  for(const u of home){if(u.hp<=0||!now.includes(u))continue;homeTicks++;if(u.target?.team===3&&u.order==='attack'){if(!faced.has(u.id)){faced.add(u.id);const key=u.militia?'weapon':u.farmTool||'hands/tool';tools[key]=(tools[key]||0)+1;}if(firstFight===null)firstFight=g.state.time;}
   const hides=/shelter|Sheltering|escaping|alarm to clear/i.test(u.workReason??'');if(hides){hid++;if(!danger&&near!==null)lateHide+=.25;}}
  if(near!==null&&!danger&&goneAt===null)goneAt=g.state.time;else if(danger)goneAt=null;
 }
 g.onSfx=sfx;
 return {band:band.length,clan:RAIDER_CLANS[clan].name,arrive:near&&+(near-t0).toFixed(0),widest:+widest.toFixed(0),runShare:ranOf?+(ran/ranOf).toFixed(2):0,adults:adults.length,children:home.length-adults.length,faced:faced.size,answerAfter:firstFight&&near?+(firstFight-near).toFixed(1):null,tools,hideShare:+(hid/homeTicks).toFixed(3),hideAfterDanger:+(lateHide/home.length).toFixed(1),dead:home.filter(u=>u.hp<=0).length,bandDown:band.filter(u=>u.hp<=0||u.prisoner||u.rout).length,over:goneAt&&+(goneAt-near).toFixed(0),cues,errors:g.simulationErrors?.length??0};
 }finally{Math.random=old;}
}
if(import.meta.url===`file://${process.argv[1]}`)console.log(JSON.stringify(raidScene({people:Number(process.argv[2]??26),clan:Number(process.argv[3]??1),seconds:Number(process.argv[4]??150)}),null,0));
