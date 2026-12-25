// Towns with a purpose: the ground says what a town is for, half its hands work at that, and people carry goods home and food out.
import test from 'node:test';import assert from 'node:assert/strict';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {judgePurpose,offeredPurposes,purposeOf,reviewPurposes,setTownPurpose,purposeCall,townFamily} from '../src/game/settlements/purpose.ts';
import {freshHold,goodsHeld,larder,sendRuns,foodWanted,keepAtTown} from '../src/game/settlements/townRuns.ts';
import {flatWorld} from './settlements-runtime-fixture.mjs';

/** Two towns 200 m apart for one people; ore lies by the second. */
function realm(team,{n=10,ore=true}={}){
 const g=flatWorld(),s=g.state;g.exploredAt=()=>true;s.rivalKnowledge=[{team:1,cells:Array.from({length:1024},(_,i)=>i)}];s.weatherT=1e5;s.raidT=1e5;s.lodes=[];s.autoWorkEnabled=true;s.time=10;
 const hall=(x,t)=>{const b=g.makeBld('townhall',x,0,t);b.build=1;b.hp=b.maxHp;s.buildings.push(b);s.communities.push({hall:b.id,team:t,name:'Town '+b.id,founded:s.communities.length,emptySince:null,status:'growing'});return b;};
 const a=hall(-100,team),b=hall(100,team),other=team?hall(-400,0):null;s.settlements={version:1,capital:team?other.id:a.id,halls:[],nextReviewIndex:0};
 if(!team)s.settlements.halls.push({hall:b.id,charter:'town',foundedAt:0,motive:'land',levy:0,allegiance:60,stage:'loyal',terms:[],routeMetres:200,routeRev:0});
 const folk=(h,k)=>Array.from({length:k},(_,i)=>{const u=g.spawnUnit('worker',h.x+(i%5)*2-4,h.z+9+Math.floor(i/5)*2,h.team);u.homeHall=h.id;u.order='idle';u.ageT=9000;return u;});
 const home=folk(a,n),far=folk(b,n);if(other)folk(other,2);
 Object.assign(g.tribe(team),{age:1,food:4000,foodLots:{provisions:4000},alive:true});
 if(ore)for(let i=0;i<4;i++)s.copper.push({kind:'copper',x:140,y:4,z:i*4-8,amount:60,maxAmt:60,regenT:0,scale:1,rich:1,id:g.id()});
 s.walkDirty=true;g.rebuildWalk();return{g,s,a,b,home,far,team};
}
const run=(g,sec,until=()=>false)=>{for(let i=0;i<sec*10&&!until();i++){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);};

