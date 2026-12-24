import test from 'node:test';
import assert from 'node:assert/strict';
import {warField} from './war-path.mjs';
import {mulberry32} from '../src/game/rng.ts';
import {answerEncounter} from '../src/game/encounters.ts';
import {onHenTrip,henTripAI} from '../src/game/hens.ts';
import {availableToPlanner,hasTaskCommitment} from '../src/game/workCommitments.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';

test('a keeper stays booked through a catch, but a direct move or emergency releases the booking',t=>{
 const random=Math.random;
 t.after(()=>{Math.random=random;});
 Math.random=mulberry32(5);
 const {g}=warField({from:0,to:2,host:0,guard:0,folk:12});
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall');
 for(const u of g.state.units)delete u.maturesAt;
 for(let i=0;i<12;i++)g.spawnUnit('worker',hall.x-6+i%6*2,hall.z+10+Math.floor(i/6)*2,0).order='idle';
 const b=g.makeBld('henhouse',hall.x-20,hall.z-6,0);
 b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.vision.fill(2);
 g.state.walkDirty=true;g.rebuildWalk();g.state.time=4000;
 g.tribe(0).items={...g.tribe(0).items,chaff:200};
 for(let i=0;i<8;i++)g.state.trees.push({id:g.id(),kind:'tree',x:b.x-35-i%3*4,y:4,z:b.z-6+i*4,amount:40,maxAmt:40,regenT:0,scale:1,rich:0});
 g.state.autoWorkEnabled=true;
 function keeper(){
  for(let i=0;i<450;i++){
   if(g.state.encounter)answerEncounter(g,'observe');
   g.state.paused=false;g.step(.5);
   const u=g.state.units.find(u=>u.team===0&&onHenTrip(u)&&u.order==='hold');
   if(u)return u;
  }
  assert.fail('no keeper reached the wood');
 }
 const u=keeper();
 assert.equal(hasTaskCommitment(u),true);
 assert.equal(hasTaskCommitment(u,'henTrip'),false);
 assert.equal(availableToPlanner(u),false);
 const loaded=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 assert.equal(loaded.state.units.some(onHenTrip),false);
 assert.equal(onHenTrip(u),true);
 g.clearSelect();g.selectEntity(u);g.issueMove(hall.x+8,hall.z+10);
 assert.equal(onHenTrip(u),false);
 assert.equal(u.order,'move');
 assert.equal(u.stationOnArrival,true);
 const v=keeper();
 v.emergency=true;
 assert.equal(henTripAI(g,v,.2),false);
 assert.equal(onHenTrip(v),false);
 assert.equal(b.hen.hens,0);
});
