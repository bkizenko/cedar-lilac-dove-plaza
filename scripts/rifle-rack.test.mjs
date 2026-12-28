import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import test from 'node:test';
import {Game} from '../src/game/sim.ts';
import {armFromStock} from '../src/game/armingCall.ts';
import {armOnRack} from '../src/game/arms/spoils.ts';
import {arrowsOf} from '../src/game/arms/quiver.ts';
import {reachedSupplyDrop} from '../src/game/campAnchor.ts';
import {doDeed,lookedAt} from '../src/game/walkTarget.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {serializeStoredSave} from '../src/game/storageCodec.ts';
import {run} from './helpers/age-buildings.mjs';

function setup(){
 const g=new Game();
 const {request}=newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:6,seed:42}));
 g.reset(42,21,request);g.enterIsland();
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall');
 const [actor,other]=g.state.units.filter(u=>u.team===0&&u.type==='worker'&&!u.maturesAt);
 assert.ok(hall&&actor&&other);
 g.state.units=[actor,other];
 g.state.buildings=[hall];
 g.state.wildlife=[];
 g.state.livestock=[];
 Object.assign(g.state,{autoWorkEnabled:false,weather:'clear',weatherT:10000,raidT:10000,birthT:10000,visitorTimer:900});
 delete g.state.fullAutonomy;
 for(const tribe of g.state.tribes)tribe.thinkT=10000;
 const stock=g.tribe(0);
 Object.assign(stock,{items:{},spears:1,bows:0,blades:0,food:1200,foodLots:{provisions:1200}});
 if(stock.survival)stock.survival.waterLiters=100;
 g.rebuildWalk();
 assert.ok(armFromStock(g,actor));
 assert.equal(actor.type,'spearman');
 assert.equal(stock.spears,0);
 const moveToRack=u=>{
  for(const sign of [1,-1]){
   const x=hall.x+sign*(hall.w/2+1.25),z=hall.z;
   if(!g.walkable(x,z))continue;
   Object.assign(u,{x,y:g.height(x,z),z,tx:x,tz:z,homeHall:hall.id,order:'hold'});
   g.invalidateRoute(u);
   return {yaw:sign*Math.PI/2,pitch:0};
  }
  assert.fail('the generated hall has a walkable side');
 };
 const away={x:other.x,z:other.z,y:other.y};
 const look=moveToRack(actor);
 return {g,hall,actor,other,stock,look,away,moveToRack};
}

function sight(g,u,{yaw,pitch}){
 return lookedAt(g,u,{x:u.x,y:u.y+1.6,z:u.z},yaw,pitch);
}

test('the explicit rack pays only for the loads it hands out and preserves the packed spear through Continue',()=>{
 const {g,hall,actor,other,stock,look,away,moveToRack}=setup();
 Object.assign(stock.items,{rifle:2,gunpowder:1.75});
 const preview=sight(g,actor,look);
 assert.equal(preview?.deed,'rack',JSON.stringify(preview));
 assert.equal(preview.id,hall.id);
 assert.equal(preview.word,'Take a rifle · 12 loads');
 assert.equal(stock.items.gunpowder,1.75,'looking at a rack does not spend powder');
 const rawBefore=encodeGame(g);validateGameSnapshotForWrite(rawBefore);
 if(process.env.HW_RIFLE_RACK_FIXTURE)writeFileSync(process.env.HW_RIFLE_RACK_FIXTURE,JSON.stringify({
  payload:serializeStoredSave(rawBefore),actor:actor.id,hall:hall.id,yaw:look.yaw,pitch:look.pitch,time:g.state.time,
 }));
 assert.ok(doDeed(g,actor,preview,()=>{}));
 assert.equal(actor.type,'rifleman');
 console.log('first rack',JSON.stringify({hall:hall.id,actor:actor.id,loads:arrowsOf(actor),stock:stock.items,pack:actor.pack}));
 assert.equal(arrowsOf(actor),12,'one whole powder supplies twelve loads');
 assert.deepEqual([stock.items.rifle,stock.items.gunpowder],[1,.75]);
 assert.deepEqual(actor.pack,[{type:'spearman'}]);

 // Another visitor sees the same rack after the first has used the only whole powder.
 const firstStand={x:actor.x,y:actor.y,z:actor.z};
 Object.assign(actor,away);
 const secondLook=moveToRack(other);
 assert.equal(sight(g,other,secondLook)?.word,'Take an unloaded rifle');
 stock.items.gunpowder=2;
 const second=sight(g,other,secondLook);
 assert.equal(second?.deed,'rack');
 assert.equal(second.word,'Take a rifle · 24 loads');
 stock.items.gunpowder=.75;
 assert.ok(doDeed(g,other,second,()=>{}),'the action rechecks stock after the preview');
 assert.equal(other.type,'rifleman','the unloaded weapon is still a physical rifle');
 assert.equal(arrowsOf(other),0);
 assert.deepEqual([stock.items.rifle,stock.items.gunpowder],[0,.75]);
 Object.assign(actor,firstStand);
 assert.equal(armOnRack(g,actor,hall.type),null);

 const raw=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSnapshotForWrite(raw);
 const loaded=decodeGame(raw);
 const first=loaded.state.units.find(u=>u.id===actor.id),next=loaded.state.units.find(u=>u.id===other.id);
 assert.equal(arrowsOf(first),12);assert.equal(arrowsOf(next),0);
 assert.deepEqual(first.pack,[{type:'spearman'}]);
 const back=[];
 loaded.observeDefenseKit=(action,u,drop)=>action==='return'?()=>back.push({actor:u.id,store:drop.id}):undefined;
 loaded.standDown();
 run(loaded,100,()=>back.length===2);
 assert.deepEqual(new Set(back.map(x=>x.actor)),new Set([actor.id,other.id]));
 assert.ok(back.every(x=>x.store===hall.id));
 assert.ok(reachedSupplyDrop(loaded,first));
 assert.deepEqual([loaded.tribe(0).items.rifle,loaded.tribe(0).items.gunpowder,loaded.tribe(0).spears],[2,.75,1]);
 assert.equal(first.pack,undefined);
 validateGameSnapshotForWrite(encodeGame(loaded));
 console.log('rack returns',JSON.stringify({back,powder:loaded.tribe(0).items.gunpowder,rifles:loaded.tribe(0).items.rifle,spears:loaded.tribe(0).spears}));
});
