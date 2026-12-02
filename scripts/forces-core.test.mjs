// F0 forces core (claude/DESIGN-forces-layer.md section 7): forces-rules, forces-wind-single-source, forces-ground,
// forces-determinism, forces-save, forces-budget. Layer off by default; on with world option forcesVersion 1.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {FORCES,WEATHERS,CARRIERS,SURFACES,weatherFactors,windHere,exposure,windLoad,millWindFactor,classifyBearing,bearing,wetness,grade,wheelGradeLimit,carryPace,margin,stateOf,forcesEnabled,sanitizeForcesState,WIND_RULES} from '../src/game/forces/index.ts';
import {sailingWind} from '../src/game/boatSailing.ts';
import {millPowerKw,MILL_RULES} from '../src/game/millPower.ts';
import {windmillSite} from '../src/game/waterWorks.ts';
import {HAULAGE} from '../src/game/haulage.ts';
import {DRAFT_CART_RULES} from '../src/game/draftCart.ts';
import {burdenPace} from '../src/game/carriedLoad.ts';
import {climbPace} from '../src/game/slopeTiers.ts';

const fresh=req=>{const g=new Game();g.reset(4242,10,req);g.enterIsland();return g;};
let pair;const games=()=>pair??={off:fresh(),on:fresh({forcesVersion:1})};
const roundTrip=g=>decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
function windSite(g){for(let x=-500;x<500;x+=24)for(let z=-500;z<500;z+=24){const s=windmillSite(g,x,z,1);if(!s.issues.length&&s.powerIndex>.5)return{x,z,site:s};}return null;}

test('forces-rules: tables frozen, every weather value mapped, load table mirrors haulage',()=>{
 assert.ok(Object.isFrozen(FORCES)&&Object.isFrozen(FORCES.load.handcart.surface)&&Object.isFrozen(FORCES.weather.rain));
 assert.throws(()=>{'use strict';FORCES.load.handcart.mud=0;});
 for(const w of WEATHERS){const f=weatherFactors(w);assert.ok(FORCES.weather[w],w);
  for(const k of ['wind','wet','waterRise','dry'])assert.ok(Number.isFinite(f[k]),`${w}.${k}`);
  assert.equal(f.wind,WIND_RULES.weather[w]??WIND_RULES.defaultWeather,'E2 table is the one wind table');}
 assert.equal(weatherFactors('flood').waterRise,.55);assert.equal(weatherFactors('drought').waterRise,-.18);
 assert.ok(weatherFactors('rain').wet>weatherFactors('clear').wet&&weatherFactors('drought').dry>weatherFactors('rain').dry);
 assert.equal(FORCES.load.sled.loadedSpeed,HAULAGE.sled.loadedSpeed);assert.equal(FORCES.load.pack.loadedSpeed,HAULAGE.pack.loadedSpeed);
 assert.equal(FORCES.load.handcart.loadedSpeed,HAULAGE.cart.loadedSpeed);assert.equal(FORCES.load.draftCart.loadedSpeed,DRAFT_CART_RULES.loadedSpeed);
 // carryPace: person on level open ground equals today's burden pace; wheels refuse above their grade limit
 for(const f of [0,.5,1,1.5])assert.equal(carryPace(f,0,'offTrail',0,'person'),burdenPace(f));
 assert.equal(carryPace(0,.3,'trail',0,'person'),climbPace(.3)*FORCES.load.person.surface.trail);
 assert.equal(carryPace(1,wheelGradeLimit('handcart')+.01,'surfaced',0,'handcart'),0);assert.equal(wheelGradeLimit('person'),Infinity);
 assert.ok(carryPace(1,0,'beaten',0,'handcart')>carryPace(1,0,'offTrail',0,'person')*.9,'cart competitive on a beaten level route');
 assert.ok(carryPace(1,.15,'offTrail',0,'handcart')<carryPace(1,.15,'offTrail',0,'person'),'cart loses uphill off-trail (FD4 a)');
 assert.ok(carryPace(1,0,'beaten',1,'handcart')<carryPace(1,0,'beaten',0,'handcart'),'mud slows carts');
 assert.equal(carryPace(1,0,'surfaced',1,'handcart'),carryPace(1,0,'surfaced',0,'handcart'),'surfaced ignores mud');
 for(const c of CARRIERS)for(const s of SURFACES)for(const gr of [-.4,0,.1,.19]){const p=carryPace(.7,gr,s,.5,c);assert.ok(p===0||p>=FORCES.minimumPace&&p<2,`${c} ${s} ${gr}: ${p}`);}
 // structure margins
 assert.equal(stateOf(margin(12,12)),'sound');assert.equal(stateOf(margin(12,14)),'strained');assert.equal(stateOf(margin(6,10)),'failing');assert.equal(stateOf(margin(4,10)),'collapsed');
 assert.equal(margin(5,0),Infinity);assert.equal(stateOf(NaN),'collapsed');
 assert.ok(windLoad(1.5,1,12)>windLoad(1.5,.2,12)&&windLoad(1.5,1,12)>windLoad(.7,1,12)&&windLoad(1.5,1,12)>windLoad(1.5,1,3));
});

