import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {BUILDINGS} from '../src/game/constants.ts';
import {planExpansion,cancelExpansion} from '../src/game/plotExpansion.ts';
import {expansionBalance,fundExpansion} from '../src/game/plots.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';

function plannedStore(team){
  const g=new Game();
  g.reset(91,21,{forcesVersion:1,aisledVersion:1});
  g.enterIsland();
  g.vision.fill(2);
  g.state.weather='clear';
  const h=g.campOf(team),store=BUILDINGS.warehouse;
  for(let r=12;r<90;r+=4)for(let a=0;a<24;a++){
    const x=h.x+Math.cos(a*Math.PI/12)*r,z=h.z+Math.sin(a*Math.PI/12)*r;
    if(g.placementIssue('warehouse',x,z,team,{w:store.w,d:store.d*2}))continue;
    const b=g.makeBld('warehouse',x,z,team);
    b.build=1;
    b.hp=b.maxHp;
    g.state.buildings.push(b);
    assert.ok(planExpansion(g,b,'d',team));
    assert.equal(b.expansion.posts,15);
    return {g,b};
  }
  assert.fail('no site for store');
}

function reload(g){
  const raw=JSON.parse(JSON.stringify(encodeGame(g)));
  validateGameSnapshotForWrite(raw);
  return decodeGame(raw);
}

for(const team of [0,1])test('team '+team+' can save and resume a store with post timber reserved',()=>{
  const {g,b}=plannedStore(team);
  g.tribe(team).wood=63;
  fundExpansion(g,b);
  assert.equal(b.expansion.reserved.wood,63);
  const partial=reload(g),store=partial.state.buildings.find(v=>v.id===b.id);
  assert.equal(expansionBalance(store).wood,12);
  partial.tribe(team).wood=20;
  fundExpansion(partial,store);
  assert.equal(store.expansion.reserved.wood,75);
  const full=reload(partial),held=full.state.buildings.find(v=>v.id===b.id);
  fundExpansion(full,held);
  assert.equal(full.tribe(team).wood,8);
  assert.ok(cancelExpansion(full,held));
  assert.equal(cancelExpansion(full,held),false);
  assert.equal(full.tribe(team).wood,83);
});

test('legacy plans keep their quote and malformed posts cannot inflate the refund',()=>{
  const {g,b}=plannedStore(0);
  g.tribe(0).wood=60;
  fundExpansion(g,b);
  delete b.expansion.posts;
  const legacy=reload(g);
  assert.equal(expansionBalance(legacy.state.buildings.find(v=>v.id===b.id)).wood,0);
  const raw=encodeGame(g),e=raw.state.buildings.find(v=>v.id===b.id).expansion;
  for(const posts of [-1,1.5,12,16,999999,'15']){
    e.posts=posts;
    assert.throws(()=>validateGameSnapshotForWrite(raw),/Invalid extension posts/);
  }
  e.posts=15;
  e.reserved.wood=76;
  assert.throws(()=>decodeGame(raw),/Extension reserve exceeds price/);
});
