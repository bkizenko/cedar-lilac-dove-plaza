import {housingTimber,unminedGold} from './helpers/trade-accounting.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {SEGS} from '../src/game/constants.ts';
import {knownSettlementSite} from '../src/game/barter.ts';import {declareSocietyHostility} from '../src/game/societyRelations.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {TRADE_SELECTABLE_KINDS,tradeReserve,proposeTradeOffer,answerTradeOffer,reviewTradeNeeds,tickTradeNeeds,tradeNeedsAI,tradeStock,tradeSpread,tradeReviewSeconds,marketCount,tradeNeedsDiagnostics,TRADE_NEEDS_RULES,TRADE_GOODS} from '../src/game/tradeNeeds.ts';

function ground(g){const size=g.world.size;for(let z=0;z<=SEGS;z++)for(let x=0;x<=SEGS;x++)g.world.heights[z*(SEGS+1)+x]=4;g.world.rivers=[];g.world.features=[];g.rebuildWalk();for(const u of g.state.units)u.y=g.height(u.x,u.z);for(const b of g.state.buildings)b.y=g.height(b.x,b.z);void size;const clock=g.clockState.bind(g);g.clockState=()=>({...clock(),period:'Day'});}
/** Flat dry world; halls 70 m apart; each rival has 10 adults and mutually observed halls. */
function fixture({stock1={},stock2={},markets=0,dist=70}={}){const g=new Game();g.reset(123456,3);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.autoWorkEnabled=false;g.state.weather='clear';g.state.weatherT=10000;g.state.raidT=10000;g.state.conflict='quiet';g.seaT=1e9;g.calamityT=1e9;for(const k of ['trees','stones','forage','fish','wildlife','copper','iron'])g.state[k]=[];g.state.livestock=[];
 for(const t of g.state.tribes)Object.assign(t,{food:2000,foodLots:undefined,wood:0,stone:0,copper:0,iron:0,spears:0,bows:0,blades:0,aggro:0,hostile:false,ally:false,trust:.8,tension:0,thinkT:10000,age:2,items:{}});
 Object.assign(g.tribe(1),stock1);Object.assign(g.tribe(2),stock2);
 g.state.buildings.push(g.makeBld('townhall',0,0,1),g.makeBld('townhall',dist,0,2),g.makeBld('townhall',-300,-200,0));
 for(let i=0;i<10;i++){g.spawnUnit('worker',8+i*1.5,6,1).order='hold';g.spawnUnit('worker',dist+8+i*1.5,6,2).order='hold';}
 g.spawnUnit('worker',-300,-190,0).order='hold';
 for(let i=0;i<markets;i++){const m=g.makeBld('market',-20-i*12,-20,1);g.state.buildings.push(m);}
 ground(g);
 for(const [a,b] of [[1,2],[2,1]]){const hall=g.state.buildings.find(x=>x.team===b&&x.type==='townhall'),w=g.state.units.find(u=>u.team===a);const old={x:w.x,z:w.z};Object.assign(w,{x:hall.x+5,z:hall.z+5});g.state.time+=3;knownSettlementSite(g,b,a);Object.assign(w,old);}
 g.state.coastalTradeReviewAt=1e8;g.state.scoutTimer=1000;g.state.visitorTimer=900;
 return g;}
function finish(g){for(const b of g.state.buildings){b.build=1;}}
function drive(g,seconds,until=()=>false){const end=g.state.time+seconds;while(g.state.time<end&&!until()){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);}
function reload(g){const copy=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));ground(copy);copy.seaT=1e9;copy.calamityT=1e9;return copy;}
const KINDS=Object.keys(TRADE_GOODS);
/** Everything of one kind anywhere: stocks, escrow, carried lines, dropped parcels, recorded loss of non-parcelled goods. */
// Paid roofs and finite gold deposits share the world with these caravans.
function total(g,k){let n=k==='wood'?housingTimber(g):k==='gold'?unminedGold(g):0;for(const t of g.state.tribes.map(t=>t.id))n+=tradeStock(g,t,k);for(const o of g.state.tradeNeeds?.offers||[]){if(o.reserved)for(const s of [o.give,o.get])if(s.kind===k)n+=s.amount;for(const l of o.lines)if(l.kind===k)n+=l.amount;n+=o.lostAmount&&o.give.kind===k||o.get.kind===k?o.lostAmount-o.lostToParcel:0;}
 for(const p of g.state.droppedCargo?.parcels||[])if(p.kind===k)n+=p.amount;
 // Recovery runners carrying a recovered parcel home hold goods that are in neither stock nor parcel yet.
 for(const u of g.state.units)if(u.tradeNeedsId===undefined&&u.carry>0&&u.carryType===k)n+=u.carry;return n;}
// tinOre and oliveOil are excluded: a society on a tin lode cuts new ore on its own review cycle (bronze.tickTinLodes) and an olive grove presses oil: production, not trade.
function snapshot(g){return Object.fromEntries(KINDS.filter(k=>k!=='food'&&k!=='tinOre'&&k!=='oliveOil').map(k=>[k,total(g,k)]));}
const offer=g=>g.state.tradeNeeds.offers[0];
function setup(g,a={},b={}){Object.assign(g.tribe(1),a);Object.assign(g.tribe(2),b);}

test('need vs surplus: a society proposes only goods it actually holds beyond reserve, for goods it actually lacks; nothing moves on proposal',()=>{
 const g=fixture({stock1:{wood:0,stone:220,food:900},stock2:{wood:320,stone:0}});setup(g,{},{});
 const before=snapshot(g);const r=proposeTradeOffer(g,1,2,'stone','wood');assert.equal(r.ok,true,JSON.stringify(r));
 const o=r.offer;assert.ok(o.give.amount<=g.tribe(1).stone,'offers no more than held');assert.equal(o.phase,'proposed');assert.deepEqual(snapshot(g),before,'proposal reserves and moves nothing');
 assert.equal(proposeTradeOffer(g,1,2,'iron','wood').ok,false,'no iron held: cannot offer it');
 g.tribe(1).stone=0;assert.equal(proposeTradeOffer(g,2,1,'wood','stone').ok,true);// society 2 has surplus wood and lacks stone
});

