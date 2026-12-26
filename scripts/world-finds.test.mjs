// Other worlds in depth: places worth going to see, ships from the old world that the old world pays for, building without timber, and the same troubles for towns kept by numbers.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {town,saved} from './helpers/future.mjs';
import {found,COLONY,TOLL,troublesOf,daily,live} from '../src/game/eras/solar/colony.ts';import {land,report,resume,takeReport,worldRequest,worldSeed} from '../src/game/eras/solar/world.ts';import {KINDS,solarSystem} from '../src/game/eras/solar/system.ts';
import {FINDS_OF,LOOK,discover,findsOf,goAndLook,placesOf,unseen} from '../src/game/eras/solar/finds.ts';import {SHIPS,loadFor,sendFor,shipIssue,shipTime} from '../src/game/eras/solar/ships.ts';
import {hardOf,trialsOf,waysOut} from '../src/game/eras/solar/trials.ts';import {buildingCost} from '../src/game/construction.ts';import {choicesFor,answerEraChoice} from '../src/game/eras/choices.ts';import {reviewQuests} from '../src/game/quests/index.ts';
const home=town(0,10,30);Object.assign(home.g.tribe(0).items,{rocket:3,motorFuel:20,steel:80,airTank:12,microchip:8,fuelRod:8});Object.assign(home.g.tribe(0),{stone:900,iron:900,food:6000,foodLots:{grain:6000}});
const place=new Map();for(let seed=1;seed<9000&&place.size<Object.keys(KINDS).length;seed+=7)for(const w of solarSystem(seed))if(!place.has(w.kind))place.set(w.kind,{seed,w});
const colony=(kind,n=12)=>{const{seed,w}=place.get(kind);return{seed,w,c:{...found(home.g,0,'mars',n,{...COLONY.load},3),world:w.id,kind,beat:{},ways:{air:w.air,water:w.water,nitrogen:w.nitrogen}}};};
const at=(kind,old=home.g.state)=>{const{seed,w,c}=colony(kind),h={...old,seed};const g=new Game();g.reset(worldSeed(seed,w.id,1),21,worldRequest(h,w.id));land(g,h,c,'old');return g;};
const go=(g,s)=>{const e=g.state.time+s;while(g.state.time<e){g.state.paused=false;g.state.speed=16;g.step(.05);}};
test('every solid world has at least two places to walk to, always the same ones, out of the town and apart',()=>{
 for(const k of Object.keys(KINDS)){assert.ok(FINDS_OF[k].length>=3);const g=at(k),p=placesOf(g);assert.ok(p.length>=2,`${k}: ${p.length}`);assert.deepEqual(placesOf(g),p);
  if(k!=='greenhouse'&&!/Giant/.test(k))for(const q of p){assert.ok(Math.hypot(q.x-g.state.away.at.x,q.z-g.state.away.at.z)>LOOK.near);assert.equal(g.world.size/2>Math.abs(q.x),true);}}
});
test('somebody sent on foot gets there, sees it, helps the town by it and is free again; it is kept in the save',()=>{
 const g=at('redDesert'),hall=g.state.buildings.find(b=>b.type==='townhall');go(g,30);const row=choicesFor(g,hall).find(c=>/Send somebody/.test(c.label));assert.ok(row);assert.match(row.label,/\d+ m (north|south|east|west)/);assert.equal(answerEraChoice(g,row.id).ok,true);
 const who=findsOf(g).who.id;for(let i=0;i<20&&!findsOf(g).seen.length;i++)go(g,30);assert.equal(findsOf(g).seen.length,1);go(g,8);const u=g.state.units.find(u=>u.id===who);assert.equal(findsOf(g).who,undefined);assert.ok(!u.jobLock);
 const back=saved(g);assert.deepEqual(back.state.away.finds,g.state.away.finds);
});
test('what is found is worth finding, and worth it once',()=>{
 for(const k of Object.keys(KINDS)){const g=at(k);for(const p of unseen(g)){const before=JSON.stringify([g.tribe(0).iron,g.tribe(0).items,g.state.away.town.nitrogen,g.state.away.town.loops,hardOf(g.state).done,findsOf(g).ice]);assert.equal(discover(g,p),true);
   const after=JSON.stringify([g.tribe(0).iron,g.tribe(0).items,g.state.away.town.nitrogen,g.state.away.town.loops,hardOf(g.state).done,findsOf(g).ice]);if(!(['tunnel','warm'].includes(p.find)))assert.notEqual(after,before,`${k} ${p.find}`);assert.equal(discover(g,p),false);}}
 const g=at('gasGiant');g.tribe(0).items.steel=20;g.state.time=1000;assert.equal(goAndLook(g,unseen(g)[0]),true);assert.equal(g.tribe(0).items.steel,20-LOOK.probe);assert.equal(goAndLook(g,unseen(g)[0]),false,'one probe at a time');
});
test('the first ship follows the settlers; each load is paid by the old world, and nothing is sent that it does not have',()=>{
 const g=at('gasGiant'),a=g.state.away;assert.ok(a.ship);const goods={...a.ship.goods};assert.ok(goods.stone>0,'worlds of cloud get stone and iron');assert.ok(goods.fuelRod>0);assert.ok(shipTime(g)>=SHIPS.least&&shipTime(g)<=SHIPS.most);
 assert.equal(sendFor(g),false,'one at a time');const stone=g.tribe(0).stone,steel=g.tribe(0).items.steel;g.state.time=a.ship.due;go(g,1);assert.equal(a.ship,undefined);assert.ok(g.tribe(0).stone>=stone+goods.stone);assert.ok(g.tribe(0).items.steel>steel+goods.steel-1);
 const old=saved(home.g).state,before=structuredClone(old.tribes[0]);old.future.colonies=[report(g)];const town=report(g);assert.equal(takeReport(old,town,'map',a.home.spent),true);
 assert.equal(old.tribes[0].items.rocket,before.items.rocket-1);assert.equal(old.tribes[0].items.motorFuel,before.items.motorFuel-4);assert.equal(old.tribes[0].items.steel,before.items.steel-goods.steel);assert.equal(old.tribes[0].stone,before.stone-goods.stone);assert.ok(Math.abs(old.tribes[0].food-(before.food-goods.food))<1e-6);
 a.home.stock.rocket=0;assert.match(shipIssue(g),/too few rocket/);resume(g,town,old);assert.equal(a.home.stock.rocket,2);assert.equal(a.home.spent,undefined);
 const poor=structuredClone(home.g.state);poor.tribes[0].items={};assert.equal(at('redDesert',poor).state.away.ship,undefined);
});
test('nothing there is built of timber, nobody drops in from beyond the frontier, and Auto does not try for fields',()=>{
 const g=at('dustMoon');for(const k of ['quarry','warehouse','workshop','dome','closedGarden']){const c=buildingCost(k,g,0),h=buildingCost(k,home.g,0);assert.equal(c.wood||0,0,k);if(h.wood)assert.ok(c.stone>(h.stone||0)&&c.iron>(h.iron||0),k);}
 const said=[],b=g.banner.bind(g);g.banner=(t,s)=>{said.push(t);b(t,s);};Object.assign(g.state,{autoWorkEnabled:true,fullAutonomy:true});go(g,700);assert.equal(said.some(t=>/without air|frontier/.test(t)),false,said.join(' / '));assert.equal(g.state.civs,undefined);assert.ok(g.state.tribes.every(t=>t.id===0||!t.alive));
 assert.ok(g.state.buildings.some(b=>b.type==='quarry'&&g.finished(b)));
});
test('goals of another world are offered there and nowhere else',()=>{
 const g=at('iceMoon');g.state.time=1000;reviewQuests(g,true);const q=g.state.quests.open.find(q=>q.kind==='ageGoal');assert.ok(q.target>=110&&q.target<120);assert.equal(g.state.quests.open.length,1);
});
test('a town kept by numbers feels its world, spends parts on it one trouble at a time, and never the last',()=>{
 const {c}=colony('redDesert'),plain={...c,kind:undefined};assert.ok(daily(c).food<daily(plain).food||c.loops.soil*c.nitrogen===0);assert.ok(daily(c).air<=daily(plain).air);const all=troublesOf(c).length;assert.ok(all>=2);
 const g=home.g;g.state.future.colonies=[c];c.parts=60;c.food=9000;c.air=c.water=900;c.nitrogen=90;let least=Infinity;for(let i=0;i<400&&troublesOf(c).length;i++){const p=c.parts,n=troublesOf(c).length;g.state.time+=20;live(g,c);if(troublesOf(c).length<n)least=Math.min(least,c.parts);assert.ok(troublesOf(c).length>=n-1);if(c.parts<30)c.parts=p>30?p:40;}
 assert.equal(troublesOf(c).length,0);assert.ok(least>=TOLL.keep-1);
 const w=at('redDesert');hardOf(w.state).done.rays=true;assert.equal(report(w).beat.rays,true);assert.equal(report(w).kind,'redDesert');
});
