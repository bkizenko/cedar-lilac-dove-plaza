// S3: frontier claims. A garrisoned claim raised first beside a rival keeps the rival off its ground, makes us a harder target and, where a
// pact allows, tolls the rival's passing traffic in real goods. A thin claim left unguarded is pressed: a visible alarm and an easy mark.
import test from 'node:test';import assert from 'node:assert/strict';
import {reviewClaims,claimInvasionModifier,claimStanding,CLAIM_RULES} from '../src/game/settlements/frontierClaim.ts';
import {claimBlocksSettlement} from '../src/game/settlements/incentivesState.ts';
import {flatWorld} from './settlements-runtime-fixture.mjs';

function world({rivalFirst=false}={}){
 const g=flatWorld(),s=g.state;const cap=g.makeBld('townhall',-300,0,0);s.buildings.push(cap);
 let F,R;if(rivalFirst){R=g.makeBld('townhall',120,0,1);F=g.makeBld('townhall',0,0,0);}else{F=g.makeBld('townhall',0,0,0);R=g.makeBld('townhall',120,0,1);}
 s.buildings.push(F,R);s.campSites=[{team:0,x:-300,z:30},{team:1,x:120,z:30}];
 s.observedSettlements=[{version:1,observer:0,owner:1,siteId:R.id,x:R.x,z:R.z,observedAt:0,witnessId:0,active:true}];
 s.settlements={version:1,capital:cap.id,halls:[],nextReviewIndex:0};s.time=100;
 const guard=n=>{for(let i=0;i<n;i++){const u=g.spawnUnit('spearman',F.x+3+i,F.z+3,0);u.order='hold';}};
 return{g,F,R,guard};
}
const claim=g=>g.state.settlements.claims?.[0];

test('claim standing: the first-claimer bonus, hold and thin thresholds',()=>{
 assert.deepEqual(claimStanding(.25,false),{strength:.25,holds:false,thin:true});
 assert.equal(claimStanding(.25+.75*.5,true).holds,true,'held first, half the guards hold the claim');
 assert.equal(claimStanding(.25+.75*.5,false).holds,false);assert.equal(claimStanding(.25+.75*.5,false).thin,false);
});

test('a thin claim is pressed after the grace: alarm, no protection, and the rival sees an easy mark',()=>{
 const{g,F}=world();reviewClaims(g);const c=claim(g);
 assert.equal(c.site,F.id);assert.equal(c.rival,1);assert.equal(c.first,true);assert.equal(c.holds,false);assert.ok(c.thinSince!==undefined);
 assert.equal(claimBlocksSettlement(g.state,1,60,40),undefined);assert.equal(claimInvasionModifier(g,1,0),0);
 let banner='';g.banner=(t)=>{banner=t;};g.state.time+=CLAIM_RULES.thinGraceSeconds+1;reviewClaims(g);
 assert.ok(claim(g).pressedAt!==undefined);assert.match(banner,/press on your thin claim/);assert.match(banner,/0 of 2 guards/);
 assert.equal(claimInvasionModifier(g,1,0),CLAIM_RULES.pressedBait);
});

test('garrisoned, the claim holds: rivals cannot settle beside it and are less eager to invade',()=>{
 const{g,guard}=world();guard(2);reviewClaims(g);const c=claim(g);
 assert.equal(c.holds,true);assert.equal(c.guards,2);assert.ok(c.heldAt!==undefined);
 assert.ok(claimBlocksSettlement(g.state,1,60,40),'inside the block radius');assert.equal(claimBlocksSettlement(g.state,1,0,CLAIM_RULES.blockMeters+5),undefined);
 assert.equal(claimBlocksSettlement(g.state,2,60,40),undefined,'only against the rival it faces');assert.equal(claimBlocksSettlement(g.state,0,60,40),undefined);
 assert.equal(claimInvasionModifier(g,1,0),CLAIM_RULES.buffer);assert.equal(claimInvasionModifier(g,1,2),0);
});

test('a claim raised after the rival needs more guards to hold',()=>{
 const{g,guard}=world({rivalFirst:true});guard(1);reviewClaims(g);const c=claim(g);assert.equal(c.first,false);assert.equal(c.holds,false);assert.equal(c.thinSince,undefined);
});

test('with a pact and the rival\'s traffic passing, a held claim tolls real wood from the rival; nothing is minted',()=>{
 const{g,guard}=world();guard(2);g.tribe(1).compactUntil=10000;g.tribe(1).wood=100;g.tribe(0).wood=50;
 g.state.routeWear={version:1,enabled:true,nextId:2,corridors:[{id:1,ax:120,az:0,bx:-300,bz:0,pts:[],len:420,trips:5,count:5,last:0,byTeam:{'1':5}}]};
 reviewClaims(g);assert.equal(g.tribe(0).wood,50+CLAIM_RULES.tollWood);assert.equal(g.tribe(1).wood,100-CLAIM_RULES.tollWood);assert.equal(claim(g).toll,CLAIM_RULES.tollWood);
 g.state.time+=10;reviewClaims(g);assert.equal(g.tribe(0).wood,50+CLAIM_RULES.tollWood,'once per toll period');
 g.tribe(1).compactUntil=0;g.state.time+=CLAIM_RULES.tollSeconds+1;reviewClaims(g);assert.equal(g.tribe(0).wood,50+CLAIM_RULES.tollWood,'no pact, no toll');
});

test('inert without settlements',()=>{const{g}=world();delete g.state.settlements;reviewClaims(g);assert.equal(claimBlocksSettlement(g.state,1,60,40),undefined);assert.equal(claimInvasionModifier(g,1,0),0);});
