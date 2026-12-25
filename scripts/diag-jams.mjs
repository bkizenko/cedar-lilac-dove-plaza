import assert from 'node:assert/strict';import {jamProbe} from './helpers/jam-probe.mjs';
import {Game} from '../src/game/sim.ts';import {enableWildCraft} from '../src/game/wildCraft.ts';import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';import {mulberry32} from '../src/game/rng.ts';
const Y=600;
export function natural(seed,opt={},wall=780){Math.random=mulberry32(seed);const g=new Game();g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),yearLength:Y})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1,...opt});
 g.enterIsland();enableWildCraft(g);applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});g.checkVictory=()=>{};
 const stop=performance.now()+wall*1000,log=[],line=(p,k)=>{const r=p.report();log.push(`${k} Y${(g.state.time/Y).toFixed(1)} people ${g.state.units.filter(u=>u.hp>0&&u.team!==3).length} `+JSON.stringify(r));};let p=jamProbe(g),next=2*Y;
 while(performance.now()<stop&&g.state.time<8*Y&&!g.state.ended){if(g.state.encounter)applyEngineCommand(g,{kind:'answer-encounter',choice:'observe'});g.state.paused=false;const at=g.state.time;g.step(.1);p.after(g.state.time-at);
  if(g.state.time>=next){next+=2*Y;line(p,'so far');}}
 line(p,'END');const by={};for(const c of p.S.cases){const k=[c.cause,c.place,c.order,c.why.replace(/[0-9]+/g,'#').slice(0,40),c.here?'':'on blocked cell',c.there?'':'to blocked cell',c.joined?'':'not joined'].join('/');by[k]=(by[k]??0)+c.secs;}const top=Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,14).map(([k,v])=>k+' '+v);assert.fail([...log.slice(-2),'KINDS '+top.join(' ; '),'CASES '+p.cases(7).map(c=>JSON.stringify(c)).join(' ')].join('\n'));}