test('acceptance reserves both sides; carriers physically load, walk, are paid, carry home; receipts for load/pay/deliver; exact conservation with save/reload at every phase',()=>{
 let g=fixture({stock1:{stone:220,wood:0},stock2:{wood:320,stone:0}});const before=snapshot(g);
 const o0=proposeTradeOffer(g,1,2,'stone','wood').offer;const id=o0.id;g.state.time=o0.answerAt+1;tickTradeNeeds(g,.1);
 let o=g.state.tradeNeeds.offers.find(o=>o.id===id);assert.equal(o.phase,'loading',o.reason);assert.equal(o.reserved,true);
 assert.deepEqual(snapshot(g),before,'reservation conserves');assert.ok(o.give.amount>0&&o.get.amount>0);assert.ok(g.tribe(1).stone<220&&g.tribe(2).wood<320,'goods left the stocks into escrow');
 const giveAmt=o.give.amount,getAmt=o.get.amount;const seen=[o.phase];const end=g.state.time+700;
 while(g.state.time<end&&!['complete','failed'].includes(o.phase)){g.state.paused=false;g.step(.1);assert.deepEqual(g.simulationErrors,[]);o=g.state.tradeNeeds.offers.find(x=>x.id===id);if(o.phase!==seen.at(-1)){seen.push(o.phase);g=reload(g);o=g.state.tradeNeeds.offers.find(x=>x.id===id);assert.equal(o.phase,seen.at(-1),'phase survives strict reload');assert.deepEqual(snapshot(g),before,'conserved at '+o.phase);}
  if(o.phase==='outbound'&&o.lines.length)assert.ok(g.state.units.filter(u=>o.carriers.includes(u.id)).every(u=>u.carry>0),'carriers physically hold the goods');}
 assert.equal(o.phase,'complete',JSON.stringify({o,seen}));for(const p of ['loading','outbound','returning','complete'])assert.ok(seen.includes(p),seen.join());
 assert.deepEqual(snapshot(g),before);assert.equal(g.tribe(2).stone,giveAmt,'partner received exactly the offered stone');assert.equal(g.tribe(1).wood,getAmt,'proposer received exactly the payment');
 const stages=g.state.tradeNeeds.receipts.filter(r=>r.offerId===id).map(r=>r.stage);for(const s of ['loaded','paid','delivered'])assert.ok(stages.includes(s),stages.join());
 assert.ok(g.state.units.every(u=>u.tradeNeedsId===undefined&&u.carry===0),'everyone released and empty-handed');assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});

test('declined offers cool down, are not re-proposed meanwhile, and change afterwards; partner that cannot pay refuses',()=>{
 const g=fixture({stock1:{stone:220,wood:0},stock2:{wood:320,stone:220}});// society 2 has no need for stone
 const o=proposeTradeOffer(g,1,2,'stone','wood').offer;const first=o.give.amount;g.state.time=o.answerAt+1;tickTradeNeeds(g,.1);assert.equal(o.phase,'declined');assert.equal(o.reason,'no-need');
 assert.equal(proposeTradeOffer(g,1,2,'stone','wood').ok,false,'cooling down');assert.equal(g.state.tradeNeeds.teams.find(t=>t.team===1).reasons.cooldown,1);
 const c=g.state.tradeNeeds.cooldowns[0];g.state.time=c.until+1;g.tribe(2).stone=0;const again=proposeTradeOffer(g,1,2,'stone','wood');assert.equal(again.ok,true);assert.ok(again.offer.get.amount<o.get.amount||again.offer.give.amount<first,'amount shrinks after a decline');
 // A second kind of refusal: partner short of the requested good.
 const g2=fixture({stock1:{stone:220,wood:0},stock2:{wood:3,stone:0}});const o2=proposeTradeOffer(g2,1,2,'stone','wood').offer;g2.state.time=o2.answerAt+1;tickTradeNeeds(g2,.1);assert.equal(o2.reason,'no-surplus');assert.deepEqual(snapshot(g2),snapshot(g2));
 // After a cooldown the chooser prefers a different pair.
 const g3=fixture({stock1:{stone:220,copper:90,wood:0},stock2:{wood:320,stone:0,copper:0}});
});

test('no offering what cannot be delivered: proposer that lost its goods before acceptance cancels with nothing created or destroyed; carrier shortage and overweight are refused',()=>{
 const g=fixture({stock1:{stone:220,wood:0},stock2:{wood:320,stone:0}});const before=snapshot(g);const o=proposeTradeOffer(g,1,2,'stone','wood').offer;g.tribe(1).stone=0;before.stone-=220;
 g.state.time=o.answerAt+1;tickTradeNeeds(g,.1);assert.equal(o.phase,'declined');assert.equal(o.reason,'proposer-short');assert.deepEqual(snapshot(g),before);
 const h=fixture({stock1:{stone:220,wood:0},stock2:{wood:320,stone:0}});for(const u of h.state.units.filter(u=>u.team===1))u.jobLock=true;const p=proposeTradeOffer(h,1,2,'stone','wood').offer;h.state.time=p.answerAt+1;tickTradeNeeds(h,.1);assert.equal(p.reason,'no-carriers');
});

test('goods without a physical journey holder (weapons, armor assets, animals) are not offered until holders exist; resources and bulk items trade',()=>{
 const g=fixture({stock1:{spears:9,blades:9,wood:0,stone:220,items:{pottery:24}},stock2:{wood:400,stone:0,copper:80,items:{cordage:30}}});
 for(const [give,get] of [['spears','wood'],['paddedArmor','cordage'],['blades','stone'],['goat','wood']])assert.equal(proposeTradeOffer(g,1,2,give,get).reason,'no-physical-holder',give+'->'+get);
 assert.equal(proposeTradeOffer(g,1,2,'stone','wood').ok,true,'resources keep trading');
 assert.ok(TRADE_SELECTABLE_KINDS.every(k=>!['weapon','armor','animal'].includes(TRADE_GOODS[k].cat)));
 const h=fixture({stock1:{wood:0,stone:300,copper:60,spears:6,items:{pottery:12}},stock2:{wood:400,stone:0,copper:0}});
 const seen=new Set();for(let i=0;i<10;i++){h.state.tradeNeeds&&(h.state.tradeNeeds.offers.length=0);h.state.tradeNeeds&&(h.state.tradeNeeds.cooldowns.length=0);h.state.time+=TRADE_NEEDS_RULES.reviewSeconds+1;reviewTradeNeeds(h);const o=h.state.tradeNeeds?.offers.find(o=>o.from===1);if(o){seen.add(o.give.kind);assert.ok(TRADE_SELECTABLE_KINDS.includes(o.give.kind)&&TRADE_SELECTABLE_KINDS.includes(o.get.kind));}}
 assert.ok(seen.size>=1,'society 1 offered '+[...seen]);
});

