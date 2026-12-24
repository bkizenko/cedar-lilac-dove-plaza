// Outposts become towns, empty towns are taken over, and how widely a people spreads follows from its state.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {raiseOutpost,townPlan,reviewOutposts,outpostSite,spreadOf,townsWanted,splitSize,motherTown,OUTPOST_RULES} from '../src/game/settlements/outpost.ts';
import {canReclaimSite,orderReclaim} from '../src/game/settlements/reclaim.ts';
import {emptySettlementsState} from '../src/game/settlements/schema.ts';
function plain(){const g=new Game();g.reset(345,3);g.enterIsland();g.state.units=[];g.state.buildings=[];g.vision.fill(2);g.waterAt=()=>-10;g.height=()=>4;g.world.heights=g.world.heights.slice().fill(4);g.state.weather='clear';g.state.weatherT=1e4;g.state.raidT=1e4;g.state.autoWorkEnabled=false;
 for(const k of ['trees','stones','forage','fish','wildlife','copper','iron'])g.state[k]=[];for(const t of g.state.tribes)Object.assign(t,{food:4000,foodLots:undefined,wood:400,stone:200,thinkT:1e4,hostile:false});g.state.settlements=emptySettlementsState();
 g.state.walkDirty=true;g.rebuildWalk();return g;}
const put=(g,type,x,z,team)=>{const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.state.walkDirty=true;g.rebuildWalk();return b;};
const folk=(g,n,x,z,team,home)=>Array.from({length:n},(_,i)=>{const u=g.spawnUnit('worker',x+(i%5)*2,z+Math.floor(i/5)*2,team);u.y=4;u.order='idle';if(home)u.homeHall=home.id;return u;});
const run=(g,s,until=()=>false)=>{for(let i=0;i<s*10&&!until();i++){g.state.paused=false;g.step(.1);}assert.deepEqual(g.simulationErrors,[]);};

for(const team of [0,1])test(`outpost-town ${team?'rival':'player'}: the outpost is named as the thing in the way, becomes a hall for the difference, and keeps its people`,()=>{
 const g=plain(),hall=put(g,'townhall',0,0,team),other=team?put(g,'townhall',-300,-300,0):null;if(other)folk(g,2,-290,-290,0,other);folk(g,8,8,8,team,hall);
 const post=put(g,'cornerstone',120,0,team),locals=folk(g,4,126,6,team);if(team===0){g.state.settlements.capital=hall.id;assert.match(g.placementIssue('townhall',140,0,0),/outpost holds this ground.*Make it a town/);assert.match(g.placementIssue('townhall',60,0,0),/room beyond .*: move \d+ m further/);}
 const wood=g.tribe(team).wood,plan=townPlan(g,post);assert.equal(plan.issue,null);assert.equal(raiseOutpost(g,post.id,team).accepted,true);
 const town=g.state.buildings.at(-1);assert.equal(town.type,'townhall');assert.ok(!g.state.buildings.includes(post));assert.equal(wood-g.tribe(team).wood,plan.pay.wood??0);assert.ok(locals.every(u=>u.homeHall===town.id));
 if(team===0)assert.equal(g.state.settlements.halls.find(h=>h.hall===town.id)?.charter,'town');
 run(g,120,()=>g.finished(town));assert.ok(g.finished(town),'raised by real hands');assert.doesNotThrow(()=>decodeGame(JSON.parse(JSON.stringify(encodeGame(g)))));
});
test('outpost-grows: a crowd that has come to stay makes it a town; visitors do not; the player\'s waits for Auto',()=>{
 const g=plain(),hall=put(g,'townhall',0,0,0);folk(g,8,8,8,0,hall);g.state.settlements.capital=hall.id;const post=put(g,'cornerstone',120,0,0);folk(g,7,126,6,0);
 for(let i=0;i<6;i++)reviewOutposts(g);assert.ok(g.state.buildings.includes(post));g.state.autoWorkEnabled=true;
 for(let i=0;i<OUTPOST_RULES.settledReviews-1;i++)reviewOutposts(g);assert.ok(g.state.buildings.includes(post));reviewOutposts(g);assert.ok(!g.state.buildings.includes(post));
});
for(const team of [0,1])test(`reclaim ${team?'rival':'player'}: an emptied town is taken with its buildings; a peopled one is not`,()=>{
 const g=plain(),hall=put(g,'townhall',0,0,team);folk(g,8,8,8,team,hall);if(team){const h=put(g,'townhall',-300,-300,0);folk(g,2,-290,-290,0,h);}else g.state.settlements.capital=hall.id;
 g.state.rivalKnowledge=[{team:1,cells:Array.from({length:1024},(_,i)=>i)}];
 const far=put(g,'townhall',300,300,2);folk(g,4,310,310,2,far);const hut=put(g,'hut',150,0,2),shed=put(g,'warehouse',150,16,2),lost=put(g,'townhall',165,0,2),owner=folk(g,1,152,8,2,lost)[0];
 assert.equal(canReclaimSite(g,hut,team),false,'someone is there');g.state.units=g.state.units.filter(u=>u!==owner);assert.equal(canReclaimSite(g,hut,team),true);assert.equal(canReclaimSite(g,far,team),false);
 // the hall itself has burnt down: a new one is raised and what stands joins it
 g.state.buildings=g.state.buildings.filter(b=>b!==lost);g.state.communities=[{hall:lost.id,team:2,name:'Lost',founded:0,emptySince:null,status:'abandoned'}];g.state.walkDirty=true;assert.equal(canReclaimSite(g,hut,team),true);
 assert.equal(orderReclaim(g,hut.id,team).accepted,true);run(g,150,()=>hut.team===team);assert.equal(hut.team,team);assert.equal(shed.team,team);assert.ok(g.state.buildings.some(b=>b.team===team&&b.type==='townhall'&&Math.hypot(b.x-150,b.z)<70));
});
test('outposts for a reason: a far seam, a wary border; and spread follows the state of a people',()=>{
 const g=plain(),h0=put(g,'townhall',-300,-300,0);folk(g,2,-290,-290,0,h0);const hall=put(g,'townhall',0,0,1);folk(g,14,8,8,1,hall);g.state.rivalKnowledge=[{team:1,cells:Array.from({length:1024},(_,i)=>i)}];
 assert.equal(outpostSite(g,1),null);g.state.stones=[{id:g.id(),kind:'stone',x:160,z:0,amount:200,max:200}];const s=outpostSite(g,1);assert.equal(s?.why,'seam');assert.ok(Math.hypot(s.x-160,s.z)<=22);
 reviewOutposts(g);assert.ok(g.state.buildings.some(b=>b.team===1&&b.type==='cornerstone'));
 const v=spreadOf(g,1);assert.ok(v>=0&&v<=1);assert.ok(townsWanted(g,1)>=2);
});
test('daughters: the town that has outgrown itself sends its own families, wherever it lies',()=>{
 const g=plain(),h0=put(g,'townhall',-300,-300,0);folk(g,2,-290,-290,0,h0);const capital=put(g,'townhall',0,0,1),second=put(g,'townhall',200,0,1);
 folk(g,4,8,8,1,capital);assert.equal(motherTown(g,1),undefined);const theirs=folk(g,splitSize(g,1)+2,208,8,1,second);assert.equal(motherTown(g,1)?.id,second.id);
 folk(g,splitSize(g,1)+6,8,20,1,capital);assert.equal(motherTown(g,1)?.id,capital.id,'the fullest goes first');assert.equal(motherTown(g,1,3,{x:260,z:0})?.id,second.id,'or the one nearest the new country');assert.ok(theirs.length);
});
