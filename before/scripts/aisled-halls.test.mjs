// Aisled halls: a clear span wider than the builders' roof is built on rows of interior posts instead of being refused (aisledVersion 1 with forcesVersion 1).
// Flag off (forces only, or no forces) keeps the earlier refusal and charges nothing extra.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {BUILDINGS} from '../src/game/constants.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {clearSpan,aisleRowsNeeded,aislePosts,aisleFloorFactor,aisleLabour,tierEfficiency,ROOF_SPAN_METRES} from '../src/game/buildingTraits.ts';
import {aisleQuote,applySpan,assessStructure,reviewStructure,spanCapacity} from '../src/game/forces/index.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {placementCardModel} from '../src/ui/forces/placementModel.ts';
import {aislePostVisuals} from '../src/scene/forces/forcesVisuals.ts';

function fresh(seed,req){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}
const level={ok:true,issue:null,label:'Level',tier:'level',colour:'#4caf50',detail:'',extraWood:0,extraStone:0,extraWork:0,workPct:0,foundation:'none',type:'barracks'};
const bx=BUILDINGS.barracks;
const place=(g,team)=>{const h=g.campOf(team);for(let r=1;r<8;r++)for(let a=0;a<16;a++){const x=h.x+Math.cos(a)*r*9,z=h.z+Math.sin(a)*r*9;if(g.placementValid('barracks',x,z,team)&&g.placeBuilding('barracks',x,z,team))return g.state.buildings.filter(b=>b.type==='barracks'&&b.team===team).pop();}return null;};

test('pure aisle rules: rows, posts, floor, labour',()=>{
 assert.equal(aisleRowsNeeded(8.2,6),1);assert.equal(aisleRowsNeeded(6,6),0);assert.equal(aisleRowsNeeded(12.5,6),2);assert.equal(aisleRowsNeeded(20,14),1);
 assert.ok(aislePosts(8.2,12,1)>=2);assert.equal(aislePosts(8,8,0),0);
 assert.ok(aisleFloorFactor(1)<1&&aisleFloorFactor(1)>.8&&aisleFloorFactor(0)===1);
 assert.ok(aisleLabour({w:8,d:12,aisled:1})>0&&aisleLabour({w:8,d:12})===0);
 const base=tierEfficiency({type:'barracks',w:bx.w,d:bx.d});assert.ok(tierEfficiency({type:'barracks',w:bx.w,d:bx.d,aisled:1})<base);
});
test('flag off: forces only keeps the earlier hard refusal; no forces is untouched',()=>{
 const g=fresh(91,{forcesVersion:1});assert.equal(g.state.forces.aisled,undefined);
 const r=applySpan(g,level,'barracks',bx.w,bx.d,0);assert.equal(r.ok,false);assert.match(r.issue,/Roof too wide/);assert.ok(r.issue.length<110,'summary is one short line');assert.match(r.detail,/Clear span/);
 assert.equal(aisleQuote(g,'barracks',bx.w,bx.d,0),null);
 const plain=fresh(91,{});assert.equal(applySpan(plain,level,'barracks',bx.w,bx.d,0),level);assert.equal(plain.state.forces,undefined);
});
test('flag on: the barracks is never refused for span; it is charged posts and stands aisled and sound',()=>{
 const g=fresh(91,{forcesVersion:1,aisledVersion:1});assert.equal(g.state.forces.aisled,1);
 assert.equal(clearSpan(bx),8.2);assert.equal(spanCapacity(g,0).metres,ROOF_SPAN_METRES.postAndThatch);
 const a=applySpan(g,level,'barracks',bx.w,bx.d,0);assert.equal(a.ok,true);assert.equal(a.issue,null);assert.equal(a.aisle.rows,1);assert.match(a.detail,/Aisled hall/);assert.match(a.label,/Aisled/);
 const q=aisleQuote(g,'barracks',bx.w,bx.d,0);assert.ok(q.wood>0&&q.work>0&&q.bay<=6);
 const t=g.tribe(0);t.wood=500;t.stone=500;t.food=500;t.age=Math.max(t.age,BUILDINGS.barracks.age||0);
 const before=t.wood,base=BUILDINGS.barracks.wood||0;
 const b=place(g,0);assert.ok(b,'placed');assert.equal(b.aisled,1);assert.ok(before-t.wood>=base+q.wood,`paid base ${base} + posts ${q.wood}, spent ${before-t.wood}`);
 b.build=1;b.hp=b.maxHp;assert.equal(assessStructure(g,b).state,'sound');
 assert.ok(aislePostVisuals(g).length>=2,'interior posts are drawn');
 // save round trip keeps the posts
 const g2=decodeGame(encodeGame(g));const b2=g2.state.buildings.find(x=>x.id===b.id);assert.equal(b2.aisled,1);assert.equal(g2.state.forces.aisled,1);
});
test('a rival society is charged and housed the same way (every society)',()=>{
 const g=fresh(92,{forcesVersion:1,aisledVersion:1,neighboursVersion:1});
 const rival=g.state.tribes.find(t=>t.id!==0);assert.ok(rival,'a rival exists');
 const q=aisleQuote(g,'barracks',bx.w,bx.d,rival.id);assert.ok(q&&q.rows>=1);
 rival.wood=500;rival.stone=500;rival.food=500;rival.age=Math.max(rival.age,BUILDINGS.barracks.age||0);
 const b=place(g,rival.id);assert.ok(b,'rival raised it');assert.equal(b.aisled,q.rows);
});
test('trusses or timber frame take the posts out',()=>{
 const g=fresh(93,{forcesVersion:1,aisledVersion:1,methodsVersion:1});
 const h=g.campOf(0),b=g.makeBld('barracks',h.x+12,h.z+12,0);b.build=1;b.hp=b.maxHp;b.aisled=1;g.state.buildings.push(b);
 g.state.methods.teams['0']??={};g.state.methods.teams['0']['build.lookout']={v:1,stage:'working',insight:1,ceiling:1,trials:1,failures:0,holders:[],provenance:[],firstAt:0,workingAt:0,lastPractisedAt:0};
 g.state.time+=1;assert.ok(spanCapacity(g,0).metres>=8.2);
 reviewStructure(g,b);assert.equal(b.aisled,undefined);
});
test('card: the aisled row is a sound, readable explanation and never marks the site refused',()=>{
 const g=fresh(91,{forcesVersion:1,aisledVersion:1});const h=g.campOf(0);
 const m=placementCardModel(g,{type:'barracks',x:h.x+14,z:h.z+14,w:bx.w,d:bx.d});const r=m.rows.find(x=>x.key==='span');
 assert.equal(r.aisled,true);assert.equal(r.state,'sound');assert.match(r.detail,/post row/);assert.equal(m.refused,null);
});
test('FULL_HEARTHWILD_FLAGS carries aisledVersion (core game), engine default worlds do not',()=>{
 assert.equal(FULL_HEARTHWILD_FLAGS.aisledVersion,1);const g=fresh(91,{});assert.equal(g.state.forces,undefined);
});