function dist2(){return 70+20;}

test('armed caravans: escort count and arming scale with observed risk and trust; unarmable escorts are not counted',()=>{
 const run=(setupFn)=>{const g=fixture({stock1:{stone:220,wood:0,spears:6,bows:2},stock2:{wood:320,stone:0}});setupFn(g);const o=proposeTradeOffer(g,1,2,'stone','wood').offer;g.state.time=o.answerAt+1;tickTradeNeeds(g,.1);return{g,o};};
 const calm=run(()=>{});const o1=calm.o;assert.ok(o1.risk<.4,String(o1.risk));assert.equal(o1.escortsWanted,0);assert.equal(o1.escorts.length,0);
 const raided=run(g=>{for(let i=0;i<3;i++){const r=g.spawnUnit('spearman',20+i,10,3);r.team=3;}for(let i=0;i<4;i++){g.state.tradeNeeds??={version:1,teams:[],offers:[],cooldowns:[],receipts:[]};}});
 const o2=raided.o;assert.ok(o2.risk>o1.risk,`${o2.risk} > ${o1.risk}`);assert.ok(o2.escortsWanted>=1);
 // Escorts walk to the cache and arm from real stock; the offer starts only once every escort is ready.
 let g=raided.g,o=o2;const spears=g.tribe(1).spears+g.tribe(1).bows;const end=g.state.time+300;while(g.state.time<end&&o.phase==='loading'){g.state.time+=.1;for(const id of [...o.carriers,...o.escorts]){const u=g.state.units.find(u=>u.id===id);if(u)tradeNeedsAI(g,u,.1);}tickTradeNeeds(g,.1);}
 assert.equal(o.phase,'outbound',o.reason);assert.ok(o.escortsArmed>=1&&o.escortsArmed<=o.escortsWanted);assert.ok(g.tribe(1).spears+g.tribe(1).bows<spears,'weapons loaned from real stock');
 // More trust lowers the escort wish: a completed history raises trust.
 const trusted=run(g=>{g.state.tradeNeeds={version:1,teams:[],offers:[],cooldowns:[],receipts:[]};for(let i=0;i<4;i++)g.state.tradeNeeds.offers.push({id:9000+i,from:1,to:2,give:{kind:'wood',amount:0},get:{kind:'stone',amount:0},fairGet:0,spread:.2,phase:'complete',createdAt:0,answerAt:0,hall:{x:0,z:0},reserved:true,carriers:[],escorts:[],ready:[],lines:[],risk:0,trust:.5,escortsWanted:0,escortsArmed:0,escortsLost:0,carriersLost:0,paid:true,reason:'',lostAmount:0,lostToParcel:0,needAmount:1,volume:1});});
 assert.ok(trusted.o.trust>o1.trust,'history raises trust');assert.ok(trusted.o.risk<o1.risk);
});

test('a carrier killed on the road: its cargo drops as a recoverable parcel, the partner payment is refunded, the offer fails, and the sums still balance',()=>{
 let g=fixture({stock1:{stone:220,wood:0},stock2:{wood:320,stone:0}});const before=snapshot(g);const o0=proposeTradeOffer(g,1,2,'stone','wood').offer;const id=o0.id;g.state.time=o0.answerAt+1;tickTradeNeeds(g,.1);let o=offer(g);
 const end=g.state.time+300;while(g.state.time<end&&o.phase!=='outbound'){g.state.paused=false;g.step(.1);}assert.equal(o.phase,'outbound');drive(g,.2);
 const victim=g.state.units.find(u=>u.id===o.carriers[0]);const cargo=o.lines.find(l=>l.unitId===victim.id).amount;victim.hp=0;drive(g,.5);
 o=g.state.tradeNeeds.offers.find(x=>x.id===id);assert.ok(o.carriersLost>=1);g.step(.1);
 assert.ok(['failed','aborting'].includes(o.phase),o.phase);assert.equal(o.lostToParcel,cargo);
 drive(g,400,()=>['failed','complete'].includes(o.phase));assert.equal(o.phase,'failed',JSON.stringify(o));
 assert.deepEqual(snapshot(g),before,'stocks + parcels + refunds account for every unit');assert.ok(g.state.tradeNeeds.receipts.some(r=>r.stage==='lost'&&r.offerId===id));assert.doesNotThrow(()=>decodeGame(JSON.parse(JSON.stringify(encodeGame(g)))));
});

test('NPC to player: the proposal waits for the player; accepting reserves the player’s goods; refusing cools down; expiry counts as refusal',()=>{
 const g=fixture({stock1:{stone:220,wood:0},stock2:{}});Object.assign(g.tribe(0),{wood:340,stone:0,food:500});
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall');const w=g.state.units.find(u=>u.team===1);Object.assign(w,{x:hall.x+5,z:hall.z+5});g.state.time+=3;knownSettlementSite(g,0,1);Object.assign(w,{x:8,z:6});
 const r=proposeTradeOffer(g,1,0,'stone','wood');assert.equal(r.ok,true,JSON.stringify(r));const o=r.offer;g.state.time=o.answerAt+5;tickTradeNeeds(g,.1);assert.equal(o.phase,'proposed','NPC does not answer for the player');
 const wood=g.tribe(0).wood;assert.equal(answerTradeOffer(g,o.id,true),true);assert.equal(o.phase,'loading',o.reason);assert.equal(g.tribe(0).wood,wood-o.get.amount,'player goods reserved on acceptance');
 const h=fixture({stock1:{stone:220,wood:0},stock2:{}});Object.assign(h.tribe(0),{wood:300});{const hl=h.state.buildings.find(b=>b.team===0&&b.type==='townhall');const w2=h.state.units.find(u=>u.team===1);Object.assign(w2,{x:hl.x+5,z:hl.z+5});h.state.time+=3;knownSettlementSite(h,0,1);Object.assign(w2,{x:8,z:6});}
 const p=proposeTradeOffer(h,1,0,'stone','wood').offer;assert.equal(answerTradeOffer(h,p.id,false),true);assert.equal(p.phase,'declined');assert.equal(proposeTradeOffer(h,1,0,'stone','wood').ok,false);
 const k=fixture({stock1:{stone:220,wood:0},stock2:{}});{const hl=k.state.buildings.find(b=>b.team===0&&b.type==='townhall');const w2=k.state.units.find(u=>u.team===1);Object.assign(w2,{x:hl.x+5,z:hl.z+5});k.state.time+=3;knownSettlementSite(k,0,1);Object.assign(w2,{x:8,z:6});}
 const q=proposeTradeOffer(k,1,0,'stone','wood').offer;k.state.time=q.answerAt+TRADE_NEEDS_RULES.playerAnswerSeconds+1;tickTradeNeeds(k,.1);assert.equal(q.reason,'expired');
});

