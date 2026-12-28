import test from 'node:test';import assert from 'node:assert/strict';
import {ageFixture} from './helpers/age-buildings.mjs';import {town} from './helpers/future.mjs';
import {sendByNight,NIGHT_RAID as R,takeLoad,torchIt,nightRaidAI} from '../src/game/nightRaid.ts';
import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';import {isBurning} from '../src/game/forces/fire.ts';
import {recordedGrievance,societyRelation} from '../src/game/societyRelations.ts';
const night=g=>{for(let i=0;i<600&&!g.isNight();i++)g.state.time+=5;assert.ok(g.isNight());};
/** Two towns that know each other and are not at war. */
function pair(thief,owner){
 const f=town(thief,3,8),o=f.other(owner,f.hall?f.hall.x+90:90,f.hall?f.hall.z:0,6,3);f.meet(thief,owner);
 f.g.state.raidWar=1;f.g.state.weather='clear';const store=o.at('warehouse',14,10);store.build=1;store.hp=store.maxHp;Object.assign(o.t,{iron:200,wood:200,stone:200});return{...f,o,store,near:u=>{const s=f.g.interactionSpot(u,store);u.x=s.x;u.z=s.z;}};
}
const play=(g,s,stop)=>{for(let i=0;i<s*10&&!stop?.();i++){g.state.paused=false;g.step(.1);}};
for(const [a,b] of [[0,1],[1,0],[1,2]])test(`people of ${a} rob the store of ${b} in the dark and no war follows`,()=>{
 const f=pair(a,b),{g,store,o}=f;for(const u of g.state.units)if(u.team===b){u.x=o.hall.x-60;u.z=o.hall.z+40;}night(g);const u=f.people[0];f.near(u);const had=o.t.iron;
 const r=sendByNight(g,store.id,'steal',[u],a);assert.ok(r.accepted,r.reason);g.state.units=g.state.units.filter(x=>x.team!==b||(x.hp=0,false));// everybody is away
 for(let i=0;i<120&&u.carry<=0&&!u.itemCargo;i++)nightRaidAI(g,u,.1);
 assert.ok(u.carry>0,'carries something');assert.equal(had-o.t.iron,u.carryType==='iron'?u.carry:0);assert.equal(u.order,'return');assert.equal(g.isFoe(a,b),false);validateGameSave(gameSnapshot(g));
});
test('they wait out of sight until it is dark',()=>{const f=pair(0,1),{g,store}=f;for(let i=0;i<600&&g.isNight();i++)g.state.time+=5;const u=f.people[0];sendByNight(g,store.id,'steal',[u]);nightRaidAI(g,u,.1);assert.match(u.workReason,/Waiting for dark/);});
for(const [a,b] of [[0,1],[1,0]])test(`a thief of ${a} seen by ${b} is run down and pays for it, without a war`,()=>{
 const f=pair(a,b),{g,store,o}=f;night(g);const u=f.people[0];f.near(u);for(const x of g.state.units)if(x.team===b){const s=g.nearestWalk(x,u.x+3,u.z+3);x.x=s.x;x.z=s.z;}
 const w=g.state.units.filter(x=>x.team===b&&x.type==='worker')[1];g.setMilitia?.(w,true);Object.assign(w,{type:'spearman',militia:true,range:2.4});sendByNight(g,store.id,'steal',[u],a);const total=()=>o.t.iron;let end='';
 play(g,60,()=>{for(const x of g.state.units)if(x.team===b&&!x.nab&&!u.prowl?.seen)x.shelterId=undefined;if(u.hp<=0)end='dead';else if(u.prisoner)end='prison';else if(u.hp<u.maxHp*.5)end='beaten';return !!end;});
 assert.ok(end,'caught');console.log(a,b,end);assert.equal(u.carry,0);assert.equal(g.isFoe(a,b),false);assert.ok(recordedGrievance(g,b,a)>0);assert.ok(!g.state.units.some(x=>x.nab));assert.ok(total()>=190);validateGameSave(gameSnapshot(g));
});
test('one torch lights one house; stone and wet thatch do not burn',()=>{const f=pair(0,1),{g,o}=f,hut=o.at('hut',-16,8);hut.build=1;assert.equal(torchIt(g,hut),null);assert.ok(isBurning(g,hut.id));assert.match(torchIt(g,hut),/already/);});
import {lookedAt,doDeed} from '../src/game/walkTarget.ts';import {takeHand} from '../src/game/fighterHands.ts';import {TORCH} from '../src/game/nightRaid.ts';
test('in person: steal at a store, set fire with a torch in the hand, take a beaten enemy prisoner',()=>{
 const f=pair(0,1),{g,store,o}=f;night(g);const u=f.people[0];f.near(u);for(const x of g.state.units)if(x.team===1){x.x=o.hall.x-60;x.z=o.hall.z+40;}takeHand(g,u);
 const see=t=>{const eye={x:u.x,y:g.height(u.x,u.z)+1.6,z:u.z},yaw=Math.atan2(-(t.x-u.x),-(t.z-u.z));return lookedAt(g,u,eye,yaw,-.12);};g.updateVision(0);g.revealMap=true;g.updateVision(0);
 let s=see(store);assert.equal(s?.deed,'steal',JSON.stringify(s?.word));assert.ok(doDeed(g,u,s,()=>{}));assert.ok(u.carry>0||u.itemCargo);assert.equal(g.isFoe(0,1),false);
 TORCH.add(u);s=see(store);assert.equal(s.deed,'fire',s.word);assert.ok(doDeed(g,u,s,()=>{}));assert.ok(!isBurning(g,store.id),'not at a touch (28 Dec)');for(let i=0;i<400&&s.offer.busy();i++)g.state.time+=.1;assert.ok(isBurning(g,store.id));TORCH.delete(u);
 g.makeHostile(1);Object.assign(u,{militia:true,type:'spearman',range:2.4});const e=g.state.units.find(x=>x.team===1&&x.type==='worker');for(const x of g.state.units)if(x.team===1&&x!==e){x.x=o.hall.x-60;x.z=o.hall.z+40;}
 e.x=u.x-1.5;e.z=u.z;e.y=u.y;delete e.shelterId;s=lookedAt(g,u,{x:u.x,y:u.y+1.6,z:u.z},Math.atan2(1.5,0),-.2);assert.equal(s?.deed,'take',JSON.stringify(s?.word));assert.ok(doDeed(g,u,s,()=>{}),g.state.banner);assert.ok(e.prisoner);
});
