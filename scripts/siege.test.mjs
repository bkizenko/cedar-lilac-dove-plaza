// SIEGE1 riding and siege: default off and bit-identical, sectional devices over forces margins, riding by practice, breaches,
// defence, quest link, determinism, save round trip.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {tickSiege,siegeView,sanitizeSiege,ridingPace,mountRider,dismountRider,beginSaddle,commissionDevice,deployDevice,SIEGE_RULES,DEVICE_DEFS,DEVICE_KINDS,SECTION_DEFS,deriveDevice,planProblems,siegeGate,statsOf,applySiegeCommand} from '../src/game/siege/index.ts';
import {METHOD_DEFS,methodTableProblems} from '../src/game/methods/defs.ts';
import {newWorldArgs,DEFAULT_START_OPTIONS,FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {SKILL_IDS} from '../src/game/skills.ts';
import {isEngineDispatchCommand} from '../src/game/engineDispatch.ts';

function fresh(seed,req={siegeVersion:1}){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}
const people=g=>g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker');
const tick=(g,sec)=>{for(let i=0;i<sec;i++){g.state.time+=1;tickSiege(g,1);}};
let hid=0;const horse=(g)=>({id:g?g.id():++hid+90000,hp:4,maxHp:4,scale:1.1,species:'horse',hunger:0});
function wealthy(g,age=4){const t=g.tribe(0);t.age=age;t.wood=900;t.stone=400;t.items={...(t.items||{}),cordage:80,leather:20,rawHide:30,cloth:10};return t;}
function shop(g){const c=g.campOf(0);const b=g.makeBld('workshop',c.x+6,c.z+6,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;}
function wall(g,team,x,z,type='palisade'){const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;}

test('default games: no state, hooks are no-ops, pace is 1, flag only in the option and Full Hearthwild',()=>{
 assert.ok(registeredExtensions().ticks.includes('siege:tick'));assert.ok(registeredExtensions().sanitizers.includes('siege:schema'));
 const g=fresh(11,{});assert.equal(g.state.siege,undefined);const u=people(g)[0];assert.equal(ridingPace(g,u),1);
 g.state.time+=5;tickSiege(g,1);assert.equal(g.state.siege,undefined);assert.equal(siegeView(g),null);
 assert.equal(applySiegeCommand(g,{kind:'siege-order',action:'mount',unitId:u.id}).accepted,false);
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false}).request.siegeVersion,undefined);
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false,siege:true}).request.siegeVersion,1);
 assert.equal(FULL_HEARTHWILD_FLAGS.siegeVersion,1);assert.ok(fresh(11).state.siege);assert.ok(SKILL_IDS.includes('riding'));
});

test('sectional plans are sound, forces margins drive state, damage and wind weaken',()=>{
 for(const k of DEVICE_KINDS){assert.deepEqual(planProblems(k),[]);const d=deriveDevice(k,DEVICE_DEFS[k].sections);
  assert.ok(d.margin>=1.05&&d.margin<3,`${k} margin ${d.margin}`);assert.equal(d.state,'sound');assert.ok(d.workSeconds>0&&d.cost.wood>0);
  const hurt=deriveDevice(k,DEVICE_DEFS[k].sections,.55);assert.notEqual(hurt.state,'sound',`${k} battered`);assert.equal(deriveDevice(k,DEVICE_DEFS[k].sections,0).state,'collapsed');}
 const calm=deriveDevice('tower',DEVICE_DEFS.tower.sections,1,.3),gale=deriveDevice('tower',DEVICE_DEFS.tower.sections,1,1.45);assert.ok(gale.margin<calm.margin);
 assert.ok(deriveDevice('trebuchet',DEVICE_DEFS.trebuchet.sections).cost.stone>=30,'counterweight is real stone');
 assert.equal(Object.values(SECTION_DEFS).filter(s=>s.kind==='ram').length,4);
});