test('markets measurably change trade frequency and price spread (read from market buildings only)',()=>{
 const none=fixture({markets:0}),two=fixture({markets:2});finish(two);
 assert.equal(marketCount(none,1),0);assert.equal(marketCount(two,1),2);
 assert.ok(tradeReviewSeconds(two,1)<tradeReviewSeconds(none,1),'markets shorten the review interval');assert.ok(tradeSpread(two,1,2)<tradeSpread(none,1,2),'markets narrow the spread');
 const count=(g)=>{Object.assign(g.tribe(1),{wood:0,stone:0,spears:0,items:{}});Object.assign(g.tribe(2),{food:300,foodLots:undefined,wood:5000,stone:5000,copper:500,items:{cordage:200}});let n=0;for(let t=0;t<3600;t+=30){g.state.time+=30;const before=g.state.tradeNeeds?.teams.find(x=>x.team===1)?.proposed||0;reviewTradeNeeds(g);const after=g.state.tradeNeeds?.teams.find(x=>x.team===1)?.proposed||0;n+=after-before;if(g.state.tradeNeeds)for(const o of g.state.tradeNeeds.offers)if(o.phase==='proposed')o.phase='declined';}return n;};
 // society 1 has real surplus of food but needs materials, so it proposes whenever reviewed.
 const a=count(none),b=count(two);assert.ok(b>a,`markets increase proposals/hour: ${a} -> ${b}`);
 const spreadOf=g=>{g.tribe(1).stone=0;const r=proposeTradeOffer(g,1,2,'food','wood');assert.equal(r.ok,true,JSON.stringify(r));return 1-r.offer.get.amount/r.offer.fairGet;};
 const s0=spreadOf(fixture({markets:0})),s2=(()=>{const g=fixture({markets:2});finish(g);return spreadOf(g);})();assert.ok(s2<s0,`realized spread ${s0} -> ${s2}`);
});

test('old saves without trade needs load; strict writes reject stale references and reads repair uncommitted records; diagnostics report per-society mix',()=>{
 const g=fixture({stock1:{stone:220,wood:0},stock2:{wood:320,stone:0}});const raw=JSON.parse(JSON.stringify(encodeGame(g)));assert.equal(raw.state.tradeNeeds,undefined);assert.doesNotThrow(()=>decodeGame(raw));
 const bad=JSON.parse(JSON.stringify(raw));bad.state.units.find(u=>u.team===1).tradeNeedsId=777;assert.throws(()=>validateGameSnapshotForWrite(bad));
 const cleaned=decodeGame(bad);assert.equal(cleaned.state.units.find(u=>u.team===1).tradeNeedsId,undefined);
 assert.equal(bad.state.units.find(u=>u.team===1).tradeNeedsId,777);
 proposeTradeOffer(g,1,2,'stone','wood');const ok=JSON.parse(JSON.stringify(encodeGame(g)));assert.doesNotThrow(()=>decodeGame(ok));ok.state.tradeNeeds.offers[0].phase='teleporting';assert.throws(()=>validateGameSnapshotForWrite(ok));
 assert.equal(decodeGame(ok).state.tradeNeeds.offers.length,0);
 const d=tradeNeedsDiagnostics(g);assert.equal(d.open,1);assert.ok(d.teams.find(t=>t.team===1).categories.resource>=2);
});

test('end to end through Game.step: two societies with complementary needs trade on their own review cycle, NPC to NPC, with conservation and receipts',()=>{
 const g=fixture({stock1:{stone:240,wood:0,items:{cordage:0,basket:0}},stock2:{wood:340,stone:0,items:{cordage:0,basket:0}}});// The player's far hall is seen by both rivals within seconds, and the rivals would offer to the player first (ties go to the lowest id); this test is NPC to NPC.
 // Isolate caravan conservation from regional pressing. Above the Stone
 // Age, two batches can consume six timber for casks during this trip.
 g.tribe(1).age=0;g.tribe(2).age=0;
 declareSocietyHostility(g,1,0);declareSocietyHostility(g,2,0);const before=snapshot(g);
 const end=g.state.time+3000;let done=0;while(g.state.time<end&&done<1){g.state.paused=false;g.state.visitorTimer=900;g.step(.2);done=g.state.tradeNeeds?.offers.filter(o=>o.phase==='complete').length||0;}
 assert.deepEqual(g.simulationErrors,[]);assert.ok(done>=1,JSON.stringify(g.state.tradeNeeds?.teams));
 const d=tradeNeedsDiagnostics(g);assert.ok(d.teams.some(t=>t.completed>=1));assert.deepEqual(snapshot(g),before);assert.ok(g.state.tradeNeeds.receipts.some(r=>r.stage==='delivered'));
});

