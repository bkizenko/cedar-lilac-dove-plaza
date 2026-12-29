import test from 'node:test';import assert from 'node:assert/strict';
import {arenaField} from '../src/game/combatArena.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {createRaidPlan,limitedRaidAI} from '../src/game/raidIntent.ts';import {homeBeyond,setOut,takeToTheRoad,tickBands} from '../src/game/bands/life.ts';import {bandAbroad,bandById,bandsOf,dealingWith,meet,newBand,paidOff,remember} from '../src/game/bands/state.ts';
import {bandTargets,townsOf} from '../src/game/bands/targets.ts';import {answerDemand,askingPrice,demandPay,mayBeTold,reviewDealings,sendWord,standingDemand} from '../src/game/bands/deals.ts';
import {passageTo} from '../src/game/bands/passage.ts';import {declareSocietyHostility,nudgeSocietyRelation,societyRelation} from '../src/game/societyRelations.ts';
import {removeDepartedFrontierRaiders} from '../src/game/frontierRaids.ts';import {answerEncounter} from '../src/game/encounters.ts';

import {ensureFireState} from '../src/game/forces/fire.ts';import {ambushAI} from '../src/game/bands/road.ts';
import {mobAim,rollicking} from '../src/game/raiderMob.ts';
import {seaRaidAI} from '../src/game/raiders.ts';
import {cargoOwner} from '../src/game/stolenCargo.ts';

const seeded=(run)=>{let r=5;const o=Math.random;Math.random=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296;};try{return run();}finally{Math.random=o;}};
/** Level land, sea to the east. The player holds a capital and a small second town; two other peoples have a town each. */
function land({sea=true}={}){
 const g=arenaField({played:true}),s=g.state;s.buildings=[];s.units=[];s.conflict='balanced';s.time=3000;s.raidT=60;s.wildlife=[];s.paused=false;delete s.raiderBands;
 const h=g.world.heights,n=Math.round(Math.sqrt(h.length)),size=g.world.size;if(sea)for(let j=0;j<n;j++)for(let i=0;i<n;i++)if((i/(n-1)-.5)*size>150)h[j*n+i]=g.world.waterY-1.6;
 const place=(type,x,z,team)=>{const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;s.buildings.push(b);return b;};
 const town=(x,z,team,people,arms=0)=>{const hall=place('townhall',x,z,team);place('warehouse',x+16,z,team);for(let i=0;i<people;i++){const u=g.spawnUnit('worker',x-10+i%8*2,z+12+Math.floor(i/8)*2,team);delete u.maturesAt;u.homeHall=hall.id;u.y=4;if(i<arms)u.militia=true;}return hall;};
 for(const t of s.tribes){t.alive=t.id!==3?[0,1,2].includes(t.id):true;Object.assign(t,{food:600,foodLots:{provisions:600},wood:100,stone:50,hostile:t.id===3});if(t.survival)t.survival.waterLiters=2000;}
 const a=town(-100,0,0,26,14),b=town(60,-60,0,9),c=town(40,120,1,16,3),d=town(-140,-190,2,16,3);
 s.walkDirty=true;g.rebuildWalk();g.vision.fill(2);return{g,s,capital:a,second:b,east:c,west:d};
}
const band=(g,o={})=>{const b=newBand(g,{cause:'hunger',people:16,food:10,bearing:Math.PI/2,...o});Object.assign(b.chief,{greed:.4,faith:.9,bold:.5},o.chief);return b;};
/** The band has heard of this village (bands/finding.ts: raiders must first find one). */
const knows=(g,b,hall)=>b.known.push({hall:hall.id,team:hall.team,at:-1e9,guard:1,got:0,lost:0,tries:0});
const run=(g,seconds,until)=>{for(let i=0;i<seconds*5&&!until?.();i++){if(g.state.encounter)answerEncounter(g,'observe');g.state.raidT=Math.min(g.state.raidT,60);g.state.paused=false;g.step(.2);}};

