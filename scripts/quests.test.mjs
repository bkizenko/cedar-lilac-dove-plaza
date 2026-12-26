// Q1 quests and ambition ledger: off by default, deterministic, tutorial-safe, offers read from the live world, save round trip.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {reviewQuests,nextOffer,questOutcome,declineQuest,questsView,keepsCult,cultName,sanitizeQuestsState,QUEST_RULES} from '../src/game/quests/index.ts';
import {startTutorial} from '../src/game/tutorial.ts';
import {SAVE_VERSION} from '../src/game/constants.ts';

const fresh=(request)=>{const g=new Game();g.reset(4242,10,request);g.enterIsland();return g;};
const on=()=>fresh({questsVersion:1});
const enc=g=>JSON.parse(JSON.stringify(encodeGame(g)));
const later=(g,t)=>{g.state.time=t;};
/** a finished extra player hall far from home, plus enough people to want it */
function addHall(g,x,z){const h=g.makeBld('townhall',x,z,0);h.build=1;h.hp=h.maxHp;g.state.buildings.push(h);return h;}
function crowd(g,n){const h=g.campOf(0);if(!g.state.buildings.some(b=>b.team===0&&b.type==='townhall'))addHall(g,h.x,h.z);while(g.state.units.filter(u=>u.team===0&&u.hp>0).length<n)g.spawnUnit('worker',h.x+3,h.z+3,0);}
const camp=(g)=>g.state.buildings.find(b=>b.team===3&&b.raiderCamp);

test('save version unchanged; hooks and sanitizer registered',()=>{
 assert.equal(SAVE_VERSION,17);const r=registeredExtensions();
 assert.ok(r.ticks.includes('quests:review'));assert.ok(r.societyEvents.includes('quests:halls'));assert.ok(r.sanitizers.includes('quests:schema'));
});

test('off by default: no field, no save key, review does nothing',()=>{
 for(const g of [fresh(),fresh({questsVersion:0})]){assert.equal(g.state.quests,undefined);assert.equal(questsView(g),null);
  later(g,5000);const out=reviewQuests(g,true);assert.deepEqual(out,{closed:[],offered:[]});assert.ok(!('quests' in enc(g).state));}
 const g=on();assert.equal(g.state.quests.version,1);assert.deepEqual(g.state.quests.open,[]);
});

test('too early and tutorial: nothing offered',()=>{
 const g=on();crowd(g,12);later(g,100);assert.equal(reviewQuests(g,true).offered.length,0);
 const t=on();crowd(t,12);startTutorial(t.state);assert.ok(t.state.tutorial?.active);later(t,5000);assert.equal(reviewQuests(t,true).offered.length,0);
});

test('settlement goal: offered with enough people, completes when a second hall stands, ledger grows',()=>{
 const g=on();crowd(g,12);later(g,QUEST_RULES.firstOfferSeconds+1);
 const o=reviewQuests(g,true);const q=o.offered.find(x=>x.kind==='foundHall');assert.ok(q,'a foundHall offer');assert.equal(q.target,2);assert.equal(q.status,'open');
 const before=g.state.quests.ledger.land;
 addHall(g,g.campOf(0).x+300,g.campOf(0).z+300);later(g,g.state.time+10);
 const r=reviewQuests(g,true);assert.ok(r.closed.some(x=>x.id===q.id&&x.status==='done'));
 assert.equal(g.state.quests.open.some(x=>x.id===q.id),false);assert.equal(g.state.quests.ledger.land-before,10,'settleCity 6 + one claimLand 4');
 const land=g.state.quests.ledger.land;later(g,g.state.time+10);reviewQuests(g,true);assert.equal(g.state.quests.ledger.land,land,'a hall is credited only once');
});

test('raider camp quest: offered once the camp is known, done when it falls; cult camps carry a name',()=>{
 const g=on();const c=camp(g);assert.ok(c,'seeded world has a raider camp');
 g.state.units.length&&0;const s=g.state;s.conflict='balanced';
 // a unit of ours stands beside the camp: it is known
 g.spawnUnit('worker',c.x+4,c.z,0);later(g,QUEST_RULES.firstOfferSeconds+1);
 const offer=nextOffer(g,s.quests);assert.ok(offer);
 const q=reviewQuests(g,true).offered[0];assert.ok(q);
 assert.ok(['putDownCamp','putDownCult','foundHall'].includes(q.kind));
 const cultCamp=keepsCult(s.seed,c.id);
 if(!q.kind.startsWith('found')){assert.equal(q.kind,cultCamp?'putDownCult':'putDownCamp');assert.equal(q.target,c.id);assert.equal(q.team,3);
  if(cultCamp)assert.equal(q.cult,cultName(s.seed,c.id));
  assert.equal(questOutcome(g,q),undefined);c.hp=0;assert.equal(questOutcome(g,q),'done');later(g,s.time+10);reviewQuests(g,true);assert.ok(s.quests.closed.some(x=>x.id===q.id&&x.status==='done'));assert.ok(s.quests.ledger.military>0);}
});

