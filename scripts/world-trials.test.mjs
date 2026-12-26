// Each world tries its people in its own way: radiation, dust, poison soil, heat, cold, quakes, acid, weight and the lack of it. Every trouble is seen coming and has a way out that costs real goods.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {town} from './helpers/future.mjs';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';import {found,COLONY} from '../src/game/eras/solar/colony.ts';import {land,worldRequest,worldSeed} from '../src/game/eras/solar/world.ts';import {KINDS,solarSystem} from '../src/game/eras/solar/system.ts';
import {TRIALS,OF_KIND,RAYS,TRIAL,trialsLook,waysOut,takeWay,hardOf,flareNow,sunHere,sunStrength,outside,trialLine,callIn} from '../src/game/eras/solar/trials.ts';import {gridOf} from '../src/game/ladder/power.ts';import {choicesFor,answerEraChoice} from '../src/game/eras/choices.ts';
const home=town(0,10,30);const place=new Map();for(let seed=1;seed<9000&&place.size<Object.keys(KINDS).length;seed+=7)for(const w of solarSystem(seed))if(!place.has(w.kind))place.set(w.kind,{seed,w});
const at=kind=>{const{seed,w}=place.get(kind),old={...home.g.state,seed},c={...found(home.g,0,'mars',12,{...COLONY.load},3),world:w.id,ways:{air:w.air,water:w.water,nitrogen:w.nitrogen}};const g=new Game();g.reset(worldSeed(seed,w.id,1),21,worldRequest(old,w.id));land(g,old,c,'old');g.state.time=2000;return g;};
const at0=g=>g.state.away.at;
const rich=g=>{Object.assign(g.tribe(0),{stone:900,iron:900});g.tribe(0).items.steel=99;g.tribe(0).survival.waterLiters=900;};
test('every kind of world has troubles, all named, and no two kinds of ground have quite the same life',()=>{
 assert.equal(place.size,Object.keys(KINDS).length);for(const k of Object.keys(KINDS)){assert.ok(OF_KIND[k].length,k);for(const t of OF_KIND[k])assert.ok(TRIALS[t].warn&&TRIALS[t].way.label);assert.ok(RAYS[k]>=0&&RAYS[k]<=1);}
 const lives=new Set(Object.keys(KINDS).map(k=>[...OF_KIND[k]].join()+RAYS[k]));assert.ok(lives.size>=12);
});
test('radiation: work outside adds up and makes people sick, a roof mends it, and burying the homes is paid for in stone',()=>{
 const g=at('fireMoon'),u=g.state.units[0],v=g.state.units[1];for(const x of g.state.units)x.shelterId=1;const out=()=>{u.shelterId=undefined;u.order='gather';};
 let looks=0,first=null;while(u.hp===u.maxHp&&looks<200){out();trialsLook(g,20);g.state.time+=20;looks++;if(first===null&&(hardOf(g.state).dose[u.id]??0)>.6)first=looks;}
 assert.ok(first>5&&first<looks,'the dose is known before anybody falls ill');assert.ok(looks*20>300&&looks*20<1500,`sick after ${looks*20} s outside`);assert.equal(v.hp,v.maxHp);
 const had=hardOf(g.state).dose[u.id];rich(g);const stone=g.tribe(0).stone;assert.equal(takeWay(g,'rays').ok,true);assert.ok(g.tribe(0).stone<stone);u.shelterId=1;for(let i=0;i<20;i++)trialsLook(g,20);assert.ok((hardOf(g.state).dose[u.id]??0)<had,'under rock the body mends');
});
test('a storm on the Sun is announced, and those called in keep out of it',()=>{
 const g=at('dustMoon');let t=1100;while(flareNow({...g.state,time:t})===null&&t<90000)t+=5;const left=flareNow({...g.state,time:t});assert.ok(left>0&&left<=TRIAL.flareWarn);g.state.time=t;
 const hall=g.state.buildings.find(b=>b.type==='townhall'),row=choicesFor(g,hall).find(c=>c.answer==='inside');assert.ok(row,'the ruler is asked');assert.equal(answerEraChoice(g,row.id).ok,true);assert.ok(g.state.units.every(u=>!outside(u)||u.productionProjectId!==undefined||u.carry));
 const h=at('dustMoon');h.state.time=t;for(const x of [g,h]){for(const u of x.state.units)if(x===h)Object.assign(u,{order:'gather'});for(let i=0;i<7;i++){x.state.time+=20;trialsLook(x,20);}}
 const worst=x=>Math.max(0,...Object.values(hardOf(x.state).dose));assert.ok(worst(h)>worst(g)*2,`${worst(h)} outside, ${worst(g)} inside`);
});
test('dust dims the panels until they are swept; far from the Sun a reactor carries the town, and it has one',()=>{
 const g=at('redDesert');const clear=sunHere(g.state);for(let i=0;i<100;i++)trialsLook(g,20);assert.ok(sunHere(g.state)<clear*.6);assert.match(trialLine(g),/Dust/);rich(g);assert.equal(takeWay(g,'dust').ok,true);assert.ok(Math.abs(sunHere(g.state)-clear)<1e-9);assert.equal(waysOut(g).some(w=>w.id==='dust'),false);
 for(const k of ['frozenSea','gasGiant','iceGiant']){const f=at(k);assert.ok(sunStrength(f.state)<.25,k);assert.ok(f.state.buildings.some(b=>b.type==='reactor'),k);f.state.buildings.find(b=>b.type==='reactor').service={until:f.state.time+500};f.state.time+=1;assert.ok(gridOf(f,0).supply>=10,`${k} ${gridOf(f,0).supply}`);assert.match(trialLine(f),/reactor/);}
 assert.ok(sunStrength(at('furnace').state)>1.4);
});
test('cold, weight, weak pull and acid wear a town down slowly, are told before they hurt, and stop when dealt with',()=>{
 for(const [k,t] of [['gasGiant','weight'],['dwarf','bones']]){const g=at(k);for(const u of g.state.units)u.shelterId=1;g.state.buildings.push(Object.assign(g.makeBld('reactor',at0(g).x+40,at0(g).z,0),{service:{until:1e9}}));const heard=[];g.banner=x=>heard.push(x);let n=0;while(g.state.units[0].hp===g.state.units[0].maxHp&&n<2000){trialsLook(g,20);n++;}
  assert.ok(heard.includes(TRIALS[t].warn),k);assert.ok(n*20>1500,`${k}: hurts after ${n*20} s`);rich(g);assert.equal(takeWay(g,t).ok,true);if(OF_KIND[k].includes('cold'))takeWay(g,'cold');const w=hardOf(g.state).worn;for(let i=0;i<10;i++){g.state.time+=1;trialsLook(g,20);}assert.ok(hardOf(g.state).worn<w,k);}
 const a=at('greenhouse');a.tribe(0).items.steel=50;for(let i=0;i<20;i++)trialsLook(a,20);const lost=50-a.tribe(0).items.steel;assert.ok(lost>1);rich(a);takeWay(a,'acid');const s=a.tribe(0).items.steel;for(let i=0;i<20;i++)trialsLook(a,20);assert.equal(a.tribe(0).items.steel,s);
});
test('quakes break something now and then, and far less once the houses stand on legs',()=>{
 const loss=legs=>{const g=at('geyserMoon');rich(g);if(legs)assert.equal(takeWay(g,'quakes').ok,true);let sum=0;for(let i=0;i<900;i++){const before=g.state.buildings.reduce((n,b)=>n+b.hp,0);g.state.time+=20;trialsLook(g,20);sum+=before-g.state.buildings.reduce((n,b)=>n+b.hp,0);for(const b of g.state.buildings)b.hp=b.maxHp;}return sum;};
 const plain=loss(false),legs=loss(true);assert.ok(plain>0&&legs>0&&legs<plain*.4,`${plain} ${legs}`);
});
test('all of it is kept in the save, and at home none of it exists',()=>{
 const g=at('redDesert');for(let i=0;i<30;i++)trialsLook(g,20);rich(g);takeWay(g,'poison');const b=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.deepEqual(b.state.away.hard,g.state.away.hard);assert.equal(waysOut(home.g).length,0);assert.equal(sunHere(home.g.state),1);
});
test('a town left to itself lives on the hardest worlds: it makes its air, water and food, and sees to its troubles',()=>{
 for(const k of ['frozenSea','redDesert','greenhouse']){const g=at(k);g.state.time=0;Object.assign(g.state,{autoWorkEnabled:true,fullAutonomy:true});const n=g.popNow(0);while(g.state.time<1500&&!g.state.ended){g.state.paused=false;g.state.speed=16;g.step(.05);}
  assert.ok(!g.state.ended,k);assert.ok(g.popNow(0)>=n,`${k}: ${n} landed, ${g.popNow(0)} live`);const a=g.state.away.town;assert.ok(a.air>30&&g.tribe(0).survival.waterLiters>60&&g.tribe(0).food>60,`${k} air ${a.air} water ${g.tribe(0).survival.waterLiters} food ${g.tribe(0).food}`);assert.ok(Object.keys(hardOf(g.state).done).length>0,`${k}: something was done about it`);assert.deepEqual(g.simulationErrors,[]);}
});
