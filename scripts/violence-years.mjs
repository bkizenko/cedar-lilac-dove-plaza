/** Violent deaths per 1,000 people a year in ordinary worlds, Auto on, thinking rivals: the study's own world, counted at the blow.
 *  node --experimental-strip-types --no-warnings --import ./scripts/game-loader.mjs scripts/violence-years.mjs seed years [wallSeconds=200] */
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {mulberry32} from '../src/game/rng.ts';
const [seed=1,years=12,wall=200,Y=600]=process.argv.slice(2).map(Number);
Math.random=mulberry32(seed);const g=new Game();
g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal',yearLength:Y})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
g.enterIsland();enableWildCraft(g);applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});g.checkVictory=()=>{};Object.assign(g.state,{speed:512,paused:false});
const lived={me:0,them:0},killed={me:0,them:0},by={},at=[],pops={},blow=g.applyCombatDamage.bind(g);
g.applyCombatDamage=(team,t,...r)=>{const alive=t.hp>0;blow(team,t,...r);if(t.kind==='unit'&&t.team!==3&&alive&&t.hp<=0){const k=t.team===0?'me':'them',who=(team===3?'raiders':team===0?'player':'rival')+'>'+(t.team===0?'player':'rival');killed[k]++;by[who]=(by[who]||0)+1;at.push(+(g.state.time/Y).toFixed(1));}};
const t0=performance.now();let last=g.state.time,mark=0;
while(g.state.time<years*Y&&performance.now()-t0<wall*1000){
 if(g.state.encounter)applyEngineCommand(g,{kind:'answer-encounter',choice:'observe'});g.state.paused=false;g.step(1/30);const dt=(g.state.time-last)/Y;last=g.state.time;
 let me=0,them=0;for(const u of g.state.units)if(u.hp>0&&u.team!==3)u.team===0?me++:them++;lived.me+=me*dt;lived.them+=them*dt;const y=Math.floor(g.state.time/Y);if(y>=mark){pops[y]=me+'/'+them;mark=y+2;}
}
const rate=k=>+(killed[k]/Math.max(.001,lived[k])*1000).toFixed(1);
console.log(JSON.stringify({seed,years:+(g.state.time/Y).toFixed(1),per1000:{player:rate('me'),rivals:rate('them')},killed,personYears:{player:Math.round(lived.me),rivals:Math.round(lived.them)},by,pops,errors:g.simulationErrors.length}));
