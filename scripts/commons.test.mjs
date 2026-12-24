import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {validRivalCompetence} from '../src/game/rivalCompetence.ts';
import {RIVAL_HERD_RULES,tickRivalHerding,rivalHerdRoom,rivalHerdOf,rivalHerdHead} from '../src/game/rivalHerding.ts';
import {supplyAccounting} from '../src/game/simulationEvents.ts';
import {COMMONS,grassAt,grassFood,eatGrass,grazeHerd,pastureFor} from '../src/game/commons.ts';
import {societyRelation} from '../src/game/societyRelations.ts';
import {CARCASS_MEAT} from '../src/game/hunting.ts';

const P=(economy,growth=.5,military=.5,expansion=.5,diplomacy=.5)=>({economy,growth,military,expansion,diplomacy});
function seeded(seed){let n=(seed*2654435761)>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
function newGame(seed=777){seeded(seed);const g=new Game();g.reset(seed,14,{size:1040,layout:'pangaea'});g.enterAsBand();return g;}
function founded(g,team){const home=g.campOf(team);for(const [type,dx,dz] of [['townhall',0,0],['hut',12,10],['hut',-12,10]]){const b=g.makeBld(type,home.x+dx,home.z+dz,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}g.rebuildWalk?.();return g;}
const setProfiles=(g,a,b)=>{g.state.rivalCompetence.profiles['1']=a;g.state.rivalCompetence.profiles['2']=b;};
const legacy=g=>{delete g.state.rivalCompetence;return g;};
/** Put n wild animals of a species on connected ground near the rival's hall, and make sure the rival has hands. */
function stage(g,team,species='goat',n=6){
 const hall=g.campOf(team);g.state.wildlife=g.state.wildlife.filter(a=>!['goat','sheep'].includes(a.species));
 const proto=g.state.wildlife[0]||{};let placed=0;
 for(let i=0;i<64&&placed<n;i++){const r=14+i*1.3,a=i*2.4,x=hall.x+Math.cos(a)*r,z=hall.z+Math.sin(a)*r;if(!g.walkable(x,z))continue;
  g.state.wildlife.push({...proto,id:g.id(),species,x,y:g.height(x,z),z,facing:0,vx:0,vz:0,wanderT:0,hp:30,maxHp:30,fly:0,scale:1,grazing:{x,z}});placed++;}
 while(g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker').length<5)g.spawnUnit('worker',hall.x,hall.z,team);
 return placed;
}
const run=(g,team,seconds,step=5)=>{const t0=g.state.time;for(let s=0;s<=seconds;s+=step){g.state.time=t0+s;tickRivalHerding(g,team);}};
/** Hunger opens the herd record (a well-fed rival does not start one); then the larder is set to `food`. */
const open=(g,team,food)=>{const t=g.tribe(team);t.food=20;t.foodLots=undefined;tickRivalHerding(g,team);t.food=food;t.foodLots=undefined;return rivalHerdOf(g,team);};
const wildGoats=g=>g.state.wildlife.filter(a=>a.species==='goat'&&a.hp>0).length;

const day=g=>{for(let i=0;i<48&&g.isNight();i++)g.state.time+=5;assert.equal(g.isNight(),false);};
/** Walk the herders there and let the animals eat for so many seconds. */
const graze=(g,team,head,seconds)=>{let met=0,n=0;for(let s=0;s<seconds;s+=5){day(g);grazeHerd(g,team,head,5);for(const u of g.state.units)if(u.team===team&&u.herdWork){u.x=u.herdWork.x;u.z=u.herdWork.z;}met+=grazeHerd(g,team,head,5);n++;}return met/n;};

test('grass is finite: what is eaten is gone, for everyone, and grows back',()=>{
 const g=founded(newGame(),1);stage(g,1);const p=pastureFor(g,1);assert.ok(p);const had=grassFood(g,p.x,p.z);assert.ok(had>50,String(had));
 assert.ok(Math.abs(eatGrass(g,p.x,p.z,had/2)-had/2)<1e-6);assert.ok(Math.abs(grassAt(g,p.x,p.z)-.5)<1e-6);
 g.state.time+=1000;const later=grassAt(g,p.x,p.z);assert.ok(later>.5&&later<1,String(later));
 assert.ok(eatGrass(g,p.x,p.z,1e6)<had);assert.ok(grassAt(g,p.x,p.z)<1e-6);
});
test('ground eaten to the root heals more slowly than ground cropped in time',()=>{
 const g=founded(newGame(),1);const p=pastureFor(g,1),full=grassFood(g,p.x,p.z);eatGrass(g,p.x,p.z,full*.7);const a=grassAt(g,p.x,p.z);g.state.time+=600;const good=grassAt(g,p.x,p.z)-a;
 eatGrass(g,p.x,p.z,1e6);const b=grassAt(g,p.x,p.z);g.state.time+=600;const bad=grassAt(g,p.x,p.z)-b;assert.ok(bad<good*.5,`${bad} ${good}`);
});
test('a herder is a real person who leads the animals out, and moves on when the ground is worn',()=>{
 const g=founded(newGame(),1);stage(g,1);const met=graze(g,1,15,60),h=g.state.units.filter(u=>u.team===1&&u.herdWork);assert.equal(h.length,1);assert.ok(met>.9,String(met));
 const was={...h[0].herdWork};eatGrass(g,was.x,was.z,1e6);graze(g,1,15,10);const now=g.state.units.find(u=>u.herdWork)?.herdWork;assert.ok(now&&(now.x!==was.x||now.z!==was.z));
 assert.ok(graze(g,1,45,20)>.5);assert.equal(g.state.units.filter(u=>u.herdWork).length,3);
});
test('grazing on another people\'s grass is resented',()=>{
 const g=founded(newGame(),1);founded(g,2);stage(g,1);const there=g.campOf(2);const u=g.state.units.find(u=>u.team===1&&u.type==='worker'&&u.hp>0);
 day(g);u.herdWork={x:there.x+20,z:there.z+20};u.x=u.herdWork.x;u.z=u.herdWork.z;const before=societyRelation(g,2,1).grievance;grazeHerd(g,1,5,5);assert.ok(societyRelation(g,2,1).grievance>before);
});
test('eaten ground and herders come back from a save',()=>{
 const g=founded(newGame(),1);stage(g,1);graze(g,1,15,40);const save=decodeGame(encodeGame(g));const s=save.state??save;assert.deepEqual(s.commons,g.state.commons);assert.ok(s.units.some(u=>u.herdWork));
});
