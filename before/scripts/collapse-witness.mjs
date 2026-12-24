/** What ends a long unattended world? Counts deaths by cause for every society and prints a line per year. args: seed untilSeconds difficulty yearLength
 * Causes for all teams come from the same measures deathCause.ts uses; combat is a death with a recent enemy near. Observation only. */
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {mulberry32} from '../src/game/rng.ts';
import {deathCauseOf} from '../src/game/deathCause.ts';
import {isDependent,reserveSeconds} from '../src/game/settlement.ts';
const seed=Number(process.argv[2]||123456),until=Number(process.argv[3]||24000),diff=process.argv[4]||'normal',year=Number(process.argv[5]||600);
Math.random=mulberry32(seed);const g=new Game();
g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:diff,yearLength:year})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
g.enterIsland();enableWildCraft(g);applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});
const s=g.state;Object.assign(s,{speed:512,paused:false});
let prev=new Map(),next=0,tot={},banners=[],lastB='';const t0=performance.now();
const cause=u=>{const c=deathCauseOf(u);if(c!=='other')return c;if((u.maturesAt??0)===0&&(u.ageT||0)>0&&u.lifeEndsAt&&s.time>=u.lifeEndsAt)return 'age';return u.target||s.units.some(e=>e.hp>0&&g.isFoe(u.team,e.team)&&Math.hypot(e.x-u.x,e.z-u.z)<18)?'fight':s.fauna?.some?.(a=>a.hp>0&&Math.hypot(a.x-u.x,a.z-u.z)<8)?'animal':'other:'+u.order;};
while(s.time<until&&!s.ended){
 if(s.encounter)applyEngineCommand(g,{kind:'answer-encounter',choice:'observe'});
 g.step(1/30);
 if(s.banner&&s.banner!==lastB){lastB=s.banner;banners.push(lastB.slice(0,90));}
 const now=new Map(),live=new Map(s.units.map(u=>[u.id,u]));
 for(const u of s.units)if(u.hp>0&&u.team!==3)now.set(u.id,{u,team:u.team});
 for(const [id,p] of prev)if(!now.has(id)){const k=p.team+(p.u.hp>0?':left':':'+cause(p.u));tot[k]=(tot[k]||0)+1;}
 else if(now.get(id).team!==p.team){const k=p.team+':joined'+now.get(id).team;tot[k]=(tot[k]||0)+1;}
 prev=now;
 if(s.time>=next){next+=year;const row=s.tribes.filter(t=>t&&t.id!==3).map(t=>{const m=s.units.filter(u=>u.team===t.id&&u.hp>0);return `${t.id}:p${m.length}(k${m.filter(u=>isDependent(g,u)).length}) a${t.age} b${s.buildings.filter(b=>b.team===t.id&&b.hp>0).length} f${Math.round(reserveSeconds(g,t.id))} w${Math.round(t.wood)} L${Math.round(t.survival?.waterLiters??0)}`;}).join(' | ');
  console.log(`y${Math.round(s.time/year)} ${Math.round((performance.now()-t0)/1000)}s trees${s.trees.filter(n=>n.amount>0).length} forage${Math.round(s.forage.reduce((n,f)=>n+f.amount,0))} ${row} || ${JSON.stringify(tot)} || ${[...new Set(banners)].slice(-3).join(' / ')}`);tot={};banners=[];}
}
console.log('END',s.ended,s.endReason,Math.round(s.time));
