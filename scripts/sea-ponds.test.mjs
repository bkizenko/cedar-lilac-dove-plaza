// Fish ponds: a real stock that comes in with the tide, grows, is fished down only to its breeders, and suffers from neglect.
import test from 'node:test';import assert from 'node:assert/strict';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {consumeFishStock} from '../src/game/fishing.ts';
import {PONDS,pondGrowth,pondSiteIssue,pondWater,tickPonds} from '../src/game/sea/ponds.ts';
import {channel} from './helpers/channel-villages.mjs';
function pond(){const g=channel();const b=g.makeBld('fishpond',40,-14,1);b.build=1;g.state.buildings.push(b);g.rebuildWalk();return{g,b};}
const pass=(g,seconds,each=()=>{})=>{for(let t=0;t<seconds;t+=5){g.state.time+=5;tickPonds(g);each();}};
test('pond-site: beside water, and nowhere else',()=>{const {g}=pond();assert.equal(pondWater(g,40,-14)!==null,true);assert.match(pondSiteIssue(g,40,-120),/needs the sea/);});
test('pond-stock: young fish come in, the pond fills, people take what grows and the breeders stay',()=>{
 const {g,b}=pond();g.state.time=1800;pass(g,20);assert.ok(b.pond&&b.pond.stock>0,'young fish in spring');const n=()=>g.state.fish.find(f=>f.id===b.pond.node);assert.equal(n().amount,0,'nothing to take yet');
 pass(g,1800*3);assert.ok(n().amount>20,`${n().amount}`);let got=0;pass(g,1800,()=>{got+=consumeFishStock(n(),2);});assert.ok(got>40,`a year gave ${got}`);assert.ok(b.pond.stock>=PONDS.holds*PONDS.breeders*.9,`breeders ${b.pond.stock}`);
 const kept=b.pond.foul;const again=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));const same=again.state.buildings.find(x=>x.id===b.id);assert.equal(same.pond.stock,b.pond.stock);assert.equal(again.state.fish.filter(f=>f.pond===b.id).length,1);
 pass(g,1800*2);assert.ok(b.pond.foul>kept,'a pond nobody fishes silts up');b.pond.stock=80;b.pond.foul=0;const clean=pondGrowth(g,b,b.pond);b.pond.foul=1;assert.ok(pondGrowth(g,b,b.pond)<clean*.3);
});
