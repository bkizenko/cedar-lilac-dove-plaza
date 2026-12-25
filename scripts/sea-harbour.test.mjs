// The harbour: parts really built change what crosses, how fast it is loaded, and which ships may lie there.
import test from 'node:test';import assert from 'node:assert/strict';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {launchRiverboat} from '../src/game/boats.ts';
import {tradeCapacityMax} from '../src/game/tradeFleet.ts';
import {proposeTradeOffer,answerTradeOffer,tradeStock,tradeSpread,tradeReviewSeconds} from '../src/game/tradeNeeds.ts';
import {ensureNaval,beginPortWork,portWorkIssue} from '../src/game/navalPorts.ts';
import {harbourOf,siteOf,berthsOf,hullLimit,quayHandling,handlingOf} from '../src/game/sea/harbour.ts';
import {reviewCoastalCommissioning} from '../src/game/coastalCommission.ts';
import {sectionalBuildIssue} from '../src/game/ships/index.ts';
import {supplyDrops} from '../src/game/campAnchor.ts';
import {channel} from './helpers/channel-villages.mjs';

const dockOf=(g,team)=>g.state.buildings.find(b=>b.team===team&&b.type==='dock');
const hull=(g,kind,team=1)=>{assert.ok(launchRiverboat(g,dockOf(g,team),kind));return g.state.boats.at(-1);};
const parts=(g,team,...works)=>{const s=ensureNaval(g),d=dockOf(g,team);let p=s.ports.find(p=>p.dockId===d.id);if(!p)s.ports.push(p={dockId:d.id,team,works:{}});for(const w of works)p.works[w]={builtAt:g.state.time,...(w==='berths'?{n:2}:{})};return d;};
const goods=(g,k)=>{let n=0;for(const t of g.state.tribes)n+=tradeStock(g,t.id,k);for(const o of g.state.tradeNeeds.offers){if(o.reserved)for(const s of [o.give,o.get])if(s.kind===k)n+=s.amount;for(const l of [...o.lines,...(o.water?.hold??[])])if(l.kind===k)n+=l.amount;}for(const u of g.state.units)if(u.tradeNeedsId===undefined&&u.carryType===k)n+=u.carry;return n;};
/** Everybody's stores less what they spent on boats and quays meanwhile: nothing may appear, and the books of the trade must balance. */
const balanced=(g,o,give,get)=>{assert.equal(o.giveDelivered,give);assert.equal(o.getDelivered,get);assert.equal(o.lostAmount,0);assert.equal(o.give.amount+o.get.amount+o.lines.length+o.water.hold.length,0);};
function strike(g,wood){const r=proposeTradeOffer(g,1,2,'wood','stone',wood);assert.ok(r.ok,r.reason);r.offer.firm=true;assert.ok(answerTradeOffer(g,r.offer.id,true,false));assert.equal(r.offer.phase,'loading',r.offer.reason);return r.offer;}
function run(g,offers,limit=4000){const from=g.state.time;while(offers().some(o=>!['complete','failed'].includes(o.phase))&&g.state.time-from<limit){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);return g.state.time-from;}

