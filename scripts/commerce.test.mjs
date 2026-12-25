import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {SEGS} from '../src/game/constants.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {declareSocietyHostility} from '../src/game/societyRelations.ts';
import {bargains,sheetOf,forgetSheet,COMMERCE} from '../src/game/commerce/worth.ts';
import {bondOf,commerceOf,dealKept,standingRoute,tickTies} from '../src/game/commerce/ties.ts';
import {bestOffers,takeOffer} from '../src/game/commerce/offers.ts';
import {tickAutoTrade} from '../src/game/autoTrade.ts';
import {proposeBargain,proposeTradeOffer,reviewTradeOf,TRADE_GOODS} from '../src/game/tradeNeeds.ts';
import {applyPlayerTradeCommand} from '../src/game/playerTrade.ts';
/** Dry flat ground; the player at 0, two peoples at `far` and further round. Everybody knows everybody's hall. */
function land({far=200,stores=[{},{},{}],people=20}={}){
 const g=new Game();g.reset(123456,3);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.autoWorkEnabled=false;g.state.weather='clear';g.state.weatherT=1e4;g.state.raidT=1e4;g.state.conflict='quiet';g.seaT=1e9;g.calamityT=1e9;g.state.livestock=[];g.state.wildlife=[];
 const wood={...g.state.trees[0]},rock={...g.state.stones[0]};for(const k of ['trees','stones','forage','fish','copper','iron'])g.state[k]=[];
 for(const t of g.state.tribes)Object.assign(t,{food:9000,foodLots:{provisions:9000},wood:0,stone:0,copper:0,iron:0,aggro:0,hostile:false,trust:.6,tension:0,thinkT:1e4,age:1,items:{}});
 const at=[[0,0],[far,0],[0,far]];
 at.forEach(([x,z],t)=>{Object.assign(g.tribe(t),stores[t]);g.state.buildings.push(g.makeBld('townhall',x,z,t));for(let i=0;i<people;i++)g.spawnUnit('worker',x+8+(i%8)*1.5,z+8+Math.floor(i/8)*1.5,t).order='idle';
  for(let i=0;i<8;i++){g.state.trees.push({...wood,id:g.id(),x:x+30+i,z:z-30,y:4,amount:wood.maxAmt});g.state.stones.push({...rock,id:g.id(),x:x-30-i,z:z-30,y:4,amount:rock.maxAmt});}});
 for(let i=0;i<g.world.heights.length;i++)g.world.heights[i]=4;g.world.rivers=[];g.world.features=[];g.rebuildWalk();for(const u of g.state.units)u.y=4;for(const b of g.state.buildings)b.y=4;
 const halls=g.state.buildings.filter(b=>b.type==='townhall');g.state.observedSettlements=[];for(const a of [0,1,2])for(const h of halls)if(h.team!==a)g.state.observedSettlements.push({version:1,observer:a,owner:h.team,siteId:h.id,x:h.x,z:h.z,observedAt:g.state.time,witnessId:g.state.units.find(u=>u.team===a).id,active:true});
 g.state.coastalTradeReviewAt=1e8;g.state.scoutTimer=1000;g.state.visitorTimer=900;void SEGS;return g;}
const drive=(g,s,until=()=>false)=>{const end=g.state.time+s;while(g.state.time<end&&!until()){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);};