for(const team of [0,1])test(`${team?'another people':'the player on Auto'}: the town by the ore is for ore, the first town and a town like home are for nothing`,()=>{
 const {g,s,a,b}=realm(team);assert.equal(judgePurpose(g,team,b,[a]),'copper');reviewPurposes(g,team);
 assert.equal(purposeOf(b),'copper');assert.equal(b.townPurpose.by,'people');assert.equal(purposeOf(a),undefined);
 const plain=realm(team,{ore:false});reviewPurposes(plain.g,team);assert.equal(purposeOf(plain.b),undefined,'much like home');
 // the seam is dug out: the town is for something else, or nothing
 for(const c of s.copper)c.amount=0;reviewPurposes(g,team);assert.equal(purposeOf(b),'copper','not looked at twice in a minute');
 s.time+=61;reviewPurposes(g,team);assert.equal(purposeOf(b),undefined);
});
test('the player names the work, and gives it back; the first town has none',()=>{
 const {g,a,b}=realm(0);assert.ok(offeredPurposes(g,b).includes('copper'));assert.equal(setTownPurpose(g,a.id,'copper').ok,false);
 assert.equal(setTownPurpose(g,b.id,'soil').ok,true);reviewPurposes(g,0);assert.equal(purposeOf(b),'soil','the player\'s word stands');assert.equal(townFamily(g,b.id),'fields');
 setTownPurpose(g,b.id,'all');reviewPurposes(g,0);assert.equal(purposeOf(b),undefined);
 setTownPurpose(g,b.id,undefined);reviewPurposes(g,0);assert.equal(purposeOf(b),'copper');assert.equal(townFamily(g,b.id),'metal');
});
test('at most half the hands go to it, and none when the people are short of food',()=>{
 const {g,s,b,far}=realm(1);b.townPurpose={good:'copper',by:'people',since:0};const node=s.copper[0];
 assert.equal(purposeCall(g,far[0],()=>false),null);assert.ok(purposeCall(g,far[0],()=>true)('copper',node));
 for(const u of far.slice(1,6)){u.order='gather';u.job='copper';u.node=node;}assert.equal(purposeCall(g,far[0],()=>true),null);
 for(const u of far)u.order='idle';b.townHold={...freshHold(),goods:{copper:130}};assert.equal(purposeCall(g,far[0],()=>true),null,'a heap already waits');
});
for(const team of [0,1])test(`${team?'another people':'the player on Auto'}: ore lies at the town until it is carried; the carrier takes food out and ore home, nothing made or lost`,()=>{
 const {g,s,a,b,home,far}=realm(team);b.townPurpose={good:'copper',by:'ruler',since:0};const t=g.tribe(team);t.items={};
 const u=far[0];u.itemCargo={copperOre:20};keepAtTown(g,u,b);assert.equal(u.itemCargo,undefined);assert.equal(b.townHold.goods.copperOre,20);assert.equal(t.items.copperOre??0,0,'not in the common store');
 b.townHold.goods.copperOre=40;b.localFoodFlow={team,observedAt:0,buckets:[]};s.time=400;
 for(const p of [...home,...far])p.order='hold';assert.ok(foodWanted(g,b)>16);const food=t.food;
 sendRuns(g,team);const walker=s.units.find(x=>x.townRun);assert.ok(walker,'somebody goes');assert.equal(walker.homeHall,a.id);assert.equal(walker.townRun.to,b.id);
 assert.ok(walker.carry>=16&&walker.carryType==='food');assert.ok(Math.abs(food-t.food-walker.carry)<1e-6,'the food left the store');
 decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 const took=walker.carry;run(g,300,()=>walker.townRun?.phase!=='out');assert.equal(walker.townRun?.phase,'back');assert.ok(b.townHold.fed>=took-1e-6,`${b.townHold.fed} came of ${took}`);assert.ok(larder(b.townHold)>0);
 assert.ok((walker.itemCargo?.copperOre??0)>0);const all=()=>(t.items?.copperOre??0)+(b.townHold.goods.copperOre??0)+s.units.reduce((n,x)=>n+(x.itemCargo?.copperOre??0),0);
 // others may be digging too: what this trip carries must arrive whole
 const load=walker.itemCargo.copperOre;run(g,300,()=>!walker.townRun);assert.ok((t.items.copperOre??0)>=load);assert.ok(b.townHold.sent>=load);assert.ok(all()>=40);
});
test('a town with a larder eats from it when the common store is empty',()=>{
 const {g,b,home,far}=realm(1);b.townHold={...freshHold(),food:{provisions:500}};const t=g.tribe(1);
 for(let i=0;i<60;i++){t.food=0;t.foodLots={};g.tickPeople?.(1);if(!g.tickPeople)g.step(.5);}
 const hungry=l=>l.reduce((n,u)=>n+(u.hunger??0),0);assert.ok(hungry(home)>0);assert.equal(hungry(far),0);assert.ok(larder(b.townHold)<500);
});
test('a town that changes hands keeps what lies in it; a broken record is dropped, never the save',()=>{
 const {g,b}=realm(1);b.townPurpose={good:'copper',by:'people',since:3};b.townHold={...freshHold(),goods:{copperOre:12},sent:9};
 const raw=()=>JSON.parse(JSON.stringify(encodeGame(g))),back=decodeGame(raw()).state.buildings.find(x=>x.id===b.id);assert.deepEqual(back.townHold.goods,{copperOre:12});assert.equal(back.townPurpose.good,'copper');
 b.team=0;assert.equal(goodsHeld(b),12);
 const bad=raw();const r=(bad.state??bad).buildings.find(x=>x.id===b.id);r.townPurpose={good:'moon'};r.townHold={goods:{copperOre:-4,x9:3},food:'none'};const x=decodeGame(bad).state.buildings.find(q=>q.id===b.id);
 assert.equal(x.townPurpose,undefined);assert.deepEqual(x.townHold.goods,{});
});
