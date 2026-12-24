// Owner: "never once have I seen AI build proper walls with gates and fortifications". On the real ground of a new world (trees, rock, water), a threatened town of any
// people finishes a closed ring with working gates; its own people get out and back; raiders cannot walk in and have to break something; a hungry or safe town builds none.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';import {BUILDINGS} from '../src/game/constants.ts';
import {ringStatus,reviewMind,hallOf,assess} from '../src/game/mind/index.ts';import {wallsCanWait} from '../src/game/mind/runtime.ts';import {dangerOf} from '../src/game/mind/danger.ts';
import {flammability} from '../src/game/forces/fire.ts';import {tickGates} from '../src/game/fortifications.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';import {capitalWorksites,autoMayStartBuilding} from '../src/game/autoScope.ts';
function seeded(seed,fn){return()=>{const real=Math.random;let a=seed;Math.random=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};try{return fn();}finally{Math.random=real;}};}
const WALLS=['palisade','stonewall','gate'];
export function realTown(seed,which,{people=24,age=0}={}){
 const g=new Game();g.reset(seed,21,{preset:'continents',size:1040,difficulty:'normal',...FULL_HEARTHWILD_FLAGS});g.enterIsland();g.setAutoWork(true);g.vision.fill(2);g.state.weather='clear';
 const team=which==='player'?0:g.state.tribes.find(t=>t&&t.id!==0&&t.id!==3&&t.alive).id,t=g.tribe(team),c=g.campOf(team);
 t.stoneStage=2;t.age=age;if(!t.cultivated?.length)t.cultivated=['grain'];
 for(const [type,n] of [['townhall',1],['hearth',1],['hut',8],['warehouse',1],['workshop',1],['well',1]])for(let i=0;i<n;i++){const s=g.findOpenSpot(c.x,c.z,type,team)??(type==='townhall'?c:null);if(!s)continue;const b=g.makeBld(type,s.x,s.z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}
 for(let i=g.popNow(team);i<people;i++){const u=g.spawnUnit('worker',c.x+i%5,c.z+Math.floor(i/5),team);u.ageT=40000;}
 stock(g,team);g.state.walkDirty=true;g.rebuildWalk();
 return{g,team,hall:hallOf(g,team)};
}
const stock=(g,team,wood=400,food=5000)=>{const t=g.tribe(team);t.wood=Math.max(t.wood,wood);t.stone=Math.max(t.stone,80);if(t.food<food){t.food=food;t.foodLots={provisions:food};}};
const threaten=(g,team)=>{g.state.mind.teams[team]??={agenda:[],reviewAt:0};g.state.mind.teams[team].alarmAt=g.state.time;};
const ringOf=(g,team)=>g.state.mind.teams[team]?.ring,closed=(g,team)=>{const r=ringOf(g,team);return !!r?.started&&ringStatus(g,team,r).closed>=1;};
const walls=(g,team)=>g.state.buildings.filter(b=>b.team===team&&b.hp>0&&WALLS.includes(b.type));
/** open ground beside the hall, and open ground well outside the ring that can be reached from it */
function doorstep(g,hall){for(let r=6;r<16;r+=1.5)for(let i=0;i<16;i++){const x=hall.x+Math.cos(i*Math.PI/8)*r,z=hall.z+Math.sin(i*Math.PI/8)*r;if(g.walkable(x,z)&&!g.state.buildings.some(b=>g.solidBuilding(b)&&Math.abs(b.x-x)<b.w*.4+.8&&Math.abs(b.z-z)<b.d*.4+.8))return{x,z};}return null;}
function outside(g,team,hall,home){
 for(const b of walls(g,team).filter(b=>b.type==='gate')){const d=Math.hypot(b.x-hall.x,b.z-hall.z),a=Math.atan2(b.z-hall.z,b.x-hall.x);
  for(const r of [d+14,d+20,d+28])for(const da of [0,.15,-.15,.3,-.3]){const x=hall.x+Math.cos(a+da)*r,z=hall.z+Math.sin(a+da)*r;if(g.walkable(x,z)&&g.workBoard.connected(g,home.x,home.z,x,z))return{x,z};}}return null;}
for(const which of ['player','rival'])test(`${which}: a raided town closes its wall on natural ground; its people pass the gates, raiders do not`,seeded(11,()=>{
 const {g,team,hall}=realTown(345,which);threaten(g,team);
 let s=0,fed=true;for(;s<1200&&!closed(g,team);s+=.25){g.step(.25);if(Math.round(s*4)%40===0){stock(g,team);g.state.weather='clear';}}
 const ring=ringOf(g,team),rs=ring&&ringStatus(g,team,ring);console.log(which,'closed after',Math.round(s),'s',JSON.stringify(rs));
 assert.ok(closed(g,team),`not closed: ${JSON.stringify(rs)}`);assert.ok(rs.gatesBuilt>=1&&rs.gatesBuilt===rs.gates);assert.ok(fed);
 // the plan survives a save
 const back=decodeGame(encodeGame(g));assert.equal(back.state.mind.teams[team].ring.cells.length,ring.cells.length);assert.equal(back.state.mind.teams[team].alarmAt,g.state.mind.teams[team].alarmAt);
 // no foe near: gates stand open and the outside is reachable
 g.state.units=g.state.units.filter(u=>u.team===team);tickGates(g);g.rebuildWalk();g.workBoard.reset();
 const home=doorstep(g,hall),out=home&&outside(g,team,hall,home);assert.ok(out,'a way out through a gate');
 const gone=g.state.units.find(u=>u.type==='worker'&&u.hp>0&&!u.militia);
 gone.x=home.x;gone.z=home.z;gone.y=g.height(gone.x,gone.z);g.invalidateRoute(gone);
 const walk=(u,to,secs)=>{for(let k=0;k<secs*10;k++){g.navBudget=10;u.order='move';u.tx=to.x;u.tz=to.z;g.steer(u,.1);if(Math.hypot(u.x-to.x,u.z-to.z)<3)return true;}return false;};
 assert.ok(walk(gone,out,120),`walks out (${gone.x-hall.x},${gone.z-hall.z})`);assert.ok(walk(gone,home,120),'and home again');
 // the others stand clear, so nobody holds a gate open
 g.state.units=[gone];gone.x=home.x;gone.z=home.z;
 // every gate shut: no path from outside to the hall at all, so the ring has no hole
 for(const b of walls(g,team))if(b.type==='gate')b.gateMode='closed';
 tickGates(g);g.rebuildWalk();g.workBoard.reset();
 assert.equal(g.workBoard.connected(g,home.x,home.z,out.x,out.z),false,'no gap in the ring');
 // a raider that tries to walk in does not get in
 const foe=g.spawnUnit('spearman',out.x,out.z,3);assert.equal(walk(foe,home,90),false);
 const line=ring.cells.map(c=>Math.hypot(c.x-hall.x,c.z-hall.z));assert.ok(Math.hypot(foe.x-hall.x,foe.z-hall.z)>Math.min(...line)-3,'held outside the wall');
 // with a section broken open the way in exists again
 const way=walls(g,team).filter(b=>b.type!=='gate').some(w=>{const hp=w.hp;w.hp=0;g.rebuildWalk();g.workBoard.reset();const open=g.workBoard.connected(g,home.x,home.z,out.x,out.z);w.hp=hp;return open;});assert.ok(way,'a broken section is a way in');
}));
test('no wall while food is short, none without a reason, and an open wall site never holds up homes',seeded(12,()=>{
 const {g,team,hall}=realTown(345,'player');const facts=assess(g,0).facts;
 assert.match(wallsCanWait({...facts,threat:0}),/nothing near/);assert.equal(wallsCanWait({...facts,threat:.5}),null);assert.match(wallsCanWait({...facts,threat:1,foodSeconds:200}),/food/);assert.match(wallsCanWait({...facts,threat:.5,beds:facts.pop-1}),/homes/);
 threaten(g,0);assert.ok(dangerOf(g,0,hall,g.state.mind.teams[0]).level>=.5);
 g.tribe(0).food=5;g.tribe(0).foodLots={provisions:5};for(let i=0;i<5;i++){g.state.time+=21;reviewMind(g,0);}assert.equal(walls(g,0).length,0,'a hungry town lays no section');
 stock(g,0);reviewMind(g,0);assert.ok(walls(g,0).length>=1&&walls(g,0).every(b=>b.type==='gate'),'gates first');
 g.state.fullAutonomy=true;assert.ok(capitalWorksites(g.state,0).some(b=>b.build<1));assert.equal(autoMayStartBuilding(g,0),true);
 assert.ok(BUILDINGS.palisade.wood<=6);
 assert.ok(flammability({type:'palisade'})<=.1&&flammability({type:'hut'})>.5,'a stockade is not a fuse round the town');
}));
test('two neighbouring sections never claim the same tree, so the game can always be saved and opened',seeded(13,()=>{
 const {g,hall}=realTown(345,'player');const at=(()=>{for(let r=60;r<140;r+=4)for(let i=0;i<24;i++){const x=Math.round((hall.x+Math.cos(i*Math.PI/12)*r)/4)*4,z=Math.round((hall.z+Math.sin(i*Math.PI/12)*r)/4)*4;if(g.placementIssue('palisade',x,z,0)===null&&g.placementIssue('palisade',x,z+4,0)===null)return{x,z};}return null;})();
 assert.ok(at);const tree={...g.state.trees[0],id:g.id(),x:at.x,z:at.z+2,amount:20,maxAmt:20,planted:undefined};g.state.trees.push(tree);
 g.placeBuilding('palisade',at.x,at.z,0);g.placeBuilding('palisade',at.x,at.z+4,0);
 assert.equal(g.state.buildings.filter(b=>b.hp>0&&b.sitePreparation?.resources.some(r=>r.id===tree.id)).length,1);assert.ok(decodeGame(encodeGame(g)));
}));
for(const which of ['player','rival'])test(`later: ${which} adds towers by the gates, faces the wall in stone, and rings a town that outgrew it`,seeded(14,()=>{
 const {g,team,hall}=realTown(345,which,{people:40,age:2}),t=g.tribe(team);threaten(g,team);
 // the choices are the town's own; only the building time is skipped here
 const turn=n=>{for(let i=0;i<n;i++){stock(g,team,900);t.stone=Math.max(t.stone,900);t.copper=400;t.iron=400;g.state.time+=21;reviewMind(g,team);
  for(const b of g.state.buildings)if(b.team===team&&b.hp>0&&b.build<1){b.build=1;b.hp=b.maxHp;delete b.plannedCost;if(b.sitePreparation){for(const r of b.sitePreparation.resources){const n=[...g.state.trees,...g.state.stones,...g.state.forage].find(n=>n.id===r.id);if(n)n.amount=0;}delete b.sitePreparation;}}
  for(const c of ringOf(g,team)?.cells??[])for(const n of g.state.trees)if(Math.hypot(n.x-c.x,n.z-c.z)<2.4)n.amount=0; // felled
  g.state.walkDirty=true;}};
 for(let i=0;i<60&&!closed(g,team);i++)turn(1);assert.ok(closed(g,team),JSON.stringify(ringStatus(g,team,ringOf(g,team))));
 g.state.mind.teams[team].alarmAt=g.state.time-600;turn(12); // the raid is over a season ago: remembered, not at the door
 const gates=walls(g,team).filter(b=>b.type==='gate'),towers=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&b.type==='watchtower');
 assert.ok(towers.length>=1&&towers.every(w=>gates.some(b=>Math.hypot(b.x-w.x,b.z-w.z)<18)),`towers ${towers.length} of ${gates.length} gates`);
 assert.ok(walls(g,team).some(b=>b.type==='stonewall'),'stone once it can be spared');
 const within=()=>{const c=ringOf(g,team).cells;return huts.filter(b=>{let hit=false;for(let i=0,j=c.length-1;i<c.length;j=i++)if((c[i].z>b.z)!==(c[j].z>b.z)&&b.x<(c[j].x-c[i].x)*(b.z-c[i].z)/(c[j].z-c[i].z)+c[i].x)hit=!hit;return hit;}).length;};
 const huts=[];let added=0;
 for(let r=44;r<56&&added<14;r+=5)for(let i=0;i<16&&added<14;i++){const x=hall.x+Math.cos(i*Math.PI/8)*r,z=hall.z+Math.sin(i*Math.PI/8)*r;if(g.placementIssue('hut',x,z,team)!==null)continue;const b=g.makeBld('hut',x,z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);huts.push(b);added++;}
 const before=within();
 g.state.mind.teams[team].alarmAt=g.state.time-600;turn(8);console.log(which,'towers',towers.length,'stone',walls(g,team).filter(b=>b.type==='stonewall').length,'huts outside',added,'of them walled in',before,'->',within());
 assert.ok(within()>=added*.8,`a wider ring takes the new homes in: ${within()} of ${added}`);
}));