test('quiet conflict setting offers no violent quest',()=>{
 const g=on();const c=camp(g);g.state.conflict='quiet';g.spawnUnit('worker',c.x+4,c.z,0);later(g,QUEST_RULES.firstOfferSeconds+1);
 const o=nextOffer(g,g.state.quests);assert.ok(!o||o.kind.startsWith('found'));
});

test('rival cult: put down by taking or razing its hall, or when the society falls',()=>{
 const g=on();const s=g.state;s.conflict='balanced';
 const rival=s.tribes.find(t=>t.id!==0&&t.id!==3&&t.alive);let hall=s.buildings.find(b=>b.team===rival.id&&b.type==='townhall');if(!hall){hall=g.makeBld('townhall',-250,250,rival.id);hall.build=1;hall.hp=hall.maxHp;s.buildings.push(hall);}assert.ok(hall);
 const q={id:1,kind:'putDownCult',status:'open',title:'t',text:'t',offeredAt:0,x:hall.x,z:hall.z,target:hall.id,team:rival.id,cult:'the Ash Choir',glory:'battleWon',gloryMult:3};
 assert.equal(questOutcome(g,q),undefined);
 hall.team=0;assert.equal(questOutcome(g,q),'done');hall.team=rival.id;
 hall.hp=0;assert.equal(questOutcome(g,q),'done');hall.hp=hall.maxHp;
 rival.alive=false;assert.equal(questOutcome(g,q),'done');
});

test('declining closes the quest and it is not offered again; open quests are capped',()=>{
 const g=on();crowd(g,12);later(g,QUEST_RULES.firstOfferSeconds+1);const q=reviewQuests(g,true).offered.find(x=>x.kind!=='ageGoal');assert.ok(q);
 assert.ok(declineQuest(g,q.id));assert.deepEqual(g.state.quests.open.map(x=>x.kind),['ageGoal'],'only the goal of the age, which has a place of its own, is left');assert.equal(g.state.quests.closed.at(-1).status,'lapsed');assert.equal(declineQuest(g,q.id),false);
 later(g,g.state.time+QUEST_RULES.offerGapSeconds+1);const again=reviewQuests(g,true).offered.find(x=>x.kind!=='ageGoal');assert.ok(!again||`${again.kind}:${again.target}`!==`${q.kind}:${q.target}`);
 assert.ok(g.state.quests.open.length<=QUEST_RULES.maxOpen);
});

test('offers are paced by the gap and deterministic for a seed',()=>{
 const run=()=>{const g=on();crowd(g,12);later(g,QUEST_RULES.firstOfferSeconds+1);const a=reviewQuests(g,true).offered.map(q=>q.title);later(g,g.state.time+1);const b=reviewQuests(g,true).offered.length;return {a,b};};
 const r1=run(),r2=run();assert.deepEqual(r1,r2);assert.equal(r1.b,0,'no second offer inside the gap');
});

test('view is plain second-person data with a bearing',()=>{
 const g=on();crowd(g,12);later(g,QUEST_RULES.firstOfferSeconds+1);reviewQuests(g,true);
 const v=questsView(g),rest=v.open.filter(x=>x.kind!=='ageGoal');assert.equal(rest.length,1);assert.equal(v.open.length,2);const q=rest[0];
 // BF2 (BT3-7): a found-a-hall quest with no suggested site has no place (where null) rather than '0 m south' of the hall
 if(q.where===null)assert.equal(q.kind,'foundHall');else{assert.ok(q.where.meters>=0);assert.match(q.where.compass,/north|south|east|west/);}assert.ok(typeof v.renown==='number');
});

test('save round trip keeps quests; malformed records are dropped, never a load failure',()=>{
 const g=on();crowd(g,12);later(g,QUEST_RULES.firstOfferSeconds+1);reviewQuests(g,true);g.state.quests.ledger.land=7;
 const back=decodeGame(enc(g));assert.deepEqual(back.state.quests,g.state.quests);
 const raw=enc(fresh());raw.state.quests={version:9};assert.equal(decodeGame(raw).state.quests,undefined);
 const raw2=enc(g);raw2.state.quests.open.push({id:'x'},null,7);raw2.state.quests.ledger={land:-5,military:'a'};raw2.state.quests.credited=[1,'a',2.5];
 const fixed=decodeGame(raw2).state.quests;assert.equal(fixed.open.length,g.state.quests.open.length);assert.equal(fixed.ledger.land,0);assert.deepEqual(fixed.credited,g.state.quests.credited.filter(Number.isInteger).concat([]).slice(0,0).concat([1]));
 const bad={quests:'x'};sanitizeQuestsState(bad);assert.equal(bad.quests,undefined);
});
