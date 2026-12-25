// Owner, 2026-12-24: "Shouldn't always be snowing during winter." Weather by climate, year and day; snow falls, lies and melts by the thermometer; rules and picture read the same state.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {mulberry32} from '../src/game/rng.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {snowCover} from '../src/game/forces/fire.ts';
import {localAirTemperature} from '../src/game/survivalNeeds.ts';
import {tickSnow,WINTER_RULES} from '../src/game/winterWeather.ts';
const world=seed=>{const g=new Game();g.reset(seed,21,{});g.enterIsland();return g;};
/** The winters of many years, weather alone. shift: a colder or warmer home. */
function winters(g,years,shift=0){
 const camp=g.campOf(0),own=g.world.ecology,out={n:0,falling:0,lies:0,bare:0,rainOnly:0,clear:0,summerSnow:0,kinds:{},springSnow:0,lateSpring:0};
 const rnd=Math.random;Math.random=mulberry32(5);const real=g.clockState.bind(g);if(shift)g.clockState=()=>{const c=real();return{...c,weather:c.weather.replace(/-?\d+°C/,t=>`${parseInt(t)+shift}°C`)};};
 try{for(let t=1800;t<1800*(1+years);t+=2){g.state.time=t;g.tickWeather(2);const y=t%1800,s=g.state;
  if(y>=1350){out.n++;if(s.snowfall)out.falling++;if((s.snow??0)>=WINTER_RULES.lies)out.lies++;else out.bare++;if(s.weather==='rain'&&!s.snowfall)out.rainOnly++;const k=real().weather.split(' · ')[0];out.kinds[k]=(out.kinds[k]??0)+1;}
  if(y>500&&y<1000&&(s.snow||s.snowfall))out.summerSnow++;}}finally{Math.random=rnd;g.clockState=real;}
 for(const k of ['falling','lies','bare','rainOnly'])out[k]/=out.n;return out;
}
test('a temperate winter has clear, grey, frost, thaw and snow; it does not snow most of the time, and never in summer',()=>{
 const g=world(11),w=winters(g,24);
 assert.ok(w.falling>.04&&w.falling<.35,JSON.stringify(w));assert.ok(w.lies>.15&&w.bare>.15,JSON.stringify(w));assert.ok(w.rainOnly>.01,JSON.stringify(w));assert.equal(w.summerSnow,0);
 for(const k of ['Clear','Grey','Hard frost','Snow'])assert.ok(w.kinds[k]/w.n>.03,`${k} ${JSON.stringify(w.kinds)}`);assert.ok(((w.kinds.Drought??0)+(w.kinds.Flood??0)+(w.kinds['Golden haze']??0))/w.n<.05,JSON.stringify(w.kinds));
});
test('cold land is white for most of the winter, warm land hardly ever',()=>{
 const cold=winters(world(11),16,-7),warm=winters(world(11),16,9);
 assert.ok(cold.lies>.6,JSON.stringify(cold));assert.ok(warm.lies<.05&&warm.falling<.03,JSON.stringify(warm));
});
test('snow falls at freezing point, lies in frost, and a thaw takes it; fire, paths and the picture see the same snow',()=>{
 const g=world(12),s=g.state;s.time=1800+1600;let air=-4;g.clockState=()=>({weather:`x · ${Math.round(air)}°C`});const off=localAirTemperature(g,g.campOf(0).x,g.campOf(0).z)-air;
 const pass=sec=>{for(let i=0;i<sec;i+=2){s.time+=2;tickSnow(g);}};air=-4-off;s.weather='rain';pass(100);
 assert.equal(s.snowfall,true);assert.ok(s.snow>.8);assert.ok(snowCover(g));assert.ok(g.seasonMix().snow>=.8);
 s.weather='clear';pass(100);assert.equal(s.snowfall,undefined);assert.ok(s.snow>.6,`lies in frost: ${s.snow}`);
 air=6-off;s.weather='rain';const t0=s.time;while(s.snow&&s.time-t0<400)pass(2);assert.ok(!s.snow);assert.equal(s.snowfall,undefined);assert.equal(snowCover(g),false,'bare ground in a mild winter');
});
test('the snow is saved; damaged values are dropped',()=>{
 const g=world(13);g.state.snow=.5;g.state.snowfall=true;const d=decodeGame(encodeGame(g));assert.equal(d.state.snow,.5);assert.equal(d.state.snowfall,true);
 g.state.snow=9;const e=decodeGame(encodeGame(g));assert.equal(e.state.snow,undefined);
});
