import {teamTracked} from '@/game/methods/state';
import {ageProgress} from '@/game/methods/ages';
import {ageInfrastructureIssue,ageReserveIssue} from '@/game/advancement';
import {INDUSTRY_RULES} from '@/game/ladder/industry';
import {ELECTRIC_RULES} from '@/game/ladder/electric';
import type {HudSnapshot} from '@/game/types';
import type {Engine} from '@/game/engine';
export function AgeReadiness({hud,engine,onAdvance}:{hud:HudSnapshot;engine:Engine|null;onAdvance:()=>void}){
 const now=engine&&teamTracked(engine.game,0)?ageProgress(engine.game,0):null;
 if(now&&hud.nextAge)return <section className="age-readiness" aria-label="What the next age needs">
  <h3>Next: {hud.nextAge}</h3>
  <p>{now.mark?'✓ ':''}It comes when {now.words}.</p>
  <div className="age-readiness-grid">{[{name:`${hud.nextAge} crafts in use`,have:now.crafts,need:now.craftsNeeded},{name:'People who know them',have:now.knowers,need:now.knowersNeeded}].map(r=><div key={r.name}>
   <div><span>{r.name}</span><strong>{r.have} / {r.need} {r.have>=r.need?'✓':''}</strong></div>
   <progress aria-label={r.name} value={Math.min(r.have,r.need)} max={r.need}/>
  </div>)}</div>
  {!now.mark&&<p>Or by {now.wide} crafts of that age of any kind. Nothing is paid for an age.</p>}
  {now.ready&&<button type="button" disabled={!hud.canAge||!!hud.ended} onClick={()=>{engine?.ageUp();onAdvance();}}>Choose its course</button>}
 </section>;
 const need=hud.ageCost;if(!need||!hud.nextAge)return <p>Final age reached.</p>; // ageCost carries the food reserve and, in ladder E worlds, the Industrial row
 const issues=[...new Set([hud.ageIssue,engine?ageInfrastructureIssue(engine.game,0):null,engine?ageReserveIssue(engine.game,0):null].filter((x):x is string=>!!x&&!/^Need \d+ residents/.test(x)).map(x=>/^Have \d+ food in reserve/.test(x)?(/Expand food storage/.test(x)?'Your stores are too small for that much food':''):x).filter(Boolean))]; // the bars above already say how many
 const g=engine?.game,industrial=!!g&&g.state.ladderE===1&&hud.age===5,held=(k:string)=>Math.floor(((g?.tribe(0)?.items??{}) as Record<string,number|undefined>)[k]||0);
 const electric=!!g&&g.state.ladderF===1&&hud.age===6,practice=electric?[{name:'Copper wire in store (kept)',have:held('copperWire'),need:ELECTRIC_RULES.advanceWire},{name:'Dynamo in store (kept)',have:held('dynamo'),need:ELECTRIC_RULES.advanceDynamo},{name:'Power station finished',have:g!.state.buildings.some(b=>b.team===0&&b.type==='powerStation'&&b.hp>0&&g!.finished(b))?1:0,need:1}]:industrial?[{name:'Coke in store (kept)',have:held('coke'),need:INDUSTRY_RULES.advanceCoke},{name:'Pig iron in store (kept)',have:held('pigIron'),need:INDUSTRY_RULES.advancePigIron},{name:'Ironworks finished',have:g!.state.buildings.some(b=>b.team===0&&b.type==='ironworks'&&b.hp>0&&g!.finished(b))?1:0,need:1}]:[];
 const rows=[{name:'People',have:hud.pop,need:need.pop||0},
 ...(['food','wood','stone','copper','iron'] as const).map(k=>({name:k==='wood'?'Timber':k[0].toUpperCase()+k.slice(1),have:hud[k],need:need[k]||0}))].concat(practice).filter(r=>r.need>0);
 return <section className="age-readiness" aria-label="Next age requirements">
  <h3>Next: {hud.nextAge}</h3>
  <div className="age-readiness-grid">{rows.map(r=><div key={r.name}>
   <div><span>{r.name}</span><strong>{Math.floor(r.have)} / {r.need} {r.have>=r.need?'✓':''}</strong></div>
   <progress aria-label={r.name} value={Math.max(0,Math.min(r.have,r.need))} max={r.need}/>
  </div>)}</div>
  <p>Required reserves stay in your stores.</p>
  {issues.map(issue=><p className="text-bronze-bright" key={issue}>{issue}</p>)}
  <button type="button" disabled={!hud.canAge||!!hud.ended} onClick={()=>{engine?.ageUp();onAdvance();}}>Choose next age</button>
 </section>;
}
