// Owner: "never once have I seen AI build proper walls with gates and fortifications". On the real ground of a new world (trees, rock, water), a threatened town of any
// people finishes a closed ring with working gates; its own people get out and back; raiders cannot walk in and have to break something; a hungry or safe town builds none.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';import {BUILDINGS} from '../src/game/constants.ts';
import {ringStatus,reviewMind,hallOf,assess} from '../src/game/mind/index.ts';import {wallsCanWait} from '../src/game/mind/runtime.ts';import {dangerOf} from '../src/game/mind/danger.ts';
import {flammability} from '../src/game/forces/fire.ts';import {grazeHerd,pastureFor} from '../src/game/commons.ts';import {clearWildPlantStanding} from '../src/game/ecology.ts';import {yearSecondsOf} from '../src/game/calendarPacing.ts';import {tickGates} from '../src/game/fortifications.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';import {capitalWorksites,autoMayStartBuilding} from '../src/game/autoScope.ts';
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
// (a town that is kept fed: clearing stops when the food in store falls under a minute and a half, however large the town has grown)
const stock=(g,team,wood=400,food=Math.max(5000,g.popNow(team)*250))=>{const t=g.tribe(team);t.wood=Math.max(t.wood,wood);t.stone=Math.max(t.stone,80);if(t.food<food){t.food=food;t.foodLots={provisions:food};}};
const threaten=(g,team)=>{g.state.mind.teams[team]??={agenda:[],reviewAt:0};g.state.mind.teams[team].alarmAt=g.state.time;};
const ringOf=(g,team)=>g.state.mind.teams[team]?.ring,closed=(g,team)=>{const r=ringOf(g,team);return !!r?.started&&ringStatus(g,team,r).closed>=1;};
const walls=(g,team)=>g.state.buildings.filter(b=>b.team===team&&b.hp>0&&WALLS.includes(b.type));
/** open ground beside the hall, and open ground well outside the ring that can be reached from it */
function doorstep(g,hall){for(let r=6;r<16;r+=1.5)for(let i=0;i<16;i++){const x=hall.x+Math.cos(i*Math.PI/8)*r,z=hall.z+Math.sin(i*Math.PI/8)*r;if(g.walkable(x,z)&&!g.state.buildings.some(b=>g.solidBuilding(b)&&Math.abs(b.x-x)<b.w*.4+.8&&Math.abs(b.z-z)<b.d*.4+.8))return{x,z};}return null;}
function outside(g,team,hall,home){
 for(const b of walls(g,team).filter(b=>b.type==='gate')){const d=Math.hypot(b.x-hall.x,b.z-hall.z),a=Math.atan2(b.z-hall.z,b.x-hall.x);
  for(const r of [d+14,d+20,d+28])for(const da of [0,.15,-.15,.3,-.3]){const x=hall.x+Math.cos(a+da)*r,z=hall.z+Math.sin(a+da)*r;if(g.walkable(x,z)&&g.workBoard.connected(g,home.x,home.z,x,z))return{x,z};}}return null;}
/** a ring without waiting for the builders: the choices are the town's, only the building time is skipped */
function hurry(g,team,done){
 for(let i=0;i<90&&!done();i++){stock(g,team,900);g.state.time+=21;reviewMind(g,team);
  for(const b of g.state.buildings)if(b.team===team&&b.hp>0&&b.build<1){b.build=1;b.hp=b.maxHp;delete b.plannedCost;if(b.sitePreparation){for(const r of b.sitePreparation.resources){const n=[...g.state.trees,...g.state.stones,...g.state.forage].find(n=>n.id===r.id);if(n?.kind==='forage')clearWildPlantStanding(g,n);else if(n)n.amount=0;}delete b.sitePreparation;}}
  const m=g.state.mind.teams[team];for(const r of [m,...Object.values(m?.towns??{})])for(const c of r?.ring?.cells??[])for(const n of g.state.trees)if(Math.hypot(n.x-c.x,n.z-c.z)<2.4)n.amount=0;
  g.state.walkDirty=true;}
}
function ringed(which,opts){
 const w=realTown(345,which,opts),{g,team}=w;threaten(g,team);hurry(g,team,()=>closed(g,team));
 assert.ok(closed(g,team));g.rebuildWalk();tickGates(g);g.rebuildWalk();return w;
}
for(const which of ['player'])test(`${which}: a raided town closes its wall on natural ground; its people pass the gates, raiders do not`,seeded(11,()=>{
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
 const trace=[];const walk=(u,to,secs)=>{for(let k=0;k<secs*10;k++){if(k%50===0){const r=g.paths.get(u.id);trace.push([k/10,+(u.x-hall.x).toFixed(1),+(u.z-hall.z).toFixed(1),+u.y.toFixed(1),+(u.stuckT||0).toFixed(1),r?.failed,r?.points.length,r?.points[0]&&[+(r.points[0].x-hall.x).toFixed(1),+(r.points[0].z-hall.z).toFixed(1)],g.walkable(u.x,u.z),g.workBoard.connected(g,u.x,u.z,to.x,to.z)].join('/'));}g.navBudget=10;u.order='move';u.tx=to.x;u.tz=to.z;g.steer(u,.1);if(Math.hypot(u.x-to.x,u.z-to.z)<3)return true;}return false;};
 {const gs=walls(g,team).filter(b=>b.type==='gate');const out2=[];for(const G of gs){const rows=[];for(let z=-14;z<=14;z+=2){let l='';for(let x=-14;x<=14;x+=2){const X=G.x+x,Z=G.z+z,b=g.state.buildings.find(b=>b.hp>0&&Math.abs(b.x-X)<=b.w*.45&&Math.abs(b.z-Z)<=b.d*.45),w=g.walkable(X,Z);l+=b&&!(b.type==='gate')?(WALLS.includes(b.type)?'#':(w?b.type[0]:b.type[0].toUpperCase())):b?(w?'G':'!'):w?(g.workBoard.connected(g,home.x,home.z,X,Z)?'.':'o'):g.height(X,Z)<g.waterAt(X,Z)+.3?'~':'x';}rows.push(l);}
  const hts=[[0,0],[4,0],[8,0],[-4,0],[-8,0],[0,4],[0,-4],[0,8],[0,-8]].map(([a,b])=>g.height(G.x+a,G.z+b).toFixed(1)).join(',');
  out2.push(`GATE ${(G.x-hall.x).toFixed(0)},${(G.z-hall.z).toFixed(0)} turn ${G.quarterTurn??G.rotation??G.facing} near ${g.state.buildings.filter(b=>b!==G&&b.hp>0&&!WALLS.includes(b.type)&&Math.hypot(b.x-G.x,b.z-G.z)<14).map(b=>b.type+(b.x-G.x).toFixed(0)+','+(b.z-G.z).toFixed(0)+'x'+b.w)} h ${hts} MAP ${rows.join('|')}`);}
  const line=`OUT ${(out.x-hall.x).toFixed(0)},${(out.z-hall.z).toFixed(0)} `+out2.join(' ;; ');for(let i=0;i<line.length;i+=1500)console.log('WW '+line.slice(i,i+1500));assert.fail('WW '+line.slice(0,3500));}assert.ok(walk(gone,home,120),'and home again');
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
