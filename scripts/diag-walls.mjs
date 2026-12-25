import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {enableWildCraft} from '../src/game/wildCraft.ts';import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';import {mulberry32} from '../src/game/rng.ts';
import {ringStatus,wallsCanWait,measure} from '../src/game/mind/runtime.ts';const ringsOf=(g,team)=>{const t=g.state.mind?.teams[String(team)];return[t,...Object.values(t?.towns??{})].flatMap(w=>w?.ring?[w.ring]:[]);};
import {reserveSeconds} from "../src/game/settlement.ts";import {planMissing,noWayIn} from '../src/game/construction.ts';import {WALL_TYPES,cellKey} from '../src/game/wallRing.ts';import {planDrawnWall,layDrawnWall} from '../src/game/drawnWall.ts';
const Y=600;
export function world(seed){Math.random=mulberry32(seed);const g=new Game();g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),yearLength:Y})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
 g.enterIsland();enableWildCraft(g);applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});g.checkVictory=()=>{};g.state.paused=false;return g;}
export function run(g,secs,stop,each=()=>{}){const end=g.state.time+secs;while(g.state.time<end&&performance.now()<stop&&!g.state.ended){if(g.state.encounter)applyEngineCommand(g,{kind:'answer-encounter',choice:'observe'});g.state.paused=false;g.step(.2);each();}}
const tally=l=>{const o={};for(const k of l)o[k]=(o[k]??0)+1;return JSON.stringify(o);};
export const sites=(g,team)=>g.state.buildings.filter(b=>b.team===team&&b.hp>0&&WALL_TYPES.has(b.type)&&!g.finished(b));
export function whySite(g,b){const on=g.state.units.filter(u=>u.hp>0&&(u.buildOrder===b.id||u.order==='build'&&u.node===b));
 if(b.sitePreparation)return'clearing'+(b.sitePreparation.paused?' paused':'')+(on.length||g.state.units.some(u=>u.sitePreparationId===b.id)?' manned':' nobody');if(b.planPaused)return'paused';
 const q=g.state.units.filter(u=>u.hp>0&&u.constructionQueue?.sites.includes(b.id)).length;
 if(b.plannedCost){const m=planMissing(g,b);return m.length?'waits '+m.map(n=>n.kind).join('+')+(q?' queued':' nobody'):'goods there'+(q?' queued':' nobody');}
 return 'paid '+(noWayIn(g,b)?'no way in ':'')+(on.length?'manned':q?'queued':'nobody');}
export function rings(g){const out=[];for(const t of g.state.tribes){if(!t.alive||t.id===3)continue;const f=measure(g,t.id);const l=ringsOf(g,t.id);const row=[t.id,'p'+f.pop,'w'+Math.round(t.wood),'s'+Math.round(t.stone),'thr'+f.threat.toFixed(2),wallsCanWait(f,l.some(p=>p.started))??'go'];
 for(const p of l){const s=ringStatus(g,t.id,p),at=new Set(g.state.buildings.filter(b=>b.team===t.id&&b.hp>0&&WALL_TYPES.has(b.type)).map(b=>cellKey(b.x,b.z)));
  row.push(`${p.started?'':'plan '}${s.built+s.natural}/${s.total} sites ${tally(sites(g,t.id).map(b=>whySite(g,b)))} open ${tally(p.cells.filter(c=>c.k!=='n'&&!at.has(cellKey(c.x,c.z))).map(c=>(g.placementIssue(c.k==='g'?'gate':'palisade',c.x,c.z,t.id)??'free').slice(0,34)))}`);}
 out.push(row.join(' '));}return out.join(' || ');}
export function autoRun(seed){const stop=performance.now()+800000,g=world(seed),log=[];for(let y=1;y<=14&&performance.now()<stop&&!g.state.ended;y++){run(g,Y,stop);log.push('Y'+(g.state.time/Y).toFixed(1)+' '+rings(g));}assert.fail(log.slice(-9).join('\n'));}
export function handRun(seed,auto){const stop=performance.now()+800000,g=world(seed),log=[];run(g,Y*12,stop,()=>{});
 return log;}
export function hand(seed,auto){const stop=performance.now()+820000,g=world(seed),log=[];while(g.popNow(0)<16&&g.state.time<Y*9&&performance.now()<stop-400000)run(g,60,stop);
 const h=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&b.hp>0)??g.campOf(0);g.state.fullAutonomy=false;if(!auto)applyEngineCommand(g,{kind:'set-auto-work',enabled:false}),g.state.autoWorkEnabled=false;
 const ring=(g.state.mind,[]);const plan=planDrawnWall(g,'palisade','circle',{x:h.x,z:h.z},{x:h.x+30,z:h.z},4);const {laid,reason}=layDrawnWall(g,plan);
 log.push(`Y${(g.state.time/Y).toFixed(1)} pop ${g.popNow(0)} wood ${Math.round(g.tribe(0).wood)}: ${plan.issue??''} ${reason} auto ${auto}`);
 for(let k=0;k<9&&performance.now()<stop;k++){run(g,200,stop);const s=laid.filter(b=>b.hp>0&&!g.finished(b));log.push(`+${(k+1)*200}s food ${Math.round(reserveSeconds(g,0))}s pop ${g.popNow(0)} wood ${Math.round(g.tribe(0).wood)} done ${laid.filter(b=>g.finished(b)&&b.hp>0).length}/${laid.length} ${tally(s.map(b=>whySite(g,b)))}`);}
 assert.fail(log.join('\n'));}
