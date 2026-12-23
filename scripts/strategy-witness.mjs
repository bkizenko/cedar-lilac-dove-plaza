/** What does each society do when nobody helps it? Node 22: node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/strategy-witness.mjs <seed> <untilSeconds> [difficulty] [yearLength]
 * Whole New-game world, player on full autonomy, no grants. Prints one JSON line per game year and a summary. Sampling is at 512x. */
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {mulberry32} from '../src/game/rng.ts';
import {planOf,agreementsOf} from '../src/game/societyRuntime.ts';
import {reserveSeconds} from '../src/game/settlement.ts';
const seed=Number(process.argv[2]||123456),until=Number(process.argv[3]||3600),diff=process.argv[4]||'normal',year=Number(process.argv[5]||600);
Math.random=mulberry32(seed);
const g=new Game();
g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:diff,yearLength:year})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
g.enterIsland();enableWildCraft(g);g.checkVictory=()=>{};
applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});
let s=g.state;Object.assign(s,{speed:512,paused:false});
const kinds={},last={};let next=0,frames=0;const t0=performance.now();
const kindsOf=t=>[...new Set(s.buildings.filter(b=>b.team===t&&b.hp>0&&g.finished(b)).map(b=>b.type))];
function row(){
 const out=[];
 for(const t of s.tribes){if(!t||t.id===3)continue;const b=kindsOf(t.id);
  out.push({id:t.id,name:t.name,alive:!!t.alive,pop:g.popNow(t.id),age:t.age,halls:s.buildings.filter(x=>x.team===t.id&&x.hp>0&&x.type==='townhall').length,kinds:b.length,wall:s.buildings.filter(x=>x.team===t.id&&x.hp>0&&['palisade','gate','stonewall'].includes(x.type)).length,cap:g.popCap(t.id),bld:s.buildings.filter(x=>x.team===t.id&&x.hp>0).length,armed:s.units.filter(u=>u.team===t.id&&u.hp>0&&(u.militia||!['worker','leader'].includes(u.type))).length,food:Math.round(reserveSeconds(g,t.id)),wood:Math.round(t.wood),stone:Math.round(t.stone),plan:planOf(g,t.id)?.kind,strat:s.strategy?.teams?.[t.id]?((x)=>x.road+':'+x.step+' +'+x.prepare+' m'+x.margin.toFixed(2))(s.strategy.teams[t.id]):undefined});}
 return out;
}
while(s.time<until&&!s.ended&&frames<2e6){
 if(s.encounter)applyEngineCommand(g,{kind:'answer-encounter',choice:'observe'});
 g.step(1/30);s=g.state;frames++;
 for(const t of s.tribes){if(!t||t.id===3||!t.alive||t.id===0)continue;const k=planOf(g,t.id)?.kind??'none';(kinds[t.id]??={})[k]=((kinds[t.id]??={})[k]||0)+1;}
 if(s.time>=next){next+=year;if(process.argv.includes('--rows'))console.log(JSON.stringify({t:Math.round(s.time),real:Math.round((performance.now()-t0)/1000),r:row()}));}
}
const total=Object.fromEntries(Object.entries(kinds).map(([t,m])=>{const n=Object.values(m).reduce((a,b)=>a+b,0);return [t,Object.fromEntries(Object.entries(m).map(([k,v])=>[k,Math.round(100*v/n)]).sort((a,b)=>b[1]-a[1]))];}));
console.log(JSON.stringify({seed,time:Math.round(s.time),real:Math.round((performance.now()-t0)/1000),ended:s.ended||false,societies:row(),planShare:total,pacts:agreementsOf(g).length,tradeRows:(s.tradeNeeds?.teams||[]).map(r=>({t:r.team,p:r.proposed,a:r.accepted,c:r.completed,f:r.failed,why:r.reasons})),offers:(s.tradeNeeds?.offers||[]).map(o=>o.from+'>'+o.to+' '+o.phase+' '+o.give.kind+'/'+o.get.kind+' '+o.reason),receipts:(s.tradeNeeds?.receipts||[]).length,wars:(s.rivalInvasion?.campaigns||[]).length,regard:Object.fromEntries(Object.entries(s.strategy?.teams||{}).map(([t,x])=>[t,Object.entries(x.regard||{}).map(([o,r])=>r.course+'>'+o+' ('+r.why.join('; ')+')')])),logs:Object.fromEntries(Object.entries(s.strategy?.teams||{}).map(([t,x])=>[t,x.log.map(l=>'y'+(l.t/year).toFixed(1)+' '+l.text)])),annexed:(s.rivalCompetence?.annexed||[]).length}));
