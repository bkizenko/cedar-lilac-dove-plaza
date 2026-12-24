/** Where does the metal go? Follows every copper, tin and bronze out of each rival's stores to what it became. Observation only. args: seed untilSeconds */
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {mulberry32} from '../src/game/rng.ts';
const seed=Number(process.argv[2]||5),until=Number(process.argv[3]||3600);Math.random=mulberry32(seed);const g=new Game();
g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal',yearLength:600})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
g.enterIsland();enableWildCraft(g);applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});g.checkVictory=()=>{};Object.assign(g.state,{speed:512,paused:false});
const L={},was={},jobs=new Set(),of=t=>L[t]??={name:g.tribe(t).name,in:0,out:{},log:[]};
const jobsOf=(s,t)=>{const o=[];for(const u of s.units)if(u.team===t){if(u.farmToolWork)o.push([`f${u.id}:${u.farmToolWork.kind}:${u.farmToolWork.mode??''}`,u.farmToolWork.mode==='repair'?'mending metal tools':{copperTools:'copper farm tools',ironTools:'iron farm tools'}[u.farmToolWork.kind]]);if(u.weaponWork)o.push([`w${u.id}:${u.weaponWork.kind}`,u.weaponWork.kind==='blade'?'blades for fighters':undefined]);if(u.copperStudy?.paid)o.push([`c${u.id}`,'learning to work copper (first tool)']);}
 for(const b of s.buildings)if(b.team===t&&!g.finished(b))o.push([`b${b.id}`,`building a ${b.type}`]);for(const p of s.production?.projects??[])if(p.team===t)o.push([`p${p.id}`,{castBronze:'bronze, with tin',castBronzeBlades:'bronze blades'}[p.recipe]]);
 for(const q of s.tradeNeeds?.offers??[])if(q.from===t&&q.give.kind==='copper'&&q.phase!=='proposed'&&q.phase!=='declined')o.push([`t${q.id}`,`sold to ${g.tribe(q.to).name}`]);else if(q.to===t&&q.get.kind==='copper'&&!['proposed','declined','loading','outbound'].includes(q.phase))o.push([`r${q.id}`,`sold to ${g.tribe(q.from).name}`]);return o;};
while(g.state.time<until){if(g.state.encounter)applyEngineCommand(g,{kind:'answer-encounter',choice:'observe'});g.state.paused=false;g.step(1/30);const s=g.state;
 for(const t of s.tribes){if(!t||t.id===0||t.id===3||!t.alive)continue;const c=t.copper||0,p=was[t.id]??c,l=of(t.id),fresh=[];for(const [k,why] of jobsOf(s,t.id)){const id=t.id+k;if(!jobs.has(id)){jobs.add(id);if(why)fresh.push(why);}}
  if(c>p+.01)l.in+=c-p;if(c<p-.01){const why=fresh.join(' + ')||'other';l.out[why]=(l.out[why]||0)+p-c;const st=s.strategy?.teams?.[t.id],q=st?.steps?.[st.at];l.log.push(`y${(s.time/600).toFixed(1)} ${Math.round(p-c)} copper -> ${why}${q?` (ruler's step: ${q.v}, ${q.why})`:''}`);}was[t.id]=c;}
}
for(const [id,l] of Object.entries(L)){const t=g.tribe(+id);console.log(`== ${l.name}: ${Math.round(l.in)} copper came in, ${Math.round(t.copper)} left | age ${t.age} | tinOre ${t.items?.tinOre||0} tin ${t.items?.tin||0} bronze ${t.items?.bronze||0} bronze blades ${t.items?.bronzeBlade||0}`);for(const [k,n] of Object.entries(l.out))console.log(`   ${Math.round(n)} -> ${k}`);for(const x of l.log.slice(0,8))console.log('     '+x);}
