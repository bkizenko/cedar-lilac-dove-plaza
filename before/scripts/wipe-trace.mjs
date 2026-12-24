/** What destroyed a's village? Logs building losses with who stood near, food, orders and banners between two times. args: seed from to */
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {mulberry32} from '../src/game/rng.ts';
import {reserveSeconds} from '../src/game/settlement.ts';
import {deathCauseOf} from '../src/game/deathCause.ts';
const [seed,from,to,TM=0]=process.argv.slice(2).map(Number);Math.random=mulberry32(seed);const g=new Game();
g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal',yearLength:600})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
g.enterIsland();enableWildCraft(g);applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});g.checkVictory=()=>{};
Object.assign(g.state,{speed:512,paused:false});let prev=new Map(),men=new Map(),ban='',next=from;
while(g.state.time<to){if(g.state.encounter)applyEngineCommand(g,{kind:'answer-encounter',choice:'observe'});g.step(1/30);const s=g.state;if(s.time<from)continue;const T=(s.time/600).toFixed(2);
 if(s.banner!==ban){ban=s.banner;console.log(T,'BANNER',String(ban).slice(0,170));}
 const b=new Map(s.buildings.filter(b=>b.team===TM&&b.hp>0).map(b=>[b.id,b]));
 for(const [id,o] of prev)if(!b.has(id)){const n={};for(const u of s.units)if(u.hp>0&&u.team!==TM&&Math.hypot(u.x-o.x,u.z-o.z)<30)n[u.team]=(n[u.team]||0)+1;const now=s.buildings.find(x=>x.id===id);console.log(T,'LOST',o.type,now?`team ${now.team} hp ${Math.round(now.hp)}`:'gone','fire',JSON.stringify(now?.fire??now?.burning??null)?.slice(0,60),'near',JSON.stringify(n));}
 prev=b;const m=new Map(s.units.filter(u=>u.team===TM&&u.hp>0).map(u=>[u.id,u]));for(const [id,u] of men)if(!m.has(id))console.log(T,'DIED/LEFT',u.hp>0?'left to '+s.units.find(x=>x.id===id)?.team:deathCauseOf(u),JSON.stringify({fatal:u.fatalCause??u.fatal,hurt:u.lastHitBy??u.attackedBy,age:u.age,thirst:Math.round(u.thirstSeconds||0),cold:Math.round(u.coldSeconds||0),hunger:Math.round(u.hunger||0),hist:u.hist}),u.workReason,u.order);men=m;
 if(s.time>=next){next+=60;const t=g.tribe(TM),o={};for(const u of m.values()){const k=u.emergency?'EMERGENCY':u.order+(u.job?':'+u.job:'');o[k]=(o[k]||0)+1;}console.log(T,'pop',m.size,'food',Math.round(t.food),'res',Math.round(reserveSeconds(g,TM)),'wood',Math.round(t.wood),'bld',[...b.values()].map(b=>b.type+(g.finished(b)?'':'*')).join(),JSON.stringify(o));}}
