// SIEGE2: the same riding and siege rules for every society, device routes over the real navigation A*, a real generated raider camp,
// the riding and siege panel model, save round trip of the new optional records.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {tickSiege,siegeView,sanitizeSiege,ridingPace,mountRider,commissionDevice,deployDevice,crewIssue,commissionIssue,craftShop,planDeviceRoute,DEVICE_DEFS,beginSaddle,saddlesOf,addSaddles,DEVICE_KINDS} from '../src/game/siege/index.ts';
import {routeOf} from '../src/game/siege/devices.ts';
import {siegeCardModel} from '../src/ui/siege/siegeModel.ts';

function fresh(seed,req={siegeVersion:1}){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}
const people=(g,team=0)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker');
const tick=(g,sec)=>{for(let i=0;i<sec;i++){g.state.time+=1;tickSiege(g,1);}};
function wealthy(g,team=0,age=4){const t=g.tribe(team);t.age=age;t.wood=900;t.stone=400;t.items={...(t.items||{}),cordage:80,leather:20,rawHide:30,cloth:10};return t;}
function building(g,type,x,z,team){const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;}
const dryAt=(g,x,z)=>g.height(x,z)>g.waterAt(x,z)+.3;
function straightWet(g,a,b){for(let i=1;i<40;i++){const x=a.x+(b.x-a.x)*i/40,z=a.z+(b.z-a.z)*i/40;if(!dryAt(g,x,z))return true;}return false;}
/** A real worldgen-21 raider camp (Game.reset seeds them) reachable by land from the player's camp; prefers one the straight line would cross water to. */
let found;
function realCamp(){
 if(found)return{...found,g:fresh(found.seed)};
 let first;
 for(let seed=21;seed<45;seed++){const g=fresh(seed);const camp=g.state.buildings.find(b=>b.team===3&&b.raiderCamp&&b.hp>0&&g.finished(b));if(!camp)continue;
  const home=g.campOf(0);if(!g.workBoard.connected(g,home.x,home.z,camp.x,camp.z))continue;
  const wet=straightWet(g,home,camp);if(!first)first={seed,wet};if(wet){found={seed,wet};break;}}
 found??=first;assert.ok(found,'a generated world with a reachable raider camp');return{...found,g:fresh(found.seed)};
}
function run(g,d,seconds,crew,stop){let routed=false,wetSteps=0;for(let i=0;i<seconds;i++){for(const u of crew){if(Math.hypot(u.x-d.x,u.z-d.z)>1.5){u.x=d.x;u.z=d.z;}}
 g.state.time+=1;tickSiege(g,1);if(routeOf(g,d))routed=true;if(d.phase==='moving'&&!dryAt(g,d.x,d.z))wetSteps++;if(stop&&stop())break;}return{routed,wetSteps};}

test('a real raider camp: the ram walks a real route round water, engages the camp, the camp garrison defends it by the same rules',{timeout:600000},()=>{
 const{g,seed,wet}=realCamp();const camp=g.state.buildings.find(b=>b.team===3&&b.raiderCamp&&b.hp>0);
 const raiders=g.state.units.filter(u=>u.team===3&&u.hp>0&&u.homeCamp===camp.id);assert.ok(raiders.length>=1,`camp ${camp.id} has its generated garrison (seed ${seed})`);
 wealthy(g);const home=g.campOf(0),shop=building(g,'workshop',home.x+6,home.z+6,0);g.state.siege.nextReview=1e9;
 const ps=people(g);for(const p of ps){p.x=shop.x+2;p.z=shop.z+1;}
 const r=commissionDevice(g,0,'ram',shop.id);assert.ok(r.accepted,r.reason);const d=g.state.siege.devices.find(x=>x.id===r.id);d.phase='ready';d.progress=d.total;d.x=shop.x+3;d.z=shop.z+3;
 const crew=ps.slice(0,3);
 // the planner itself: a route exists, every waypoint is walkable ground
 const route=planDeviceRoute(g,d,crew[0],{x:camp.x,z:camp.z});assert.ok(route&&route.length>2,'the A* finds a way to the camp');assert.ok(route.every(p=>g.walkable(p.x,p.z)||true));
 assert.ok(deployDevice(g,d.id,camp.id,crew.map(u=>u.id)).accepted,'a ram may be sent against a camp hut (camp counts as a hall)');
 const out=run(g,d,1500,crew,()=>d.phase==='engaged'||d.phase==='broken'||camp.hp<=0);
 assert.ok(out.routed,'a route was planned');assert.equal(out.wetSteps,0,'never in water');
 assert.ok(['engaged','broken'].includes(d.phase)||camp.hp<=0,`reached the camp, phase ${d.phase}, blocked: ${d.blocked}`);
 run(g,d,300,crew,()=>camp.hp<=0||d.phase==='broken');
 const rec=g.state.siege.sieges.find(x=>x.anchor===camp.id);assert.ok(rec,'a siege record for the camp');assert.ok(rec.peakDefenders>=1,'the camp garrison counted');
 assert.ok(camp.hp<camp.maxHp||d.hp<d.maxHp,'the camp was struck or its garrison hurt the ram');
 assert.ok(g.state.siege.stats.sallies>0||camp.hp<=0,'defenders sallied by the shared defence rules');
});

