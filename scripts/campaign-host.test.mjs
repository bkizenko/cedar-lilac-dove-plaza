// A declared war is fought: the host gathers, marches as one body, halts, gets through the wall and settles the matter; rivals and the player's council alike.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';import {mulberry32} from '../src/game/rng.ts';
import {tickRivalInvasion} from '../src/game/rivalInvasion.ts';import {battleLine,heartOfHost,ofHost,ranks} from '../src/game/campaign/host.ts';import {societyRelation} from '../src/game/societyRelations.ts';
import {musterRelief} from '../src/game/campaign/relief.ts';import {enableCombatDoctrine} from '../src/game/combatDoctrine.ts';
function world({wall=false,ours=26,theirs=8,age=1,attacker=1,target=2}={}){
 Math.random=mulberry32(5);const g=new Game();g.reset(123456,10,{siegeVersion:1});g.enterIsland();g.checkVictory=()=>{};g.world.heights.fill(4);g.vision.fill(2);Object.assign(g.state,{units:[],trees:[],wildlife:[],conflict:'quiet',time:4000,encounter:undefined});enableCombatDoctrine(g);
 const put=(type,x,z,team)=>{const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};g.state.buildings=[];
 if(attacker!==0&&target!==0)put('townhall',400,400,0);const home=put('townhall',-170,0,attacker),hall=put('townhall',110,0,target);put('warehouse',120,10,target);put('workshop',-160,8,attacker);
 if(wall)for(let d=-24;d<=24;d+=4)for(const [x,z] of [[110+d,-24],[110+d,24],[86,d],[134,d]])if(!g.state.buildings.some(b=>b.x===x&&b.z===z))put('stonewall',x,z,target);
 for(let i=0;i<60;i++)g.state.trees.push({kind:'tree',id:g.id(),x:30+i%10*4,z:-60+Math.floor(i/10)*4,y:4,amount:20,maxAmt:20,regenT:0,scale:1,rich:1});
 for(const t of [attacker,target])Object.assign(g.tribe(t),{age,alive:true,food:8000,wood:300,stone:100,items:{cordage:40,rawHide:12}});g.rebuildWalk();
 const folk=(n,x,team)=>{for(let i=0;i<n;i++){const u=g.spawnUnit(i%3===2?'archer':'spearman',x+i%6,4+Math.floor(i/6),team);u.militia=true;u.maturesAt=0;}};folk(ours,-166,attacker);folk(theirs,112,target);for(let i=0;i<6;i++){g.spawnUnit('worker',-172,6+i,attacker).maturesAt=0;g.spawnUnit('worker',106,6+i,target).maturesAt=0;}
 const c={id:g.id(),team:attacker,target,hallId:hall.id,x:hall.x,z:hall.z,phase:'declared',prepareUntil:g.state.time,since:g.state.time,createdAt:g.state.time,reason:'strength',aim:'rule',armyIds:[],initialArmy:0,delivered:true,survey:{at:g.state.time,power:theirs+5,armed:theirs}};
 (g.state.rivalInvasion??={version:1,campaigns:[]}).campaigns.push(c);return{g,c,home,hall};}
