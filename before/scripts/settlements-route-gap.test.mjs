// S3: the route-gap test. A carrier deep in a gap longer than the crossable limit turns back with its goods; a post, hall or waystation in the
// gap closes it, and carriers that turned back before now complete the road.
import test from 'node:test';import assert from 'node:assert/strict';
import {longestGap,gapTooLong,routeGap,tickRouteGaps,gapViews,GAP_RULES} from '../src/game/settlements/routeGap.ts';
import {flatWorld} from './settlements-runtime-fixture.mjs';

test('longestGap projects shelters near the line and returns the longest stretch',()=>{
 const a={x:0,z:0},b={x:1000,z:0};
 assert.equal(longestGap(a,b,[]).gap,1000);
 assert.equal(Math.round(longestGap(a,b,[{x:400,z:10}]).gap),600);
 assert.equal(Math.round(longestGap(a,b,[{x:400,z:200}]).gap),1000,'a shelter far off the line does not count');
 assert.equal(Math.round(longestGap(a,b,[{x:300,z:0},{x:650,z:0}]).gap),350);
 assert.equal(gapTooLong(GAP_RULES.maxGapMetres+1),true);assert.equal(gapTooLong(GAP_RULES.maxGapMetres-1),false);
 assert.ok(GAP_RULES.maxGapMetres>550&&GAP_RULES.maxGapMetres<650,'about 600 m: two and a half days\' walk');
});

function world(){
 const g=flatWorld(),s=g.state;
 const cap=g.makeBld('townhall',-300,0,0),rival=g.makeBld('townhall',500,0,1);s.buildings.push(cap,rival);
 s.campSites=[{team:0,x:-300,z:30},{team:1,x:500,z:30}];
 s.settlements={version:1,capital:cap.id,halls:[],nextReviewIndex:0};
 const carrier=()=>{const u=g.spawnUnit('worker',100,0,0);u.order='trade';u.trade={give:'wood',get:'food',giveAmt:5,getAmt:5};u.tradeTeam=1;u.carry=5;u.carryType='wood';return u;};
 return{g,cap,rival,carrier};
}

test('a carrier in an uncrossable gap turns back with its goods and the gap is marked; a post in the gap closes it and the next carrier completes',()=>{
 const{g,carrier}=world();
 const rg=routeGap(g,0,1);assert.equal(rg.crossable,false);assert.ok(rg.gap>GAP_RULES.maxGapMetres);
 const u=carrier();tickRouteGaps(g);
 assert.equal(u.order,'return');assert.equal(u.trade,null);assert.equal(u.carry,5,'goods ride home');assert.match(u.workReason,/No shelter for \d+ m: turned back/);
 const m=g.state.settlements.gaps[0];assert.equal(m.turnedBack,1);assert.equal(m.team,1);assert.equal(gapViews(g)[0].open,true);
 // close the gap with a frontier post
 const post=g.makeBld('cornerstone',100,0,0);g.state.buildings.push(post);
 assert.equal(routeGap(g,0,1).crossable,true);
 tickRouteGaps(g);assert.ok(m.closedAt!==undefined,'the gap is closed');assert.equal(gapViews(g)[0].open,false);
 const v=carrier();v.x=260;tickRouteGaps(g);assert.equal(v.order,'trade','the carrier keeps going');
 v.x=480;tickRouteGaps(g);assert.equal(m.completed,1,'it reaches the far end');
});

test('a waystation of a friendly society closes the gap too; nothing happens without settlements',()=>{
 const{g,carrier}=world();
 g.state.waystations={version:1,enabled:true,raidBias:true,nextId:2,stations:[{id:1,team:1,corridor:1,x:120,z:0,stage:1,form:'timber',hp:100,built:0,store:{food:0,wood:0},water:false,visits:0,nights:0,sheltered:0,income:0,raided:0,lastRaidAt:0}],sustain:{},clock:{plan:0,work:0,use:0}};
 assert.equal(routeGap(g,0,1).crossable,true);const u=carrier();tickRouteGaps(g);assert.equal(u.order,'trade');
 const w=world();delete w.g.state.settlements;const x=w.carrier();tickRouteGaps(w.g);assert.equal(x.order,'trade','inert without settlements');
});