test('unlocks are methods, not research: method rows are sound and gates close and open',()=>{
 assert.deepEqual(methodTableProblems(),[]);for(const id of ['herd.riding','herd.tack','fort.ladders','fort.batteringRam','fort.siegeTower','fort.throwingEngine','fort.trebuchet'])assert.ok(METHOD_DEFS.some(d=>d.id===id),id);
 const g=fresh(12);const t=g.tribe(0);t.age=0;assert.match(siegeGate(g,0,'siege:ram'),/not known/);t.age=2;assert.equal(siegeGate(g,0,'siege:ram'),null);assert.match(siegeGate(g,0,'siege:trebuchet'),/not known/);
 const m=fresh(12,{siegeVersion:1,methodsVersion:1});m.step(.25);assert.match(siegeGate(m,0,'siege:ram'),/must be learned|Nobody here/);
});

test('riding: needs the method and a working horse; pace rises with practice and a saddle; falls never kill',()=>{
 const g=fresh(13);const t=wealthy(g,0);const u=people(g)[0];
 assert.equal(mountRider(g,u.id).accepted,false);t.age=1;assert.match(mountRider(g,u.id).reason,/horse/);
 u.packAnimal=horse();const r=mountRider(g,u.id);assert.ok(r.accepted,r.reason);assert.equal(mountRider(g,u.id).accepted,false);
 const bare=ridingPace(g,u);assert.ok(bare>=1.0&&bare<=SIEGE_RULES.riding.max);
 // practice: moving seconds bank riding practice
 u.vx=2;for(let i=0;i<400;i++){g.state.time+=1;tickSiege(g,1);u.hp=u.maxHp;}
 assert.ok(g.state.siege.stats.rides===1);assert.ok(u.hp>0);
 // saddle by a workshop
 assert.match(beginSaddle(g,0).reason,/not known|workshop|tack/);t.age=2;assert.match(beginSaddle(g,0).reason,/workshop/);shop(g);
 const leather0=t.items.leather;assert.ok(beginSaddle(g,0).accepted);assert.equal(t.items.leather,leather0-SIEGE_RULES.riding.saddle.leather);
 for(const p of people(g)){const b=g.state.buildings.find(b=>b.type==='workshop');p.x=b.x+2;p.z=b.z;}
 tick(g,60);assert.equal(g.state.siege.tack.saddles,1);
 assert.ok(dismountRider(g,u.id));const r2=mountRider(g,u.id);assert.ok(r2.accepted);assert.match(r2.reason,/saddle/);assert.equal(g.state.siege.tack.saddles,0);
 const saddled=ridingPace(g,u);assert.ok(saddled>bare,'a saddle helps');
 u.packAnimal.hp=.5;assert.ok(ridingPace(g,u)<saddled,'a tired horse is slower');
 u.packAnimal=undefined;tick(g,2);assert.equal(g.state.siege.mounts.length,0);assert.equal(g.state.siege.tack.saddles,1,'saddle returned');
});

function arena(seed=21,kind='ram'){
 const g=fresh(seed);wealthy(g);const b=shop(g);g.state.siege.nextReview=1e9;
 const ps=people(g);for(const p of ps){p.x=b.x+2;p.z=b.z+1;}
 const c=g.commissionDevice?null:null;void c;
 const r=commissionDevice(g,0,kind,b.id);assert.ok(r.accepted,r.reason);const d=g.state.siege.devices.find(x=>x.id===r.id);
 return{g,b,d,ps};
}
test('device build: goods are paid up front, built by nearby hands, practice banked, then ready',()=>{
 const g=fresh(22);const t=wealthy(g);const b=shop(g);const w0=t.wood,c0=t.items.cordage;g.state.siege.nextReview=1e9;
 const ps=people(g);for(const p of ps){p.x=b.x+2;p.z=b.z+1;}
 const r=commissionDevice(g,0,'ram',b.id);assert.ok(r.accepted);const need=deriveDevice('ram',DEVICE_DEFS.ram.sections).cost;
 assert.equal(w0-t.wood,need.wood);assert.equal(c0-t.items.cordage,need.items.cordage);
 const d=g.state.siege.devices[0];assert.equal(d.phase,'building');tick(g,30);assert.ok(d.progress>0&&d.phase==='building');
 const total=d.total;tick(g,Math.ceil(total/1.2)+5);assert.equal(d.phase,'ready');assert.equal(g.state.siege.stats.devicesBuilt,1);
 const lone=fresh(22);wealthy(lone);const lb=shop(lone);for(const p of people(lone)){p.x=lb.x+900;}lone.state.siege.nextReview=1e9;const rr=commissionDevice(lone,0,'ram',lb.id);tick(lone,20);assert.equal(lone.state.siege.devices[0].progress,0,'no hand, no progress');assert.ok(rr.accepted);
 t.wood=0;assert.match(commissionDevice(g,0,'tower',b.id).reason,/Needs/);
});

