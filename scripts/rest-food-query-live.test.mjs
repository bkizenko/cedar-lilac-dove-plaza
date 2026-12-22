import test from'node:test';import assert from'node:assert/strict';import{routineRest}from'../src/game/journeys.ts';
import {beginBuildingQueries,endBuildingQueries} from '../src/game/buildingQueries.ts';
import {buildingHousingPlaces} from '../src/game/buildingFabric.ts';
function fixture(order='gather',job='wood',jobLock=false,hour=12,food=.1){let reads=0;const u={id:1,kind:'unit',type:'worker',team:0,hp:48,maxHp:48,x:0,z:0,r:.6,pillage:-1,order,job,jobLock,carry:0,fatigue:.2};const stock={get food(){reads++;return food;}},g={state:{time:0,units:[u],buildings:[],weather:'clear',nightWork:false,difficulty:'normal'},tribe:()=>stock,clockState:()=>({period:hour<5?'Night':'Day'}),dayPhase:()=>hour/24,finished:()=>true};return{g,u,reads:()=>reads};}

test('147 distant gatherers share the shelter list and keep the strict 18 metre boundary',()=>{
 const {g,u}=fixture('gather','wood',false,1);
 g.state.units=Array.from({length:147},(_,i)=>({...u,id:i+1}));
 let checks=0,clocks=0,typeReads=0;
 g.finished=b=>{checks++;return b.hp>0&&b.build>=1;};
 g.clockState=()=>{clocks++;return {period:'Night'};};
 g.interactionSpot=p=>({x:p.x,z:p.z});
 const hut={id:500,team:0,x:18,z:0,type:'hut',build:1,hp:10};
 g.state.buildings=Array.from({length:249},(_,i)=>({id:i+200,team:0,x:0,z:0,hp:10,build:1,get type(){typeReads++;return 'farm';}}));
 g.state.buildings.push(hut);
 beginBuildingQueries(g);
 try{
  for(const p of g.state.units){
   assert.equal(routineRest(g,p,.1),true);assert.match(p.workReason,/Night camp/);
  }
  assert.equal(typeReads,249,'ordinary buildings are classified once per pass');
  assert.equal(checks,0);assert.equal(clocks,0,'adults use the working hours, not the full clock display');
  const p=g.state.units[0];hut.x=17.99;hut.build=.5;
  routineRest(g,p,.1);assert.equal(p.shelterId,undefined);
  hut.build=1;hut.team=1;routineRest(g,p,.1);assert.equal(p.shelterId,undefined);
  hut.team=0;routineRest(g,p,.1);assert.equal(p.shelterId,hut.id);
  hut.hp=0;routineRest(g,p,.1);assert.equal(p.shelterId,undefined);
  p.maturesAt=10;routineRest(g,p,.1);assert.equal(clocks,1);
 }finally{endBuildingQueries(g);}
});

