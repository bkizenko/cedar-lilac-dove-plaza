// args: seed years preset
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {mulberry32} from '../src/game/rng.ts';
import {lastSurvey} from '../src/game/strategy/land.ts';
import {expansionParty} from '../src/game/rulersRuntime.ts';
import {motherTown,townsWanted,splitSize} from '../src/game/settlements/outpost.ts';
import {freeShips,seeksShore} from '../src/game/settlements/overseas.ts';
import {reserveSeconds} from '../src/game/settlement.ts';
import {yearScaleOf} from '../src/game/calendarPacing.ts';
const [seed,years,preset]=process.argv.slice(2),Y=600;Math.random=mulberry32(+seed);const g=new Game();
g.reset(+seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal',yearLength:Y,preset})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1,outerIslesVersion:1,ownShoresVersion:1});
g.enterIsland();enableWildCraft(g);applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});g.checkVictory=()=>{};Object.assign(g.state,{speed:512,paused:false});
const s=g.state,why=new Map();let nx=30,seen=0;const t0=Date.now();
while(s.time<+years*Y&&Date.now()-t0<420e3){s.paused=false;g.step(.25);if(s.time>=nx){nx+=30;for(const t of s.tribes){if(!t.alive||t.id===3||t.id===0)continue;const p=expansionParty(g,t.id),hs=s.buildings.filter(b=>b.team===t.id&&b.type==='townhall'&&b.hp>0),r=!hs.length?'nohall':hs.length>=townsWanted(g,t.id)?'enough':!p?'noplan':!motherTown(g,t.id,p.crew)?'small':reserveSeconds(g,t.id)<p.minReserve?'food':t.wood<44?'wood':s.time-(t.lastSettlement||0)<p.cooldown*1.5?'cooldown':!p.allow?'council':'free';const m=why.get(t.id)??{};m[r]=(m[r]||0)+1;why.set(t.id,m);}
 for(const h of s.lifeHistory??[])if(h.time>seen&&/water|sea|hearth|shore|settlement|quay|landmass/i.test(h.text))console.log((h.time/Y).toFixed(1),h.team,h.text);seen=s.time;}}
for(const t of s.tribes){if(!t.alive||t.id===3)continue;const v=(s.seaExploration?.voyages??[]).filter(v=>v.team===t.id),o=lastSurvey(g,t.id)?.offers??[];console.log('T'+t.id,'y',(s.time/Y).toFixed(1),'pop',g.popNow(t.id),'halls',s.buildings.filter(b=>b.team===t.id&&b.type==='townhall').map(b=>g.workBoard.componentAt(g,b.x+4,b.z+6)).join('/'),'split',splitSize(g,t.id),'why',JSON.stringify(why.get(t.id)),'voyages',v.map(x=>x.phase+':'+(x.returnReason??x.failure??'')).join(' '),'rows',JSON.stringify(s.seaExploration?.teams.find(x=>x.team===t.id)?.reasons),'offers sea',o.filter(x=>x.sea).length,'land',o.filter(x=>!x.sea).length,'ships',(s.boats??[]).filter(b=>b.team===t.id&&b.hp>0).length,'free',freeShips(g,t.id).length,'seeks',seeksShore(g,t.id),'step',JSON.stringify(s.strategy?.teams?.[t.id]?.steps?.map(q=>q.v)),'place',JSON.stringify(s.strategy?.teams?.[t.id]?.place));}
