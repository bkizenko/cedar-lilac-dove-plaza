/** Why do rivals stay small? Counts births, blocked births by reason, losses by last condition and work done, per society. Same args as strategy-witness. */
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {mulberry32} from '../src/game/rng.ts';
import {isDependent,reserveSeconds} from '../src/game/settlement.ts';
import {measure} from '../src/game/mind/runtime.ts';
import {fieldsOf} from '../src/game/mind/runtime.ts';
import {growthFoodNeed,birthFoodCoverage} from '../src/game/pantry.ts';
import {rivalProfile} from '../src/game/rivalCompetence.ts';
const seed=Number(process.argv[2]||123456),until=Number(process.argv[3]||3600),diff=process.argv[4]||'normal';
Math.random=mulberry32(seed);const g=new Game();
g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:diff,yearLength:600})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
g.enterIsland();enableWildCraft(g);applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});g.checkVictory=()=>{};
const s=g.state;Object.assign(s,{speed:512,paused:false});
const T={};const of=t=>T[t]??={tries:0,births:0,noFood:0,full:0,other:0,deaths:{},jobs:{},n:0,ages:{}};
const orig=g.attemptBirth.bind(g);
g.attemptBirth=t=>{const o=of(t.id);o.tries++;const ok=orig(t);if(ok)o.births++;else if(g.popNow(t.id)>=g.popCap(t.id))o.full++;else if(reserveSeconds(g,t.id)<600)o.noFood++;else o.other++;return ok;};
let prev=new Map();
while(s.time<until){
 if(s.encounter)applyEngineCommand(g,{kind:'answer-encounter',choice:'observe'});
 g.step(1/30);const now=new Map();
 for(const u of s.units){if(u.team===3||u.hp<=0)continue;now.set(u.id,{team:u.team,hunger:u.hunger,food:u.needs?.food,thirst:u.thirst??u.survival?.thirst,warm:u.warmth??u.survival?.warmth,hp:u.hp,age:u.age,order:u.order,foe:!!u.target,ill:!!u.illness,wounded:u.lastDamage??u.wound?.kind,ref:u});
  const o=of(u.team);o.n++;const k=(u.militia?'ARMED ':'')+(u.patrol?'patrol ':'')+(isDependent(g,u)?'child/elder':u.order+(u.job?':'+u.job:''));o.jobs[k]=(o.jobs[k]||0)+1;}
 for(const [id,p] of prev)if(!now.has(id)){const o=of(p.team),u=p.ref;const why=u.deathCause??u.fatalCause??JSON.stringify({o:p.order,sv:u.survival?Object.fromEntries(Object.entries(u.survival).filter(([,v])=>typeof v==='number').map(([k,v])=>[k,Math.round(v*10)/10])):undefined,inj:u.injuries?.length,joinedOther:s.units.find(x=>x.id===id)?.team});o.deaths[why]=(o.deaths[why]||0)+1;}
 prev=now;
 if(s.time>=(globalThis.nx??=300)){globalThis.nx+=300;const c=g.state;for(const t of [1,2]){const m=s.units.filter(u=>u.team===t&&u.hp>0);const f=measure(g,t);console.log(Math.round(s.time),t,'pop',m.length,'food',Math.round(g.tribe(t).food),'res',Math.round(f.foodSeconds),'birthNeeds',Math.round(growthFoodNeed(g,t)),'cover',birthFoodCoverage(g,t).toFixed(2),'plots',f.fieldArea.toFixed(1)+'/'+f.fieldNeed.toFixed(1),'planted',fieldsOf(g,t).map(b=>(b.crop?.planted??0).toFixed(1)+(g.finished(b)?'':'u')).join(),'seeds',Math.round(g.tribe(t).seeds||0));
 for(const u of m)if(['move','idle'].includes(u.order)&&!isDependent(g,u)){const k=u.id+':'+u.order+':'+Math.round(u.x)+','+Math.round(u.z);if(globalThis.stk?.has(k))console.log('   STUCK',u.id,JSON.stringify(Object.fromEntries(Object.entries(u).filter(([k,v])=>v!==null&&v!==undefined&&v!==false&&(typeof v!=='object')))).slice(0,900));(globalThis.stk??=new Set()).add(k);}
}}
}
for(const t of [0,1,2]){const o=of(t);console.log(t,'pop',g.popNow(t),'cap',g.popCap(t),'tries',o.tries,'births',o.births,'noFood',o.noFood,'full',o.full,'other',o.other,JSON.stringify(rivalProfile(g,t)??null));
 console.log('  jobs',Object.entries(o.jobs).sort((a,b)=>b[1]-a[1]).slice(0,22).map(([k,v])=>k+' '+Math.round(100*v/o.n)+'%').join(', '));
 console.log('  gone',Object.entries(o.deaths).slice(0,14).map(([k,v])=>v+'x '+k).join('\n       '));}