test('sleeping residents occupy their reserved bed once and tied shelters stay in authored order',()=>{
 const {g,u}=fixture('hold',null,true,1);
 const hut={id:501,team:0,x:4,z:0,type:'hut',build:1,hp:10},next={...hut,id:500,x:-4};
 g.state.settlements={};g.state.buildings=[hut,next];
 const reserved=Array.from({length:buildingHousingPlaces(hut)-1},(_,i)=>({...u,id:i+2,homeHall:50,homeDwelling:{hall:50,building:hut.id},shelterId:hut.id}));
 assert.ok(reserved.length>0);
 g.state.units.push(...reserved);
 const visits=[];g.interactionSpot=(p,b)=>{visits.push(b.id);return {x:p.x,z:p.z};};
 beginBuildingQueries(g);
 try{
  routineRest(g,u,.1);assert.equal(u.shelterId,hut.id);
  const away={...reserved[0],id:42,shelterId:undefined};g.state.units.push(away);
  routineRest(g,u,.1);assert.equal(u.shelterId,next.id);
  away.hp=0;routineRest(g,u,.1);assert.equal(u.shelterId,hut.id);
  g.interactionSpot=(p,b)=>{visits.push(b.id);return b===hut?null:{x:p.x,z:p.z};};
  routineRest(g,u,.1);assert.equal(u.shelterId,next.id);
  assert.deepEqual(visits,[hut.id,next.id,hut.id,hut.id,next.id]);
 }finally{endBuildingQueries(g);}
});
test('non-food active jobs and locked idle adults do not scan household food demand just to rule out urgency',()=>{for(const [order,job,lock]of[['gather','wood',false],['gather','stone',true],['build',null,false],['hold',null,true],['idle',null,true]]){const{g,u,reads}=fixture(order,job,lock);assert.equal(routineRest(g,u,.1),false);assert.equal(reads(),0,`${order}/${job}`);assert.ok(Number.isFinite(u.fatigue));assert.equal(u.workReason,undefined);}});
test('hungry food gatherers still stay on essential work outside ordinary working hours',()=>{const{g,u,reads}=fixture('gather','food',true,1);assert.equal(routineRest(g,u,.1),false);assert.ok(reads()>0);assert.ok(u.fatigue>.2);assert.equal(u.workReason,undefined);});
test('a free hungry idle adult still receives the original shortage exception; locked idle residents keep their priorities',()=>{const free=fixture('idle',null,false,1);assert.equal(routineRest(free.g,free.u,.1),false);assert.ok(free.reads()>0);assert.equal(free.u.workReason,undefined);const locked=fixture('idle',null,true,1);assert.equal(routineRest(locked.g,locked.u,.1),false);assert.equal(locked.reads(),0);assert.equal(locked.u.workReason,'No shelter room — build more huts');});
test('a child never triggers adult household-urgency scans and sheltered rest remains independent of food focus',()=>{const{g,u,reads}=fixture('hold',null,true);u.maturesAt=100;assert.equal(routineRest(g,u,.1),false);assert.equal(reads(),0);u.maturesAt=undefined;g.state.weather='storm';assert.equal(routineRest(g,u,.1),false);assert.equal(reads(),0);assert.equal(u.workReason,'No shelter room — build more huts');});

test('on-shift food gathering and free idle work do not scan household food demand, while genuine off-shift hunger still prevents rest',()=>{for(const[order,job]of[['gather','food'],['idle',null]]){const on=fixture(order,job,false,12,.1);assert.equal(routineRest(on.g,on.u,.1),false);assert.equal(on.reads(),0,'food urgency cannot affect on-shift rest');const off=fixture(order,job,false,1,.1);assert.equal(routineRest(off.g,off.u,.1),false);assert.ok(off.reads()>0,'off-shift food demand remains live');}});
test('explicit night work does not ask about food merely to determine rest, but fatigue and storms still force their unchanged rest path',()=>{const a=fixture('gather','food',false,1,.1);a.g.state.nightWork=true;assert.equal(routineRest(a.g,a.u,.1),false);assert.equal(a.reads(),0);a.u.fatigue=.9;routineRest(a.g,a.u,.1);assert.equal(a.u.resting,true);assert.equal(a.reads(),0);a.u.fatigue=.2;a.u.resting=false;a.g.state.weather='storm';routineRest(a.g,a.u,.1);assert.equal(a.reads(),0);assert.equal(a.u.workReason,'No shelter room — build more huts');});

test('rest decision preserves the exact240-second hunger boundary and rereads changed living household membership',async()=>{const{foodDemand}=await import('../src/game/settlement.ts');for(const reserve of[239.99,240]){const f=fixture('idle',null,false,1);const stock={food:reserve*Math.max(.055,foodDemand(f.g,0))};f.g.tribe=()=>stock;routineRest(f.g,f.u,.1);assert.equal(f.u.workReason,reserve<240?undefined:'No shelter room — build more huts');}const f=fixture('idle',null,false,1);const stock={food:240.1*Math.max(.055,foodDemand(f.g,0))};f.g.tribe=()=>stock;routineRest(f.g,f.u,.1);assert.equal(f.u.workReason,'No shelter room — build more huts');const extra={...f.u,id:2,hp:48};f.g.state.units.push(extra);f.u.workReason=undefined;routineRest(f.g,f.u,.1);assert.equal(f.u.workReason,undefined,'new live mouths affect the next query');extra.hp=0;routineRest(f.g,f.u,.1);assert.equal(f.u.workReason,'No shelter room — build more huts','death affects the next query');});
