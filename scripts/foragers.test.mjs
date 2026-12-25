import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {isStoneCamp,stoneProgress,updateStoneStages} from '../src/game/stoneStages.ts';
import {buildingEraIssue} from '../src/game/methodGates.ts';
import {emptyForagersState,notePicked,noteBroughtIn,peopleWay,careOf,sanitizeForagers} from '../src/game/foragers/state.ts';
import {wayOf,yearNeed} from '../src/game/foragers/ways.ts';
import {GROUNDS,groundsFor,keeperOf,nodesOf,rememberGround,runAt,takeRun} from '../src/game/foragers/grounds.ts';
import {CAMP_RULES,campsOf,driveHerd,seasonCampAI,partyFor,planCamp,sendCamp,tripPays} from '../src/game/foragers/camps.ts';
import {meet,news,tickMeetings} from '../src/game/foragers/meetings.ts';
import {exchangeGifts,giftBound} from '../src/game/foragers/gifts.ts';
import {tickFamineAid} from '../src/game/famineAid.ts';
import {reserveSeconds} from '../src/game/settlement.ts';
import {wonderFoundingIssue} from '../src/game/wonderFounding.ts';
import {reasonToSow,tendWhilePicking,trialEase,wildSupply} from '../src/game/foragers/tending.ts';
import {harvestWildPlant,wildPlantCapacity} from '../src/game/ecology.ts';
import {beginCropTrial} from '../src/game/cultivation.ts';
import {societyRelation,nudgeSocietyRelation} from '../src/game/societyRelations.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';