test('forces-wind-single-source: mill and sail read the same strength; legacy mill unchanged with the layer off',()=>{
 const{off,on}=games();assert.equal(forcesEnabled(off.state),false);assert.equal(forcesEnabled(on.state),true);
 const site=windSite(on);assert.ok(site,'an exposed windmill site');const b={type:'windmill',x:site.x,z:site.z};
 const sail=g=>sailingWind(g,{x:site.x,z:site.z}).strength;
 const legacy=g=>+(Math.min(MILL_RULES.maxWindKw,site.site.powerIndex*MILL_RULES.windKwPerExposureMetre)*(MILL_RULES.windWeather[g.state.weather]??1)).toFixed(3);
 const samples=[];
 for(const[t,w]of [[100,'clear'],[700,'rain'],[1300,'mist'],[2900,'golden']]){
  for(const g of [off,on]){g.state.time=t;g.state.weather=w;}
  assert.equal(millPowerKw(off,{...b}),legacy(off),'off: legacy weather table');
  assert.equal(windHere(on,site.x,site.z).strength,sail(on),'windHere is the sailing wind');
  const kw=millPowerKw(on,{...b}),expect=Math.min(MILL_RULES.maxWindKw,site.site.powerIndex*MILL_RULES.windKwPerExposureMetre)*millWindFactor(sail(on));
  assert.ok(Math.abs(kw-expect)<=.0006,`on: mill follows sail strength ${kw} vs ${expect}`);samples.push(kw);}
 assert.ok(new Set(samples).size>1,'shared wind varies with time and weather');
 // a cached building object still follows the wind as time moves
 const same={...b};on.state.weather='clear';on.state.time=100;const k1=millPowerKw(on,same);on.state.time=185;const k2=millPowerKw(on,same);
 assert.notEqual(k1,k2,'cache keyed by wind strength');
 assert.ok(exposure(on,site.x,site.z)>0&&exposure(on,site.x,site.z)<=1);
});

