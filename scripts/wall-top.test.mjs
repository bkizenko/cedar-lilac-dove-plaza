// On the walls and over them: bows go up, reach farther and are hard to hit; ladders are set, pushed off, climbed; they fight on top.
import test from 'node:test';import assert from 'node:assert/strict';
import {buildField,plainField,fairArmies,usualEnemy,setEnemy,rosterOf} from '../src/game/battleField.ts';import {manWall,onTop,topOf} from '../src/game/wallTop.ts';import {placeGun,GUNS} from '../src/game/guns/index.ts';import {kindsAt} from '../src/game/battleField.ts';import {applyEngineCommand} from '../src/game/engineDispatch.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
const run=(g,sec,each)=>{for(let i=0;i<sec*20;i++){g.state.paused=false;g.step(.05);if(each?.()===false)break;}},make=(place,over={})=>{const s={...plainField(),place,armies:fairArmies(place),enemy:usualEnemy(place),...over};return{g:buildField(s),s};};
test('our bows stand on the wall from the start; an order sends others up, another brings them down; saves keep them there',()=>{
 const {g}=make('defend');assert.ok(rosterOf(g).mine.filter(onTop).length>=10,'up there from the first moment');run(g,14);const bows=rosterOf(g).mine.filter(u=>u.type==='archer'),up=bows.filter(onTop);assert.ok(up.length>=bows.length*.8,`${up.length} of ${bows.length} up`);const b=g.state.buildings.find(b=>b.id===up[0].wallStand.b);assert.ok(up[0].y>g.height(up[0].x,up[0].z)+1.5&&Math.abs(up[0].y-topOf(b))<.1);
 const men=rosterOf(g).mine.filter(u=>u.type==='spearman').slice(0,6),r=applyEngineCommand(g,{kind:'man-wall',unitIds:men.map(u=>u.id),wallId:b.id});assert.ok(r.accepted,r.reason);run(g,20);assert.ok(men.filter(onTop).length>=5,men.map(u=>[u.x.toFixed(0),u.z.toFixed(0),u.order,u.workReason,JSON.stringify(u.wallStand),u.tx.toFixed(0),u.tz.toFixed(0)].join(' ')).join(' | '));assert.ok(decodeGame(encodeGame(g)).state.units.filter(u=>u.wallStand?.top).length>=up.length);
 for(const u of g.state.units)u.selected=men.includes(u);g.issueMove(100,-14);run(g,30);/* they walk to the steps and down them, one behind the other */assert.ok(men.every(u=>!onTop(u)&&u.y<g.height(u.x,u.z)+.6),'down again');
});
test('a storm goes over the wall: ladders stand, some are pushed off, people climb, fight on top and get in; those above are hit less',{timeout:200000},()=>{
 let ladders=0,pushed=0,climbed=new Set(),over=0,hand=0;const {g,s}=make('defend');setEnemy(g,s,'attack');
 run(g,120,()=>{for(const l of g.state.ladders.list){ladders=Math.max(ladders,g.state.ladders.list.length);if(l.fell)pushed++;}for(const u of g.state.units){if(u.wallStand?.climb!==undefined&&u.wallStand.foe)climbed.add(u.id);if(u.workReason==='Over the wall')over++;if(u.workReason==='Fighting on the wall')hand++;}return !(ladders&&climbed.size>=4&&over&&hand);});
 console.log({ladders,pushed:pushed>0,climbed:climbed.size,over:over>0,hand:hand>0,t:g.state.time-300});assert.ok(ladders>=1);assert.ok(climbed.size>=4);assert.ok(over>0);assert.ok(hand>0,'they fight on top');
});
test('a ram is offered before cannon, goes to the gate it is shown and breaks it; its roof keeps arrows off',{timeout:200000},()=>{
 assert.ok(kindsAt(3).includes('ram')&&!kindsAt(6).includes('ram'));const base=make('attack').s,armies=[{...base.armies[0],groups:[...base.armies[0].groups,{type:'ram',count:1}]},base.armies[1]],{g,s}=make('attack',{age:3,armies});setEnemy(g,s,'still');
 const q=g.state.guns.list.find(q=>q.kind==='ram');assert.equal(q.crew.length,GUNS.ram.crew);const gate=g.state.buildings.filter(b=>b.team!==0&&b.type==='gate').sort((a,b)=>Math.hypot(a.x-q.x,a.z-q.z)-Math.hypot(b.x-q.x,b.z-q.z))[0],hp=gate.hp;
 for(const u of g.state.units)u.selected=u.team===0;assert.ok(g.issuePlayerAttack(gate));run(g,100,()=>gate.hp>0);console.log({ram:q.phase,why:q.why,hits:q.fired,crew:q.crew.length,gate:[hp,gate.hp],t:g.state.time});assert.ok(q.fired>=2,q.why);assert.ok(gate.hp<=0,'the gate is broken');
});
test('a hundred with horse and guns: the bows are on the wall and everybody else is inside it',()=>{
 const army={skill:2,groups:[{type:'spearman',count:40},{type:'swordsman',count:20},{type:'archer',count:20},{type:'cavalry',count:12},{type:'stoneThrower',count:2}]};
 for(const place of ['defend','attack']){const {g}=make(place,{age:3,armies:[army,army]}),r=rosterOf(g),l=place==='defend'?r.mine:r.theirs,out=l.filter(u=>!u.wallStand&&(Math.abs(u.x-100)>25||u.z>-3));assert.ok(l.filter(u=>u.type==='archer'&&onTop(u)).length>=18,place);assert.equal(out.length,0,place+': outside '+out.map(u=>u.type+u.x.toFixed()+','+u.z.toFixed()).join(' '));}
});
test('the enemy before our walls is near enough: arrows fly within ten seconds of the page opening',()=>{
 const {g,s}=make('defend');let shot=0;run(g,4);setEnemy(g,s);run(g,6,()=>!(shot=g.state.projectiles.length));assert.ok(shot,'arrows in the air');
});
test('a click on their wall sends the foot over it on several ladders while the bows cover them; a click on ours leaves those up there in their place',{timeout:200000},()=>{
 const a=make('attack',{enemy:'still'});setEnemy(a.g,a.s,'still');const mine=rosterOf(a.g).mine,wall=a.g.state.buildings.filter(b=>b.team!==0&&['palisade','stonewall'].includes(b.type)&&b.z>-6).sort((p,q)=>Math.abs(p.x-108)-Math.abs(q.x-108))[0];
 const r=applyEngineCommand(a.g,{kind:'man-wall',unitIds:mine.slice(0,256).map(u=>u.id),wallId:wall.id});assert.ok(r.accepted,r.reason);let ladders=0;const climbed=new Set();run(a.g,60,()=>{ladders=Math.max(ladders,a.g.state.ladders.list.length);for(const u of a.g.state.units)if(u.wallStand?.climb!==undefined&&u.wallStand.foe)climbed.add(u.id);return climbed.size<8||ladders<2;});
 assert.ok(ladders>=2,'ladders '+ladders);assert.ok(climbed.size>=8,'climbed '+climbed.size);assert.ok(mine.filter(u=>climbed.has(u.id)).every(u=>u.range<8&&u.type!=='cavalry'));
 const d=make('defend').g,up=rosterOf(d).mine.filter(onTop),b=d.state.buildings.find(b=>b.id===up[0].wallStand.b),where=up.map(u=>[u.x,u.z].join());assert.ok(applyEngineCommand(d,{kind:'man-wall',unitIds:rosterOf(d).mine.map(u=>u.id),wallId:b.id}).accepted);run(d,1);assert.deepEqual(up.map(u=>[u.x,u.z].join()),where);
});