const Y=600;
function seeded(seed){let n=(seed*2654435761)>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
/** A real new game where everybody has seen the whole land, with grown people enough on every side. */
function world(seed=2007,at=.55){
 seeded(seed);const g=new Game();g.reset(seed,21,{...FULL_HEARTHWILD_FLAGS,preset:'island',size:1040,difficulty:'normal',yearLength:Y});g.enterIsland();g.checkVictory=()=>{};
 g.vision.fill(1);g.state.rivalKnowledge=[1,2].map(team=>({team,cells:Array.from({length:1024},(_,i)=>i)}));
 for(const team of [0,1,2]){const h=g.campOf(team);while(g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker').length<9)g.spawnUnit('worker',h.x+2,h.z+2,team);}
 for(const u of g.state.units){u.order='idle';u.node=null;u.carry=0;}
 g.state.time=at*Y;g.state.weather='clear';return g;
}
/** The band already has its fire and roof. */
function home(g,team){const h=g.campOf(team);for(const [type,dx] of [['hearth',7],['hut',-9]]){const b=g.makeBld(type,h.x+dx,h.z+8,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}g.rebuildWalk();g.workBoard.reset();}
const kept=t=>['driedFish','smokedFish','driedMeat','smokedMeat','driedBerries'].reduce((n,k)=>n+(t.foodLots?.[k]||0),0);
/** Small rules fixture without a map. */
function band(){
 const g=Object.create(Game.prototype);
 g.state={stoneCampVersion:1,foragers:emptyForagersState(),yearLength:Y,time:0,units:[],buildings:[],tribes:[0,1,2,3,4].map(id=>({id,age:0,alive:true,food:120,wood:58,stone:10,copper:0,iron:0}))};
 for(const team of [0,1])for(let i=0;i<6;i++)g.state.units.push({id:g.state.units.length+1,team,hp:20,type:'worker'});
 g.started=true;g.awaitingStart=false;return g;
}
const add=(g,type,team)=>g.state.buildings.push({type,team,build:1,hp:10,id:g.state.buildings.length+1});

test('periods follow what a people lives on, for the player and a rival alike',()=>{
 for(const team of [0,1]){
  const g=band();add(g,'hut',team);add(g,'hearth',team);updateStoneStages(g);
  assert.equal(isStoneCamp(g.state,team),false,'a home camp');assert.equal(buildingEraIssue(g,'warehouse',team),null);assert.equal(stoneProgress(g,team).name,'Paleolithic');
  add(g,'farm',team);updateStoneStages(g);assert.equal(stoneProgress(g,team).name,'Paleolithic','a field that has fed nobody changes nothing');
  const need=yearNeed(g,team);noteBroughtIn(g,team,'meat',need*.5,false);updateStoneStages(g);assert.equal(stoneProgress(g,team).name,'Paleolithic');
  notePicked(g,team,need*.3,true);updateStoneStages(g);assert.match(stoneProgress(g,team).next,/winter/);
  noteBroughtIn(g,team,'driedFish',need*.2,false);updateStoneStages(g);assert.equal(stoneProgress(g,team).name,'Mesolithic');
  noteBroughtIn(g,team,'grain',need*.3,false);updateStoneStages(g);assert.equal(stoneProgress(g,team).name,'Mesolithic','the wild seed it picked is not a harvest');
  noteBroughtIn(g,team,'grain',need*.6,false);updateStoneStages(g);assert.equal(stoneProgress(g,team).name,'Neolithic');
  g.state.time=Y*5;updateStoneStages(g);assert.equal(stoneProgress(g,team).name,'Neolithic','skills are not lost');
  g.tribe(team).productionPractice={smeltCopper:{batches:1}};updateStoneStages(g);assert.equal(stoneProgress(g,team).name,'Copper');
 }
});
test('an older save keeps its period and its rules',()=>{
 const g=band();delete g.state.foragers;g.tribe(0).stoneStage=1;g.tribe(1).stoneStage=2;updateStoneStages(g);assert.equal(stoneProgress(g,0).name,'Mesolithic');assert.equal(stoneProgress(g,1).name,'Neolithic');
 add(g,'hut',2);add(g,'hearth',2);updateStoneStages(g);assert.equal(stoneProgress(g,2).name,'Mesolithic');
 sanitizeForagers(g.state);assert.equal(g.state.foragers,undefined);
});
test('people walk to the fish run, dry the catch there and carry it home; a rival does the same',()=>{
 const g=world(),sent={};
 for(const team of [0,1]){const q=groundsFor(g,team,6).find(q=>q.kind==='run');assert.ok(q,'a run for '+team);const r=sendCamp(g,team,q.x,q.z);assert.equal(r.accepted,true,r.reason);
  const c=campsOf(g,team)[0];sent[team]={c,run:nodesOf(g,c).reduce((n,f)=>n+(runAt(g,f)?.left||0),0),had:kept(g.tribe(team)),reached:false,done:0};assert.ok(g.state.units.filter(u=>u.team===team&&u.type==='worker'&&u.seasonCampId===undefined).length>=CAMP_RULES.home);}
 let saved=false;for(let i=0;i<6000&&[0,1].some(t=>!sent[t].done);i++){g.state.speed=8;g.state.paused=false;g.state.weather='clear';g.step(1/30);
  for(const t of [0,1]){const s=sent[t],c=campsOf(g,t).find(c=>c.id===s.c.id);if(c?.phase==='working')s.reached=true;if(c)s.taken=c.taken;if(kept(g.tribe(t))>s.had+3)s.done=1;}
  if(!saved&&sent[0].taken>5&&campsOf(g,0).length){saved=true;const d=decodeGame(encodeGame(g)),st=d.state??d;const c=st.foragers.camps.find(c=>c.team===0);assert.ok(c);assert.deepEqual(c.members,campsOf(g,0)[0].members);assert.equal(st.units.filter(u=>u.seasonCampId===c.id).length,c.members.length);}
 }
 assert.ok(saved);
 for(const t of [0,1]){const s=sent[t];assert.ok(s.reached,'camp '+t+' was reached');assert.ok(s.done,'dried fish came home to '+t);{const w=peopleWay(g,t);assert.ok(w.now.fish+(w.last?.fish??0)>0,'the fish stands in the account of the year it came home in');}assert.ok(nodesOf(g,s.c).reduce((n,f)=>n+(runAt(g,f)?.left||0),0)<s.run,'the run is smaller');}
});
test('a run that was fished out comes back weak; one that got past comes back strong',()=>{
 const g=world();const fish=g.state.fish.filter(n=>runAt(g,n));assert.ok(fish.length>1);const [a,b]=fish,first=runAt(g,a).size,other=runAt(g,b).size;
 takeRun(g,a,1e9);takeRun(g,b,other*.3);g.state.time+=Y;assert.ok(runAt(g,a).size<first*.6);assert.ok(Math.abs(runAt(g,b).size-other)<1e-6);
 g.state.time+=Y;const weak=runAt(g,a).size;g.state.time+=Y*3;assert.ok(runAt(g,a).size>weak,'left alone it recovers');
});
test('a stand that is picked with care bears more, a stripped one loses it',()=>{
 const g=world(),n=g.state.forage.find(n=>n.cropCandidate&&wildPlantCapacity(g,n)>10),plain=wildPlantCapacity(g,n);n.amount=plain;
 for(let y=0;y<3;y++){g.state.time+=Y;n.amount=plain;const got=harvestWildPlant(g,n,plain*.4);tendWhilePicking(g,1,n,got);}
 assert.ok(careOf(g,n)>.5);assert.ok(wildPlantCapacity(g,n)>plain*1.2);assert.ok(trialEase(g,1,n.cropCandidate)<.7);assert.equal(trialEase(g,0,n.cropCandidate),1,'another people does not know it');
 const kept=careOf(g,n);g.state.time+=Y;n.amount=plain;for(let i=0;i<20;i++)tendWhilePicking(g,1,n,harvestWildPlant(g,n,plain/10));assert.ok(careOf(g,n)<kept);
});
test('nobody has to farm: a small people on good land goes on gathering, a crowded one sows, and the player may sow any time',()=>{
 const g=world();for(const team of [0,1]){
  const h=g.campOf(team);for(const n of g.state.forage)if(Math.hypot(n.x-h.x,n.z-h.z)<100)n.pressure=0;const supply=wildSupply(g,team);assert.ok(supply>0);
  const mouths=g.state.units.filter(u=>u.team===team&&u.hp>0),few=Math.max(1,Math.floor(supply/(1.35*.036*Y))-1);for(const u of mouths.slice(few))u.hp=0;assert.equal(reasonToSow(g,team),null);
  for(let i=0;i<Math.ceil(supply/(.036*Y));i++)g.spawnUnit('worker',h.x+1,h.z+1,team);assert.match(reasonToSow(g,team),/wild/);}
 const t=g.tribe(0);t.cultivated=[];t.cropSamples={grain:9};t.food=900;t.foodLots=undefined;assert.equal(beginCropTrial(g,'grain',0),true);
});
test('hunters round a herd take a few and the rest get away',()=>{
 const g=world();for(const team of [0,1]){
  const h=g.campOf(team),proto=g.state.wildlife.find(a=>a.species==='deer')??g.state.wildlife[0],herd=[];for(let i=0;i<9;i++){const a={...proto,id:g.id(),species:'deer',x:h.x+70+i,z:h.z,hp:4,maxHp:4,vx:0,vz:0,beh:undefined,carcass:undefined};g.state.wildlife.push(a);herd.push(a);}
  const people=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker').slice(0,5),c={id:g.id(),team,kind:'drive',x:h.x+74,z:h.z,cx:h.x+74,cz:h.z,members:people.map(u=>u.id),herd:herd.map(a=>a.id),species:'deer',phase:'going',since:g.state.time,fresh:{},dried:{},hides:0,taken:0,wood:4};
  for(const u of people){u.seasonCampId=c.id;u.x=c.x+3;u.z=c.z;}g.state.foragers.camps.push(c);const n=driveHerd(g,c,people);assert.ok(n>=2&&n<=3,String(n));assert.equal(herd.filter(a=>a.hp>0).length,9-n);assert.ok(herd.filter(a=>a.hp<=0).every(a=>a.carcass.meat>0));assert.equal(c.phase,'working');}
});
function neighbours(g,food){
 const spot=groundsFor(g,1,1)[0]??g.campOf(1),make=(team,dried)=>{const people=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker').slice(0,3),c={id:g.id(),team,kind:'drive',x:spot.x,z:spot.z,cx:spot.x,cz:spot.z,members:people.map(u=>u.id),herd:[],phase:'working',since:g.state.time,fresh:{},dried,hides:0,taken:20,wood:4};for(const u of people){u.seasonCampId=c.id;u.x=spot.x;u.z=spot.z;}g.state.foragers.camps.push(c);return c;};
 return [make(food[0][0],food[0][1]),make(food[1][0],food[1][1])];
}
test('two peoples at one ground trade, get to know each other and match their young; a grudge drives one of them off',()=>{
 for(const [p,q] of [[0,1],[1,2]]){
  const g=world(),[a,b]=neighbours(g,[[p,{driedFish:20}],[q,{driedMeat:20}]]);g.tribe(p).hostile=g.tribe(q).hostile=false;for(const t of [p,q]){g.tribe(t).food=900;g.tribe(t).foodLots=undefined;for(let i=0;i<4;i++)home(g,t);}
  const trust=societyRelation(g,p,q).trust;for(const [x,y] of [[p,q],[q,p]]){nudgeSocietyRelation(g,x,y,{trust:-1});nudgeSocietyRelation(g,x,y,{trust:.15,grievance:-1});}const men=()=>[p,q].map(t=>g.state.units.filter(u=>u.team===t&&u.hp>0).length),before=men();
  assert.equal(meet(g,a,b),'friends');assert.ok(a.dried.driedMeat>0&&b.dried.driedFish>0);assert.equal(a.dried.driedFish+b.dried.driedFish,20);assert.ok(societyRelation(g,p,q).trust>trust);assert.ok(societyRelation(g,p,q).known);
  const after=men();assert.equal(after[0]+after[1],before[0]+before[1]);assert.notDeepEqual(after,before,'somebody married in');assert.equal(meet(g,a,b),null,'once a year');
  g.state.time+=Y;nudgeSocietyRelation(g,p,q,{grievance:1});assert.equal(meet(g,a,b),'quarrel');assert.equal(g.state.foragers.camps.length,1);
 }
});
test('a people can keep its marriages at home',()=>{
 const g=world(),[a,b]=neighbours(g,[[0,{driedFish:20}],[1,{driedMeat:20}]]);g.tribe(1).hostile=false;for(const t of [0,1]){g.tribe(t).food=900;for(let i=0;i<4;i++)home(g,t);}for(const [x,y] of [[0,1],[1,0]])nudgeSocietyRelation(g,x,y,{trust:.5,grievance:-1});
 assert.equal(applyEngineCommand(g,{kind:'camp-marriages',open:false},{selectedUnitIds:[]}).accepted,true);const n=g.state.units.filter(u=>u.team===0&&u.hp>0).length;assert.equal(meet(g,a,b),'friends');assert.equal(g.state.units.filter(u=>u.team===0&&u.hp>0).length,n);
});
test('rivals and a village on Auto go of themselves when winter would find them short; a village by hand waits for its order',()=>{
 for(const team of [0,1]){const g=world();home(g,team);for(const f of g.state.units)f.jobLock=false;const t=g.tribe(team);t.food=60;t.foodLots=undefined;t.wood=60;
  if(team===0){g.state.autoWorkEnabled=true;delete g.state.fullAutonomy;assert.equal(planCamp(g,0),false);peopleWay(g,0).looked=undefined;g.state.fullAutonomy=true;}
  assert.equal(planCamp(g,team),true);assert.equal(campsOf(g,team).length,1);}
});
test('the player sends, picks who goes and calls home by command',()=>{
 const g=world(),q=groundsFor(g,0)[0];assert.ok(q);const command={kind:'season-camp',x:q.x,z:q.z,unitIds:[g.state.units.find(u=>u.team===0&&u.hp>0&&u.type==='worker').id]};assert.equal(isEngineDispatchCommand(command),true);assert.equal(isEngineDispatchCommand({...command,x:'a'}),false);
 assert.ok('people' in partyFor(g,0,q));const r=applyEngineCommand(g,command,{selectedUnitIds:[]});assert.equal(r.accepted,true,r.reason);const c=campsOf(g,0)[0];assert.ok(c.members.includes(command.unitIds[0]));assert.equal(peopleWay(g,0).camped,1);
 const u=g.state.units.find(u=>u.id===c.members[0]);g.interruptMission(u);assert.equal(u.seasonCampId,undefined);assert.ok(!c.members.includes(u.id));
 assert.equal(applyEngineCommand(g,{kind:'end-season-camp',campId:c.id},{selectedUnitIds:[]}).accepted,true);assert.equal(campsOf(g,0).length,0);assert.ok(g.state.units.every(u=>u.seasonCampId===undefined));
});
test('ground a people comes back to becomes theirs; strangers there are resented, friends are guests, and it lapses',()=>{
 const g=world(),q=groundsFor(g,1,6).find(q=>q.kind!=='drive'),c={...q,team:1,cx:q.x,cz:q.z};
 for(let i=0;i<GROUNDS.own;i++){assert.equal(keeperOf(g,q,q.kind),undefined);rememberGround(g,c);rememberGround(g,c);g.state.time+=Y;}
 assert.equal(keeperOf(g,q,q.kind),1);const u=g.state.units.find(u=>u.team===2&&u.hp>0),camp={id:g.id(),team:2,kind:q.kind,x:q.x,z:q.z,cx:q.x,cz:q.z,members:[u.id],phase:'working',since:g.state.time,fresh:{},dried:{},hides:0,taken:0,wood:0};u.seasonCampId=camp.id;g.state.foragers.camps.push(camp);
 g.tribe(2).food=900;assert.ok(!groundsFor(g,2,20).some(o=>o.kind===q.kind&&Math.hypot(o.x-q.x,o.z-q.z)<GROUNDS.spread),'a fed people keeps off');
 const was=societyRelation(g,1,2).grievance;tickMeetings(g);const now=societyRelation(g,1,2).grievance;assert.ok(now>was);
 camp.with=[];nudgeSocietyRelation(g,1,2,{trust:.9});g.state.time+=10;tickMeetings(g);assert.equal(societyRelation(g,1,2).grievance,now,'a friend is a guest');
 g.state.time+=Y*4;assert.equal(keeperOf(g,q,q.kind),undefined);const s=(d=>d.state??d)(decodeGame(encodeGame(g)));assert.ok(s.foragers.kept.some(k=>k.team===1&&k.years===GROUNDS.own));
});
test('with trust and full racks two camps feast: it costs both food and brings them closer',()=>{
 const g=world(),[a,b]=neighbours(g,[[1,{driedFish:40}],[2,{driedFish:40}]]);g.tribe(1).hostile=g.tribe(2).hostile=false;for(const t of [1,2])g.tribe(t).food=900;for(const [x,y] of [[1,2],[2,1]])nudgeSocietyRelation(g,x,y,{trust:.5,grievance:-1});
 const was=societyRelation(g,1,2).trust;assert.equal(meet(g,a,b),'friends');assert.ok(Math.abs(a.dried.driedFish-32)<1e-6&&Math.abs(b.dried.driedFish-32)<1e-6);assert.ok(societyRelation(g,1,2).trust>=was+.15);
 // peoples who have feasted together twice may raise stones without metal; nobody else of their age may
 g.state.wonderFounding={version:1,enabled:true,nextId:1,lastStart:{}};for(const t of [1,2])assert.match(wonderFoundingIssue(g,t,'stoneCircle')??'',/not reached the age/);
 for(const c of g.state.foragers.camps)c.dried={driedFish:40};g.state.time+=Y;assert.equal(meet(g,a,b),'friends');for(const t of [1,2])assert.doesNotMatch(wonderFoundingIssue(g,t,'stoneCircle')??'',/not reached the age/);assert.match(wonderFoundingIssue(g,0,'stoneCircle')??'',/not reached the age/);assert.match(wonderFoundingIssue(g,1,'ziggurat')??'',/not reached the age/);
});
test('gifts travel on, bind two peoples for some years, and bring help before the stores are bare',()=>{
 const g=world();exchangeGifts(g,1,2);assert.ok(giftBound(g,1,2)&&giftBound(g,2,1)&&!giftBound(g,0,1));g.state.time+=Y;const {toB}=exchangeGifts(g,1,0);assert.equal(toB.maker,2,'the player holds a thing made by people further off');assert.ok(giftBound(g,0,1));
 const s=(d=>d.state??d)(decodeGame(encodeGame(g)));assert.deepEqual(s.foragers.peoples[0].gifts,g.state.foragers.peoples[0].gifts);
 for(const t of [0,1,2]){const c=g.campOf(t),b=g.makeBld('townhall',c.x,c.z,t);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);home(g,t);const T=g.tribe(t);T.hostile=false;T.food=9000;T.foodLots=undefined;}
 news(g,1,{team:0,members:[]});for(const u of g.state.units)if(u.team===1){u.order='idle';u.jobLock=false;}
 // hungry, not yet starving: only a friend by gift comes
 const T=g.tribe(0);let n=400;do{T.food=n;T.foodLots=undefined;n-=2;}while(reserveSeconds(g,0)>85);assert.ok(reserveSeconds(g,0)>50);
 const bound=g.state.foragers.peoples;const kept=structuredClone(bound);for(const p of Object.values(bound))delete p.gifts;const went=()=>g.state.units.filter(u=>u.visit).length;tickFamineAid(g);assert.equal(went(),0);
 Object.assign(bound,kept);g.state.time+=30;assert.equal(tickFamineAid(g),1);assert.equal(went(),1);g.state.time+=Y*6;assert.equal(giftBound(g,0,1),false);
});
test('people on their way keep clear of a dangerous beast, and nobody plans a camp beside one',()=>{
 for(const team of [0,1]){const g=world(),q=groundsFor(g,team)[0];g.state.wildlife=g.state.wildlife.filter(a=>a.species!=='bear');assert.equal(sendCamp(g,team,q.x,q.z).accepted,true);
  const c=campsOf(g,team)[0],u=g.state.units.find(u=>u.id===c.members[0]);u.carry=0;u.itemCargo=undefined;const bear={...g.state.wildlife[0],id:g.id(),species:'bear',x:u.x+12,z:u.z,hp:16,maxHp:16,beh:undefined,carcass:undefined};g.state.wildlife.push(bear);
  const gap=()=>Math.hypot(u.x-bear.x,u.z-bear.z),near=gap();let least=near,said=false;for(let i=0;i<40;i++){g.navBudget=50;seasonCampAI(g,u,.1);least=Math.min(least,gap());said||=/clear of a brown bear/.test(u.workReason);}assert.ok(said);assert.ok(least>near-1,'never closer: '+least);assert.ok(gap()>near+2,`${near} ${gap()}`);
  c.x=q.x;for(const m of c.members)g.interruptMission(g.state.units.find(v=>v.id===m));bear.x=q.x;bear.z=q.z;assert.ok(!groundsFor(g,team,20).some(o=>Math.hypot(o.x-q.x,o.z-q.z)<GROUNDS.beasts));}
});
test('a trip that brings less than staying home is not repeated for some years, for the player and for others alike',()=>{
 const g=world();for(const team of [0,1]){const way=peopleWay(g,team);way.last={...way.now,year:way.now.year-1,plants:900,fish:0,game:0,field:0,herd:0,kept:0,seed:0};
  assert.equal(tripPays(g,team,'drive'),true,'never tried: worth a try');way.trips={drive:{rate:0,year:way.now.year},run:{rate:5,year:way.now.year}};
  assert.equal(tripPays(g,team,'drive'),false);assert.equal(tripPays(g,team,'run'),true);way.trips.drive.year=way.now.year-3;assert.equal(tripPays(g,team,'drive'),true,'tried again after some years');}
});