test('forces-ground: bearing classes on fixture terrain',()=>{
 assert.equal(classifyBearing(null,false),'firm');assert.equal(classifyBearing(null,true),'wet');
 assert.equal(classifyBearing({rockName:'granite',hardness:.9,soilDepthMeters:.3},false),'rock');
 assert.equal(classifyBearing({rockName:'limestone',hardness:.4,soilDepthMeters:.5},false),'rock');
 assert.equal(classifyBearing({rockName:'shale',hardness:.3,soilDepthMeters:.5},false),'soft');
 assert.equal(classifyBearing({rockName:'granite',hardness:.9,soilDepthMeters:4},false),'soft','deep soil over hard rock is soft');
 assert.equal(classifyBearing({rockName:'granite',hardness:.9,soilDepthMeters:1.5},false),'firm');
 assert.equal(classifyBearing({rockName:'granite',hardness:.9,soilDepthMeters:.3},true),'wet','wet beats rock');
 // fixture terrain: flat ground at 5 m, water at 0 except a pond in the east
 const fake={world:{size:1040},height:(x)=>x>50?0:5,waterAt:(x)=>x>50?.5:0};
 assert.equal(bearing(fake,0,0),'firm');assert.equal(bearing(fake,49,0),'wet','next to water floods');assert.equal(bearing(fake,-200,0),'firm');
 // live map: every class read is one of the four
 const{on}=games();const seen=new Set();for(let x=-400;x<=400;x+=80)for(let z=-400;z<=400;z+=80)seen.add(bearing(on,x,z));
 for(const k of seen)assert.ok(['rock','firm','soft','wet'].includes(k));assert.ok(seen.size>=2,[...seen].join());
 assert.equal(wetness(on),0);assert.equal(wetness({state:{}}),0);assert.equal(wetness({state:{forces:{version:1,wet:.4}}}),.4);
});

test('forces-determinism: same seed and clock give the same wind, ground and pace',()=>{
 const a=fresh({forcesVersion:1}),b=fresh({forcesVersion:1});
 for(const g of [a,b]){g.state.time=1234.5;g.state.weather='storm';}
 for(let i=0;i<20;i++){const x=-300+i*30,z=200-i*20;
  assert.deepEqual(windHere(a,x,z),windHere(b,x,z));assert.equal(bearing(a,x,z),bearing(b,x,z));assert.equal(grade(a,x,z,x+5,z),grade(b,x,z,x+5,z));}
 assert.equal(carryPace(.8,.1,'trail',.3,'draftCart'),carryPace(.8,.1,'trail',.3,'draftCart'));
 assert.equal(windHere(a,0,0).gale,true,'storm weather is a gale');
});

test('forces-save: round trip; a save without the field loads unchanged; garbage is repaired, never rejected',()=>{
 const{off,on}=games();
 on.state.forces.wet=.35;const back=roundTrip(on);assert.deepEqual(back.state.forces,{version:1,wet:.35});
 const plain=roundTrip(off);assert.equal(plain.state.forces,undefined);assert.equal('forces' in plain.state,false);
 assert.equal(fresh().state.forces,undefined,'default games are off');
 assert.ok(registeredExtensions().sanitizers.includes('forces:schema'));
 for(const[bad,want]of [[{version:9,wet:7},{version:1,wet:1}],[{wet:-2},{version:1,wet:0}],[{wet:'x'},{version:1,wet:0}],['junk',undefined],[[1],undefined],[null,undefined]]){
  const s={forces:bad};sanitizeForcesState(s);assert.deepEqual(s.forces,want,JSON.stringify(bad));}
 const raw=JSON.parse(JSON.stringify(encodeGame(on)));const st=raw.state??raw;st.forces={wet:Infinity};
 const g=decodeGame(raw);assert.deepEqual(g.state.forces,{version:1,wet:0});
 on.state.forces.wet=0;
});

test('forces-budget: no per-step hook; reads are cheap',()=>{
 assert.deepEqual(registeredExtensions().ticks.filter(id=>id.startsWith('forces')),['forces:bridges','forces:foundations','forces:buildings','forces:roads','forces:mud','forces:fire','forces:fireGrid','forces:fireResponse'],'only the F1 bridge review, F2 retrofit, F3 structure and F4 road-surfacing and F5 mud and D1 fire ticks, all return at once without state.forces');
 const{on}=games();let s=0;const t0=performance.now();
 for(let i=0;i<20000;i++){s+=windHere(on,i%500-250,(i*7)%500-250).strength;s+=carryPace((i%10)/10,(i%7-3)/20,SURFACES[i%5],(i%4)/4,CARRIERS[i%5]);}
 const ms=performance.now()-t0;assert.ok(Number.isFinite(s));assert.ok(ms<500,`20k wind + pace reads took ${ms.toFixed(1)} ms`);
});
