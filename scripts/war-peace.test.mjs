// Peace that shows who is winning: the account, what each side would sign, envoys, tribute by real carriers, towns that change hands again.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';import {mulberry32} from '../src/game/rng.ts';
import {openAccount,accountOf,standing,watchHalls,lostTo,countCampaign} from '../src/game/campaign/account.ts';
import {concludePeace,leaning,peaceOptions,peaceTalk,sendPeace,wisestOffer,validTerms,handTown,envoyHere} from '../src/game/campaign/terms.ts';
import {declareSocietyHostility,societyRelation} from '../src/game/societyRelations.ts';import {applyEngineCommand} from '../src/game/engineDispatch.ts';import {assessInvasion} from '../src/game/rivalInvasion.ts';
function world(a=1,b=2){Math.random=mulberry32(9);const g=new Game();g.reset(123456,10,{siegeVersion:1});g.enterIsland();g.checkVictory=()=>{};g.world.heights.fill(4);g.vision.fill(2);Object.assign(g.state,{units:[],trees:[],wildlife:[],conflict:'quiet',time:4000,buildings:[]});
 const put=(type,x,z,t)=>{const q=g.makeBld(type,x,z,t);q.build=1;q.hp=q.maxHp;g.state.buildings.push(q);return q;};const H={};if(a!==0&&b!==0)put('townhall',400,400,0);
 for(const [t,s] of [[a,-1],[b,1]]){H[t]=[put('townhall',s*70,0,t),put('townhall',s*70,110,t)];put('hut',s*78,8,t);put('hut',s*78,118,t);Object.assign(g.tribe(t),{alive:true,food:6000,wood:400,age:1});for(let i=0;i<8;i++)for(const h of H[t]){const u=g.spawnUnit(i<3?'spearman':'worker',h.x+4+i%4,h.z+5+Math.floor(i/4),t);u.maturesAt=0;u.homeHall=h.id;if(i<3)u.militia=true;}}
 g.rebuildWalk();g.state.observedSettlements=[];for(const [me,you] of [[a,b],[b,a]])for(const h of H[you])g.state.observedSettlements.push({version:1,observer:me,owner:you,siteId:h.id,x:h.x,z:h.z,observedAt:g.state.time,witnessId:g.state.units[0].id,active:true});
 declareSocietyHostility(g,a,b);if(a===0||b===0)g.makeHostile(a||b);openAccount(g,a,b);watchHalls(g);return{g,H};}