test('every town of every people is weighed, and a small second town is no safer than the capital',()=>{
 const {g,capital,second,east,west}=land();assert.deepEqual(new Set(townsOf(g).map(t=>t.hall.id)),new Set([capital.id,second.id,east.id,west.id]));
 const hits=new Map();
 for(let k=0;k<14;k++){g.state.raiderBands=undefined;g.state.seed=100+k;const b=band(g,{bearing:k*.9,food:0});/* every town has been heard of (bands/finding.ts) */g.state.raiderBands.bands.push({...b,id:999,known:[capital,second,east,west].map(h=>({hall:h.id,team:h.team,at:-1e9,guard:1,got:0,lost:0,tries:0}))});const best=bandTargets(g,b,homeBeyond(g,b),16)[0];if(best)hits.set(best.town.hall.id,(hits.get(best.town.hall.id)??0)+1);}
 assert.ok(hits.get(second.id)>=2,'the second town '+JSON.stringify([...hits]));assert.ok(hits.get(east.id)||hits.get(west.id),'other peoples');
 assert.ok((hits.get(capital.id)??0)<=(hits.get(second.id)??0),'fourteen spears are a reason to go elsewhere');
});
test('they come over the edge of the map: by sea where there is open water, on foot where there is none',()=>{
 for(const sea of [true,false]){const {g,second}=land({sea}),w=passageTo(g,second,Math.PI/2,5),half=g.world.size/2;assert.ok(w);assert.equal(w.sea,sea);assert.ok(Math.max(Math.abs(w.origin.x),Math.abs(w.origin.z))>half-20,JSON.stringify(w));assert.ok(!g.state.buildings.some(b=>Math.hypot(b.x-w.landing.x,b.z-w.landing.z)<25));}
});
test('a band sails to the second town, robs it, and what it learns goes home with it',()=>seeded(()=>{
 const {g,s,second}=land(),b=band(g);knows(g,b,second);const c=bandTargets(g,b,homeBeyond(g,b),16).find(x=>x.town.hall===second);assert.ok(c);c.aim='food';
 assert.ok(setOut(g,b,c));const crew=bandAbroad(g,b);assert.equal(b.people+crew.length,16);assert.ok(crew.every(u=>u.haulage==='canoe'&&u.x>second.x+80));
 let near=1e9;const ships=new Set(crew.map(u=>u.boat?.id));assert.ok(crew.every(u=>u.boat)&&ships.size<=Math.ceil(crew.length/4),'they share real ships');run(g,900,()=>{for(const u of crew)if(u.hp>0)near=Math.min(near,Math.hypot(u.x-second.x,u.z-second.z));return !b.raid;});
 assert.ok(near<35,`came within ${near|0} m`);assert.ok(!b.raid,'everybody is home or dead: '+JSON.stringify(bandAbroad(g,b).map(u=>[u.x|0,u.z|0,u.workReason,u.frontierArrival?.phase])));
 const m=b.known.find(k=>k.hall===second.id);assert.ok(m&&m.team===0);assert.ok(m.got+m.lost>0,JSON.stringify(m));assert.deepEqual(g.simulationErrors,[]);
}));
test('pay buys a year: goods change hands at the hall, and a chief who keeps a bargain looks elsewhere',()=>seeded(()=>{
 const {g,s,capital}=land(),b=band(g);meet(g,b,0);const ask=askingPrice(g,b,0,'stay');assert.ok(ask.price>10);const food=g.tribe(0).food;
 const r=sendWord(g,0,b.id,'stay','food');assert.ok(r.accepted,r.reason);assert.equal(paidOff(g,b,0),false,'not before they have it');assert.ok(sendWord(g,0,b.id,'stay','food').accepted===false);
 run(g,600,()=>paidOff(g,b,0));assert.ok(paidOff(g,b,0));assert.ok(g.tribe(0).food<food-ask.price+40);run(g,600,()=>!b.raid);assert.ok(b.food>=ask.price*.6,`home with ${b.food}`);
 assert.ok(!bandTargets(g,b,homeBeyond(g,b),b.people).some(c=>c.town.team===0));assert.ok(askingPrice(g,b,0,'stay').no);
 s.time+=2000;assert.ok(askingPrice(g,b,0,'stay').price>ask.price,'who paid once is asked for more');
 dealingWith(b,0).until=s.time+900;b.chief.faith=.1;b.food=0;b.chief.bold=1;assert.ok(bandTargets(g,b,homeBeyond(g,b),16).length>=0);
}));
test('hired against a people they go there, and the victim may learn who paid; the same for the player and for others',()=>seeded(()=>{
 for(const [by,victim] of [[0,1],[1,0],[1,2]]){
  const {g,s}=land(),b=band(g);meet(g,b,by);g.tribe(by).food=900;g.tribe(by).foodLots={provisions:900};
  const r=sendWord(g,by,b.id,'hire','food',victim);assert.ok(r.accepted,r.reason);run(g,600,()=>b.jobs.length>0);assert.equal(b.jobs[0]?.against,victim,`${by} hires against ${victim}`);
  const best=bandTargets(g,b,homeBeyond(g,b),16)[0];assert.equal(best.town.team,victim);assert.equal(best.by,by);
  const before=societyRelation(g,victim,by).grievance;for(let i=0;i<20&&!b.jobs[0].known;i++){s.time+=7;mayBeTold(g,b,victim,by,3);}assert.ok(b.jobs[0].known);assert.ok(societyRelation(g,victim,by).grievance>before);
 }
}));
test('other rulers buy raiders off and send them at an enemy, the player among them, by themselves',()=>seeded(()=>{
 const {g,s}=land();s.autoWorkEnabled=false;const b=band(g,{people:30,bearing:0}),c=band(g,{people:14,bearing:2});
 remember(b,{hall:townsOf(g).find(t=>t.team===2).hall.id,team:2,at:s.time-100,guard:3,got:40,lost:0});b.wins=1;meet(g,b,2);meet(g,c,1);
 for(const t of [1,2]){g.tribe(t).food=6000;g.tribe(t).foodLots={provisions:6000};g.tribe(t).aggro=1;}declareSocietyHostility(g,1,0);nudgeSocietyRelation(g,1,0,{grievance:.6});
 const asked=new Set();for(let i=0;i<400&&asked.size<2;i++){s.time+=31;for(const t of s.tribes)if(t.id===1||t.id===2){t.food=6000;t.foodLots={provisions:6000};}reviewDealings(g);for(const x of bandsOf(g)){const o=x.raid?.offer;if(o)asked.add(`${x.raid.team}:${o.kind}${o.against!==undefined?':'+o.against:''}`);}}
 assert.ok(asked.has('1:hire:0'),[...asked].join());assert.ok(asked.has('2:stay'),[...asked].join());
}));
test('a band asks for pay before it strikes; the answer is ours',()=>seeded(()=>{
 for(const yes of [true,false]){const {g,s}=land(),b=band(g);assert.ok(demandPay(g,b,0));run(g,500,()=>(b.raid?.offer?.waited??0)>0);assert.equal(standingDemand(g,0).length,1);
  assert.ok(answerDemand(g,0,b.id,yes).accepted);run(g,60,()=>b.raid?.offer?.done);assert.equal(paidOff(g,b,0),yes);if(!yes)assert.ok(dealingWith(b,0).slight);}
}));
test('land given to a beaten band makes neighbours of them; the living group survives a save',()=>seeded(()=>{
 const {g,s,capital}=land(),b=band(g,{people:5,cause:'broken'});meet(g,b,0);g.popCap=()=>200;const before=s.units.filter(u=>u.team===0).length;
 const copy=decodeGame(encodeGame(g));assert.deepEqual(copy.state.raiderBands,JSON.parse(JSON.stringify(s.raiderBands)));
 const r=sendWord(g,0,b.id,'land');assert.ok(r.accepted,r.reason);assert.ok(decodeGame(encodeGame(g)).state.raiderBands.bands[0].raid.offer);
 run(g,700,()=>s.units.filter(u=>u.team===0).length>before+3);assert.ok(s.units.filter(u=>u.team===0&&u.hp>0).length>=before+4);run(g,30);tickBands(g);assert.ok(!bandById(g,b.id)||bandById(g,b.id).people<3);assert.deepEqual(g.simulationErrors,[]);
}));
test('where carriers walk between two peoples, raiders lie in wait and rob them, whoever they are',()=>seeded(()=>{
 const {g,s,east,west}=land(),b=band(g,{people:14});s.tradeNeeds={version:1,teams:[],cooldowns:[],receipts:[],offers:[1,2].map(i=>({id:9000+i,from:1,to:2,give:{kind:'wood',amount:8},get:{kind:'stone',amount:8},fairGet:8,spread:0,phase:'complete',createdAt:s.time-50,answerAt:s.time-50,startedAt:s.time-40,hall:{x:west.x,z:west.z},carriers:[1,2,3,4,5],escorts:[],ready:[],lines:[],escortsArmed:0}))};
 g.state.campSites=[{team:1,x:east.x,z:east.z}];const c=bandTargets(g,b,homeBeyond(g,b),14).find(x=>x.aim==='road');assert.ok(c,'a road is a target');assert.ok(setOut(g,b,c));s.tradeNeeds.offers=[];
 const crew=bandAbroad(g,b);run(g,500,()=>crew.some(u=>/Lying in wait/.test(u.workReason)));assert.ok(crew.some(u=>/Lying in wait/.test(u.workReason)),crew.map(u=>u.workReason).join());
 const porter=g.spawnUnit('worker',c.at.x+20,c.at.z,1);delete porter.maturesAt;porter.carry=8;porter.carryType='wood';porter.order='hold';run(g,60,()=>{porter.order='hold';return porter.carry<8;});assert.ok(porter.carry<8,'robbed');
 const thief=crew.find(u=>u.carryType==='wood'&&cargoOwner(g,u)===porter.team);
 assert.ok(thief);assert.equal(thief.seaRaid.phase,'retreat');
 assert.equal(porter.carry+crew.reduce((n,u)=>n+(u.carryType==='wood'?u.carry:0),0),8);
 run(g,900,()=>!b.raid);assert.ok(!b.raid&&b.people>=12,`${b.people} home`);assert.deepEqual(g.simulationErrors,[]);
}));
test('fighters nobody paid walk off the map and come to live by robbery',()=>seeded(()=>{
 const {g,s,east}=land(),folk=s.units.filter(u=>u.team===1).slice(0,4),b=takeToTheRoad(g,folk,'unpaid',1);assert.ok(b);assert.ok(decodeGame(encodeGame(g)));assert.ok(folk.every(u=>u.team===3));
 run(g,700,()=>!b.raid);assert.equal(b.people,4,JSON.stringify(folk.map(u=>[u.x|0,u.z|0,u.hp,u.frontierArrival?.phase])));assert.ok(folk.every(u=>!s.units.includes(u)));assert.deepEqual(g.simulationErrors,[]);
}));
test('a thief with a pen before the store drives off a beast',()=>seeded(()=>{
 const {g,s,second}=land(),pen=g.makeBld('pen',second.x+26,second.z-6,0);pen.build=1;pen.hp=pen.maxHp;s.buildings.push(pen);s.walkDirty=true;g.rebuildWalk();
 s.livestock=[1,2].map(i=>({id:g.id(),species:'goat',x:pen.x+i-1,y:4,z:pen.z,hp:20,maxHp:20,scale:1,pen:pen.id,facing:0}));
 const b=band(g),u=g.spawnUnit('spearman',pen.x+12,pen.z,3);let t=u;while(t.id%3!==1)t=g.spawnUnit('spearman',pen.x+12,pen.z,3);t.raiderBand=b.id;
 const herd=s.livestock.length;t.frontierArrival={origin:{x:pen.x+12,z:pen.z},landing:{x:pen.x+12,z:pen.z},sea:false,phase:'raid',clan:0};t.seaRaid={x:pen.x+12,z:pen.z,goalX:second.x,goalZ:second.z,team:0,phase:'raid',thinkAt:s.time,departAt:s.time+500,plan:createRaidPlan(g,g.id(),1,2,t.id)};t.seaRaid.plan.intent=t.seaRaid.plan.selectedIntent='loot';
 for(let i=0;i<150&&!t.carry;i++){s.time+=.2;g.navBudget=9;limitedRaidAI(g,t,.2);}assert.equal(s.livestock.filter(a=>a.hp>0).length,herd-1,t.workReason);assert.ok(t.carry>0);assert.equal(t.seaRaid.phase,'retreat');
}));