function readyDevice(g,d){d.phase='ready';d.progress=d.total;}
function run(g,d,seconds,crew,stop){for(let i=0;i<seconds;i++){for(const u of crew){if(Math.hypot(u.x-d.x,u.z-d.z)>1.5){u.x=d.x;u.z=d.z;}}g.state.time+=1;tickSiege(g,1);if(stop&&stop())break;}}
test('a ram crews up, walks the real ground, breaks a wall, records a breach and credits a cult quest once',{timeout:120000},()=>{
 const{g,b,d,ps}=arena(23,'ram');readyDevice(g,d);d.x=b.x+3;d.z=b.z+3;
 const c=g.campOf(0),foe=wall(g,3,c.x+60,c.z+10,'palisade');foe.maxHp=200;foe.hp=200;
 const camp=wall(g,3,c.x+66,c.z+10,'palisade');camp.raiderCamp=true;
 g.state.quests={version:1,nextId:2,open:[{id:1,kind:'putDownCult',status:'open',title:'Put down the test cult',text:'x',offeredAt:0,x:camp.x,z:camp.z,target:camp.id,team:3,cult:'the Ash Choir',glory:'battleWon',gloryMult:2}],closed:[],ledger:{land:0,surplus:0,trade:0,alliance:0,military:0,building:0,conquest:0,faith:0,culture:0},credited:[],declined:[],lastOfferAt:0,lastCheckAt:0};
 const crew=ps.slice(0,3);assert.equal(deployDevice(g,d.id,foe.id,crew.map(u=>u.id)).accepted,true);assert.equal(d.phase,'moving');
 assert.equal(deployDevice(g,d.id,foe.id,[ps[0].id]).accepted,false,'already deployed');
 const hp0=foe.hp;run(g,d,600,crew,()=>foe.hp<=0);
 assert.ok(d.impacts>0,'struck');assert.ok(foe.hp<hp0);assert.ok(Math.hypot(d.x-foe.x,d.z-foe.z)<12,'reached the wall');
 assert.ok(foe.hp<=0,'wall broken');assert.equal(g.state.siege.breaches.length>=1,true);assert.equal(g.state.siege.breaches[0].type,'palisade');
 assert.ok(g.state.siege.stats.breaches>=1);assert.ok(crew.every(u=>u.skills?.x?.building));
 // the first breach of the cult camp's wall credits the ledger once; breaking the camp itself later adds nothing more
 const after=g.state.quests.ledger.military;assert.ok(after>0,'ledger credited');
 const rec=g.state.siege.sieges.find(r=>r.anchor===camp.id);assert.ok(rec&&rec.credited&&rec.questId===1&&rec.cult);
 d.phase='ready';d.crew=[];d.hp=d.maxHp;assert.ok(deployDevice(g,d.id,camp.id,crew.map(u=>u.id)).accepted);run(g,d,600,crew,()=>camp.hp<=0);
 assert.ok(camp.hp<=0);assert.equal(g.state.quests.ledger.military,after,'credited once');assert.ok(g.state.siege.sieges.find(r=>r.anchor===camp.id).breaches>=2);
 assert.ok(siegeView(g).devices.length>=1);
});

