// The hen house: birds from the wood or by trade, eggs by season, a keeper, the pot in hunger, foxes, fire and raiders; for every people, and across a save.
import test from 'node:test';
import assert from 'node:assert/strict';
import {warField} from './war-path.mjs';
import {mulberry32} from '../src/game/rng.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {HEN_RULES,henState,henLoad,henReport,henGuarded,henhouseWanted,robHens,tickHens,validHenState} from '../src/game/hens.ts';
import {foodInventory} from '../src/game/pantry.ts';
import {reserveSeconds} from '../src/game/settlement.ts';
import {notifySocietyEvent} from '../src/game/extensions.ts';
import {ensureFireState,igniteBuilding} from '../src/game/forces/fire.ts';
import {encodeGame,decodeGame,gameSnapshot,validateGameSave} from '../src/game/persistence.ts';
import {autoGrowthWants} from '../src/game/autoGrowth.ts';
const seeded=fn=>{const old=Math.random;Math.random=mulberry32(5);try{return fn();}finally{Math.random=old;}};
/** Two small towns; `team` has a finished hen house 20 m from its hall. */
function yard(team=0,{hens=0,folk=12}={}){
 const {g}=warField({from:team===0?0:1,to:2,host:0,guard:0,folk});for(const u of g.state.units)delete u.maturesAt;const hall=g.state.buildings.find(b=>b.team===team&&b.type==='townhall');
 for(let i=0;i<folk;i++){const u=g.spawnUnit('worker',hall.x-6+i%6*2,hall.z+10+Math.floor(i/6)*2,team);u.order='idle';}
 const b=g.makeBld('henhouse',hall.x-20,hall.z-6,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.vision.fill(2);g.state.walkDirty=true;g.rebuildWalk();
 if(hens)Object.assign(henState(b),{hens,fed:1});g.state.time=4000;g.tribe(team).items={...(g.tribe(team).items??{}),chaff:200};return {g,b,hall};
}
const run=(g,s,stop,dt=.5)=>{for(let i=0;i<s/dt;i++){if(g.state.encounter)answerEncounter(g,'observe');g.state.paused=false;g.step(dt);if(stop?.())return true;}return false;};
/** Only the flock's own clock. */
const wait=(g,s,step=5)=>{for(let t=0;t<s;t+=step){g.state.time+=step;tickHens(g);}};
for(const team of [0,1])test(`${team?'a rival':'the player'}: someone goes to the wood, catches fowl and founds the flock`,()=>seeded(()=>{
 const {g,b,hall}=yard(team);for(let i=0;i<8;i++)g.state.trees.push({id:g.id(),kind:'tree',x:b.x-35-i%3*4,y:4,z:b.z-6+i*4,amount:40,maxAmt:40,regenT:0,scale:1,rich:0});
 g.state.autoWorkEnabled=true;const seen=new Set();
 assert.ok(run(g,700,()=>{for(const u of g.state.units)if(u.team===team&&/fowl/.test(u.workReason??''))seen.add(u.workReason);return b.hen?.hens>=HEN_RULES.founders;}),`${b.hen?.hens} hens, ${[...seen]}`);
 assert.ok(seen.has('Catching wild fowl')&&seen.has('Bringing a fowl home'));assert.deepEqual(g.simulationErrors,[]);validateGameSave(gameSnapshot(g));void hall;
}));
test('no wood near: the flock comes by trade, for food, from someone who keeps hens',()=>seeded(()=>{
 const {g,b}=yard(0);const hall=g.state.buildings.find(q=>q.team===2&&q.type==='townhall'),s=g.makeBld('henhouse',hall.x+22,hall.z,2);s.build=1;s.hp=s.maxHp;g.state.buildings.push(s);Object.assign(henState(s),{hens:9,fed:1});
 const mine=foodInventory(g.tribe(0)).provisions,theirs=g.tribe(2).food;notifySocietyEvent(g,{kind:'trade',team:0,other:2,via:'visitor',unitId:0});
 assert.equal(b.hen.hens,2);assert.equal(s.hen.hens,7);assert.equal(foodInventory(g.tribe(0)).provisions,mine-HEN_RULES.tradeFood);assert.equal(g.tribe(2).food,theirs+HEN_RULES.tradeFood);
}));
test('laying follows the season and the feed; the flock grows slowly, and shrinks when it gets nothing',()=>seeded(()=>{
 const year=1800,{g,b}=yard(0,{hens:6}),laid=[];g.state.yearLength=undefined;
 for(let q=0;q<4;q++){g.state.time=year*4+q*year/4+1;tickHens(g);Object.assign(b.hen,{hens:6,eggs:0,grow:0,fed:1});g.tribe(0).items.chaff=200;wait(g,120);laid.push(b.hen.eggs);}
 assert.ok(laid[0]>laid[2]&&laid[3]<laid[0]*.35&&laid[3]>0,laid.map(n=>n.toFixed(2)).join());
 g.state.time=year*8+1;tickHens(g);Object.assign(b.hen,{hens:6,grow:0,fed:1,night:1e6});g.tribe(0).items.chaff=1e4;const chaff=g.tribe(0).items.chaff;let most=0;for(let i=0;i<year/5;i++){g.state.time+=5;b.hen.night=Math.floor(g.state.time/56.25);tickHens(g);most=Math.max(most,b.hen.hens);}
 assert.ok(most>=8&&most<=HEN_RULES.capacity,`${most} after a year`);assert.ok(g.tribe(0).items.chaff<chaff,'they eat chaff first');
 // no scraps to speak of, no chaff, no grain
 Object.assign(b.hen,{hens:12,grow:0});g.tribe(0).items.chaff=0;g.tribe(0).foodLots={provisions:60};g.tribe(0).food=60;g.popNow=()=>5;for(let i=0;i<year/5;i++){g.state.time+=5;b.hen.night=Math.floor(g.state.time/56.25);tickHens(g);}
 assert.ok(b.hen.hens<9,`${b.hen.hens} left unfed`);
}));
test('grain goes to hens only when there is plenty',()=>seeded(()=>{
 for(const plenty of [false,true]){const {g,b}=yard(0,{hens:14}),t=g.tribe(0);t.items.chaff=0;t.food=plenty?9000:300;t.foodLots={grain:plenty?4000:100,provisions:plenty?5000:200};const before=t.foodLots.grain;assert.equal(reserveSeconds(g,0)>=HEN_RULES.plentySeconds,plenty);tickHens(g);wait(g,60);assert.equal(foodInventory(t).grain<before-1e-6,plenty);void b;}
}));
for(const team of [0,1])test(`${team?'a rival':'the player'}: a keeper fetches the eggs into the pantry`,()=>seeded(()=>{
 const {g,b}=yard(team,{hens:10});b.hen.eggs=16;g.state.autoWorkEnabled=true;const had=g.tribe(team).foodLots?.eggs??0;assert.deepEqual(henLoad(g,b),{kind:'eggs',n:16});
 assert.ok(run(g,400,()=>(g.tribe(team).foodLots?.eggs??0)>had+3),`${b.hen.eggs} still there`);assert.ok(b.hen.eggs<16);
}));
test('in hunger the flock goes to the pot, but a pair is kept',()=>seeded(()=>{
 const {g,b}=yard(0,{hens:9}),t=g.tribe(0);t.food=2;t.foodLots={provisions:2};tickHens(g);wait(g,10);assert.equal(b.hen.cull,b.hen.hens-HEN_RULES.keep);assert.equal(henLoad(g,b).kind,'meat');assert.match(henReport(g,b),/pot/);
 const u=g.state.units.find(u=>u.team===0&&u.type==='worker');u.job='food';u.order='gather';u.node=b;const n=b.hen.hens;assert.ok(run(g,120,()=>b.hen.hens<n),`${u.order} ${u.workReason}`);assert.equal(u.carryFood,'meat');
}));
test('foxes come at night unless there is a fence; fire and raiders take birds',()=>seeded(()=>{
 const taken=fence=>{const {g,b,hall}=yard(0,{hens:14});if(fence)for(let i=0;i<4;i++){const w=g.makeBld('palisade',b.x-6+i*4,b.z-8,0);w.build=1;w.hp=w.maxHp;g.state.buildings.push(w);}void hall;assert.equal(henGuarded(g,b),fence);g.isNight=()=>true;let lost=0;for(let d=0;d<200;d++){Object.assign(b.hen,{hens:14,grow:0,fed:1});g.state.time+=56.25;tickHens(g);lost+=14-b.hen.hens;}return lost;};
 assert.ok(taken(false)>=4);assert.equal(taken(true),0);
 const {g,b}=yard(0,{hens:10});ensureFireState(g.state);assert.ok(igniteBuilding(g,b,'raid'));tickHens(g);wait(g,40);assert.ok(b.hen.hens<10,'the fire takes some');assert.equal(henLoad(g,b),null);
 const w=yard(0,{hens:10}),r=w.g.spawnUnit('spearman',w.b.x+2,w.b.z,3);for(let i=0;i<30;i++){w.g.state.time+=.5;robHens(w.g,r,w.b);}assert.ok(w.b.hen.hens<10);
}));
test('built from about 25 people, one more for each 60; Auto lists it and rivals lay one out',()=>seeded(()=>{
 const {g,b}=yard(0,{hens:5});for(const [pop,more] of [[20,false],[30,false],[84,false],[90,true]]){g.popNow=()=>pop;assert.equal(henhouseWanted(g,0),more,`${pop} people, one standing`);}
 b.hp=0;g.popNow=()=>30;assert.equal(henhouseWanted(g,0),true);assert.ok(autoGrowthWants(g,0).includes('henhouse')||g.state.buildings.filter(q=>q.team===0&&!g.finished(q)).length>=2);
 const r=yard(1);r.b.hp=0;const real=r.g.popNow.bind(r.g);r.g.popNow=t=>t===1?30:real(t);tickHens(r.g);wait(r.g,90);assert.ok(r.g.state.buildings.some(q=>q.team===1&&q.type==='henhouse'&&q.hp>0),'the rival lays one out');
}));
test('the flock is kept across save and load; old saves have none; damaged ones are refused; the card is short',()=>seeded(()=>{
 const {g,b}=yard(0,{hens:7});Object.assign(b.hen,{eggs:5.5,grow:.4});g.tribe(0).foodLots={...foodInventory(g.tribe(0)),eggs:3};g.tribe(0).food+=3;
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(g)))),c=back.state.buildings.find(q=>q.id===b.id);assert.deepEqual(c.hen,b.hen);assert.ok(Math.abs(back.tribe(0).foodLots.eggs-3)<1e-9);
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));delete raw.state.buildings.find(q=>q.id===b.id).hen;assert.equal(decodeGame(raw).state.buildings.find(q=>q.id===b.id).hen,undefined);
 assert.equal(validHenState({...b.hen,hens:-1},'henhouse'),false);assert.equal(validHenState(b.hen,'hut'),false);
 for(const hens of [0,1,7]){b.hen.hens=hens;const lines=henReport(g,b).split('\n');assert.ok(lines.length<=2&&lines.every(l=>l.length<60),lines.join('/'));}
}));