function waitingParty(g,b){
 const u=g.spawnUnit('spearman',0,0,3),shore={x:140,z:0};
 u.raiderBand=b.id;u.frontierArrival={origin:shore,landing:shore,sea:false,phase:'raid',clan:0,ambush:{until:g.state.time+200}};
 u.seaRaid={...shore,goalX:0,goalZ:0,phase:'raid',thinkAt:g.state.time,departAt:g.state.time+260,team:1};
 return u;
}
test('the road party walks in quietly and runs only for exposed cargo, including after a reload',()=>seeded(()=>{
 const {g,capital}=land(),b=band(g),u=waitingParty(g,b);
 u.x=-50;ambushAI(g,u,.1);
 assert.equal(u.order,'move');assert.equal(rollicking(g,u),false);
 assert.equal(mobAim(g,u,u.tx,u.tz),null);
 u.x=0;
 const v=g.spawnUnit('worker',1,0,0);delete v.maturesAt;v.carry=8;v.carryType='stone';
 const d=meet(g,b,0);d.until=g.state.time+60;
 ambushAI(g,u,.1);assert.equal(v.carry,8);assert.equal(u.order,'hold');
 d.until=g.state.time;v.shelterId=capital.id;
 ambushAI(g,u,.1);assert.equal(v.carry,8);assert.equal(u.order,'hold');
 delete v.shelterId;v.x=30;ambushAI(g,u,.1);
 assert.equal(rollicking(g,u),true);assert.equal(v.carry,8);
 const copy=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 const thief=copy.state.units.find(x=>x.id===u.id),carrier=copy.state.units.find(x=>x.id===v.id);
 carrier.x=thief.x+1;carrier.z=thief.z;assert.ok(ambushAI(copy,thief,.1));
 assert.equal(carrier.carry,0);assert.equal(thief.carry,8);assert.equal(cargoOwner(copy,thief),0);
 assert.equal(thief.seaRaid.phase,'retreat');assert.equal(rollicking(copy,thief),false);
}));
test('a guard in reach interrupts a robbery and an expired ambush goes home empty',()=>seeded(()=>{
 const {g}=land(),u=waitingParty(g,band(g)),v=g.spawnUnit('worker',1,0,2);
 v.carry=8;v.carryType='wood';const guard=g.spawnUnit('spearman',2,0,2);
 seaRaidAI(g,u,.1);assert.equal(v.carry,8);assert.equal(u.target,guard);
 guard.x=60;u.frontierArrival.ambush.until=g.state.time-1;
 seaRaidAI(g,u,.1);assert.equal(u.seaRaid.phase,'retreat');assert.equal(v.carry,8);assert.equal(u.target,null);
}));

