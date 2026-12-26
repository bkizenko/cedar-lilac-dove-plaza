// S3: the founding card. Live motives with numbers and causes, frontier reasons and stakes, projected Allegiance per charter; the card's
// number is how the town will really stand ten years on if nothing else changes.
import test from 'node:test';import assert from 'node:assert/strict';
import {foundingCard,foundHearth,cardProjection,FOUNDING_RULES} from '../src/game/settlements/foundingCard.ts';
import {reviewHall} from '../src/game/settlements/runtime.ts';
import {PROJECT_RULES} from '../src/game/settlements/project.ts';
import {MOTIVE_DEFS} from '../src/game/motives/index.ts';
import {realmFixture} from './settlements-runtime-fixture.mjs';

const prep=(g,site)=>{g.exploredAt=()=>true;for(const [dx,dz] of [[13,0],[13,6],[13,-6],[-13,0],[-13,6],[-13,-6]])g.state.trees.push({kind:'wood',x:site.x+dx,z:site.z+dz,amount:60,id:g.id()});g.tribe(0).wood=500;g.tribe(0).stone=300;};

test('the card lists live motives with number and cause, or says there is no pressing reason; one projection per charter',()=>{
 const{g}=realmFixture();const site={x:-260,z:170};prep(g,site);
 const c=foundingCard(g,site);
 assert.deepEqual(c.projections.map(p=>p.charter),['colony','town','outpost','daughter']);
 for(const m of c.why){assert.ok(m.score>=.4&&m.score<=1);assert.ok(m.cause.length>0);assert.equal(m.code,MOTIVE_DEFS[m.id].code);}
 if(!c.why.length&&!c.frontier.length)assert.equal(c.none,FOUNDING_RULES.noReason);
 assert.ok(c.party.length>0);assert.ok(c.routeMetres>0);assert.ok(c.speciality.label.length>0);
 const town=cardProjection(c,'town'),col=cardProjection(c,'colony');assert.ok(town.allegiance>col.allegiance);assert.ok(col.summary.length>0);
});

test('a rival beside the spot shows as unclaimed land beside a rival, with what a claim would give',()=>{
 const{g}=realmFixture();const site={x:-260,z:170};prep(g,site);
 const R=g.makeBld('townhall',-260,300,1);g.state.buildings.push(R);
 g.state.observedSettlements=[{version:1,observer:0,owner:1,siteId:R.id,x:R.x,z:R.z,observedAt:0,witnessId:0,active:true}];
 const c=foundingCard(g,site);assert.equal(c.frontier.length,1);assert.match(c.frontier[0].text,/Unclaimed land beside a rival/);
 assert.ok(c.stakes.some(s=>/cannot|keeps the .* from settling/.test(s)));assert.ok(c.stakes.some(s=>/pressed/.test(s)));
 assert.ok(c.why.some(m=>m.id==='defence'),'the border motive is live here');
});

for(const charter of['colony','town']){
 test(`the ${charter} card tells how the town will stand in ten years, and ten years on it stands so`,()=>{
  const{g,capPeople}=realmFixture({capResidents:8,farResidents:6});const site={x:-260,z:170};prep(g,site);g.state.time=500;
  const party=capPeople.slice(0,4).map(u=>u.id),card=foundingCard(g,site,{party}),p=cardProjection(card,charter);
  const r=foundHearth(g,site,charter,{party});assert.equal(r.ok,true,r.reason);assert.equal(r.allegiance,p.allegiance);
  const hall=g.state.buildings.find(b=>b.id===r.hall);hall.build=1;hall.hp=hall.maxHp;const rec=g.state.settlements.halls.find(h=>h.hall===hall.id);assert.equal(rec.charter,charter);
  hall.townBond={at:500,team:0,since:500,bread:0,out:0,gift:0,wrongs:0,sent:0,hp:hall.hp};
  assert.ok(reviewHall(g,rec).evaluation.allegiance>=95,'every town is loyal on its first day');
  g.state.time=500+PROJECT_RULES.years*1800;const now=reviewHall(g,rec).evaluation.allegiance;assert.ok(Math.abs(now-p.allegiance)<=8,`${now} came of ${p.allegiance}`);
 });
}

test('founding is refused cleanly: no settlements, nobody free, bad ground',()=>{
 const{g}=realmFixture();const site={x:-260,z:170};prep(g,site);
 assert.equal(foundHearth(g,site,'colony',{party:[]}).ok,false);
 assert.equal(foundHearth(g,{x:-262,z:2},'colony').ok,false,'on top of the capital');
 delete g.state.settlements;assert.equal(foundHearth(g,site,'colony').ok,false);
});
