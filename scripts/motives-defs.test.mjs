// C1 motives (claude/DESIGN-languages-civs-settlements.md 2.2, test motives-defs): the table is complete, every measure is pure,
// 0..1, and states its cause; each motive goes live on a fixture that matches its trigger and quiet when it does not.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {MOTIVE_IDS,MOTIVE_DEFS,LIVE_THRESHOLD} from '../src/game/motives/index.ts';
import {measureMotive,measureMotives,liveMotives} from '../src/game/motives/measure.ts';
import {ROUTE_RULES} from '../src/game/routeWear.ts';

const world=()=>{const g=new Game();g.reset(1234,21,{civsVersion:1});g.enterIsland();g.vision.fill(2);g.revealMap=true;g.world.heights.fill(4);return g;};
let G;const fresh=()=>{G??=world();return G;};
function finish(b){b.build=1;b.hp=b.maxHp;return b;}
/** Clean slate: one finished player hall at the home camp, no other buildings, no sightings. */
function setup(){
 const g=fresh(),home=g.campOf(0);
 g.state.buildings=[];g.state.observedSettlements=[];g.state.observedClaims=[];g.state.routes=[];delete g.state.routeWear;delete g.state.waystations;delete g.state.ruins;
 g.state.copper=[];g.state.iron=[];g.state.stones=[];g.state.lodes=[];
 const hall=finish(g.makeBld('townhall',home.x,home.z,0));g.state.buildings.push(hall);
 g.tribe(0).food=2000;
 return {g,home,hall};
}
const node=(g,kind,x,z)=>({id:g.id(),kind,x,z,y:0,amount:100,maxAmt:100,regenT:0,scale:1,rich:1});
const snap=g=>JSON.stringify([g.state.units,g.state.buildings,g.state.tribes,g.state.time,g.state.observedSettlements,g.state.observedClaims,g.state.societyRelations,g.state.rulers,g.state.routeWear,g.state.nextId]);