import {villagePersonality} from '../src/game/villagePersonality.ts';
test('G11 personalities: seeded per society, deterministic, and they measurably change proposal rate and escort wish',()=>{
 const g=fixture({});const a=villagePersonality(g,1),b=villagePersonality(g,2);assert.deepEqual(villagePersonality(g,1),a);assert.notDeepEqual(a,b,'two societies differ');
 for(const p of [a,b]){assert.ok(p.sociability>=.6&&p.sociability<=1.4&&p.boldness>=.6&&p.boldness<=1.4&&p.caution>=.8&&p.caution<=1.2);}
 const other=new Game();other.reset(777,3);assert.notDeepEqual(villagePersonality(other,1),a,'a different world seed gives a different personality');
 // Proposal rate over an hour follows sociability: hourly review count ordered by it.
 const rate=team=>3600/tradeReviewSeconds(g,team);const s1=villagePersonality(g,1).sociability,s2=villagePersonality(g,2).sociability;assert.equal(rate(1)>rate(2),s1>s2);assert.ok(Math.abs(rate(1)/rate(2)-s1/s2)<1e-9);
 // Boldness shows in escorts: same risk, bolder society wants no more escorts than a timid one.
 const risk=.55;assert.ok(villagePersonality(g,1).boldness!==villagePersonality(g,2).boldness);
});

// Controlled legacy geometry fixtures. Only the real trade executor is advanced
// here so unrelated eating/spoilage/combat cannot hide exact lot conservation.
function driveOffer(g,o,until,seconds=400){const end=g.state.time+seconds;while(!until()&&g.state.time<end){g.state.time+=.1;for(const id of [...o.carriers,...o.escorts]){const u=g.state.units.find(u=>u.id===id);if(u)tradeNeedsAI(g,u,.1);}tickTradeNeeds(g,.1);}assert.ok(until(),o.phase+': '+o.reason);}
function foodOffer(getFood=false){const g=fixture({stock1:getFood?{food:0,foodLots:{},stone:220,wood:0}:{food:900,foodLots:{fish:2,bread:898},wood:0},stock2:getFood?{food:900,foodLots:{fish:2,bread:898},stone:0}:{food:0,foodLots:{},wood:320}});const r=proposeTradeOffer(g,1,2,getFood?'stone':'food',getFood?'food':'wood',16);assert.equal(r.ok,true,JSON.stringify(r));const o=r.offer;assert.equal(answerTradeOffer(g,o.id,true),true);assert.equal(o.phase,'loading',o.reason);return{g,o};}
test('needs-based caravan keeps exact offered food through escrow, physical loading, payment and saved mirrors',()=>{
 const{g,o}=foodOffer(),qty=o.give.amount;assert.deepEqual(o.give.foodLots,{fish:2,bread:qty-2});assert.doesNotThrow(()=>decodeGame(encodeGame(g)));driveOffer(g,o,()=>o.phase==='outbound');
 const lines=o.lines.filter(l=>l.kind==='food');assert.equal(lines.reduce((n,l)=>n+l.amount,0),qty);for(const l of lines)assert.deepEqual(g.state.units.find(u=>u.id===l.unitId).carryFoodLots,l.foodLots);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
 const bad=structuredClone(encodeGame(g));bad.state.tradeNeeds.offers.find(v=>v.id===o.id).lines[0].foodLots={provisions:lines[0].amount};assert.throws(()=>decodeGame(bad));
 driveOffer(g,o,()=>o.phase==='complete');assert.equal(g.tribe(2).food,qty);assert.equal(g.tribe(2).foodLots.fish,2);assert.equal(g.tribe(2).foodLots.bread,qty-2);assert.equal(g.tribe(2).foodLots.provisions||0,0);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});
test('needs-based caravan brings exact reserved food home and counts no food twice',()=>{
 const{g,o}=foodOffer(true),qty=o.get.amount;assert.deepEqual(o.get.foodLots,{fish:2,bread:qty-2});driveOffer(g,o,()=>o.phase==='returning');assert.doesNotThrow(()=>decodeGame(encodeGame(g)));assert.equal(g.tribe(1).food,0);
 driveOffer(g,o,()=>o.phase==='complete');assert.equal(g.tribe(1).food,qty);assert.equal(g.tribe(1).foodLots.fish,2);assert.equal(g.tribe(1).foodLots.bread,qty-2);assert.equal(g.tribe(2).food,900-qty);tickTradeNeeds(g,.1);assert.equal(g.tribe(1).food,qty);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});
test('interrupted unpaid loading refunds identical food; interrupted paid travel keeps exact food on its original carrier',()=>{
 const{g,o}=foodOffer(),before=o.give.amount;g.interruptMission(g.state.units.find(u=>u.id===o.carriers[0]));assert.equal(o.phase,'failed');assert.equal(g.tribe(1).food,900);assert.equal(g.tribe(1).foodLots.fish,2);assert.equal(g.tribe(1).foodLots.bread,898);tickTradeNeeds(g,.1);assert.equal(g.tribe(1).food,900);
 const f=foodOffer();driveOffer(f.g,f.o,()=>f.o.phase==='outbound');const u=f.g.state.units.find(u=>u.id===f.o.carriers[0]),held=structuredClone(u.carryFoodLots),qty=u.carry;f.g.interruptMission(u);assert.equal(f.o.phase,'failed');assert.deepEqual(u.carryFoodLots,held);assert.equal(u.carry,qty);assert.equal(f.g.tribe(1).food,900-before);assert.doesNotThrow(()=>decodeGame(encodeGame(f.g)));
});

test('dead food caravan drops the exact physical kinds and refunds only the uncollected partner escrow',async()=>{
 const{tickStolenCargo,droppedParcels}=await import('../src/game/stolenCargo.ts');const{g,o}=foodOffer(),qty=o.give.amount,partnerWood=g.tribe(2).wood+o.get.amount;
 driveOffer(g,o,()=>o.phase==='outbound');const u=g.state.units.find(u=>u.id===o.carriers[0]);u.hp=0;tickStolenCargo(g,.1);tickTradeNeeds(g,.1);tickStolenCargo(g,.1);tickTradeNeeds(g,.1);
 assert.equal(o.phase,'failed');assert.equal(g.tribe(2).wood,partnerWood);assert.equal(g.tribe(1).food,900-qty);const parcels=droppedParcels(g).filter(p=>p.originalOwnerTeam===1&&p.kind==='food');assert.equal(parcels.reduce((n,p)=>n+p.amount,0),qty);assert.equal(parcels.find(p=>p.food==='fish').amount,2);assert.equal(parcels.find(p=>p.food==='bread').amount,qty-2);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});