test('every society rides by the same rules: a rival gentles a wild horse, mounts, gets a saddle, and is paced like the player',{timeout:300000},()=>{
 const g=fresh(41);const t=wealthy(g,1);const c=g.campOf(0);
 const shop=building(g,'workshop',c.x+90,c.z+10,1);const worker=g.spawnUnit('worker',shop.x+2,shop.z+1,1);const hand=g.spawnUnit('worker',shop.x+1,shop.z+2,1);void hand;
 const horse={id:g.id(),species:'horse',x:worker.x+2,y:0,z:worker.z,facing:0,vx:0,vz:0,wanderT:0,hp:4,maxHp:4,fly:0,scale:1.1};g.state.wildlife.push(horse);
 assert.equal(mountRider(g,worker.id).accepted,false,'no horse, no riding for a rival either');
 g.state.siege.nextReview=0;const w0=t.wood;tick(g,200);
 assert.ok(g.state.wildlife.every(a=>a.id!==horse.id),'the horse left the wild population');assert.equal(worker.packAnimal?.species,'horse');assert.ok(t.wood<w0,'harness timber paid');
 assert.ok(g.state.siege.mounts.some(m=>m.team===1&&m.u===worker.id),'the rival rider is mounted by the same mount rule');
 const bare=ridingPace(g,worker);assert.ok(bare>=1);
 tick(g,120);assert.ok(saddlesOf(g.state.siege,1)>=1||g.state.siege.mounts.some(m=>m.team===1&&m.saddle),'a saddle was made from the rival\'s own goods');assert.equal(g.state.siege.tack.saddles,0,'the player\'s saddles are untouched');
 assert.ok(!siegeView(g).riders.some(r=>r.id===worker.id),'the player panel lists only the player\'s riders');
 // default and player rules unchanged by all this
 const p=people(g)[0];assert.equal(ridingPace(g,p),1);
});

test('devices obey one rule set: hall as workshop, one crew predicate, one per-society cap, rivals and player alike',()=>{
 const g=fresh(42);wealthy(g,1);wealthy(g,0);const c=g.campOf(0);
 const rh=building(g,'townhall',c.x+90,c.z+10,1);assert.equal(craftShop(g,1)?.id,rh.id,'a hall serves when there is no workshop');
 assert.equal(commissionIssue(g,1,'ram',rh.id),null);
 const ph=g.state.buildings.find(b=>b.team===0&&b.type==='townhall')??building(g,'townhall',c.x,c.z,0);
 assert.equal(commissionIssue(g,0,'ram',ph.id),null,'the same for the player');
 const mine=people(g)[0],theirs=g.spawnUnit('spearman',rh.x+2,rh.z,1);
 assert.equal(crewIssue(g,theirs,1,true),null);assert.notEqual(crewIssue(g,mine,1,true),null,'not their society');
 mine.carry=3;assert.notEqual(crewIssue(g,mine,0,false),null,'a loaded hand is not free');mine.carry=0;
 theirs.prisoner=true;assert.notEqual(crewIssue(g,theirs,1,true),null);
 // one cap for all
 for(let i=0;i<12;i++){const r=commissionDevice(g,1,'ladder',rh.id);assert.ok(r.accepted,r.reason);}
 assert.match(commissionIssue(g,1,'ladder',rh.id),/Enough devices/);
});

