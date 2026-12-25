// Peace that shows who is winning: the account, what each side would sign, envoys, tribute by real carriers, towns that change hands again.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';import {mulberry32} from '../src/game/rng.ts';
import {openAccount,accountOf,standing,watchHalls,lostTo,countCampaign} from '../src/game/campaign/account.ts';
import {concludePeace,leaning,peaceOptions,peaceTalk,sendPeace,wisestOffer,validTerms,handTown,envoyHere} from '../src/game/campaign/terms.ts';
import {askingShare,concludeSale,landOptions,saleIssue,saleLeaning,townWorth,wisestBid} from '../src/game/campaign/land.ts';
import {agreeSocietyTruce,declareSocietyHostility,societyRelation} from '../src/game/societyRelations.ts';import {peaceIssue} from '../src/game/peace.ts';import {treatyIssue} from '../src/game/deals/rules.ts';import {equipStrangerForTrade} from '../src/game/encounters.ts';import {applyEngineCommand} from '../src/game/engineDispatch.ts';import {assessInvasion} from '../src/game/rivalInvasion.ts';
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
test('an envoy brings home a town: terms with a town in them really hand it over',{timeout:200000},()=>{
 const {g,H}=world(),w=accountOf(g,1,2);w.beaten=[0,3];w.fallen=[1,12];w.taken=[[999],[]];const id=H[2][1].id,r=sendPeace(g,{from:2,to:1,town:id,townFrom:2},1);assert.ok(r.ok,r.reason);let last='';
 for(let i=0;i<3000&&g.isFoe(1,2);i++){g.state.encounter=undefined;g.state.paused=false;g.step(.1);const v=g.state.units.find(u=>u.envoy)?.envoy;if(v)last=JSON.stringify([v.phase,v.reply,v.reason]);}
 assert.equal(g.state.buildings.find(b=>b.id===id).team,1,last);assert.ok(!g.isFoe(1,2));decodeGame(encodeGame(g));
});
test('the player sees how it stands, sends terms, and answers their envoy',{timeout:200000},()=>{
 const {g}=world(0,1);let k=peaceTalk(g,1);assert.ok(k.options.some(o=>o.id==='white')&&k.options.length>=4&&k.tale.length);assert.ok(applyEngineCommand(g,{kind:'peace-terms',team:1,option:'white'}).accepted);assert.ok(peaceTalk(g,1).sent);
 const {g:h}=world(0,1),w=accountOf(h,0,1);w.beaten=[3,0];w.fallen=[9,1];const r=sendPeace(h,{from:0,to:1,tribute:4},1);assert.ok(r.ok,r.reason);for(let i=0;i<3000&&!envoyHere(h);i++)h.step(.1);const e=envoyHere(h);assert.ok(e,'the envoy waits');assert.match(peaceTalk(h,1).waiting.words,/We pay/);
 assert.ok(applyEngineCommand(h,{kind:'answer-terms',envoyId:e.id,accept:true}).accepted);assert.ok(!h.isFoe(0,1));assert.equal(h.tribe(0).tribute.to,1);
});
test('a lost town is the first mark of the next war',()=>{
 const {g,H}=world();const far=H[1][1];far.pastTeams=[2];for(let i=0;i<20;i++){const u=g.spawnUnit('spearman',74+i%5,9+Math.floor(i/5),2);u.militia=true;u.maturesAt=0;}const a=assessInvasion(g,2);if(a.choice)assert.equal(a.choice.hall.id,far.id);else assert.fail(JSON.stringify(a));
});
const calm=(g,a,b)=>{g.state.warAccounts=[];agreeSocietyTruce(g,a,b,1e5);if(a===0||b===0)g.agreeTruce(a||b);};
const on=g=>{g.state.encounter=undefined;g.state.paused=false;g.step(.1);};/** what the last envoy was doing, for the message of a failed test */
const sayOf=(g,id,t0)=>{const e=g.state.units.find(u=>u.id===id);return JSON.stringify({after:Math.round(g.state.time-t0),alive:!!e&&e.hp>0,x:e&&Math.round(e.x),z:e&&Math.round(e.z),order:e?.order,why:e?.workReason,envoy:e?.envoy,carry:e?.carry,type:e?.type,has:['visit','trade','tributeJourney'].filter(k=>e?.[k]),all:g.state.units.filter(u=>u.envoy).map(u=>[u.id,u.team,u.hp,u.type,u.carry,u.envoy.team,u.envoy.phase])});};
test('in peace a town is bought: the seat is never for sale, a low price is refused, the logs are carried over',{timeout:200000},()=>{
 const {g,H}=world();calm(g,1,2);g.tribe(1).wood=2000;const h=H[2][1],q=p=>({from:1,to:2,pay:p,town:h.id,townFrom:2,sale:true}),w=townWorth(g,h);assert.equal(g.isFoe(1,2),false);assert.equal(saleIssue(g,q(w)),null);assert.ok(saleIssue(g,{...q(w),town:H[2][0].id}),'not the seat');
 assert.ok(saleLeaning(g,2,q(1))<0,'not for a song');const pay=Math.min(30,Math.ceil(w*askingShare(g,h,1)*1.4)+2);assert.ok(saleLeaning(g,2,q(pay))>0);const r=sendPeace(g,q(pay),1);assert.ok(r.ok,r.reason);assert.ok(decodeGame(encodeGame(g)).state.units.some(u=>u.envoy?.terms?.sale));
 const id=g.state.units.find(u=>u.envoy).id,t0=g.state.time,team=()=>g.state.buildings.find(b=>b.id===h.id).team;let last='';for(let i=0;i<3000&&team()===2;i++){on(g);const v=g.state.units.find(u=>u.id===id)?.envoy;if(v)last=JSON.stringify([v.phase,v.reply,v.reason,Math.round(v.talk)]);}assert.equal(team(),1,last+sayOf(g,id,t0)+' '+saleIssue(g,q(pay))+' '+saleLeaning(g,2,q(pay)));const t=g.tribe(1).tribute;assert.equal(t.to,2);for(let i=0;i<3000&&!t.paid;i++)on(g);assert.ok(t.paid>=20,'the first logs arrive');
 assert.equal(validTerms({...q(5),tribute:2}),false);g.state.buildings.find(b=>b.id===h.id).team=1;assert.ok(saleIssue(g,{from:1,to:2,pay:5,town:H[2][0].id,townFrom:2,sale:true}),'nobody sells the last one');
});
test('a poor and hungry owner sells for less, a sore one for more; a rival makes a bid that is taken',()=>{
 const {g,H}=world();calm(g,1,2);g.tribe(1).wood=3000;const h=H[2][1],a=askingShare(g,h,1);g.tribe(2).food=0;g.tribe(2).wood=0;const poor=askingShare(g,h,1);assert.ok(poor<a);h.pastTeams=[1];const q=wisestBid(g,1,2);assert.ok(q,'a town that was theirs is worth a bid');assert.ok(saleLeaning(g,2,q)>0);assert.ok(concludeSale(g,q).ok);
});
test('the player buys a town, and answers an envoy who wants his',{timeout:200000},()=>{
 const {g}=world(0,1);calm(g,0,1);g.tribe(0).wood=3000;g.tribe(1).wood=3000;const o=landOptions(g,1);assert.ok(o.some(x=>x.id==='land')&&o.some(x=>x.id==='land-sell'),JSON.stringify(o));assert.ok(peaceTalk(g,1).land);const r=applyEngineCommand(g,{kind:'peace-terms',team:1,option:'land-more'});assert.ok(r.accepted,r.reason);
 const {g:h}=world(0,1);calm(h,0,1);h.tribe(1).wood=3000;const q=landOptions(h,1).find(x=>x.id==='land-sell').terms;assert.ok(sendPeace(h,q,1).ok);const id=h.state.units.find(u=>u.envoy).id,t0=h.state.time;for(let i=0;i<3000&&!envoyHere(h);i++)on(h);const e=envoyHere(h);assert.ok(e,sayOf(h,id,t0));equipStrangerForTrade(h,e);assert.equal(e.carry,0,'an envoy is not a pedlar');decodeGame(encodeGame(h));assert.match(peaceTalk(h,1).waiting.words,/for the town/);
 const said=applyEngineCommand(h,{kind:'answer-terms',envoyId:e.id,accept:true});assert.ok(said.accepted,JSON.stringify(said)+sayOf(h,id,t0));assert.equal(h.state.buildings.find(b=>b.id===q.town).team,1);assert.equal(h.tribe(1).tribute.to,0);
});
test('a people bound for war signs no truce with its mark, and a host that can win is not sent home for a few logs',()=>{
 const {g,H}=world(0,1);calm(g,0,1);g.tribe(1).compactUntil=0;g.tribe(1).recoveryUntil=0;g.tribe(1).trust=0;const c={id:g.id(),team:1,target:0,hallId:H[0][0].id,x:H[0][0].x,z:H[0][0].z,phase:'scouting',since:g.state.time,createdAt:g.state.time,reason:'strength',aim:'rule',armyIds:[],initialArmy:0};
 assert.equal(peaceIssue(g,1,'whitePeace'),null);g.state.rivalInvasion={version:1,campaigns:[c]};assert.match(peaceIssue(g,1,'whitePeace'),/promise nothing/);assert.match(treatyIssue(g,0,1,{kind:'truce'}),/promise nothing/);
 const {g:h,H:K}=world(),pay={from:2,to:1,pay:4},was=leaning(h,1,pay),army=[];for(let i=0;i<14;i++){const u=h.spawnUnit('spearman',30+i%5,Math.floor(i/5),1);u.militia=true;u.maturesAt=0;army.push(u.id);}
 h.state.rivalInvasion={version:1,campaigns:[{...c,team:1,target:2,hallId:K[2][0].id,x:K[2][0].x,z:K[2][0].z,phase:'marching',armyIds:army,initialArmy:14}]};assert.ok(leaning(h,1,pay)<was-.15,`${was} ${leaning(h,1,pay)}`);assert.ok(leaning(h,1,{from:2,to:1,tribute:4,town:K[2][1].id,townFrom:2})>0,'for a town and tribute it would');
});