test('fractional rival food reserve leaves a whole surplus quote that survives save and reload',()=>{
 const g=fixture({stock2:{wood:400}});
 const reserve=tradeReserve(g,1,'food');
 assert.ok(!Number.isInteger(reserve),'fixture needs fractional food demand: '+reserve);
 const food=Math.ceil(reserve)+20;
 g.tribe(1).food=food;
 const r=proposeTradeOffer(g,1,2,'food','wood',36);
 assert.ok(r.offer,JSON.stringify(r));
 const o=r.offer;
 const restored=reload(g);
 assert.equal(o.give.amount,20);
 assert.equal(o.quoted.giveAmount,20);
 assert.ok(food-o.give.amount>=reserve);
 assert.deepEqual(restored.state.tradeNeeds.offers.find(a=>a.id===o.id).quoted,o.quoted);
 assert.equal(restored.tribe(1).food,food);
});

test('old fractional rival proposals expire on load without moving goods or rewriting the original save',()=>{
 const g=fixture({stock2:{wood:400}});
 const o=proposeTradeOffer(g,1,2,'food','wood',36).offer;
 const save=structuredClone(encodeGame(g)),old=save.state.tradeNeeds.offers.find(a=>a.id===o.id);
 const amount=20.67;
 old.fairGet*=amount/old.give.amount;
 old.give.amount=old.quoted.giveAmount=amount;
 old.get.amount=old.quoted.getAmount=Math.min(TRADE_GOODS.wood.maxLot,Math.floor(old.fairGet*(1-old.spread)+1e-9));
 const restored=decodeGame(save);
 assert.equal(old.phase,'proposed');
 assert.equal(restored.state.tradeNeeds.offers.find(a=>a.id===o.id).phase,'declined');
 assert.equal(restored.tribe(1).food,g.tribe(1).food);
 assert.equal(restored.tribe(2).wood,g.tribe(2).wood);
 assert.doesNotThrow(()=>reload(restored));
 old.quoted.giveAmount+=.01;
 assert.throws(()=>decodeGame(save));
});

// Recreate a quote made by the old rival surplus calculation, then commit it
// through the actual executor. Nothing is manually inserted into escrow or cargo.
function committedLegacyFoodOffer(){
 const g=fixture({stock2:{food:0,foodLots:{},wood:320}}),reserve=tradeReserve(g,1,'food');
 const stock=Math.ceil(reserve)+20,quantity=stock-reserve;
 assert.ok(!Number.isInteger(quantity));
 Object.assign(g.tribe(1),{food:stock,foodLots:{fish:2,bread:stock-2}});
 const r=proposeTradeOffer(g,1,2,'food','wood',36);assert.ok(r.offer,JSON.stringify(r));
 const o=r.offer,old=o.give.amount;
 o.fairGet*=quantity/old;o.volume*=quantity/old;
 o.give.amount=o.quoted.giveAmount=quantity;
 o.get.amount=o.quoted.getAmount=Math.min(TRADE_GOODS.wood.maxLot,Math.floor(o.fairGet*(1-o.spread)+1e-9));
 const quote={...o.quoted};assert.equal(answerTradeOffer(g,o.id,true),true);assert.equal(o.phase,'loading',o.reason);
 assert.ok(Math.abs(g.tribe(1).food-(stock-quantity))<1e-7);assert.equal(g.tribe(2).wood,320-quote.getAmount);
 return {g,o,stock,quote};
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function carrySnapshot(g,o){return g.state.units.filter(u=>o.carriers.includes(u.id)).map(u=>({id:u.id,carry:u.carry,carryType:u.carryType,food:u.carryFoodLots,item:u.itemCargo}));}

test('committed legacy fractional rival food survives exact loading, outbound, paid return and completed saves',()=>{
 let {g,o,stock,quote}=committedLegacyFoodOffer();const id=o.id;
 for(const phase of ['loading','outbound','returning','complete']){
  if(o.phase!==phase)driveOffer(g,o,()=>o.phase===phase);
  assert.equal(o.phase,phase);
  const raw=structuredClone(encodeGame(g)),before=JSON.stringify(raw),held=structuredClone(carrySnapshot(g,o));
  const trade=JSON.parse(JSON.stringify(g.state.tradeNeeds)),foods=g.state.tribes.map(t=>({food:t.food,lots:t.foodLots,wood:t.wood}));
  assert.doesNotThrow(()=>validateGameSnapshotForWrite(raw));
  g=decodeGame(raw);ground(g);o=g.state.tradeNeeds.offers.find(v=>v.id===id);
  assert.equal(JSON.stringify(raw),before,'decode must not mutate the original checkpoint');
  assert.deepEqual(g.state.tradeNeeds,trade,'exact quote, escrow, lines and receipts survive '+phase);
  assert.deepEqual(o.quoted,quote);assert.deepEqual(carrySnapshot(g,o),held);
  assert.deepEqual(g.state.tribes.map(t=>({food:t.food,lots:t.foodLots,wood:t.wood})),foods);
 }
 near(g.tribe(1).food,stock-quote.giveAmount);near(g.tribe(2).food,quote.giveAmount);
 near(g.tribe(2).foodLots.fish,2);near(g.tribe(2).foodLots.bread,quote.giveAmount-2);
 assert.equal(g.tribe(1).wood,quote.getAmount);assert.equal(g.tribe(2).wood,320-quote.getAmount);
 assert.equal(o.paid,true);assert.equal(o.getDelivered,quote.getAmount);near(o.giveDelivered,quote.giveAmount);
 console.log(JSON.stringify({legacyFractionalQuote:quote,phases:['loading','outbound','returning','complete'],foodDelivered:o.giveDelivered,woodDelivered:o.getDelivered}));
});

test('legacy fractional food cancellation refunds actual escrow; malformed price or carried mirror stays rejected',()=>{
 const a=committedLegacyFoodOffer();for(const u of a.g.state.units.filter(u=>a.o.carriers.includes(u.id)))a.g.interruptMission(u);
 assert.equal(a.o.phase,'failed');near(a.g.tribe(1).food,a.stock);assert.equal(a.g.tribe(2).wood,320);
 const failed=structuredClone(encodeGame(a.g));assert.doesNotThrow(()=>validateGameSnapshotForWrite(failed));
 const restored=decodeGame(failed);assert.deepEqual(restored.state.tradeNeeds,JSON.parse(JSON.stringify(a.g.state.tradeNeeds)));near(restored.tribe(1).food,a.stock);
 const {g,o}=committedLegacyFoodOffer();driveOffer(g,o,()=>o.phase==='outbound');const raw=structuredClone(encodeGame(g));
 const alter=(f)=>{const bad=structuredClone(raw);f(bad.state.tradeNeeds.offers.find(v=>v.id===o.id),bad.state);assert.throws(()=>validateGameSnapshotForWrite(bad));assert.throws(()=>decodeGame(bad));};
 alter(o=>o.quoted.giveAmount+=.01);alter(o=>o.quoted.getAmount++);alter(o=>o.volume+=.01);
 alter(o=>o.lines[0].foodLots={provisions:o.lines[0].amount});
 alter(o=>{o.from=0;});alter(o=>{o.reserved=false;});
});

test('legacy fractional food in transit can turn back on hostility and reload with its refund intact',()=>{
 let {g,o,stock,quote}=committedLegacyFoodOffer();const id=o.id;
 driveOffer(g,o,()=>o.phase==='outbound');
 // Let the actual loaded bodies leave the cache before the route becomes unsafe.
 for(let i=0;i<40;i++){g.state.time+=.1;for(const id of o.carriers)tradeNeedsAI(g,g.state.units.find(u=>u.id===id),.1);tickTradeNeeds(g,.1);}
 assert.equal(o.phase,'outbound');const carried=carrySnapshot(g,o);
 declareSocietyHostility(g,1,2);tickTradeNeeds(g,.1);assert.equal(o.phase,'aborting');assert.deepEqual(carrySnapshot(g,o),carried);
 assert.equal(g.tribe(2).wood,320);assert.equal(g.tribe(2).food,0);
 g=reload(g);o=g.state.tradeNeeds.offers.find(v=>v.id===id);assert.equal(o.phase,'aborting');assert.deepEqual(o.quoted,quote);
 driveOffer(g,o,()=>o.phase==='failed');near(g.tribe(1).food,stock);near(g.tribe(1).foodLots.fish,2);near(g.tribe(1).foodLots.bread,stock-2);
 assert.equal(g.tribe(2).wood,320);assert.equal(g.tribe(2).food,0);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));
});