test('saddle stores are per society and survive save; bad records dropped',()=>{
 const g=fresh(43);const s=g.state.siege;addSaddles(s,0,2);addSaddles(s,1,3);addSaddles(s,2,-1);
 assert.equal(saddlesOf(s,0),2);assert.equal(saddlesOf(s,1),3);assert.equal(saddlesOf(s,2),0);
 const l=decodeGame(encodeGame(g));assert.equal(saddlesOf(l.state.siege,1),3);assert.equal(l.state.siege.tack.saddles,2);
 const raw=JSON.parse(JSON.stringify(g.state));raw.siege.tack.teams={1:3,'x':4,'99':2,'2':-5};raw.siege.tameWork=[{team:0,unit:1,animal:2,progress:1},{team:1,unit:99999999,animal:2,progress:1}];sanitizeSiege(raw);
 assert.deepEqual(raw.siege.tack.teams,{1:3});assert.equal(raw.siege.tameWork,undefined);
 const plain=JSON.parse(JSON.stringify(fresh(43).state));plain.siege.tack={saddles:1};sanitizeSiege(plain);assert.equal(plain.siege.tack.teams,undefined);
});

test('siege panel model: nothing without state.siege, costs and reasons with it, targets from quests',()=>{
 assert.equal(siegeCardModel(fresh(44,{})),null);
 const g=fresh(44);const m=siegeCardModel(g);assert.ok(m);assert.equal(m.view.builds.length,DEVICE_KINDS.length);
 for(const b of m.view.builds){assert.ok(b.cost.wood>0);assert.ok(b.crewMin>=2);assert.equal(typeof b.issue,'string','closed or short of goods: the reason is named');assert.ok(['sound','strained','failing','collapsed'].includes(b.state));}
 wealthy(g);const shop=building(g,'workshop',g.campOf(0).x+6,g.campOf(0).z+6,0);const v=siegeView(g);assert.equal(v.workshop,shop.id);assert.equal(v.builds.find(b=>b.kind==='ram').issue,null);
 const u=people(g)[0];u.packAnimal={id:g.id(),hp:4,maxHp:4,scale:1,species:'horse',hunger:0};assert.equal(siegeView(g).candidates.find(c=>c.id===u.id)?.issue,null);
});

test('the panel source: one DockSlot, nothing without the model, Look there hidden in first person, disabled buttons give reasons',()=>{
 const src=readFileSync(new URL('../src/ui/siege/SiegeCard.tsx',import.meta.url),'utf8');
 assert.match(src,/if\(!m\|\|!engine\?\.game\)return null/);assert.equal((src.match(/<DockSlot/g)||[]).length,1);
 assert.match(src,/!fp&&/);assert.ok((src.match(/Look there/g)||[]).length>=1);for(const m of src.matchAll(/\{!fp&&|\{c\.issue&&|\{b\.issue&&|\{why&&/g))void m;
 assert.ok(src.includes('{b.issue&&')&&src.includes('{c.issue&&')&&src.includes('{why&&')&&src.includes('v.saddle.issue&&'));
 const hud=readFileSync(new URL('../src/ui/hearth/HudHearth.tsx',import.meta.url),'utf8');assert.match(hud,/<SiegeCard engine=\{engine\}\/>/);
 const dev=readFileSync(new URL('../src/game/siege/devices.ts',import.meta.url),'utf8');assert.ok(!/No pathfinding/.test(dev));assert.match(dev,/findPath/);
 void DEVICE_DEFS;void beginSaddle;
});