test('two road raiders split between nearby loads without attacking their carriers',()=>seeded(()=>{
 const {g}=land(),b=band(g),first=waitingParty(g,b),second=waitingParty(g,b);
 const left=g.spawnUnit('worker',-12,0,1),right=g.spawnUnit('worker',15,0,2);
 for(const v of [left,right]){v.carry=4;v.carryType='wood';}
 for(const u of [first,second]){ambushAI(g,u,.1);assert.equal(u.target,null);assert.equal(u.order,'move');}
 assert.equal(first.tx,left.x);assert.equal(second.tx,right.x);
 assert.equal(left.carry+right.carry,8);
}));

test('contact on a final stride counts before the carrier steps away',()=>seeded(()=>{
 const {g}=land(),u=waitingParty(g,band(g)),v=g.spawnUnit('worker',2.5,0,2);
 v.carry=8;v.carryType='wood';
 ambushAI(g,u,.2);
 assert.ok(Math.hypot(u.x-v.x,u.z-v.z)<=2.2);
 assert.equal(u.carry,8);assert.equal(v.carry,0);assert.equal(u.seaRaid.phase,'retreat');
}));
test('they carry somebody off over the edge of the map, and that same person can be bought back',()=>seeded(()=>{
 const {g,s,second}=land(),b=band(g,{people:16,food:900}),folk=s.units.filter(u=>u.homeHall===second.id);const c={town:townsOf(g).find(t=>t.hall===second),aim:'people',count:6,score:1,guard:2,why:'to carry off people'};
 for(const u of folk.slice(2)){u.x=-100;u.z=20;u.homeHall=undefined;}// two alone at the outlying town
 assert.ok(setOut(g,b,c));run(g,900,()=>{for(const u of folk.slice(0,2))if(u.hp>0&&!u.prisoner){u.order='hold';u.target=null;u.emergency=undefined;}return !b.raid;});
 assert.ok(b.captives?.length>=1,`nobody taken: ${folk.slice(0,2).map(u=>u.hp+':'+u.workReason+':'+!!u.prisoner)}`);const who=b.captives[0].id;assert.ok(!s.units.some(u=>u.id===who));assert.ok(decodeGame(encodeGame(g)).state.raiderBands.bands[0].captives.length);
 g.tribe(0).food=900;g.tribe(0).foodLots={provisions:900};const r=sendWord(g,0,b.id,'ransom');assert.ok(r.accepted,r.reason);run(g,700,()=>s.units.some(u=>u.id===who));
 const back=s.units.find(u=>u.id===who);assert.ok(back&&back.team===0&&!back.prisoner);run(g,20);assert.deepEqual(g.simulationErrors,[]);
}));
test('a town shut in by stakes on every side is still come at, and the stakes are cut or burnt',()=>seeded(()=>{
 const {g,s,second}=land();ensureFireState(s);s.raidWar=1;s.weather='clear';s.weatherT=1e5;const ring=[];
 for(let v=-24;v<=24;v+=4)for(const [x,z] of [[-24,v],[24,v],[v,-24],[v,24]]){const X=second.x+x,Z=second.z+z;if(s.buildings.some(b=>b.x===X&&b.z===Z))continue;const w=g.makeBld('palisade',X,Z,0);w.build=1;w.hp=w.maxHp;s.buildings.push(w);ring.push(w);}
 s.walkDirty=true;g.rebuildWalk();const b=band(g,{people:26,bearing:Math.PI/2});b.chief.bold=1;assert.ok(setOut(g,b,{town:townsOf(g).find(t=>t.hall===second),aim:'burn',count:12,score:1,guard:4,why:''}));
 let struck=false,burnt=false;run(g,700,()=>{const c=bandAbroad(g,b);struck||=c.some(u=>ring.includes(u.target));burnt||=s.fires.burning.some(f=>ring.some(w=>w.id===f.bid));return ring.some(w=>w.hp<=0)||!b.raid;});
 console.log('struck',struck,'burnt',burnt,'down',ring.filter(w=>w.hp<=0).length);assert.ok(struck);assert.ok(ring.some(w=>w.hp<=0),'nothing gave way');assert.deepEqual(g.simulationErrors,[]);
}));
test('a large band comes in several ships side by side, not one behind the other',()=>seeded(()=>{
 const {g,s,second}=land(),b=band(g,{people:44});assert.ok(setOut(g,b,{town:townsOf(g).find(t=>t.hall===second),aim:'burn',count:30,score:1,guard:9,why:''}));
 const ships=()=>[...new Set(bandAbroad(g,b).map(u=>u.boat?.id))].map(id=>s.boats.find(x=>x.id===id)).filter(Boolean);assert.ok(ships().length>=2,`${ships().length} ships`);let across=0,n=0;
 run(g,60,()=>{const l=ships(),f=l[0]?.facing??0;if(l.length<2||n++<20)return false;const side=l.map(x=>x.x*Math.cos(f)-x.z*Math.sin(f)),far=l.map(x=>x.x*Math.sin(f)+x.z*Math.cos(f)),w=Math.max(...side)-Math.min(...side),d=Math.max(...far)-Math.min(...far);if(w>d)across++;return false;});
 assert.ok(across>n*.5,`abreast in ${across} of ${n} looks`);
}));
test('a town deep inland is no safer: they beach on the nearest shore and walk',()=>{
 const {g,west}=land(),half=g.world.size/2,h=g.world.heights,n=Math.round(Math.sqrt(h.length));
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=(i/(n-1)-.5)*g.world.size,z=(j/(n-1)-.5)*g.world.size;h[j*n+i]=Math.hypot(x-west.x,z-west.z)>320?g.world.waterY-1.6:4;}
 g.state.walkDirty=true;g.rebuildWalk();const w=passageTo(g,west,1,8);assert.ok(w?.sea,JSON.stringify(w));const far=Math.hypot(w.landing.x-west.x,w.landing.z-west.z);assert.ok(far>280&&far<330,`${far}`);assert.ok(Math.max(Math.abs(w.origin.x),Math.abs(w.origin.z))>half-20);
});
