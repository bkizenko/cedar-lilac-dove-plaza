import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import test from 'node:test';
import {Game} from '../src/game/sim.ts';
import {issueGun} from '../src/game/arms/issueGun.ts';
import {gunCount,shootAlong} from '../src/game/arms/gunfire.ts';
import {fillQuiver,loadBelt} from '../src/game/arms/quiver.ts';
import {swapArm,takeFromRack} from '../src/game/arms/spoils.ts';
import {standDownKeepArms,takeUpArms} from '../src/game/soldierLife.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {serializeStoredSave} from '../src/game/storageCodec.ts';
import {run} from './helpers/age-buildings.mjs';

const rounds=(g,u)=>{const {mag,spare}=gunCount(g,u);return mag+spare;};
function snapshot(g){
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(raw);
 return raw;
}
function resume(g,u){
 const loaded=decodeGame(snapshot(g));
 const person=loaded.state.units.find(p=>p.id===u.id);
 assert.ok(person);
 return [loaded,person];
}
function shots(g,u,n){
 for(let hits=0,tries=0;hits<n;tries++){
  assert.ok(tries<n+12,'successful muzzle flashes');
  // A clear shot into an empty field. Skip waiting out the reload when sampling the belt.
  u.cd=0;
  if(shootAlong(g,u,0,1,()=>undefined))hits++;
 }
}

test('paid repeater keeps its exact belt through Continue, resupply, weapon swap and return',()=>{
 const {request}=newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:6,seed:42}));
 let g=new Game();
 g.reset(42,21,request);g.enterIsland();
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall');
 let u=g.state.units.find(p=>p.team===0&&p.type==='worker'&&!p.maturesAt&&p.id%6===0);
 assert.ok(hall&&u);
 Object.assign(g.state,{units:[u],buildings:[hall],wildlife:[],livestock:[],autoWorkEnabled:false,weather:'clear',
  weatherT:10000,raidT:10000,birthT:10000,visitorTimer:900});
 delete g.state.fullAutonomy;
 for(const t of g.state.tribes)t.thinkT=10000;
 const stock=g.tribe(0);
 Object.assign(stock,{items:{rifle:1,gunpowder:2},spears:1,bows:0,blades:0,food:1200,foodLots:{provisions:1200}});
 if(stock.survival)stock.survival.waterLiters=100;
 const sign=[1,-1].find(s=>g.walkable(hall.x+s*(hall.w/2+1.25),hall.z));
 assert.ok(sign);
 const x=hall.x+sign*(hall.w/2+1.25),z=hall.z,yaw=sign*Math.PI/2;
 Object.assign(u,{x,y:g.height(x,z),z,tx:x,tz:z,homeHall:hall.id,order:'hold'});
 g.rebuildWalk();

 assert.ok(issueGun(g,u));assert.equal(u.firearm,'repeater');
 assert.equal(rounds(g,u),72);
 shots(g,u,1);
 assert.equal(rounds(g,u),71);assert.equal(u.arrows,24);
 const [first,firstUser]=resume(g,u);
 console.log('one shot',JSON.stringify({actor:u.id,before:rounds(g,u),continued:rounds(first,firstUser)}));
 assert.equal(rounds(first,firstUser),71,'Continue must not refund one shot');
 shots(first,firstUser,1);
 const raw=snapshot(first);
 if(process.env.HW_REPEATER_FIXTURE)writeFileSync(process.env.HW_REPEATER_FIXTURE,JSON.stringify({
  payload:serializeStoredSave(raw),actor:u.id,hall:hall.id,yaw,pitch:0,time:first.state.time,
 }));
 [g,u]=resume(first,firstUser);
 assert.equal(rounds(g,u),70,'Continue must not refund two shots');

 const malformed=snapshot(g);
 malformed.state.units[0].gunLoadSpent=3;
 assert.throws(()=>validateGameSnapshotForWrite(malformed),/invalid shield or quiver/);
 const [legacy,legacyUser]=resume(g,u);
 delete legacyUser.gunLoadSpent;
 assert.equal(rounds(...resume(legacy,legacyUser)),72,'older saves still use their recorded whole loads');
 const [nearlyEmpty,emptyUser]=resume(g,u);
 loadBelt(emptyUser,1);shots(nearlyEmpty,emptyUser,2);
 const [last,lastUser]=resume(nearlyEmpty,emptyUser);
 assert.equal(rounds(last,lastUser),1);
 shots(last,lastUser,1);
 assert.equal(rounds(last,lastUser),0);
 assert.equal(lastUser.arrows,0);

 // The person's own reserve and a rifle briefly packed behind a spear keep the same spent rounds.
 assert.equal(standDownKeepArms(g,[u],true),1);
 [g,u]=resume(g,u);
 assert.ok(takeUpArms(u));assert.equal(rounds(g,u),70);
 assert.ok(takeFromRack(g,u,hall.type));assert.equal(u.type,'spearman');
 [g,u]=resume(g,u);
 assert.ok(swapArm(g,u,0));assert.equal(rounds(g,u),70);

 // Paid replenishment adds whole loads without refunding the spent portion.
 shots(g,u,34);assert.equal(rounds(g,u),36);
 shots(g,u,1);assert.equal(rounds(g,u),35);
 g.tribe(0).items.gunpowder=1;
 assert.equal(fillQuiver(g,u),12);assert.equal(rounds(g,u),71);
 const returns=[];
 g.observeDefenseKit=(action,actor,cache)=>action==='return'&&actor.id===u.id?()=>returns.push(cache.id):undefined;
 g.standDown();
 run(g,100,()=>returns.length===1);
 assert.deepEqual(returns,[hall.id]);
 assert.deepEqual([g.tribe(0).items.rifle,g.tribe(0).items.gunpowder,g.tribe(0).spears],[1,0,1]);
 assert.equal(u.type,'worker');
 assert.equal(u.gunLoadSpent,undefined);
 snapshot(g);
 console.log('repeater return',JSON.stringify({hall:hall.id,rifle:g.tribe(0).items.rifle,powder:g.tribe(0).items.gunpowder}));
});
