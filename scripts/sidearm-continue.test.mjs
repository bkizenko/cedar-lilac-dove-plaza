import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import test from 'node:test';
import {Game} from '../src/game/sim.ts';
import {gunCount,shootAlong} from '../src/game/arms/gunfire.ts';
import {fillQuiver,pistolRounds} from '../src/game/arms/quiver.ts';
import {issueGun} from '../src/game/arms/issueGun.ts';
import {sideGunOf,SIDE_GUNS} from '../src/game/arms/firearms.ts';
import {heldThings,takeHand,takeThing,dropHand} from '../src/game/fighterHands.ts';
import {standDownKeepArms,takeUpArms} from '../src/game/soldierLife.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {serializeStoredSave} from '../src/game/storageCodec.ts';
import {run} from './helpers/age-buildings.mjs';

function snapshot(g){
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(raw);
 return raw;
}
function next(g,u){
 const loaded=decodeGame(snapshot(g)),person=loaded.state.units.find(p=>p.id===u.id);
 assert.ok(person);
 return [loaded,person];
}
function equip(g,u,key){
 takeHand(g,u);
 const i=heldThings(g,u).findIndex(t=>t.key===key);
 assert.ok(i>=0&&takeThing(g,u,i));
}
function fire(g,u,n){
 let shots=0;
 for(let tries=0;shots<n&&tries<n+12;tries++){
  u.cd=0;
  if(shootAlong(g,u,0,1,()=>undefined))shots++;
 }
 assert.equal(shots,n,'real shots into clear ground');
}
function setup(){
 const {request}=newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:6,seed:42}));
 const g=new Game();
 g.reset(42,21,request);g.enterIsland();
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall');
 const u=g.state.units.find(p=>p.team===0&&p.type==='worker'&&!p.maturesAt&&p.id%6===0);
 assert.ok(hall&&u);
 Object.assign(g.state,{units:[u],buildings:[hall],wildlife:[],livestock:[],autoWorkEnabled:false,weather:'clear',
  weatherT:10000,raidT:10000,birthT:10000,visitorTimer:900});
 delete g.state.fullAutonomy;
 for(const t of g.state.tribes)t.thinkT=10000;
 const stock=g.tribe(0);
 Object.assign(stock,{items:{rifle:1,gunpowder:2},spears:0,bows:0,blades:0,food:1200,foodLots:{provisions:1200}});
 if(stock.survival)stock.survival.waterLiters=100;
 const sign=[1,-1].find(s=>g.walkable(hall.x+s*(hall.w/2+1.25),hall.z));
 assert.ok(sign);
 const x=hall.x+sign*(hall.w/2+1.25),z=hall.z;
 Object.assign(u,{x,y:g.height(x,z),z,tx:x,tz:z,homeHall:hall.id,order:'hold'});
 g.rebuildWalk();
 assert.ok(issueGun(g,u));
 assert.equal(u.firearm,'repeater');
 return {g,u,hall,yaw:sign*Math.PI/2};
}
const stockOf=g=>[g.tribe(0).items.rifle,g.tribe(0).items.gunpowder];
const visibleRounds=(g,u)=>{const {mag,spare}=gunCount(g,u);return mag+spare;};

test('a paid sidearm cannot regain a spent shot through Continue or stowing',()=>{
 const issued=setup();
 const {hall,yaw}=issued;
 let {g,u}=issued;
 const kind=sideGunOf(u,6);
 assert.equal(kind,'revolver');
 const capacity=SIDE_GUNS[kind].own;
 equip(g,u,'pistol');
 assert.equal(visibleRounds(g,u),capacity);
 fire(g,u,capacity-1);
 assert.equal(visibleRounds(g,u),1);
 assert.equal(u.arrows,24,'the long gun has its own belt');
 fire(g,u,1);
 assert.equal(visibleRounds(g,u),0);
 const [loaded,person]=next(g,u);
 console.log('sidearm Continue',JSON.stringify({actor:u.id,before:visibleRounds(g,u),after:visibleRounds(loaded,person),stock:stockOf(loaded)}));
 assert.equal(visibleRounds(loaded,person),0);
 g=loaded;u=person;
 u.cd=0;
 assert.equal(shootAlong(g,u,0,1,()=>undefined),false,'the empty sidearm cannot fire');
 assert.deepEqual(stockOf(g),[0,0]);
 equip(g,u,'arm');dropHand(g,u);

 const raw=snapshot(g);
 if(process.env.HW_SIDEARM_FIXTURE)writeFileSync(process.env.HW_SIDEARM_FIXTURE,JSON.stringify({
  payload:serializeStoredSave(raw),actor:u.id,hall:hall.id,yaw,pitch:0,time:g.state.time,
 }));
 const broken=JSON.parse(JSON.stringify(raw));broken.state.units[0].sidearmRounds=-1;
 assert.throws(()=>validateGameSnapshotForWrite(broken),/invalid shield or quiver/);

 [g,u]=next(g,u);
 equip(g,u,'pistol');
 assert.equal(visibleRounds(g,u),0);
 equip(g,u,'arm');dropHand(g,u);
 assert.equal(standDownKeepArms(g,[u],true),1);
 [g,u]=next(g,u);
 assert.ok(takeUpArms(u));
 assert.equal(pistolRounds(u,kind),0,'a reserve keeps its used belt');

 // With an old snapshot the absent field still means the old ready belt.
 const [legacy,legacyUser]=next(g,u);
 delete legacyUser.sidearmRounds;
 assert.equal(pistolRounds(next(legacy,legacyUser)[1],kind),capacity);
 assert.equal(fillQuiver(g,u),0);
 assert.equal(pistolRounds(u,kind),0);

 equip(g,u,'arm');
 fire(g,u,36);
 dropHand(g,u);
 g.tribe(0).items.gunpowder=1;
 assert.equal(fillQuiver(g,u),12);
 assert.equal(pistolRounds(u,kind),capacity,'existing paid refill restores the belt');
 equip(g,u,'pistol');fire(g,u,1);
 assert.equal(visibleRounds(g,u),capacity-1);
 dropHand(g,u);

 const returns=[];
 g.observeDefenseKit=(action,actor,cache)=>action==='return'&&actor.id===u.id?()=>returns.push(cache.id):undefined;
 g.standDown();
 run(g,100,()=>returns.length===1);
 assert.deepEqual(returns,[hall.id]);
 assert.equal(u.type,'worker');
 assert.equal(u.sidearmRounds,undefined);
 assert.deepEqual(stockOf(g),[1,0]);
 snapshot(g);
 console.log('sidearm return',JSON.stringify({actor:u.id,hall:returns[0],stock:stockOf(g)}));
});
