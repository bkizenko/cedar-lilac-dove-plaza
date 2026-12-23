/** Same world, different rulers: what does each go after, and how? Observation only.
 * args: seed untilSeconds [--as=conqueror|merchant|schemer|friend|maker] [--start=seconds]. With --as, every rival's ruler is given that character at the start time; nothing else is touched. */
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {mulberry32} from '../src/game/rng.ts';
import {reserveSeconds} from '../src/game/settlement.ts';
const seed=Number(process.argv[2]||42),until=Number(process.argv[3]||4800),as=process.argv.find(a=>a.startsWith('--as='))?.slice(5),start=Number(process.argv.find(a=>a.startsWith('--start='))?.slice(8)||0),year=600;
const CAST={conqueror:{a:['conquest','glory'],t:{boldness:85,honor:20,pride:75,prudence:35}},merchant:{a:['wealth','security'],t:{boldness:40,honor:65,pride:35,prudence:65}},schemer:{a:['wealth','knowledge'],t:{boldness:65,honor:8,pride:40,paranoia:90}},friend:{a:['faith','dynasty'],t:{boldness:25,honor:90,pride:15,mercy:80}},maker:{a:['knowledge','reform'],t:{boldness:50,honor:55,pride:45,innovation:85}}};
Math.random=mulberry32(seed);const g=new Game();
g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal',yearLength:year})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
g.enterIsland();enableWildCraft(g);applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});g.checkVictory=()=>{};
let s=g.state; // a handover of people replaces the whole state object: refresh this every step
// --contested: the only copper in the world lies within 110 m of the first rival's hall. A staged world, to see what each ruler does when what it needs is on someone else's ground.
if(process.argv.includes('--contested')){const h=g.campOf(1);const keep=s.copper.filter(n=>Math.hypot(n.x-h.x,n.z-h.z)<105);s.copper.splice(0,s.copper.length,...keep);console.log('copper lodes left',keep.length);}
Object.assign(s,{speed:512,paused:false});let next=year;
const cast=()=>{if(!as)return;for(const [k,sr] of Object.entries(s.rulers?.societies??{})){if(k==='0'||k==='3'||process.argv.includes('--contested')&&k==='1')continue;const r=sr.dynasty.people[sr.dynasty.rulerId]?.ruler;if(r){const x=s.strategy?.teams?.[k];if(x&&r.ambitions!==CAST[as].a){x.since=-1e9;x.rulerId='';}r.ambitions=CAST[as].a;Object.assign(r.traits,CAST[as].t);}}};
const wall=performance.now(),cap=Number(process.argv.find(a=>a.startsWith('--real='))?.slice(7)||1e9)*1000;while(s.time<until&&performance.now()-wall<cap){if(s.encounter)applyEngineCommand(g,{kind:'answer-encounter',choice:'observe'});s=g.state;s.paused=false;const was=s.time;g.step(1/30);s=g.state;if(s.time===was){console.log('stopped',s.time,s.ended,s.endReason,s.banner,Object.keys(s).filter(k=>/pending|dialog|modal|offer/i.test(k)&&s[k]));break;}if(s.time>=start)cast();
 if(s.time>=next){next+=year;if(process.argv.includes('--rows'))console.log('y'+Math.round(s.time/year),s.tribes.filter(t=>t&&t.id!==3).map(t=>{const p=s.strategy?.teams?.[t.id]?.pursuit;return `${t.id}:p${g.popNow(t.id)} a${t.age} f${Math.round(reserveSeconds(g,t.id))} w${Math.round(t.wood)} st${Math.round(t.stone)} cu${Math.round(t.copper)}${t.copperExperiment?'*':''}${p?` [${p.good}:${p.way}${p.target??''} got${Math.round(p.got)} ${p.blocker}]`:''}`;}).join(' | '));}}
for(const t of s.tribes)if(t&&t.id!==0&&t.id!==3&&s.strategy?.teams?.[t.id]){const x=s.strategy.teams[t.id];console.log(`== ${t.name} (${t.id}) road ${x.road}, pop ${g.popNow(t.id)}, age ${t.age}, copper ${Math.round(t.copper)}`);for(const [o,r] of Object.entries(x.regard??{}))console.log('  regards '+(s.tribes[o]?.name)+': '+r.course+' ('+r.why.join('; ')+')');for(const d of x.deeds??[])console.log(`  y${(d.t/year).toFixed(1)} ${d.text}`);}

for(const c of s.rivalInvasion?.campaigns??[])console.log('campaign',c.team,'->',c.target,c.phase,c.reason,c.outcome??'',c.endReason??c.why??'');
console.log('offers',(s.tradeNeeds?.offers??[]).filter(o=>o.get.kind==='copper'||o.phase==='complete').map(o=>`${o.from}>${o.to} ${o.give.amount} ${o.give.kind} for ${o.quoted?.getAmount} ${o.get.kind}: ${o.phase} ${o.reason}`).join(' | '));
