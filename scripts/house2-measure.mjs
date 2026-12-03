// HOUSE2 probe (not a test): real new game (shared routes, Full Hearthwild), Auto ON; prints tower diagnostics every 300 s.
// Env: HW_H2_SEED (default -1533393147), HW_H2_T (horizon, default 2400), HW_H2_AUTO (default 1).
import {Game} from '../src/game/sim.ts';import {enableWildCraft} from '../src/game/wildCraft.ts';import {answerEncounter} from '../src/game/encounters.ts';
import {DEFAULT_START_OPTIONS,newWorldArgs} from '../src/game/startOptions.ts';import {isDependent} from '../src/game/settlement.ts';
import {invasionTuning} from '../src/game/rivalInvasion.ts';import {BUILDINGS} from '../src/game/constants.ts';import {nearestOutcrop,STONE_SUPPLY_RULES} from '../src/game/settlement.ts';import {autoDefenceBuildWants,AUTO_DEFENCE_RULES as R} from '../src/game/autoDefence.ts';import {defenceThreat} from '../src/game/autoDefence.ts';
const real=Math.random;let s=7;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
const g=new Game();const {request}=newWorldArgs({...DEFAULT_START_OPTIONS,preset:'random',fullHearthwild:true});g.reset(Number(process.env.HW_H2_SEED||-1533393147),21,{...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();enableWildCraft(g);g.checkVictory=()=>{};
const H=Number(process.env.HW_H2_T||2400);let auto=false,next=300;
while(g.state.time<H&&!g.state.ended){if(g.state.encounter)answerEncounter(g,'greet');g.step(.34);if(!auto&&g.state.time>=30&&process.env.HW_H2_AUTO!=='0'){auto=true;g.setAutoWork(true);}
 if(g.state.time>=next){next+=300;const t=g.tribe(0),mine=g.state.units.filter(u=>u.team===0&&u.hp>0),A=mine.filter(u=>u.type==='worker'&&!isDependent(g,u)).length,b=type=>g.state.buildings.filter(x=>x.team===0&&x.hp>0&&x.type===type);
  let thr='?';try{thr=JSON.stringify(defenceThreat(g,0));}catch(e){thr=String(e);}
  console.log(Math.round(g.state.time),'pop',mine.length,'/',g.popCap(0),'adults',A,'age',t.age,'wood',Math.round(t.wood),'stone',Math.round(t.stone),'hearths',b('hearth').length,'huts',b('hut').length+b('house').length,'towers',b('watchtower').length,'barracks',b('barracks').length,'threat',thr,'wants',JSON.stringify(autoDefenceBuildWants(g,0)),'| towerAge',BUILDINGS.watchtower.age,'tower stone',BUILDINGS.watchtower.stone,'invasion',JSON.stringify([invasionTuning(g).enabled,invasionTuning(g).first,R.guardFromShare]),'outcrop',!!nearestOutcrop(g,0,STONE_SUPPLY_RULES.farRange,undefined,true));}}
Math.random=real;console.log('end',Math.round(g.state.time),g.simulationErrors.slice(0,2));