test('harbour-parts: each part does its own work and asks for what it stands on',()=>{
 const g=channel(),d=dockOf(g,1);const bare=harbourOf(g,d);assert.equal(bare.berths,2);assert.equal(bare.name,'Landing');
 const u=g.state.units.find(u=>u.team===1);Object.assign(g.tribe(1),{wood:500,stone:500,items:{cordage:50}});
 assert.match(portWorkIssue(g,d.id,'warehouse',u.id,1),/Jetty/);assert.match(portWorkIssue(g,d.id,'crane',u.id,1),/knows how/);assert.ok(beginPortWork(g,d.id,'jetty',u.id,1).accepted);
 parts(g,1,'jetty','berths','warehouse','crane','breakwater');const big=harbourOf(g,d);
 assert.ok(big.berths>=11,`${big.berths}`);assert.ok(big.handling>bare.handling*2.5);assert.ok(big.scale>bare.scale);assert.ok(big.shelter>=bare.shelter);assert.ok(hullLimit(g,1)>=12);
 assert.ok(supplyDrops(g,1).some(b=>b.id===d.id),'the quay warehouse takes in goods');assert.ok(!supplyDrops(g,2).some(b=>b.type==='dock'));
 g.state.time+=1800*6;const mud=harbourOf(g,d);assert.ok(mud.silt>0&&mud.draft<=big.draft);
 const again=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.equal(berthsOf(again,dockOf(again,1)),berthsOf(g,d));
});
test('harbour-size: a cargo larger than the ship goes over in several voyages and nothing is lost',{timeout:200000},()=>{
 const g=channel(),b=hull(g,undefined);Object.assign(g.tribe(1),{wood:3000});Object.assign(g.tribe(2),{stone:3000});const w=goods(g,'wood'),s=goods(g,'stone');
 const o=strike(g,300),give=o.give.amount,get=o.get.amount;assert.ok(get>=250,`${get}`);run(g,()=>[o],9000);assert.equal(o.phase,'complete',o.reason);assert.ok(o.water.voyage>=3,`voyages ${o.water.voyage}`);
 balanced(g,o,give,get);assert.ok(goods(g,'wood')<=w&&goods(g,'stone')<=s);assert.equal(b.hp>0,true);
});
test('harbour-speed: the same cargo is through a good harbour much sooner than over a bare landing',{timeout:200000},()=>{
 const time=(...works)=>{const g=channel();hull(g,'freightPunt');Object.assign(g.tribe(1),{wood:3000});Object.assign(g.tribe(2),{stone:3000});if(works.length){parts(g,1,...works);parts(g,2,...works);}const o=strike(g,300);const t=run(g,()=>[o],9000);assert.equal(o.phase,'complete',o.reason);return t;};
 const bare=time(),good=time('jetty','warehouse','crane');assert.ok(good<bare*.6,`bare ${bare.toFixed(0)} s, good ${good.toFixed(0)} s`);
});
test('harbour-convoy: more than one hold and more than one ship: they share the cargo and sail together',{timeout:200000},()=>{
 const g=channel();for(let i=0;i<9;i++)g.spawnUnit('worker',12+i*2,-26,1).order='hold';hull(g,undefined);hull(g,undefined);Object.assign(g.tribe(1),{wood:3000});Object.assign(g.tribe(2),{stone:3000});const w=goods(g,'wood');
 const o=strike(g,120),all=()=>g.state.tradeNeeds.offers;assert.equal(all().length,2);assert.equal(all()[0].water.convoy,all()[1].water.convoy);assert.notEqual(all()[0].water.boatId,all()[1].water.boatId);
 decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));const left=new Map();while(left.size<2&&g.state.time<4000){g.state.paused=false;g.step(.1);for(const x of all())if(x.water.leg==='out'&&!left.has(x.id))left.set(x.id,g.state.time);}
 const [a,b]=[...left.values()];assert.ok(Math.abs(a-b)<20,`left ${a} and ${b}`);run(g,all);assert.ok(all().every(x=>x.phase==='complete'),all().map(x=>x.reason).join());for(const x of all())balanced(g,x,x.quoted.giveAmount,x.quoted.getAmount);assert.ok(goods(g,'wood')<=w);
});
test('harbour-pull: two good harbours trade on better terms and in larger amounts than two bare landings',()=>{
 const g=channel(),before={s:tradeSpread(g,1,2),c:tradeCapacityMax(g,2),r:tradeReviewSeconds(g,2)};parts(g,1,'jetty','warehouse','berths','breakwater');parts(g,2,'jetty','warehouse','berths','breakwater');g.state.time+=20;
 assert.ok(tradeSpread(g,1,2)<before.s-.05);assert.ok(tradeCapacityMax(g,2)>before.c+30);assert.ok(tradeReviewSeconds(g,2)<before.r*.85);
});
test('harbour-raft: a people without a stone to spare lashes a raft of logs for its first voyage',{timeout:200000},()=>{
 const g=channel();g.state.ships={version:1,builds:[],hulls:[]};g.state.autoWorkEnabled=true;Object.assign(g.tribe(1),{wood:300,stone:0,items:{cordage:12}});for(let i=0;i<8;i++)g.spawnUnit('worker',12+i*2,-26,1).order='idle';for(const u of g.state.units)if(u.team===1)u.order='idle';
 const end=g.state.time+600;let at=0;while(g.state.time<end&&!g.state.boats?.some(b=>b.team===1)){g.tribe(1).stone=0;if(g.state.time>at){at=g.state.time+5;reviewCoastalCommissioning(g);}g.state.paused=false;g.step(.1);}
 assert.equal(g.state.boats?.find(b=>b.team===1)?.planId,'logRaft',JSON.stringify([g.state.coastalCommissions,g.state.ships?.builds,sectionalBuildIssue(g,dockOf(g,1).id,'logRaft',[-1],1)]));
});