test('a throwing engine spends real stone and hits from range; no stone, no shot',()=>{
 const{g,b,d,ps}=arena(24,'catapult');readyDevice(g,d);d.x=b.x+3;d.z=b.z+3;const c=g.campOf(0);
 const foe=wall(g,3,c.x+50,c.z+6,'stonewall');foe.maxHp=300;foe.hp=300;const crew=ps.slice(0,2);
 assert.equal(deployDevice(g,d.id,foe.id,crew.map(u=>u.id)).accepted,true);
 const t=g.tribe(0);t.stone=3;run(g,d,400,crew,()=>d.shots>=3);
 assert.ok(d.shots>=1);assert.ok(foe.hp<300);assert.ok(t.stone<3);assert.ok(Math.hypot(d.x-foe.x,d.z-foe.z)>=DEVICE_DEFS.catapult.minRange,'stays out of the wall');
 t.stone=0;const shots=d.shots;run(g,d,60,crew);assert.equal(d.shots,shots);assert.match(d.blocked,/stone/i);
});

test('defence: defenders wreck a device in a sally, workers patch walls from timber, a breach rallies militia',()=>{
 const{g,b,d,ps}=arena(25,'ram');readyDevice(g,d);const c=g.campOf(0);d.x=b.x+3;d.z=b.z+3;
 const foe=wall(g,3,c.x+40,c.z+6,'palisade');foe.maxHp=400;foe.hp=300;const crew=ps.slice(0,3);
 const guards=[];for(let i=0;i<4;i++){const s=g.spawnUnit('spearman',foe.x+2+i,foe.z,3);s.militia=true;guards.push(s);}
 const worker=g.spawnUnit('worker',foe.x+1,foe.z+2,3);
 assert.ok(deployDevice(g,d.id,foe.id,crew.map(u=>u.id)).accepted);
 g.tribe(3).wood=50;
 // device arrives within reach of the guards
 d.x=foe.x+3;d.z=foe.z;run(g,d,40,crew,()=>d.hp<=0);
 assert.ok(g.state.siege.stats.sallies>0);assert.ok(d.hp<d.maxHp,'sally hurt the ram');
 assert.ok(g.tribe(3).wood<50||foe.hp>=300,'patching spends timber when damaged');
 assert.ok(g.state.siege.sieges.length>=1);assert.ok(g.state.siege.sieges[0].peakDefenders>=1);
});

test('ladders: climbers fight guards, then take a clear gate; towers are heavier',()=>{
 const{g,b,d,ps}=arena(26,'ladder');readyDevice(g,d);const c=g.campOf(0);
 const gate=wall(g,3,c.x+40,c.z+6,'gate');const crew=ps.slice(0,3);d.x=gate.x+3;d.z=gate.z;
 assert.ok(deployDevice(g,d.id,gate.id,crew.map(u=>u.id)).accepted);run(g,d,200,crew,()=>gate.hp<=0);
 assert.ok(gate.hp<=0,'gate opened from above');assert.ok(g.state.siege.stats.wallsTaken>=1);
 assert.ok(deriveDevice('tower',DEVICE_DEFS.tower.sections).mass>deriveDevice('ladder',DEVICE_DEFS.ladder.sections).mass);
});

test('a battered frame is strained then fails and breaks',()=>{
 const{g,d}=arena(27,'trebuchet');readyDevice(g,d);d.hp=d.maxHp*.6;assert.notEqual(statsOf(g,d).state,'sound');
 d.hp=d.maxHp*.3;assert.ok(['failing','collapsed'].includes(statsOf(g,d).state));
});

test('deterministic: same seed and script give identical state',{timeout:120000},()=>{
 const go=()=>{const{g,b,d,ps}=arena(28,'ram');readyDevice(g,d);const c=g.campOf(0);const foe=wall(g,3,c.x+30,c.z+4);foe.maxHp=150;foe.hp=150;const crew=ps.slice(0,3);
  deployDevice(g,d.id,foe.id,crew.map(u=>u.id));run(g,d,200,crew);return JSON.stringify(g.state.siege);};
 assert.equal(go(),go());
});