test('nobody walks far for a few stones, and what both can dig at home is not worth a journey at all',()=>{
 const g=land({far:400,stores:[{},{stone:300,wood:300},{stone:300,wood:300}]});
 for(const b of bargains(g,1,2,{},9))assert.ok(b.give.kind!=='stone'||b.get.kind!=='wood','stone for logs over 400 m between peoples who have both');
 // whatever is sent pays for the hands that carry it, on both sides
 const h=land({far:300,stores:[{},{stone:1400,wood:0},{wood:1400,stone:0}]}),b=bargains(h,1,2)[0];assert.ok(b,'a real shortage on both sides is worth it');
 assert.ok(b.gainFrom>=COMMERCE.share*b.seconds&&b.gainTo>=COMMERCE.least*.5,JSON.stringify(b));assert.ok(b.get.amount>8*2&&b.carriers>=2,JSON.stringify(b));
});
test('worked goods are worth a longer walk than raw stone',()=>{
 const reach=(give,get)=>{let far=0;for(const d of [80,160,240,320,400,480]){const g=land({far:d,stores:[{},give,get]});if(bargains(g,1,2).length)far=d;}return far;};
 const raw=reach({stone:500,wood:200},{wood:500,stone:200}),fine=reach({items:{cloth:60,bronze:30}},{items:{pottery:60,hideCoat:30},copper:60});
 assert.ok(fine>raw,`cloth and bronze ${fine} m, stone and logs ${raw} m`);
});
test('the more two peoples trade the better it gets for both, and war ends it',()=>{
 const stores=[{},{stone:900,items:{cloth:40}},{wood:900,items:{pottery:40}}],g=land({far:260,stores}),before=bargains(g,1,2,{give:'cloth',get:'wood'})[0];assert.ok(before);
 for(let i=0;i<5;i++)dealKept(g,1,2,'cloth','wood',60);
 assert.ok(bondOf(g,1,2)>.7&&bondOf(g,2,1)===bondOf(g,1,2));assert.deepEqual(standingRoute(g,1,2)?.give,'cloth');
 const after=bargains(g,1,2,{give:'cloth',get:'wood'})[0];assert.ok(after.gainFrom>before.gainFrom&&after.gainTo>before.gainTo,JSON.stringify([before,after]));assert.equal(after.standing,true);
 const again=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.ok(Math.abs(bondOf(again,1,2)-bondOf(g,1,2))<1e-9);assert.ok(standingRoute(again,1,2));
 const year=1800;g.state.time+=year*8;assert.ok(bondOf(g,1,2)<.55,'eight years without a visit');g.state.time-=year*8;
 declareSocietyHostility(g,1,2);tickTies(g);assert.equal(bondOf(g,1,2),0);assert.equal(commerceOf(g).pairs[0].route,undefined);assert.ok(commerceOf(g).pairs[0].deals<2);
});
test('rival with rival: a reckoned load is carried there and back, nothing is made or lost, and the tie is remembered',()=>{
 const g=land({far:120,stores:[{},{stone:1200,wood:0},{wood:1200,stone:0}]});
 const b=bargains(g,1,2)[0],r=proposeBargain(g,b);assert.ok(r.ok,r.reason);const o=r.offer;assert.equal(o.priced,true);
 drive(g,400,()=>['complete','failed','declined'].includes(o.phase));assert.equal(o.phase,'complete',o.reason);
 assert.equal(o.getDelivered,b.get.amount);assert.ok(o.giveDelivered===b.give.amount);assert.ok(bondOf(g,1,2)>.2);const sum=(stage,k)=>g.state.tradeNeeds.receipts.filter(r=>r.offerId===o.id&&r.stage===stage&&r.kind===k).reduce((n,r)=>n+r.amount,0);
 assert.equal(sum('paid',b.give.kind),b.give.amount);assert.equal(sum('delivered',b.get.kind),b.get.amount);
});
test('Auto answers a good offer by itself, refuses a bad one, and sends its own; by hand both wait for the player',()=>{
 const g=land({far:140,stores:[{wood:1400},{stone:1400,wood:0},{}]}),b=bargains(g,1,0)[0];assert.ok(b);const o=proposeBargain(g,b).offer;g.state.time=o.answerAt+1;
 assert.equal(tickAutoTrade(g),false);assert.equal(o.phase,'proposed');
 g.state.autoWorkEnabled=true;tickAutoTrade(g);assert.equal(o.phase,'loading',o.reason);
 const h=land({far:140,stores:[{wood:60},{food:9000,stone:0},{}]});h.state.autoWorkEnabled=true;const bad=proposeTradeOffer(h,1,0,'food','wood',30);assert.ok(bad.ok,bad.reason);h.state.time=bad.offer.answerAt+1;tickAutoTrade(h);assert.equal(bad.offer.phase,'declined');
 const k=land({far:140,stores:[{wood:1400},{stone:1400,wood:0},{}]});k.state.autoWorkEnabled=true;assert.equal(reviewTradeOf(k,0),true);const mine=k.state.tradeNeeds.offers.find(o=>o.from===0);assert.ok(mine&&mine.give.kind==='wood'&&mine.get.amount>8,JSON.stringify(mine));
});
test('the quick list: what is shown is what the other side takes, both ways, and one press starts it',()=>{
 const g=land({far:140,stores:[{wood:1400},{stone:1400,wood:0},{items:{cloth:60}}]}),list=bestOffers(g,0);assert.ok(list.length>=2,JSON.stringify(list));
 assert.ok(list.some(o=>o.carrier==='us')&&list.some(o=>o.carrier==='them'));
 const o=list[0],r=applyPlayerTradeCommand(g,{kind:'take-best-offer',key:o.key});assert.equal(r.accepted,true,r.reason);
 const t=g.state.tradeNeeds.offers.at(-1);assert.equal(t.phase,'loading');const ours=o.carrier==='us'?t.give:t.get;assert.equal(ours.kind,o.give.kind);assert.equal(ours.amount,o.give.amount);
 assert.equal(takeOffer(g,0,o.key).ok,false,'not twice');assert.equal(takeOffer(g,0,'nonsense').ok,false);
});
test('worked food is asked for by name and comes as what it is',()=>{
 const g=land({far:120,stores:[{},{food:9000,foodLots:{provisions:8000,cheese:1000}},{food:300,foodLots:{provisions:300},items:{cloth:40},copper:80}]});
 const b=bargains(g,1,2,{give:'food'},9).find(b=>b.give.dish==='cheese');assert.ok(b,'cheese goes to a hungry people that weaves');const o=proposeBargain(g,b).offer;g.state.time=o.answerAt+1;
 drive(g,300,()=>o.phase!=='proposed'&&o.phase!=='loading');assert.ok(o.lines.every(l=>l.kind!=='food'||l.foodLots.cheese===l.amount),JSON.stringify(o.lines));
 assert.doesNotThrow(()=>decodeGame(JSON.parse(JSON.stringify(encodeGame(g)))));assert.ok(sheetOf(g,1));forgetSheet(g,1);assert.ok(TRADE_GOODS.food);
});
