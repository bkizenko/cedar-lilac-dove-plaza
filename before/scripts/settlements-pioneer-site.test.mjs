import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {pioneerSite,suggestSite,scoutedAlternatives} from '../src/game/settlements/volunteers.ts';
import {siteReachable} from '../src/game/settlements/siteReach.ts';

function fixture(){
 const {g,cap}=realmFixture();
 g.vision.fill(2);g.world.features=[];g.world.biomes=[];
 g.state.lodes=[];g.state.survivalVersion=1;
 const t=g.tribe(0);t.seeds=0;t.cultivated=[];
 const add=(p,kind,amount=25)=>g.state[kind==='tree'?'trees':kind].push({kind,id:g.id(),x:p.x,z:p.z,y:4,amount,maxAmt:amount,rich:1,regenT:0,scale:1});
 const well=p=>g.state.buildings.push(g.makeBld('well',p.x,p.z,0));
 const supply=p=>{well({x:p.x-32,z:p.z});add(p,'tree');add({x:p.x+27,z:p.z},'forage');};
 return {g,cap,add,well,supply};
}
test('pioneers reject an empty clearing, unsupported ore, dry or hidden supplies and sites with no buildable plots',()=>{
 const {g,cap,add,well}=fixture(),site={x:-240,z:318};
 assert.ok(suggestSite(g,cap));assert.equal(pioneerSite(g,cap),undefined);
 add(site,'iron');add({x:-207,z:320},'tree');add({x:-259,z:320},'forage');
 assert.equal(pioneerSite(g,cap),undefined);
 well({x:-240,z:360});g.rebuildWalk();
 const q=pioneerSite(g,cap);assert.ok(q);assert.match(q.why,/fresh water/);
 assert.match(q.why,/iron/);assert.match(q.why,/forage/);assert.match(q.why,/timber/);
 const issue=g.placementIssue.bind(g);
 g.placementIssue=(k,...args)=>k==='hut'?'No room':issue(k,...args);
 assert.equal(pioneerSite(g,cap),undefined);
 g.placementIssue=issue;
 g.exploredAt=(x,z)=>z<350;assert.equal(pioneerSite(g,cap),undefined,'a hidden well is not a source');
});
test('a narrow surveyed strip between ring samples supports a real site. Threats and broken routes disqualify it',()=>{
 const {g,cap,supply}=fixture(),p={x:0,z:60};supply(p);g.rebuildWalk();
 g.exploredAt=(x,z)=>Math.abs(z-p.z)<=10&&Math.abs(x-p.x)<=70;
 const before=JSON.stringify(g.state);
 const q=pioneerSite(g,cap);assert.ok(q);assert.ok(Math.abs(q.z-p.z)<10);
 assert.ok(siteReachable(g,cap,q));assert.equal(g.placementIssue('townhall',q.x,q.z,0),null);
 assert.equal(JSON.stringify(g.state),before);
 const camp=g.makeBld('barracks',p.x+50,p.z,3);camp.raiderCamp=true;g.state.buildings.push(camp);
 assert.equal(pioneerSite(g,cap),undefined);
 g.state.buildings.pop();
 for(let i=0;i<g.walkW;i++)g.walk.fill(0,i*g.walkW+185,i*g.walkW+190);
 assert.equal(pioneerSite(g,cap),undefined);
});
test('survey favours goods missing from home over duplicate deposits and offers distinct alternatives',()=>{
 const {g,cap,add,supply}=fixture(),a={x:-250,z:329},b={x:-250,z:-329};
 supply(a);supply(b);add({x:-264,z:322},'copper');add({x:-264,z:-322},'iron');
 add({x:cap.x+20,z:cap.z},'copper');g.rebuildWalk();
 const q=pioneerSite(g,cap);assert.ok(q);assert.ok(q.z<0,q.why);assert.match(q.why,/new supply of iron/);
 const others=scoutedAlternatives(g,cap.id,q);
 for(const [i,s] of others.entries())for(const o of [q,...others.slice(0,i)])assert.ok(Math.hypot(s.x-o.x,s.z-o.z)>=100);
});