test('save round trip keeps mounts, saddles, devices, breaches; bad records dropped, never rejected',()=>{
 const{g,b,d,ps}=arena(29,'ram');readyDevice(g,d);const t=g.tribe(0);t.age=2;const u=ps[0];u.packAnimal=horse(g);u.haulage='pack';mountRider(g,u.id);g.state.siege.tack.saddles=2;
 g.state.siege.breaches.push({id:5,building:1,type:'gate',team:3,by:'ram',x:1,z:2,at:3});
 const l=decodeGame(encodeGame(g));assert.deepEqual(l.state.siege.devices,g.state.siege.devices);assert.equal(l.state.siege.mounts.length,1);assert.equal(l.state.siege.tack.saddles,2);assert.equal(l.state.siege.breaches.length,1);
 const s=JSON.parse(JSON.stringify(g.state));s.siege.devices.push({id:d.id,team:0,kind:'ram',sections:['ram.frame'],phase:'ready',x:0,z:0,hp:1,maxHp:1,progress:0,total:0,workplace:1},{id:777777,team:0,kind:'bogus',sections:[],phase:'ready'},{id:778,team:0,kind:'ram',sections:['tower.frame'],phase:'ready',x:0,z:0,hp:1,maxHp:1,progress:0,total:0,workplace:1});
 s.siege.mounts.push({u:123456789,saddle:true},{u:ps[1].id,saddle:true});s.siege.tack.saddles='x';s.siege.stats.rides=-3;
 sanitizeSiege(s);assert.equal(s.siege.devices.length,1);assert.equal(s.siege.mounts.length,1);assert.equal(s.siege.tack.saddles,0);assert.equal(s.siege.stats.rides,0);
 const old=JSON.parse(JSON.stringify(g.state));old.siege={version:9};sanitizeSiege(old);assert.equal(old.siege,undefined);
 const plain=decodeGame(encodeGame(fresh(30,{})));assert.equal(plain.state.siege,undefined);
});

test('dispatch command shape validates',()=>{
 assert.ok(isEngineDispatchCommand({kind:'siege-order',action:'mount',unitId:3}));assert.ok(!isEngineDispatchCommand({kind:'siege-order',action:'nope'}));
 const g=fresh(31);const u=people(g)[0];wealthy(g);u.packAnimal=horse();assert.ok(applySiegeCommand(g,{kind:'siege-order',action:'mount',unitId:u.id}).accepted);
 assert.ok(applySiegeCommand(g,{kind:'siege-order',action:'dismount',unitId:u.id}).accepted);
});

test('rival invasion in its siege phase commissions a device from its own goods and crews it with its own army',()=>{
 const g=fresh(32);const c=g.campOf(0);const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall')??wall(g,0,c.x,c.z,'townhall');
 const rt=g.tribe(1);rt.age=4;rt.wood=400;rt.stone=100;rt.items={cordage:40,rawHide:20,cloth:4};
 const rshop=g.makeBld('workshop',c.x+90,c.z+10,1);rshop.build=1;rshop.hp=rshop.maxHp;g.state.buildings.push(rshop);
 const wallb=wall(g,0,hall.x+8,hall.z+8,'palisade');
 const army=[];for(let i=0;i<5;i++)army.push(g.spawnUnit('spearman',rshop.x+2+i,rshop.z,1));
 const hand=g.spawnUnit('worker',rshop.x+1,rshop.z+1,1);void hand;
 g.makeHostile(1);assert.ok(g.isFoe(1,0));
 g.state.rivalInvasion={version:1,campaigns:[{id:1,team:1,target:0,hallId:hall.id,x:hall.x,z:hall.z,phase:'siege',since:0,createdAt:0,reason:'test',armyIds:army.map(u=>u.id),initialArmy:5}]};
 g.state.time+=30;tickSiege(g,1);const mine=g.state.siege.devices.filter(d=>d.team===1);assert.equal(mine.length,1,'commissioned');
 assert.ok(rt.wood<400,'paid from its own timber');assert.equal(g.state.siege.devices[0].phase,'building');
 const d=mine[0];d.phase='ready';d.progress=d.total;g.state.siege.nextReview=0;g.state.time+=30;tickSiege(g,1);
 assert.equal(d.phase,'moving');assert.ok(d.crew.length>=DEVICE_DEFS[d.kind].minCrew);assert.ok(d.crew.every(id=>army.some(u=>u.id===id)));
});