function follow(g,c,sec,each){const seen=[],live=()=>g.state.rivalInvasion.campaigns.find(x=>x.id===c.id);for(let i=0;i<sec*10;i++){g.state.encounter=undefined;g.state.paused=false;g.step(.1);const n=live(),k=n.phase+(n.stage?'/'+n.stage:'');if(seen.at(-1)!==k)seen.push(k);each?.(n);if(['won','withdrawn','appeased'].includes(n.phase))break;}return{seen,end:live()};}
test('an open town: the host stays together on the road, storms and takes it, and the war ends in peace',{timeout:300000},()=>{
 const {g,c,hall}=world();let worst=0;const {seen,end}=follow(g,c,900,n=>{if(n.stage==='march'){const m=ofHost(g,n),h=heartOfHost(m),d=m.map(u=>Math.hypot(u.x-h.x,u.z-h.z)).sort((a,b)=>a-b);worst=Math.max(worst,d[Math.floor(d.length*.8)]);}});
 console.log(seen.join(' '),end.outcome,Math.round(worst));for(const s of ['marching/gather','marching/march','siege/storm'])assert.ok(seen.includes(s),seen.join(' '));assert.ok(worst<34,`the body of the host stays within a stone's throw: ${worst}`);
 assert.equal(end.phase,'won',end.outcome);const now=g.state.buildings.find(b=>b.id===hall.id);assert.ok(!now||now.hp<=0||now.team===1);assert.ok(g.state.units.every(u=>u.host===undefined),'nobody stays under orders');
});
test('a walled town: they make their means before it and come over or through the wall',{timeout:300000},()=>{
 const {g,c}=world({wall:true,ours:30,theirs:6,age:2});let engines=new Set();const {seen,end}=follow(g,c,1200,()=>{for(const d of g.state.siege.devices)engines.add(d.kind);});
 console.log(seen.join(' '),end.outcome,[...engines]);assert.ok(seen.includes('siege/halt'));assert.ok(engines.size>0,'something was built');assert.ok(end.phase==='won'||g.state.siege.stats.breaches+g.state.siege.stats.wallsTaken>0,end.outcome);
});
test('a host that finds the town much stronger than told goes home without a slaughter',{timeout:200000},()=>{
 const {g,c}=world({ours:9,theirs:30});const {seen,end}=follow(g,c,900);console.log(seen.join(' '),end.outcome);assert.equal(end.phase,'withdrawn');assert.ok(end.initialArmy>0,'they did march');assert.ok(g.state.units.filter(u=>u.team===1&&u.hp>0).length>=8);
});
test('a march survives saving and loading, and a war that is over frees everyone',{timeout:200000},()=>{
 const {g,c}=world();follow(g,c,60);const r=decodeGame(encodeGame(g)),n=r.state.rivalInvasion.campaigns.find(x=>x.id===c.id);assert.equal(n.stage,c.stage);assert.equal(n.aim,'rule');assert.ok(r.state.units.some(u=>u.host===c.id));
 n.phase='withdrawn';tickRivalInvasion(r);assert.ok(r.state.units.every(u=>u.host===undefined));
});
test('between two rivals a war fought out ends in a peace that holds a while',{timeout:300000},()=>{
 const {g,c}=world({ours:14,theirs:12});const {end}=follow(g,c,1200);console.log(end.phase,end.outcome);for(let i=0;i<11000&&g.isFoe(1,2)&&g.tribe(2).alive&&g.tribe(1).alive;i++){g.state.encounter=undefined;g.state.paused=false;g.step(.1);}if(g.tribe(2).alive&&g.tribe(1).alive)assert.ok(!g.isFoe(1,2),'somebody had enough');
});
test('a second town sends relief: it gathers, marches and falls on the besiegers',{timeout:300000},()=>{
 const {g,c}=world({wall:true,ours:30,theirs:10,age:2});const b=g.makeBld('townhall',150,300,2);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.rebuildWalk();for(let i=0;i<24;i++){const u=g.spawnUnit(i%3===2?'archer':'spearman',146+i%6,306+Math.floor(i/6),2);u.militia=true;u.maturesAt=0;u.homeHall=b.id;}
 const seen=new Set();let men=0,close=1e9;const {end}=follow(g,c,1300,()=>{for(const r of g.state.reliefs??[]){seen.add(r.stage);men=Math.max(men,r.first);const l=g.state.units.filter(u=>u.host===r.id&&u.hp>0);for(const u of l)close=Math.min(close,Math.hypot(u.x-110,u.z));}});
 console.log([...seen],men,Math.round(close),end.phase,end.outcome);assert.ok(seen.has('march')&&seen.has('fight'),[...seen].join());assert.ok(men>=5);assert.ok(close<90,'they came to the town');
 for(let i=0;i<100;i++)g.step(.1);assert.equal(g.state.units.filter(u=>u.host!==undefined&&!g.state.rivalInvasion.campaigns.some(c=>c.id===u.host&&['marching','siege'].includes(c.phase))).length,0,'they go home after');
});
test('ranks: spears in front, bows behind, a line wider than deep before a town and five abreast on the road',()=>{
 const men=Array.from({length:22},(_,i)=>({id:i+1,range:i%3===2?20:1})),at={x:0,z:0},face={x:50,z:0},line=ranks(men,at,face,battleLine(22)),road=ranks(men,at,face,5);
 const size=m=>{const v=[...m.values()],d=k=>Math.max(...v.map(p=>p[k]))-Math.min(...v.map(p=>p[k]));return{wide:d('z'),deep:d('x')};};assert.ok(size(line).wide>size(line).deep*4,JSON.stringify(size(line)));assert.ok(size(road).wide<8&&size(road).deep>size(road).wide);
 const front=men.filter(u=>line.get(u.id).x>-.1);assert.equal(front.length,11);assert.ok(front.every(u=>u.range===1));assert.deepEqual([...ranks([...men].reverse(),at,face,5)].sort((a,b)=>a[0]-b[0]),[...road].sort((a,b)=>a[0]-b[0]),'places do not depend on the order they are named in');
});
test('an ally sends a host only when it has a chance, and is then at war with the besieger; one word sends them home',()=>{
 const {g,c,hall}=world({ours:14,theirs:6});const b=g.makeBld('townhall',150,300,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.rebuildWalk();for(let i=0;i<18;i++){const u=g.spawnUnit('spearman',146+i%6,306+Math.floor(i/6),0);u.militia=true;u.maturesAt=0;}
 const foes=g.state.units.filter(u=>u.team===1&&u.type!=='worker');c.phase='siege';c.armyIds=foes.map(u=>u.id);c.initialArmy=foes.length;foes.forEach((u,i)=>{u.x=70+i%5;u.z=Math.floor(i/5);});assert.equal(g.isFoe(0,1),false);
 const save=foes.map(u=>u.dmg);for(const u of foes)u.dmg=900;assert.equal(musterRelief(g,0,c,hall),null,'not against such odds');foes.forEach((u,i)=>u.dmg=save[i]);
 const r=musterRelief(g,0,c,hall);assert.ok(r&&r.ids.length>=5&&r.ids.length<=12,JSON.stringify(r));assert.ok(g.isFoe(0,1));assert.equal(decodeGame(encodeGame(g)).state.reliefs.length,1);
 c.phase='withdrawn';for(let i=0;i<30;i++)g.step(.1);assert.equal(g.state.reliefs.length,0);assert.ok(g.state.units.every(u=>u.host!==r.id));
});

test('ladders: a general who storms closed walls at once sends his foot over the top, with ladders cut from the trees about; the same for either people',{timeout:300000},()=>{
 for(const [attacker,target] of [[1,2],[2,1]]){const {g,c}=world({wall:true,ours:30,theirs:5,age:2,attacker,target});let top=0,ladders=0;const {seen,end}=follow(g,c,1200,n=>{if(n.stage==='halt'){n.plan='storm';g.state.siege.devices=[];for(const t of [1,2])g.tribe(t).wood=0;}ladders=Math.max(ladders,g.state.ladders?.list.length??0);top=Math.max(top,g.state.units.filter(u=>u.team===attacker&&u.wallStand?.foe&&u.wallStand.top).length);});
  console.log(attacker,seen.join(' '),end.outcome,'ladders',ladders,'on top',top);assert.deepEqual(g.simulationErrors,[]);assert.ok(ladders>0);assert.ok(top>0);}
});
