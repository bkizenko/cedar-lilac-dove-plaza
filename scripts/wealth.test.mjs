// Owner: "some citizens should be richer than others ... what's the deeper principle, so it's not deterministic". Nobody is assigned rich:
// a house holds what it made, holding makes more, heirs split it, hunger eats it, debt moves it. The same for the player and for rivals.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {reviewWealth,settleHouses,setCustom,cancelDebts,purse,wealthOf,wealthTeam,keeping,shareOut,gini,deal,ensureWealth,landOf,WEALTH} from '../src/game/wealth/index.ts';
import {noteFieldWork} from '../src/game/wealth/runtime.ts';import {customModel,familyLine} from '../src/game/wealth/view.ts';
import {civicPrestige} from '../src/game/civicPrestige.ts';import {wealthSigns,recordFromSightings} from '../src/game/societyIntel.ts';
import {invasionModifiers} from '../src/game/invasionModifiers.ts';import {ENVY} from '../src/game/wealth/index.ts';import {societyRelation,rememberGift} from '../src/game/societyRelations.ts';import {tradeNeed} from '../src/game/tradeNeeds.ts';import {specialityMul} from '../src/game/settlements/speciality.ts';
import {biggerHome} from '../src/game/wealth/homes.ts';import {autoScope} from '../src/game/autoScope.ts';
import {resentment} from '../src/game/wealth/state.ts';import {reviewTowns} from '../src/game/wealth/lean.ts';
const YEAR=1800;
function town(team,people,fields,{gov='monarchy',flags={wealthVersion:1}}={}){
 const g=new Game();g.reset(345,2,flags);g.enterIsland();g.world.heights.fill(4);g.world.waterHeights=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.features=[];g.world.ecology=undefined;
 for(const k of['units','buildings','trees','stones','forage','fish','copper','iron','wildlife'])g.state[k]=[];g.vision.fill(2);
 const put=(type,x,z,t=team)=>{const b=g.makeBld(type,x,z,t);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 const hall=put('townhall',0,0),farms=[];for(let i=0;i<fields;i++)farms.push(put('farm',-60+(i%8)*16,40+Math.floor(i/8)*16));
 const units=[];for(let i=0;i<people;i++){const u=g.spawnUnit('worker',-10+(i%10)*2,12+Math.floor(i/10)*2,team);u.ageT=40000;u.homeHall=hall.id;units.push(u);}
 const t=g.tribe(team);t.alive=true;t.age=2;g.state.age=2;g.state.governance={[team]:{gov,since:0,changed:0,policies:[],governors:{}}};
 g.rebuildWalk();return{g,put,t,hall,farms,units};
}
const larder=(t,n,kind='grain')=>{t.food=n;t.foodLots={[kind]:n};};
/** Years of ordinary life: the store is as full as told, everybody works. */
function live({g,t},team,years,food,kind='grain',each){for(let i=0;i<years*30;i++){g.state.time+=WEALTH.every;const y=(g.state.time%YEAR)/YEAR;larder(t,typeof food==='function'?food(y):food,kind);reviewWealth(g,team);each?.(i);}}
const houses=(g,team)=>wealthOf(g.state).houses.filter(h=>h.team===team);
/** A year of a farming people: full after harvest, thin in spring. */
const seasons=(hi,lo)=>y=>y<.5?hi-(hi-lo)*(y/.5*.7+.3):y<.75?lo+(hi-lo)*(y-.5)/.25:hi-(hi-lo)*(y-.75)/.25*.3;
/** Families of unequal size, as real ones are: some with children to feed. */
const families=units=>units.forEach((u,i)=>{if(i%7>4){u.ageT=0;u.maturesAt=1e9;u.parents=[units[i-5].id];}});
/** Everybody works some field, some more than others. */
const dig=({g,units,farms})=>farms.forEach((f,i)=>{for(let j=0;j<12;j++)noteFieldWork(g,units[(i*4+j)%units.length],f,j%9);});
const sum=(g,team)=>houses(g,team).reduce((n,h)=>n+h.grain,0);

for(const team of[0,1]){
 test(`society ${team}: a forager band stays nearly equal, however long it lives and however well it eats`,()=>{
  const v=town(team,24,0);live(v,team,12,2500,'berries');
  assert.equal(wealthTeam(v.g.state,team).gini,0);assert.equal(sum(v.g,team),0,'wild food is nobody\'s to hoard');
  const big=town(team,90,0);live(big,team,12,6000,'berries');assert.ok(wealthTeam(big.g.state,team).gini<.12,'nor when there are many');
 });
 test(`society ${team}: a small farming village under its council holds all in common`,()=>{
  const v=town(team,30,6,{gov:'bandCouncil'});for(const f of v.farms)noteFieldWork(v.g,Object.assign(v.units[0],{house:1}),f,50);
  live(v,team,15,3000);assert.equal(wealthTeam(v.g.state,team).gini,0);assert.ok(houses(v.g,team).every(h=>!h.land.length&&!h.grain&&!h.herd));
 });
 test(`society ${team}: land plus inheritance pulls apart, and nobody holds what is not there`,()=>{
  const v=town(team,120,26),{g,units}=v;families(units);settleHouses(g,team,units);
  const check=()=>{dig(v);assert.ok(sum(g,team)<=g.tribe(team).food+1e-6||g.state.time<1);};
  const land=()=>gini(houses(g,team).map(landOf)),top=()=>Math.max(...houses(g,team).map(landOf));
  live(v,team,3,seasons(8000,1200),'grain',check);const early={all:wealthTeam(g.state,team).gini,land:land(),top:top()};assert.ok(early.all<.2,`they start much alike: ${early.all.toFixed(2)}`);
  live(v,team,20,seasons(8000,1200),'grain',check);const late={all:wealthTeam(g.state,team).gini,land:land(),top:top()};
  assert.ok(late.all>early.all*1.5&&late.land>early.land+.08&&late.top>early.top*1.5,`it accelerates: ${JSON.stringify(early)} -> ${JSON.stringify(late)}`);
  const all=houses(g,team),fields=new Map();for(const h of all)for(const [id,n] of h.land)fields.set(id,(fields.get(id)??0)+n);assert.equal(fields.size,26);assert.ok([...fields.values()].every(n=>n<=1+1e-6),'no field is held twice');
  const byLand=[...all].sort((a,b)=>landOf(b)-landOf(a)),third=Math.floor(all.length/3),mean=l=>l.reduce((n,h)=>n+purse(h),0)/l.length;assert.ok(mean(byLand.slice(0,third))>mean(byLand.slice(-third)),'land brings more');
  // the founders of the richest house die: the child there keeps it all
  const rich=byLand[0],old=g.state.units.filter(u=>u.house===rich.id&&!u.parents),kid=g.spawnUnit('worker',0,20,team);kid.parents=old.slice(0,2).map(u=>u.id);kid.ageT=40000;kid.homeHall=units[0].homeHall;
  settleHouses(g,team,g.state.units);assert.equal(kid.house,rich.id);const had=landOf(rich);for(const u of old)u.hp=0;
  settleHouses(g,team,g.state.units.filter(u=>u.hp>0));assert.equal(kid.house,rich.id);assert.equal(landOf(rich),had,'the child holds it now');
 });
 test(`society ${team}: many heirs split a fortune, and a house without heirs returns to all`,()=>{
  const v=town(team,4,0),{g,units}=v,w=ensureWealth(g.state);settleHouses(g,team,units);const h=houses(g,team)[0];Object.assign(h,{grain:300,coin:30,herd:9,land:[[901,1],[902,.5]]});
  const parents=units.filter(u=>u.house===h.id).map(u=>u.id),kids=[0,1].map(()=>{const k=g.spawnUnit('worker',0,20,team);k.parents=parents;k.ageT=40000;k.house=h.id;return k;});
  for(const k of kids){const c=g.spawnUnit('worker',0,22,team);c.parents=[k.id];c.maturesAt=g.state.time+500;}
  settleHouses(g,team,g.state.units);assert.notEqual(kids[0].house,h.id);assert.notEqual(kids[0].house,kids[1].house);
  const all=houses(g,team);assert.ok(Math.abs(all.reduce((n,x)=>n+x.grain,0)-300)<1e-6,'split, not copied');assert.equal(all.reduce((n,x)=>n+x.herd,0),9);assert.ok(Math.abs(all.reduce((n,x)=>n+landOf(x),0)-1.5)<1e-6);assert.ok(landOf(h)<1.5);
  assert.ok(h.grain<300);for(const u of units)u.hp=0;settleHouses(g,team,g.state.units.filter(u=>u.hp>0));
  assert.ok(Math.abs(houses(g,team).reduce((n,x)=>n+x.grain,0)-300)<1e-6,'the old house goes to the houses that came out of it');
  for(const u of g.state.units)u.hp=0;settleHouses(g,team,[]);assert.equal(w.houses.filter(x=>x.team===team).length,0);
 });
 test(`society ${team}: whoever makes less than it eats lives on others: a gift under a council, elsewhere a debt that is paid in land`,()=>{
  const run=gov=>{const v=town(team,120,26,{gov});families(v.units);settleHouses(v.g,team,v.units);let owed=0,moved=0;live(v,team,14,seasons(8000,1200),'grain',()=>{dig(v);owed=Math.max(owed,houses(v.g,team).filter(h=>h.owes).length);if(/in land/.test(wealthTeam(v.g.state,team).news??''))moved=1;});return{v,owed,moved};};
  assert.equal(run('bandCouncil').owed,0,'a council lends nothing');
  const {v,owed,moved}=run('monarchy'),{g,t}=v;assert.ok(owed>0,'the poor are bound');assert.ok(moved,'and land changes hands');
  const h=houses(g,team),poor=h.find(x=>landOf(x)>.05),rich=h.find(x=>x!==poor),all=h.reduce((n,x)=>n+landOf(x),0);poor.owes={to:rich.id,n:5000};const a=landOf(poor),b=landOf(rich),food=t.food;
  reviewWealth(g,team);assert.ok(landOf(poor)<a&&landOf(rich)>b);assert.ok(houses(g,team).reduce((n,x)=>n+landOf(x),0)<=all+1);assert.equal(t.food,food,'nobody is kept from the store by who owns what');
  poor.owes={to:rich.id,n:50};wealthTeam(g.state,team).debt=.5;const angry=resentment(g.state,team);assert.ok(cancelDebts(g,team).ok);assert.ok(h.every(x=>!x.owes));assert.ok(resentment(g.state,team)<angry);assert.equal(cancelDebts(g,team).ok,false);
 });
 test(`society ${team}: dyed cloth goes to whoever can pay when it is scarce, is seen, and is wanted from traders when there is none`,()=>{
  const v=town(team,120,8),{g,t,units,farms}=v;settleHouses(g,team,units);live(v,team,8,9000,'grain',()=>dig(v));
  assert.equal(units.filter(u=>u.fine).length,0,'no dye, no colour');assert.ok((wealthTeam(g.state,team).want.blueCloth??0)>0);assert.ok(tradeNeed(g,team,'blueCloth')>0,'someone would buy it');
  const plain=civicPrestige(g,team).total;t.items={...(t.items??{}),blueCloth:7};if(team===0)g.state.ladderCWorks={facings:[],hangings:[{id:1,cloth:'blueCloth'}]};
  const purses=new Map(houses(g,team).map(h=>[h.id,purse(h)]));live(v,team,1/30,9000);
  const dressed=units.filter(u=>u.fine);assert.equal(dressed.length+t.items.blueCloth,7,'one real bolt for each dress');assert.ok(dressed.length>0);
  const poorest=Math.min(...dressed.map(u=>purses.get(u.house))),naked=houses(g,team).filter(h=>!dressed.some(u=>u.house===h.id));assert.ok(naked.every(h=>purses.get(h.id)<=poorest*1.05+20),'the best able to pay got it');
  assert.ok(civicPrestige(g,team).total>=plain);assert.ok(wealthTeam(g.state,team).show>=dressed.length);assert.match(familyLine(g,dressed[0]),/dyed blue/);
  const raid=g.raidThreat(team),show=wealthTeam(g.state,team).show;wealthTeam(g.state,team).show=0;assert.ok(g.raidThreat(team)<raid||raid>=.78||raid<=.025,'and it is noticed');wealthTeam(g.state,team).show=show;
 });
 test(`society ${team}: a well-off house pays for a bigger home with real timber; one that cannot, does not`,()=>{
  const make=grain=>{const v=town(team,60,8),{g,t,put,units,hall}=v;autoScope.startsNewBuildings=true;g.state.autoWorkEnabled=true;t.wood=900;t.stone=600;larder(t,3000);t.items={...(t.items??{}),plantFibre:200};
   const home=put('house',30,-30);g.rebuildWalk();settleHouses(g,team,units);const h=houses(g,team)[0];for(const u of units)if(u.house===h.id)u.homeDwelling={building:home.id,hall:hall.id};h.grain=grain;return{v,h,home,own:units.filter(u=>u.house===h.id)};};
  const poor=make(10);assert.equal(biggerHome(poor.v.g,team,poor.h,poor.own,10),0);assert.ok(!poor.home.renovation);
  const rich=make(900),paid=biggerHome(rich.v.g,team,rich.h,rich.own,900);assert.ok(paid>0,'the work was ordered');assert.ok(rich.home.renovation);assert.equal(biggerHome(rich.v.g,team,rich.h,rich.own,900),0,'one at a time');
 });
}
test('the player may keep the commune in a great town, or let families keep theirs in a small one',()=>{
 const v=town(0,120,8);settleHouses(v.g,0,v.units);assert.ok(setCustom(v.g,0,'common').ok);live(v,0,10,9000,'grain',()=>dig(v));
 assert.equal(wealthTeam(v.g.state,0).gini,0);assert.match(customModel(v.g).line,/common/);
 setCustom(v.g,0,'families');live(v,0,4,9000,'grain',()=>dig(v));assert.ok(wealthTeam(v.g.state,0).gini>.1);assert.ok(customModel(v.g).top.length===3);
 setCustom(v.g,0,'common');live(v,0,3,9000);assert.equal(sum(v.g,0),0,'it all goes back');
});
test('finery draws a stronger neighbour who has met them, not a stranger',()=>{
 const {g}=town(1,20,0);const w=ensureWealth(g.state);w.teams={1:{keep:1,gini:0,show:20,debt:0,want:{}},2:{keep:1,gini:0,show:0,debt:0,want:{}}};
 const base={observer:2,subject:1,observedAt:10,contactAt:10,via:'observation',structures:4,storage:1,halls:1,fields:1,defenders:0,defensePower:0,x:0,z:0};assert.ok(wealthSigns({...base,finery:20})>wealthSigns(base));
 // one of the ordinary reasons for war, and only that one, changes with what the other wears
 const pull=(from,to)=>invasionModifiers.map(m=>{const show=w.teams[to].show;const a=m(g,from,to);w.teams[to].show=0;const b=m(g,from,to);w.teams[to].show=show;return Number.isFinite(a)?a-b:0;}).reduce((a,b)=>a+b,0);
 g.state.societyRelations=undefined;assert.equal(pull(2,1),0,'never met');rememberGift(g,2,1);assert.ok(societyRelation(g,2,1).known,'they have met');assert.ok(Math.abs(pull(2,1)-ENVY.most)<1e-9);w.teams[2].show=20;assert.equal(pull(2,1),0,'no envy between equals');
});
test('the pure rules: shares add up, whole things are dealt, all alike is zero',()=>{
 const rows=[{hands:2,land:260,stock:0,rules:true},{hands:2,land:0,stock:52},{hands:2,land:0,stock:0}],s=shareOut(rows,100,400,.3,.1);assert.ok(Math.abs(s.reduce((a,b)=>a+b)-100)<1e-9);assert.ok(s[0]>s[1]&&s[1]>s[2]&&s[2]>0);
 assert.deepEqual(deal([3,1],[0,0],4),[3,1]);assert.equal(gini([5,5,5]),0);assert.ok(gini([0,0,0,9])>.7);
 const f={people:120,storable:.9,herds:0,towns:1,gov:'monarchy'};assert.equal(keeping({...f,people:30}),0);assert.ok(keeping(f)>.4);assert.ok(keeping({...f,gov:'bandCouncil'})<.2);assert.equal(keeping({...f,storable:0}),0);assert.ok(keeping({...f,people:60,herds:2})>keeping({...f,people:60}),'herds are kept apart sooner');
});
test('a town that has long done one kind of work beside another town does it faster, for rivals and player',()=>{
 for(const team of[0,1]){const {g,put,hall,units}=town(team,40,0),b=put('townhall',400,0);units.forEach((u,i)=>{const far=i%2;u.homeHall=far?b.id:hall.id;u.skills={v:1,x:{[far?'mining':'farming']:[4000,0]},g:{}};});
  let ok=true;try{for(let i=0;i<30*9;i++){g.state.time+=60;reviewTowns(g,team,60);}}catch{ok=false;}
  assert.ok(ok);const w=wealthOf(g.state).towns;if(w[b.id]){assert.equal(w[b.id].family,'stone');assert.ok(specialityMul(g,{team,x:0,z:0,homeHall:b.id},'mining')>1.05);assert.equal(specialityMul(g,{team,x:0,z:0,homeHall:b.id},'farming'),1);}else assert.fail('no lean');}
});
test('saves: it round-trips, a broken record is repaired, a full older world gains it, a classic one does not',()=>{
 const v=town(1,60,4);live(v,1,2,5000,'grain',()=>dig(v));v.units[0].fine={cloth:'blueCloth',at:5};
 const enc=g=>JSON.parse(JSON.stringify(encodeGame(g))),raw=enc(v.g),back=decodeGame(structuredClone(raw));assert.deepEqual(back.state.wealth,raw.state?.wealth??v.g.state.wealth);
 const s=raw.state??raw;s.wealth.houses.push({id:'x'},null);s.wealth.houses[0].grain=-5;s.units[0].fine={cloth:'gold',at:1};const fixed=decodeGame(structuredClone(raw));assert.ok(fixed.state.wealth.houses.every(h=>h.grain>=0&&Number.isInteger(h.id)));assert.equal(fixed.state.units[0].fine,undefined);
 const plain=new Game();plain.reset(11,3);plain.enterIsland();assert.equal(plain.state.wealth,undefined);assert.equal(decodeGame(enc(plain)).state.wealth,undefined);
 const full=new Game();full.reset(4242,undefined,{size:1040,...FULL_HEARTHWILD_FLAGS});full.enterIsland();assert.ok(full.state.wealth);const old=enc(full);delete (old.state??old).wealth;assert.ok(decodeGame(old).state.wealth);
});
test('a thousand people cost little',()=>{
 const v=town(1,1000,60);settleHouses(v.g,1,v.units);live(v,1,1,60000,'grain',()=>dig(v));
 const at=performance.now();for(let i=0;i<20;i++){v.g.state.time+=60;larder(v.t,60000);reviewWealth(v.g,1);}const ms=(performance.now()-at)/20;assert.ok(ms<60,`${ms.toFixed(1)} ms once a minute`);
});
test('in the running game every people sorts itself into houses, and a young world stays common',()=>{
 const g=new Game();g.reset(4242,undefined,{size:1040,...FULL_HEARTHWILD_FLAGS});g.enterIsland();for(let i=0;i<1400;i++)g.step(.05);
 const w=wealthOf(g.state),teams=g.state.tribes.filter(t=>t.id!==3&&t.alive);assert.ok(g.state.time>=65,`${g.state.time}`);
 for(const t of teams){const own=g.state.units.filter(u=>u.team===t.id&&u.hp>0&&!u.prisoner);if(!own.length)continue;const ids=new Set(w.houses.filter(h=>h.team===t.id).map(h=>h.id));assert.ok(own.filter(u=>ids.has(u.house)).length>=own.length*.8,`${t.name}`);assert.equal(wealthTeam(g.state,t.id)?.gini??0,0);}
});

// Owner, 26 Dec: "some cities should be grander than others ... different classes, levels of wealth, people collect luxury items ... visually wealthier, cleaner, better, just like real life".
import {homeStanding,townStanding,hoardPieces,hoardWorth,TREASURES} from '../src/game/wealth/index.ts';import {holdingOf} from '../src/game/wealth/rules.ts';
test('families with plenty buy fine things out of the store, never the pieces the town keeps for its works, and leave them to their children',()=>{
 const c=town(1,120,24),{g,t}=c;t.items={...t.items,gold:TREASURES.gold.keep+3,silver:TREASURES.silver.keep+4,wine:20};families(c.units);
 live(c,1,6,seasons(9000,3000));const hs=houses(g,1),inHomes=k=>hs.reduce((n,h)=>n+(h.fine?.[k]??0),0);
 assert.ok(inHomes('gold')+inHomes('silver')>0,'somebody bought gold or silver');assert.ok(t.items.gold>=TREASURES.gold.keep&&t.items.silver>=TREASURES.silver.keep);
 assert.equal(t.items.gold+inHomes('gold'),TREASURES.gold.keep+3,'no gold is made or lost');
 const rich=[...hs].sort((a,b)=>hoardWorth(b)-hoardWorth(a))[0];assert.ok(hoardPieces(rich)>0);
 const saved=JSON.parse(JSON.stringify(g.state.wealth));assert.deepEqual(saved.houses.find(h=>h.id===rich.id).fine,rich.fine);
 const all=()=>houses(g,1).reduce((n,h)=>n+hoardPieces(h),0)+t.items.gold+t.items.silver+(t.items.wine??0),total=all();
 for(const u of g.state.units)if(u.house===rich.id)u.hp=0;settleHouses(g,1,g.state.units.filter(u=>u.team===1&&u.hp>0));
 assert.ok(!houses(g,1).includes(rich));assert.equal(all(),total,'its things go to its heirs or back to the store');
});
test('a council cannot share among hundreds of strangers for ever',()=>{
 assert.equal(holdingOf('bandCouncil',100),.25);assert.ok(holdingOf('bandCouncil',280)>.4);assert.equal(holdingOf('bandCouncil',900),.75);assert.equal(holdingOf('aristocracy',900),1);
});
test('a town with full stores, public works and clean streets stands above one without; crowding without water or drains fouls it',()=>{
 const good=town(1,60,12),poor=town(1,60,12),foul=town(1,170,12);
 larder(good.t,20000);good.t.items={...good.t.items,gold:20,silver:30,marbleSlab:20};good.t.stone=500;for(const [i,k] of ['temple','market','university','theatre','well','well','well'].entries())good.put(k,-40+i*12,-40);
 larder(poor.t,300);larder(foul.t,6000);
 const G=townStanding(good.g,good.hall.id),P=townStanding(poor.g,poor.hall.id),F=townStanding(foul.g,foul.hall.id);
 assert.ok(G.rank>.7&&P.rank<.35,`rich ${G.rank} poor ${P.rank}`);assert.ok(F.dirt>.6&&G.dirt<.1,`foul ${F.dirt} clean ${G.dirt}`);
});
test('in one town the rich family has the better house, and in a commune all houses stand alike',()=>{
 const c=town(1,120,20),{g,t}=c;families(c.units);const huts=Array.from({length:20},(_,i)=>c.put('hut',-60+(i%10)*12,-40-Math.floor(i/10)*12));c.units.forEach((u,i)=>u.homeDwelling={building:huts[Math.floor(i/6)].id,unit:0});
 live(c,1,7,seasons(9000,2500),'grain',()=>c.units.forEach((u,i)=>{if(u.house!==undefined&&i<24)noteFieldWork(g,u,c.farms[i%20],40);}));
 g.state.time+=100;const at=huts.map(b=>homeStanding(g,b));assert.ok(Math.max(...at)-Math.min(...at)>.1,at.map(x=>x.toFixed(2)).join(' '));
 setCustom(g,1,'common');live(c,1,4,9000);g.state.time+=100;const one=huts.map(b=>homeStanding(g,b));assert.ok(Math.max(...one)-Math.min(...one)<.02);
});
