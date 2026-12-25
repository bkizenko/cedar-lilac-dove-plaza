import test from 'node:test';
import assert from 'node:assert/strict';
import {buildField,plainField,rosterOf} from '../src/game/battleField.ts';
import {takeHand} from '../src/game/fighterHands.ts';
import {BattleFeel,passing,pressOf} from '../src/game/battleFeel.ts';
import {atEar,bangRecipe} from '../src/scene/audioMix.ts';
import {arrowsInShield,meetShield} from '../src/game/arms/shields.ts';
const field=()=>{const s=plainField();for(const a of s.armies)a.groups=[{type:'spearman',count:12}];const g=buildField(s);g.state.paused=false;g.banner=()=>{};const r=rosterOf(g),[me,foe]=[r.mine[0],r.theirs[0]];g.state.units=[me,foe];return{g,me,foe};};
const at=(g,u,x,z)=>{u.x=x;u.z=z;u.y=g.height(x,z);u.tx=x;u.tz=z;};
const eye=u=>({x:u.x,y:u.y+1.6,z:u.z});
test('a body too close presses one back, a man at arm\'s length does not, and nobody is pressed into a wall of the world',()=>{
 const {g,me,foe}=field();takeHand(g,me);at(g,me,-60,60);at(g,foe,-60,59.6);g.step(.001);at(g,me,-60,60);at(g,foe,-60,59.6);const f=new BattleFeel();f.reset(g,me);assert.ok(pressOf(g,me).z>0);
 for(let i=0;i<60;i++)f.frame(g,me,eye(me),0,-1e9,1/60,()=>{});assert.ok(me.z>60.15,String(me.z));const z=me.z;at(g,foe,-60,55);g.state.time+=.1;for(let i=0;i<30;i++)f.frame(g,me,eye(me),0,-1e9,1/60,()=>{});assert.ok(Math.abs(me.z-z)<.02);assert.ok(f.shake<.01);
});
test('a wound throws one back and the view shakes, then all is still; one caught on the shield less',()=>{
 const {g,me,foe}=field();const go=blocked=>{const h=takeHand(g,me);at(g,me,-60,60);at(g,foe,-60,58);const f=new BattleFeel();f.reset(g,me);g.state.time+=5;me.hp=me.maxHp;g.applyCombatDamage(foe.team,me,30,foe.id);let most=0;for(let i=0;i<12;i++){f.frame(g,me,eye(me),0,blocked?g.state.time:-1e9,1/60,()=>{});most=Math.max(most,f.shake);}for(let i=0;i<120;i++)f.frame(g,me,eye(me),0,blocked?g.state.time:-1e9,1/60,()=>{});return{most,left:f.shake,back:me.z-60};};
 const hit=go(false),shield=go(true);assert.ok(hit.most>.4&&hit.back>.15&&hit.left<.02,JSON.stringify(hit));assert.ok(shield.most<hit.most&&shield.back<hit.back);
});
test('only a shot that really comes by is heard, and once',()=>{
 const e={x:0,y:2,z:0};assert.ok(passing({x:-2,y:2,z:1,vx:25,vy:0,vz:0},e));assert.equal(passing({x:-2,y:2,z:6,vx:25,vy:0,vz:0},e),null);assert.equal(passing({x:2,y:2,z:1,vx:25,vy:0,vz:0},e),null,'already gone by');
 const {g,me}=field();at(g,me,-60,60);const f=new BattleFeel();f.reset(g,me);g.state.projectiles.push({x:-62,y:me.y+1.6,z:61,vx:25,vy:0,vz:0,attackerId:9999});let n=0;for(let i=0;i<5;i++)f.frame(g,me,eye(me),0,-1e9,1/60,k=>{if(k==='fight:whiz')n++;});assert.equal(n,1);
});
test('a gun beside one shakes more than one far off; sides and behind can be told apart',()=>{
 const near=new BattleFeel(),far=new BattleFeel();near.bang('cannon',3);far.bang('cannon',60);assert.ok(near.shake>.5&&far.shake<.1);near.bang('fight:hit',1);
 assert.ok(atEar(5,0,0).pan>.5&&atEar(-5,0,0).pan<-.5);assert.equal(atEar(0,-5,0).clear,1);assert.ok(atEar(0,5,0).clear<1);for(const k of ['fight:gun','cannon','shellburst','stonefall','fight:drum','fight:misfire'])assert.ok(bangRecipe(k,()=>.5).length);
});
test('arrows stand in the shield that stopped them, few at most, and go with it',()=>{const u={shield:{kind:'woodShield',condition:1}};for(let i=0;i<9;i++)meetShield(u,true,false);assert.equal(arrowsInShield(u).length,4);u.shield=undefined;assert.equal(arrowsInShield(u).length,0);});
