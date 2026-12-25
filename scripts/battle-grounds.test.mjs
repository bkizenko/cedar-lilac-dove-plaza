// The other grounds of the battle page: real different land, both sides on firm ground that is joined, and a goal that can be won and lost.
import test from 'node:test';import assert from 'node:assert/strict';
import {buildField,plainField,fairArmies,usualEnemy,setEnemy,rosterOf,resultOf,goalOf} from '../src/game/battleField.ts';import {GROUND_KEYS,groundOf} from '../src/game/battleGrounds.ts';import {onBridge} from '../src/game/transport.ts';
const make=(place,over={})=>{const set={...plainField(),place,armies:fairArmies(place),enemy:usualEnemy(place),...over},g=buildField(set);g.fieldPlace=place+set.age;return{g,set,r:rosterOf(g)};},run=(g,sec,each)=>{for(let i=0;i<sec*20;i++){g.state.paused=false;g.step(.05);if(i%5===0&&each?.()===false)break;}};
const go=(g,list,x,z,order='attackmove')=>{for(const u of g.state.units)u.selected=list.includes(u);if(order==='move')g.issueMove(x,z);else g.issueMove(x,z,true);};
test('every new ground stands both sides on firm joined ground, in sight of each other, and says what to do',()=>{
 for(const k of GROUND_KEYS){const {g,set,r}=make(k);for(const u of [...r.mine,...r.theirs])assert.ok(g.walkable(u.x,u.z),`${k}: ${u.type} ${u.x},${u.z}`);assert.ok(g.workBoard.connected(g,r.mine[0].x,r.mine[0].z,r.theirs[0].x,r.theirs[0].z),k+' has a way');
  const L=groundOf(k),d=Math.hypot(L.mine.x-L.theirs.x,L.mine.z-L.theirs.z);assert.ok(d<72,k+' '+d);const goal=goalOf(g,set);assert.ok(goal.text.length<60&&goal.share===0);const at=r.theirs.map(u=>[u.x,u.z]);run(g,3);assert.ok(r.theirs.every((u,i)=>Math.hypot(u.x-at[i][0],u.z-at[i][1])<1.6),k+': they stand');}
});
test('the wood: they lie still until we come near, then strike from both sides; half of us at the far end is enough',{timeout:200000},()=>{
 const {g,set,r}=make('forest');setEnemy(g,set);run(g,6);assert.ok(!r.sprung);assert.ok(r.theirs.some(u=>u.x<-12)&&r.theirs.some(u=>u.x>12),'both sides of the road');go(g,r.mine,0,10);run(g,30,()=>!r.sprung);assert.ok(r.sprung,'they come out');run(g,4);assert.ok(r.theirs.filter(u=>u.order==='attackmove'||u.order==='attack').length>r.theirs.length*.5);
 for(const u of r.mine.slice(0,Math.ceil(r.mine.length*.6))){u.x=(u.id%9)*1.2-5;u.z=-88-(u.id%5);delete u.rout;delete u.withdraw;u.hp=Math.max(u.hp,u.maxHp*.8);}run(g,1);const end=resultOf(g);assert.ok(end?.won);assert.match(end.story,/through the wood/);
});
test('the pass: cliffs on both sides, help comes in time, and it is lost when nobody holds it',{timeout:200000},()=>{
 const a=make('pass',{enemy:'still'});assert.ok(!a.g.walkable(34,0)||!a.g.workBoard.connected(a.g,34,0,a.r.mine[0].x,a.r.mine[0].z)||a.g.height(34,0)>a.g.height(0,0)+10,'cliffs');assert.ok(a.g.state.snow>.5);const h=make('pass',{age:3,armies:[{skill:2,groups:[{type:'spearman',count:60},{type:'ram',count:1},{type:'stoneThrower',count:2}]},fairArmies('pass')[1]]}).g;for(const q of h.state.guns.list)assert.ok(h.walkable(q.x,q.z)&&Math.abs(q.x)<24,'gun between the cliffs '+q.x);setEnemy(a.g,a.set,'still');const n=a.r.mine.length;run(a.g,112);assert.ok(a.r.mine.length>=n+8,'help');assert.ok(resultOf(a.g)?.won);assert.match(resultOf(a.g).story,/Help has come/);
 const b=make('pass');setEnemy(b.g,b.set,'still');run(b.g,1);b.r.mine.forEach((u,i)=>{u.x=(i%10)*1.5-7;u.z=88;});b.r.theirs.slice(0,8).forEach((u,i)=>{u.x=8*Math.sin(18/38)+i-4;u.z=18;});run(b.g,8);assert.equal(resultOf(b.g)?.won,false);
});
test('the bridges carry people over deep water, and the far bank held for a while wins',{timeout:200000},()=>{
 const {g,set,r}=make('bridge');setEnemy(g,set,'still');assert.ok(!g.walkable(30,5*Math.sin(30/28)),'deep');const few=r.mine.filter(u=>u.type==='swordsman');for(const u of r.theirs)u.hp=0;r.theirs[0].hp=r.theirs[0].maxHp;r.theirs[0].x=0;r.theirs[0].z=-90;let over=0;go(g,few,0,-24,'move');
 run(g,60,()=>{over+=few.filter(u=>g.state.buildings.some(b=>b.bridge&&onBridge(b.bridge,u.x,u.z))).length;return !resultOf(g);});assert.ok(over>5,'over the bridge '+over);assert.ok(resultOf(g)?.won,JSON.stringify(goalOf(g,set))+few.map(u=>u.x.toFixed()+','+u.z.toFixed()).join(' '));assert.match(resultOf(g).story,/far bank/);
});
test('beach, desert, village and night look their part; the dunes and the streets are won by holding them',{timeout:200000},()=>{
 const b=make('beach');assert.ok(b.g.waterAt(0,70)>b.g.height(0,70)+1,'sea behind them');assert.ok(b.g.height(0,-20)>b.g.height(0,36)+4,'dunes above');assert.equal(make('desert').g.state.worldOptions.region,'desert');assert.ok(make('night').g.isNight());
 for(const k of ['beach','street']){const {g,set,r}=make(k);setEnemy(g,set,'still');const at=groundOf(k).goal.at;for(const u of r.theirs)u.hp=0;r.theirs[0].hp=r.theirs[0].maxHp;r.theirs[0].x=at.x-60;r.theirs[0].z=-90;r.mine.slice(0,10).forEach((u,i)=>{const p=g.nearestWalk(u,at.x+i-5,at.z+12);u.x=p.x;u.z=p.z;});run(g,22,()=>!resultOf(g));assert.ok(resultOf(g)?.won,k+JSON.stringify(goalOf(g,set)));}
});
test('the wagon rolls with its escort and not without; left alone among them it is lost',{timeout:200000},()=>{
 const {g,set,r}=make('desert',{enemy:'still'});setEnemy(g,set,'still');const w=r.guests[0];assert.equal(w.haulage,'cart');for(const u of r.theirs.slice(4)){u.hp=0;}const z=w.z;run(g,12);assert.ok(w.z<z-5,'rolls '+w.z);
 for(const u of r.mine){u.x=-60;u.z=60;}const stop=w.z;run(g,1);const at=w.z;run(g,5);assert.ok(Math.abs(w.z-at)<1.5,'waits');r.theirs.slice(0,4).forEach((u,i)=>{u.x=w.x+3;u.z=w.z+i-2;});run(g,7);assert.equal(resultOf(g)?.won,false);assert.match(resultOf(g).story,/wagon/);void stop;
 const b=make('desert',{enemy:'still'});setEnemy(b.g,b.set,'still');for(const u of b.r.theirs.slice(1))u.hp=0;b.r.theirs[0].x=-100;run(b.g,140,()=>{const c=b.r.guests[0];b.r.mine.slice(0,6).forEach((u,i)=>{u.x=c.x+3;u.z=c.z+i;});return !resultOf(b.g);});assert.ok(resultOf(b.g)?.won,JSON.stringify(b.r.goal)+b.r.guests[0].z);
});
test('captives run home once somebody reaches them',{timeout:200000},()=>{
 const {g,set,r}=make('night',{enemy:'still'});setEnemy(g,set,'still');assert.equal(r.guests.length,8);run(g,3);assert.ok(r.guests.every(u=>u.z<-30));for(const u of r.theirs.slice(1))u.hp=0;r.theirs[0].x=60;r.theirs[0].z=-90;const c=r.guests[3];r.mine.slice(0,5).forEach((u,i)=>{u.x=c.x+i-2;u.z=c.z+2.5;});run(g,70,()=>!resultOf(g));assert.ok(resultOf(g)?.won,r.guests.map(u=>u.x.toFixed()+','+u.z.toFixed()+u.workReason).join(' | '));assert.match(resultOf(g).story,/free/);
});