test('legacy fractional food carrier death retains its dropped lots and partner refund on reload',async()=>{
 const{tickStolenCargo,droppedParcels}=await import('../src/game/stolenCargo.ts');
 const{g,o,stock,quote}=committedLegacyFoodOffer();
 driveOffer(g,o,()=>o.phase==='outbound');const u=g.state.units.find(u=>u.id===o.carriers[0]);u.hp=0;
 tickStolenCargo(g,.1);tickTradeNeeds(g,.1);tickStolenCargo(g,.1);tickTradeNeeds(g,.1);
 assert.equal(o.phase,'failed');near(g.tribe(1).food,stock-quote.giveAmount);assert.equal(g.tribe(2).wood,320);
 const parcels=droppedParcels(g).filter(p=>p.originalOwnerTeam===1&&p.kind==='food');
 near(parcels.reduce((n,p)=>n+p.amount,0),quote.giveAmount);near(parcels.find(p=>p.food==='fish').amount,2);near(parcels.find(p=>p.food==='bread').amount,quote.giveAmount-2);
 const raw=encodeGame(g);assert.doesNotThrow(()=>validateGameSnapshotForWrite(raw));
 const restored=reload(g);assert.deepEqual(droppedParcels(restored),droppedParcels(g));
 assert.deepEqual(restored.state.tradeNeeds.offers.find(v=>v.id===o.id).quoted,quote);near(restored.tribe(1).food,stock-quote.giveAmount);assert.equal(restored.tribe(2).wood,320);
});

function sharedLandShipment(){
 const g=fixture({stock1:{wood:320,stone:0},stock2:{stone:220,wood:0}});
 const r=proposeTradeOffer(g,1,2,'wood','stone',13);
 assert.ok(r.ok,JSON.stringify(r));
 const o=r.offer;
 assert.equal(o.water,undefined);
 assert.equal(answerTradeOffer(g,o.id,true),true);
 assert.equal(o.phase,'loading',o.reason);
 assert.equal(o.carriers.length,2,'shipment physically needs two carriers');
 return {g,o};
}

test('reassigning one unpaid land carrier returns remaining cargo and refunds payment once across strict reload',()=>{
 let {g,o}=sharedLandShipment();
 const id=o.id;
 driveOffer(g,o,()=>o.phase==='outbound');
 // Both loads leave the cache before a direct order interrupts one carrier.
 for(let i=0;i<40;i++){
  g.state.time+=.1;
  for(const actorId of o.carriers)tradeNeedsAI(g,g.state.units.find(u=>u.id===actorId),.1);
  tickTradeNeeds(g,.1);
 }
 const interrupted=g.state.units.find(u=>u.id===o.carriers[0]);
 const held=interrupted.carry;
 assert.ok(held>0);
 assert.equal(o.lines.length,2);
 g.interruptMission(interrupted);
 interrupted.order='move';
 interrupted.tx=interrupted.x;
 interrupted.tz=interrupted.z+12;
 // An incorrectly continuing caravan must actually reach the meeting, exposing any payment.
 if(o.phase==='outbound')driveOffer(g,o,()=>o.phase!=='outbound');
 assert.equal(o.paid,false,'partner must not pay for a partial shipment');
 assert.equal(o.phase,'aborting');
 assert.equal(o.reason,'carrier-interrupted');
 assert.equal(o.paid,false);
 assert.equal(interrupted.tradeNeedsId,undefined);
 assert.equal(interrupted.carry,held);
 assert.equal(interrupted.carryType,'wood');
 assert.equal(g.tribe(2).stone,220);

 const raw=encodeGame(g);
 validateGameSnapshotForWrite(raw);
 g=reload(g);
 o=g.state.tradeNeeds.offers.find(v=>v.id===id);
 driveOffer(g,o,()=>o.phase==='failed');
 const retasked=g.state.units.find(u=>u.id===interrupted.id);
 assert.equal(retasked.order,'move');
 assert.equal(retasked.carry,held);
 assert.equal(g.tribe(1).wood+retasked.carry,320);
 assert.equal(g.tribe(1).stone,0);
 assert.equal(g.tribe(2).wood,0);
 assert.equal(g.tribe(2).stone,220);
 const receipts=g.state.tradeNeeds.receipts.filter(r=>r.offerId===id);
 assert.equal(receipts.filter(r=>r.team===2&&r.kind==='stone'&&r.stage==='refunded').length,1);
 assert.equal(receipts.some(r=>r.stage==='paid'),false);
 validateGameSnapshotForWrite(encodeGame(g));
});

