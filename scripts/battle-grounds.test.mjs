// The other grounds of the battle page: real different land, both sides on firm ground that is joined, and a goal that can be won and lost.
import test from 'node:test';import assert from 'node:assert/strict';
import {buildField,plainField,fairArmies,usualEnemy,setEnemy,rosterOf,resultOf,goalOf} from '../src/game/battleField.ts';import {GROUND_KEYS,GROUNDS_MORE} from '../src/game/battleGrounds.ts';import {onBridge} from '../src/game/transport.ts';
const make=(place,over={})=>{const set={...plainField(),place,armies:fairArmies(place),enemy:usualEnemy(place),...over},g=buildField(set);g.fieldPlace=place+set.age;return{g,set,r:rosterOf(g)};},run=(g,sec,each)=>{for(let i=0;i<sec*20;i++){g.state.paused=false;g.step(.05);if(i%5===0&&each?.()===false)break;}};
const go=(g,list,x,z,order='attackmove')=>{for(const u of g.state.units)u.selected=list.includes(u);if(order==='move')g.issueMove(x,z);else g.issueMove(x,z,true);};
test('every new ground stands both sides on firm joined ground, in sight of each other, and says what to do',()=>{
 for(const k of GROUND_KEYS){const {g,set,r}=make(k);for(const u of [...r.mine,...r.theirs])assert.ok(g.walkable(u.x,u.z),`${k}: ${u.type} ${u.x},${u.z}`);assert.ok(g.workBoard.connected(g,r.mine[0].x,r.mine[0].z,r.theirs[0].x,r.theirs[0].z),k+' has a way');
  const L=GROUNDS_MORE[k],d=Math.hypot(L.mine.x-L.theirs.x,L.mine.z-L.theirs.z);assert.ok(d<72,k+' '+d);const goal=goalOf(g,set);assert.ok(goal.text.length<60&&goal.share===0);const at=r.theirs.map(u=>[u.x,u.z]);run(g,3);assert.ok(r.theirs.every((u,i)=>Math.hypot(u.x-at[i][0],u.z-at[i][1])<1.6),k+': they stand');}
});
test('the wood: they lie still until we come near, then strike from both sides; half of us at the far end is enough',{timeout:200000},()=>{
 const {g,set,r}=make('forest');setEnemy(g,set);run(g,6);assert.ok(!r.sprung);assert.ok(r.theirs.some(u=>u.x<-12)&&r.theirs.some(u=>u.x>12),'both sides of the road');go(g,r.mine,0,10);run(g,30,()=>!r.sprung);assert.ok(r.sprung,'they come out');run(g,4);assert.ok(r.theirs.filter(u=>u.order==='attackmove'||u.order==='attack').length>r.theirs.length*.5);
 for(const u of r.mine.slice(0,Math.ceil(r.mine.length*.6))){u.x=(u.id%9)*1.2-5;u.z=-88-(u.id%5);delete u.rout;delete u.withdraw;u.hp=Math.max(u.hp,u.maxHp*.8);}run(g,1);const end=resultOf(g);assert.ok(end?.won);assert.match(end.story,/through the wood/);
});
test('the pass: cliffs on both sides, help comes in time, and it is lost when nobody holds it',{timeout:200000},()=>{
 const a=make('pass',{enemy:'still'});assert.ok(!a.g.walkable(34,0)||!a.g.workBoard.connected(a.g,34,0,a.r.mine[0].x,a.r.mine[0].z)||a.g.height(34,0)>a.g.height(0,0)+10,'cliffs');assert.ok(a.g.state.snow>.5);setEnemy(a.g,a.set,'still');const n=a.r.mine.length;run(a.g,112);assert.ok(a.r.mine.length>=n+8,'help');assert.ok(resultOf(a.g)?.won);assert.match(resultOf(a.g).story,/Help has come/);
 const b=make('pass');setEnemy(b.g,b.set,'still');run(b.g,1);b.r.mine.forEach((u,i)=>{u.x=(i%10)*1.5-7;u.z=88;});b.r.theirs.slice(0,8).forEach((u,i)=>{u.x=8*Math.sin(18/38)+i-4;u.z=18;});run(b.g,8);assert.equal(resultOf(b.g)?.won,false);
});
test('the bridges carry people over deep water, and the far bank held for a while wins',{timeout:200000},()=>{
 const {g,set,r}=make('bridge');setEnemy(g,set,'still');assert.ok(!g.walkable(30,5*Math.sin(30/28)),'deep');const few=r.mine.filter(u=>u.type==='swordsman');for(const u of r.theirs)u.hp=0;r.theirs[0].hp=r.theirs[0].maxHp;r.theirs[0].x=0;r.theirs[0].z=-90;let over=0;go(g,few,0,-24,'move');
 run(g,60,()=>{over+=few.filter(u=>g.state.buildings.some(b=>b.bridge&&onBridge(b.bridge,u.x,u.z))).length;return !resultOf(g);});assert.ok(over>5,'over the bridge '+over);assert.ok(resultOf(g)?.won,JSON.stringify(goalOf(g,set))+few.map(u=>u.x.toFixed()+','+u.z.toFixed()).join(' '));assert.match(resultOf(g).story,/far bank/);
});
