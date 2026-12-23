/** What stops births in a fed village? Every 45 s, for each society, names the first gate that is shut. args: seed until yearLength */
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {mulberry32} from '../src/game/rng.ts';
import {isDependent,reserveSeconds} from '../src/game/settlement.ts';
import {birthReserveOpen,growthFoodNeed,birthFoodCoverage} from '../src/game/pantry.ts';
import {birthHousehold,hearthLedger} from '../src/game/settlements/hearthCap.ts';
import {rivalCanInvest} from '../src/game/rivalDevelopment.ts';
import {rivalHousingLead} from '../src/game/difficulty.ts';
import {planOf} from '../src/game/societyRuntime.ts';
const seed=Number(process.argv[2]||42),until=Number(process.argv[3]||4800),year=Number(process.argv[4]||600);
Math.random=mulberry32(seed);const g=new Game();
g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal',yearLength:year})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
g.enterIsland();enableWildCraft(g);applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});
const s=g.state;Object.assign(s,{speed:512,paused:false});let next=0,rep=year,T={};
while(s.time<until&&!s.ended){
 if(s.encounter)applyEngineCommand(g,{kind:'answer-encounter',choice:'observe'});g.step(1/30);
 if(s.time>=next){next=s.time+45;for(const t of s.tribes){if(!t||t.id===3||!t.alive)continue;const id=t.id,o=T[id]??={},f=s.units.filter(u=>u.team===id&&u.hp>0&&!u.prisoner),k=f.filter(u=>isDependent(g,u)).length,need=growthFoodNeed(g,id);
  const why=g.popNow(id)>=g.popCap(id)?'no beds':!birthReserveOpen(g,id,reserveSeconds(g,id),t.food,()=>need)?'reserve low':t.food<need?'family food':birthFoodCoverage(g,id)<.5?'harvest cover':k>=Math.ceil((f.length-k)/2)?'enough children':birthHousehold(g,id)===null?'no household with room':'open';
  o[why]=(o[why]||0)+1;}}
 if(s.time>=rep){rep+=year;console.log('y'+Math.round(s.time/year),Object.entries(T).map(([id,o])=>{const t=+id,pend=s.buildings.filter(b=>b.team===t&&b.hp>0&&(!g.finished(b)||b.expansion||b.renovation));return `${id}:p${g.popNow(t)}/${g.popCap(t)} ${Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+v).join(',')} rooms[${hearthLedger(g,t).map(h=>h.residents+'/'+h.capacity).join()}] pend:${pend.map(b=>b.type+(b.planPaused?'(p)':'')).join()} house?${t?rivalCanInvest(g,t,'house')+'/'+rivalCanInvest(g,t,'hut'):'-'} ${planOf(g,t)?.kind}`;}).join('\n    '));T={};}
}