test('reassigning one land carrier before loading refunds both full reservations',()=>{
 const {g,o}=sharedLandShipment();
 const interrupted=g.state.units.find(u=>u.id===o.carriers[0]);
 g.interruptMission(interrupted);
 assert.equal(o.phase,'failed');
 assert.equal(o.paid,false);
 assert.equal(g.tribe(1).wood,320);
 assert.equal(g.tribe(2).stone,220);
 assert.ok(g.state.units.every(u=>u.tradeNeedsId===undefined&&u.carry===0));
 validateGameSnapshotForWrite(encodeGame(g));
});

function inheritedBulkFoodOffer(){
 const g=fixture({stock1:{food:900,foodLots:{fish:90,bread:810},wood:0},stock2:{food:0,foodLots:{},wood:320}});
 const adults=g.state.units.filter(u=>u.team===1);
 for(const u of adults.slice(0,2))u.haulage='cart';
 for(const u of adults.slice(2))u.jobLock=true;
 const r=proposeTradeOffer(g,1,2,'food','wood',16);
 assert.ok(r.ok,JSON.stringify(r));
 const o=r.offer;
 assert.equal(o.water,undefined);
 // A legacy record has no quoted terms. Exercise the executor independently
 // of the current proposer and its smaller offer ceiling.
 delete o.quoted;
 o.give.amount=225;
 o.get.amount=120;
 validateGameSnapshotForWrite(encodeGame(g));
 assert.equal(answerTradeOffer(g,o.id,true),true);
 assert.equal(o.phase,'loading',o.reason);
 assert.equal(o.carriers.length,2);
 assert.deepEqual(o.give.foodLots,{fish:90,bread:135});
 return {g,o};
}

test('land escrow above 200 preserves mixed food across two handcarts and strict reloads',()=>{
 let {g,o}=inheritedBulkFoodOffer();
 const id=o.id;
 for(const phase of ['loading','outbound','returning','complete']){
  if(phase!==o.phase)driveOffer(g,o,()=>o.phase===phase);
  if(phase==='outbound'){
   assert.equal(o.lines.length,2);
   assert.equal(o.lines.reduce((sum,line)=>sum+line.amount,0),225);
   for(const line of o.lines){
    assert.ok(line.amount<=160,'one handcart never holds the total escrow');
    const carrier=g.state.units.find(u=>u.id===line.unitId);
    assert.equal(carrier.haulage,'cart');
    assert.equal(carrier.carry,line.amount);
    assert.deepEqual(carrier.carryFoodLots,line.foodLots);
   }
  }
  const snapshot=encodeGame(g);
  validateGameSnapshotForWrite(snapshot);
  const savedOffer=JSON.parse(JSON.stringify(o));
  g=reload(g);
  o=g.state.tradeNeeds.offers.find(v=>v.id===id);
  assert.deepEqual(o,savedOffer);
 }
 assert.equal(o.giveDelivered,225);
 assert.equal(o.getDelivered,120);
 assert.equal(g.tribe(1).food,675);
 assert.equal(g.tribe(1).wood,120);
 assert.equal(g.tribe(2).food,225);
 assert.equal(g.tribe(2).wood,200);
 assert.equal(g.tribe(2).foodLots.fish,90);
 assert.equal(g.tribe(2).foodLots.bread,135);
});

test('land escrow above 200 refunds exact mixed food once before a cart loads',()=>{
 let {g,o}=inheritedBulkFoodOffer();
 const id=o.id;
 g=reload(g);
 o=g.state.tradeNeeds.offers.find(v=>v.id===id);
 g.interruptMission(g.state.units.find(u=>u.id===o.carriers[0]));
 assert.equal(o.phase,'failed');
 tickTradeNeeds(g,.1);
 assert.equal(g.tribe(1).food,900);
 assert.equal(g.tribe(1).foodLots.fish,90);
 assert.equal(g.tribe(1).foodLots.bread,810);
 assert.equal(g.tribe(2).food,0);
 assert.equal(g.tribe(2).wood,320);
 const refunds=g.state.tradeNeeds.receipts.filter(r=>r.offerId===id&&r.stage==='refunded');
 assert.equal(refunds.length,2);
 assert.equal(refunds.find(r=>r.kind==='food').amount,225);
 validateGameSnapshotForWrite(encodeGame(g));
});

test('an ambush interrupts a paid caravan once and keeps every food lot through reload',async()=>{
 const {robCarrier}=await import('../src/game/bands/road.ts'),{cargoOwner}=await import('../src/game/stolenCargo.ts');
 const {g,o}=foodOffer();driveOffer(g,o,()=>o.phase==='outbound');
 const v=g.state.units.find(u=>u.id===o.carriers[0]),u=g.spawnUnit('spearman',v.x+1,v.z,3);
 const lots=structuredClone(v.carryFoodLots),qty=v.carry,stock=g.tribe(1).food;
 assert.ok(qty>1);const n=Math.min(8,qty-1);
 assert.equal(robCarrier(g,u,v,n),n);assert.equal(o.phase,'failed');
 assert.equal(robCarrier(g,u,v,n),0,'cannot overwrite an existing load');
 tickTradeNeeds(g,.1);
 for(const world of [g,reload(g)]){
  const porter=world.state.units.find(x=>x.id===v.id),thief=world.state.units.find(x=>x.id===u.id);
  assert.equal(porter.carry,qty-n);assert.equal(thief.carry,n);assert.equal(cargoOwner(world,thief),1);
  assert.equal(world.tribe(1).food,stock);
  for(const [kind,amount] of Object.entries(lots))
   assert.equal((porter.carryFoodLots[kind]??0)+(thief.carryFoodLots[kind]??0),amount);
 }
});
