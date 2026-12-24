// "Stability" as pictures: every medal must stand for people who really have that trouble, for the player and for rivals alike.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {troublesOf,TroubleWatch} from '../src/game/troubles.ts';
import {ensureWealth} from '../src/game/wealth/state.ts';import {SURVIVAL_RULES} from '../src/game/survivalNeeds.ts';
function town(team,n=20,homes=4){
 const g=new Game();g.reset(345,2,{});g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];
 for(const k of['units','buildings','trees','stones','forage','fish','copper','iron','wildlife'])g.state[k]=[];g.vision.fill(2);
 const put=(type,x,z)=>{const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 const hall=put('townhall',0,0);for(let i=0;i<homes;i++)put('hut',20+i*10,20);
 const units=[];for(let i=0;i<n;i++){const u=g.spawnUnit('worker',-10+i*2,12,team);u.ageT=40000;u.homeHall=hall.id;u.hunger=0;u.fatigue=0;u.hp=u.maxHp;units.push(u);}
 const t=g.tribe(team);t.alive=true;t.food=5000;t.foodLots={provisions:5000};if(t.survival)t.survival.waterLiters=5000;g.rebuildWalk();return{g,units,t,put};
}
const of=(g,team,k)=>troublesOf(g,team).find(r=>r.kind===k);
for(const [who,team] of [['the player',0],['a rival',1]]){
 test(`${who}: hunger counts the hungry, points at the hungriest, and grows with them`,()=>{const {g,units}=town(team);assert.equal(of(g,team,'hunger'),undefined);
  for(const u of units.slice(0,6))u.hunger=70;units[3].hunger=110;const r=of(g,team,'hunger');assert.equal(r.touched,6);assert.equal(r.at.id,units[3].id);
  const before=r.weight;for(const u of units)u.hunger=110;assert.ok(of(g,team,'hunger').weight>before);assert.equal(of(g,team,'hunger').share,1);});
 test(`${who}: people without a bed are counted, and beds end it`,()=>{const {g,units,put}=town(team,30,0);const cap=g.popCap(team),r=of(g,team,'home');assert.equal(r.touched,30-cap);for(let i=0;i<10;i++)put('hut',20+i*10,60);assert.ok(g.popCap(team)>=30);assert.equal(of(g,team,'home'),undefined);assert.equal(units.length,30);});
 test(`${who}: the wounded, the sick, the worn out and those in debt`,()=>{const {g,units}=town(team);units[0].hp=units[0].maxHp*.2;units[1].hp=units[1].maxHp*.4;units[2].sickUntil=g.state.time+50;units[4].fatigue=units[5].fatigue=.9;
  assert.equal(of(g,team,'hurt').touched,2);assert.equal(of(g,team,'hurt').at.id,units[0].id);assert.equal(of(g,team,'sick').touched,1);assert.equal(of(g,team,'tired').touched,2);
  const w=ensureWealth(g.state);w.houses.push({id:900,team,name:'A',since:0,grain:0,coin:0,land:[],herd:0,given:0,owes:{to:901,n:9}});units[7].house=units[8].house=900;assert.equal(of(g,team,'debt').touched,2);});
 test(`${who}: a whole people without water comes first`,()=>{const {g,units}=town(team);g.state.survivalVersion=1;for(const u of units){u.thirstSeconds=SURVIVAL_RULES.thirstGraceSeconds*4;u.fatigue=.9;}const l=troublesOf(g,team);assert.equal(l[0].kind,'thirst');assert.equal(l[0].touched,20);for(let i=1;i<l.length;i++)assert.ok(l[i-1].weight>=l[i].weight);});
}
test('one people never sees the trouble of another',()=>{const {g,units}=town(1);for(const u of units)u.hunger=100;assert.equal(troublesOf(g,0).length,0);});
test('reading changes nothing in the world',()=>{const {g,units}=town(0);units[0].hunger=80;const a=JSON.stringify(g.state.units);troublesOf(g,0);assert.equal(JSON.stringify(g.state.units),a);});
test('the arrow follows the days: up while it spreads, down when it eases',()=>{const {g,units}=town(0),w=new TroubleWatch(30,5);for(const u of units.slice(0,4))u.hunger=80;w.look(g);g.state.time+=10;for(const u of units.slice(0,12))u.hunger=80;assert.equal(w.look(g).trend('hunger'),'up');
 g.state.time+=60;w.look(g);for(const u of units)u.hunger=0;units[0].hunger=60;g.state.time+=10;assert.equal(w.look(g).trend('hunger'),'down');});