test('an even war ends in just stopping; a won war ends in tribute or a town, and the beaten would sign what the victor would not',()=>{
 const {g}=world(),w=accountOf(g,1,2);assert.ok(Math.abs(standing(g,1,2))<.12);assert.ok(leaning(g,2,{from:2,to:1,town:1,townFrom:2})<0,'nobody gives a town for nothing');
 w.beaten=[0,3];w.fallen=[2,12];w.taken=[[999],[]];assert.ok(standing(g,1,2)>.6);assert.ok(standing(g,2,1)<-.6);
 const o=peaceOptions(g,1,2),get=id=>o.find(x=>x.id===id);assert.equal(get('tribute').mood,'yes');assert.ok(leaning(g,1,get('white').terms)<0,'the winner does not just go home');
 const q=wisestOffer(g,1,2);assert.ok(q.from===2&&(q.tribute||q.town),JSON.stringify(q));assert.ok(validTerms(q));assert.ok(!validTerms({from:1,to:1}));
});
test('a beaten people with one town can still buy peace',()=>{const {g,H}=world();g.state.buildings=g.state.buildings.filter(b=>b.id!==H[2][1].id);const w=accountOf(g,1,2);w.beaten=[0,3];w.fallen=[0,12];w.taken=[[999],[]];assert.ok(peaceOptions(g,2,1).some(o=>o.mood!=='no'),JSON.stringify(peaceOptions(g,2,1)));});
test('a town handed over keeps its houses and people, remembers its old lords, and is a reason to come back',()=>{
 const {g,H}=world(),id=H[2][1].id,people=g.state.units.filter(u=>u.homeHall===id).length,r=concludePeace(g,{from:2,to:1,town:id,townFrom:2});assert.ok(r.ok,r.reason);
 const h=g.state.buildings.find(b=>b.id===id);assert.equal(h.team,1);assert.ok(g.state.units.filter(u=>u.homeHall===id&&u.team===1).length>=people-2,'its people stay');watchHalls(g);assert.deepEqual(h.pastTeams,[2]);assert.equal(lostTo(g,2,1).length,1);
 assert.ok(!g.isFoe(1,2));assert.ok(societyRelation(g,2,1).grievance>.2,'it is not forgotten');assert.equal(accountOf(g,1,2),undefined);
 declareSocietyHostility(g,2,1);openAccount(g,2,1);assert.ok(peaceOptions(g,2,1).some(o=>o.id==='buy'),'it can be bought back');assert.ok(handTown(g,id,2));watchHalls(g);assert.deepEqual(g.state.buildings.find(b=>b.id===id).pastTeams,[2,1]);
 const s=decodeGame(encodeGame(g)).state;assert.deepEqual(s.buildings.find(b=>b.id===id).pastTeams,[2,1]);assert.equal(s.warAccounts.length,1);
});
test('an envoy walks there, they sign, and people carry the tribute to the other hall',{timeout:200000},()=>{
 const {g}=world(),w=accountOf(g,1,2);w.beaten=[0,3];w.fallen=[1,10];w.taken=[[999],[]];const r=sendPeace(g,{from:2,to:1,tribute:2},1);assert.ok(r.ok,r.reason);assert.equal(sendPeace(g,{from:2,to:1},1).ok,false,'one at a time');
 const back=decodeGame(encodeGame(g));assert.ok(back.state.units.some(u=>u.envoy?.terms?.tribute===2),'terms are saved');
 for(let i=0;i<3000&&g.isFoe(1,2);i++)g.step(.1);assert.ok(!g.isFoe(1,2),'signed');const t=g.tribe(2).tribute;assert.equal(t.to,1);decodeGame(encodeGame(g));
 for(let i=0;i<3000&&!t.paid;i++)g.step(.1);assert.ok(t.paid>=20,'brought by hand');
});
test('the player sees how it stands, sends terms, and answers their envoy',{timeout:200000},()=>{
 const {g}=world(0,1);let k=peaceTalk(g,1);assert.ok(k.options.some(o=>o.id==='white')&&k.options.length>=4&&k.tale.length);assert.ok(applyEngineCommand(g,{kind:'peace-terms',team:1,option:'white'}).accepted);assert.ok(peaceTalk(g,1).sent);
 const {g:h}=world(0,1),w=accountOf(h,0,1);w.beaten=[3,0];w.fallen=[9,1];const r=sendPeace(h,{from:0,to:1,tribute:4},1);assert.ok(r.ok,r.reason);for(let i=0;i<3000&&!envoyHere(h);i++)h.step(.1);const e=envoyHere(h);assert.ok(e,'the envoy waits');assert.match(peaceTalk(h,1).waiting.words,/We pay/);
 assert.ok(applyEngineCommand(h,{kind:'answer-terms',envoyId:e.id,accept:true}).accepted);assert.ok(!h.isFoe(0,1));assert.equal(h.tribe(0).tribute.to,1);
});
test('a lost town is the first mark of the next war',()=>{
 const {g,H}=world();const far=H[1][1];far.pastTeams=[2];for(let i=0;i<20;i++){const u=g.spawnUnit('spearman',74+i%5,9+Math.floor(i/5),2);u.militia=true;u.maturesAt=0;}const a=assessInvasion(g,2);if(a.choice)assert.equal(a.choice.hall.id,far.id);else assert.fail(JSON.stringify(a));
});
