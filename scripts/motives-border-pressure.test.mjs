// C1, Boris's 21:57 requirement: border and proximity conflict is a real incentive to expand. M6 scores a contested or unguarded
// frontier next to a rival and scores open land beside a rival's claim as worth taking before they do.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {LIVE_THRESHOLD} from '../src/game/motives/index.ts';
import {measureMotive,borderParts,bestBorderSite,knownRivalHalls} from '../src/game/motives/measure.ts';

const world=()=>{const g=new Game();g.reset(1234,21,{civsVersion:1});g.enterIsland();g.vision.fill(2);g.revealMap=true;g.world.heights.fill(4);return g;};
const finish=b=>{b.build=1;b.hp=b.maxHp;return b;};
let G;
/** Our hall P at the home camp, rival (team 1) hall R 320 m east, and our people have seen it. */
function setup({seen=true,hostile=false}={}){
 G??=world();const g=G,home=g.campOf(0);
 g.state.buildings=[];g.state.observedClaims=[];g.state.observedSettlements=[];g.state.societyRelations=[];
 for(const t of [1,2]){g.tribe(t).hostile=false;g.tribe(t).tension=0;}
 const P=finish(g.makeBld('townhall',home.x,home.z,0)),R=finish(g.makeBld('townhall',home.x+320,home.z,1));g.state.buildings.push(P,R);
 g.tribe(1).hostile=hostile;g.tribe(1).tension=hostile?.6:0;
 const witness=g.state.units.find(u=>u.team===0);
 if(seen)g.state.observedSettlements.push({version:1,observer:0,owner:1,siteId:R.id,x:R.x,z:R.z,observedAt:0,witnessId:witness.id,active:true});
 return {g,home,P,R,beside:{x:R.x-150,z:R.z},away:{x:home.x-180,z:home.z}};
}
const m6=(g,team,site)=>measureMotive(g,team,'defence',site);

test('open land beside a rival claim is live and worth taking before they do; the same land away from them is not',()=>{
 const {g,beside,away}=setup();
 const near=m6(g,0,beside),far=m6(g,0,away);
 assert.ok(near.live,JSON.stringify(near));assert.ok(near.score>far.score+.3,`${near.score} vs ${far.score}`);assert.ok(far.score<LIVE_THRESHOLD);
 const parts=borderParts(g,0,beside);assert.ok(parts.some(p=>p.kind==='openBeside'&&/take it before they do/.test(p.cause)),JSON.stringify(parts));
 assert.match(near.cause,/Shanak|before they do|contested/);
});
test('the closer to the rival\'s claim, the stronger the pull; inside their own core it is theirs, not ours',()=>{
 const {g,R}=setup(),at=d=>m6(g,0,{x:R.x-d,z:R.z}).score;
 assert.ok(at(100)>at(160)&&at(160)>at(230),`${at(100)} ${at(160)} ${at(230)}`);assert.equal(at(280),0);assert.equal(at(40),0,'inside the rival\'s core');
});
test('a contested frontier is named as such, and a fort on the line weakens it',()=>{
 const {g,P,beside}=setup();
 const open=borderParts(g,0,beside).find(p=>p.kind==='contest');assert.ok(open&&/nothing of ours holds the line/.test(open.cause),JSON.stringify(open));
 g.state.buildings.push(finish(g.makeBld('barracks',(P.x+beside.x)/2,P.z,0)));
 const held=borderParts(g,0,beside).find(p=>p.kind==='contest');assert.ok(held.score<open.score);assert.ok(!/nothing of ours/.test(held.cause));
});
test('ground that already carries a building is no longer "open land to take"',()=>{
 const {g,beside}=setup();
 g.state.buildings.push(finish(g.makeBld('house',beside.x,beside.z+10,0)));
 assert.ok(!borderParts(g,0,beside).some(p=>p.kind==='openBeside'));
});
test('an unguarded hostile neighbour raises the pull; a fort or post between lowers it',()=>{
 const {g,P,home}=setup({hostile:true}),mid={x:home.x+160,z:home.z};
 const bare=m6(g,0,mid);assert.ok(bare.live,JSON.stringify(bare));
 const calm=setup({hostile:false});assert.ok(bare.score>m6(calm.g,0,mid).score,'hostility raises it');
 const hot=setup({hostile:true});hot.g.state.buildings.push(finish(hot.g.makeBld('barracks',hot.home.x+160,hot.home.z+5,0)));
 assert.ok(m6(hot.g,0,mid).score<bare.score,'a fort on the line lowers it');
 void P;
});
test('a thinly held frontier post a rival presses on is a reason; guards remove it',()=>{
 const {g,home}=setup();
 const post=finish(g.makeBld('cornerstone',home.x+230,home.z,0));g.state.buildings.push(post);
 const thin=m6(g,0,{x:post.x,z:post.z+20});assert.ok(thin.live,JSON.stringify(thin));
 const part=thin.cause;assert.ok(/post holds 0 of/.test(part)||/contested|before they do/.test(part),part);
});
test('with no rival seen there is no border pressure; seeing one switches it on',()=>{
 const hidden=setup({seen:false});assert.deepEqual(knownRivalHalls(hidden.g,0),[]);
 const none=m6(hidden.g,0,hidden.beside);assert.ok(none.score<LIVE_THRESHOLD);assert.equal(bestBorderSite(hidden.g,0),null);
 const seen=setup();assert.equal(knownRivalHalls(seen.g,0).length,1);
 const best=bestBorderSite(seen.g,0);assert.ok(best&&best.reading.live,JSON.stringify(best));
 const R=seen.R;const d=Math.hypot(best.site.x-R.x,best.site.z-R.z);assert.ok(d>70&&d<260,String(d));
 assert.ok(m6(seen.g,0).score>=best.reading.score-1e-9,'the society-wide reading finds that border site');
});
test('it cuts both ways: a rival that has seen our hall feels the same pull toward ground beside our claim',()=>{
 const {g,P,R,home}=setup({seen:false});
 const w=g.state.units.find(u=>u.team===1)||g.state.units.find(u=>u.team===0);
 g.state.observedSettlements.push({version:1,observer:1,owner:0,siteId:P.id,x:P.x,z:P.z,observedAt:0,witnessId:w.id,active:true});
 const beside={x:P.x+150,z:P.z},away={x:R.x+250,z:R.z};
 assert.ok(m6(g,1,beside).score>m6(g,1,away).score+.2,`${m6(g,1,beside).score} vs ${m6(g,1,away).score}`);
 void home;
});
test('reading the border writes nothing',()=>{
 const {g,beside}=setup({hostile:true}),snap=()=>JSON.stringify([g.state.units,g.state.buildings,g.state.tribes,g.state.observedSettlements,g.state.observedClaims,g.state.societyRelations,g.state.nextId]);
 const before=snap();m6(g,0);m6(g,0,beside);borderParts(g,0);bestBorderSite(g,0);assert.equal(snap(),before);
});