test('the table covers all nine motives in order, each with history, trigger, benefit and risk',()=>{
 assert.deepEqual(Object.keys(MOTIVE_DEFS),[...MOTIVE_IDS]);
 MOTIVE_IDS.forEach((id,i)=>{const d=MOTIVE_DEFS[id];assert.equal(d.id,id);assert.equal(d.code,'M'+(i+1));for(const k of ['name','history','trigger','benefit','risk'])assert.ok(d[k].length>3,id+k);});
 assert.equal(LIVE_THRESHOLD,.4);
});
test('every motive is 0..1, has a cause, is live exactly at the threshold, and reading it changes nothing',()=>{
 const {g,home}=setup(),before=snap(g);
 for(const site of [undefined,{x:home.x+120,z:home.z},{x:home.x-300,z:home.z+80}])for(const m of measureMotives(g,0,site)){
  assert.ok(MOTIVE_IDS.includes(m.id));assert.ok(m.score>=0&&m.score<=1&&Number.isFinite(m.score),m.id);
  assert.ok(typeof m.cause==='string'&&m.cause.length>0,m.id+' cause');assert.equal(m.live,m.score>=LIVE_THRESHOLD);
 }
 assert.equal(measureMotives(g,0).length,9);
 for(const t of [1,2])for(const m of measureMotives(g,t))assert.ok(m.score>=0&&m.score<=1&&m.cause.length>0,`team ${t} ${m.id}`);
 assert.equal(snap(g),before,'measures are pure: no state written');assert.equal(g.state.rulers,undefined,'and the rulers layer is not woken');
});
test('M1 metal: a node far from every store is live; a store beside it, or a site elsewhere, is not',()=>{
 const {g,home}=setup();g.state.copper.push(node(g,'copper',home.x+420,home.z));
 const far=measureMotive(g,0,'metal');assert.ok(far.live,JSON.stringify(far));assert.match(far.cause,/copper lies 4\d\d m/);
 const at=measureMotive(g,0,'metal',{x:home.x+410,z:home.z});assert.ok(at.live);assert.match(at.cause,/a hall here would serve it/);
 assert.equal(measureMotive(g,0,'metal',{x:home.x-300,z:home.z}).score,0,'a site out of reach of the node');
 g.state.buildings.push(finish(g.makeBld('warehouse',home.x+400,home.z,0)));
 assert.equal(measureMotive(g,0,'metal').score,0,'a store 20 m away');
 g.state.buildings.pop();const k=Math.hypot(home.x,home.z)||1,tx=home.x-home.x/k*600,tz=home.z-home.z/k*600;g.state.lodes.push(node(g,'tin',tx,tz));assert.ok(measureMotive(g,0,'metal').score>=.9,'a lode scores at full weight');
});
test('M2 port: a long worn route with no shelter is live at its middle; shelter closes the gap',()=>{
 const {g,home}=setup(),day=ROUTE_RULES.dayWalkMetres,len=3*day;
 g.state.routeWear={version:1,enabled:true,nextId:2,corridors:[{id:1,ax:home.x,az:home.z,bx:home.x+len,bz:home.z,pts:[],len,trips:30,count:5,last:0,byTeam:{'0':30}}]};
 const bare=measureMotive(g,0,'port');assert.ok(bare.live&&bare.score>.9,JSON.stringify(bare));assert.match(bare.cause,/no shelter/);
 const mid=measureMotive(g,0,'port',{x:home.x+len/2,z:home.z+10});assert.ok(mid.live,JSON.stringify(mid));
 assert.equal(measureMotive(g,0,'port',{x:home.x+len/2,z:home.z+400}).score,0,'off the route');
 assert.equal(measureMotive(g,0,'port',{x:home.x+20,z:home.z}).score,0,'beside a store');
 g.state.waystations={version:1,enabled:true,nextId:4,stations:[1,2,3,4,5].map(i=>({id:i,team:0,corridor:1,x:home.x+i*len/6,z:home.z,stage:1}))};
 assert.ok(measureMotive(g,0,'port').score<bare.score*.3,'five stops: no gap left');
 assert.ok(measureMotive(g,2,'port').score===0,'someone else\'s route is not ours');
});
test('M3 land: only crowding makes it live, and only on ground that is not already a hall\'s',()=>{
 const {g,home,hall}=setup();hall.pop=0;
 const calm=measureMotive(g,0,'land');
 const cap=Math.max(1,g.popCap(0));let extra=cap-g.popNow(0)+2;
 const lead=g.state.units.find(u=>u.team===0);for(let i=0;i<extra;i++){const u={...lead,id:g.id()};g.state.units.push(u);}
 const crowded=measureMotive(g,0,'land'),site=measureMotive(g,0,'land',{x:home.x+150,z:home.z}),own=measureMotive(g,0,'land',{x:home.x+10,z:home.z});
 assert.ok(crowded.score>calm.score,`${calm.score} -> ${crowded.score}`);assert.ok(site.live,JSON.stringify(site));assert.equal(own.score,0);assert.match(own.cause,/already inside a hall/);
});
test('M5 famine: an empty larder is live, a full one is not; a distant site never lowers it',()=>{
 const {g,home}=setup();g.tribe(0).food=0;
 const hungry=measureMotive(g,0,'famine');assert.ok(hungry.live,JSON.stringify(hungry));assert.match(hungry.cause,/food lasts/);
 assert.ok(measureMotive(g,0,'famine',{x:home.x+300,z:home.z}).score>=hungry.score-1e-9);
 g.tribe(0).food=1e6;assert.ok(!measureMotive(g,0,'famine').live);
});
test('M8 sacred: old stones outside every claim are live at their foot and fade with distance',()=>{
 const {g,home}=setup();g.state.ruins={version:1,enabled:true,nextId:2,sites:[{id:1,kind:'ancient',x:home.x+300,z:home.z,w:6,d:6,yaw:0,seed:1,fell:-1,decay0:.2,years:10}],found:0,lore:0};
 const near=measureMotive(g,0,'sacred',{x:home.x+290,z:home.z}),far=measureMotive(g,0,'sacred',{x:home.x-200,z:home.z});
 assert.ok(near.live,JSON.stringify(near));assert.match(near.cause,/ancient stones/);assert.equal(far.score,0);
 g.state.ruins.sites[0].x=home.x+20;assert.equal(measureMotive(g,0,'sacred').score,0,'inside the claim: nothing to settle for');
});
test('M4 exile, M7 prestige, M9 labour read the rulers and workload layers and stay quiet in a calm start',()=>{
 const {g}=setup();
 for(const id of ['exile','prestige','labour']){const m=measureMotive(g,0,id);assert.ok(!m.live,id+JSON.stringify(m));assert.ok(m.cause.length>0);}
 assert.deepEqual(liveMotives(g,0).map(m=>m.id).filter(id=>id==='exile'),[]);
});
test('liveMotives lists the live ones strongest first',()=>{
 const {g,home}=setup();g.tribe(0).food=0;g.state.copper.push(node(g,'copper',home.x+500,home.z));
 const l=liveMotives(g,0);assert.ok(l.length>=2);for(let i=1;i<l.length;i++)assert.ok(l[i-1].score>=l[i].score);assert.ok(l.every(m=>m.live));
});
