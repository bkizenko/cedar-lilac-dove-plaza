// Allies come to a war together, the first host waits for them, and a ruler whose scouts vanish may still go to war.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';import {mulberry32} from '../src/game/rng.ts';
import {societyRelation,declareSocietyHostility} from '../src/game/societyRelations.ts';import {enableCombatDoctrine} from '../src/game/combatDoctrine.ts';
import {alliedHosts,wouldJoin} from '../src/game/campaign/allied.ts';import {reviewAlliances,activePact} from '../src/game/alliances.ts';import {tickRivalInvasion} from '../src/game/rivalInvasion.ts';
function world({target=2,theirs=14}={}){
 Math.random=mulberry32(5);const g=new Game();g.reset(123456,10,{siegeVersion:1});g.enterIsland();g.checkVictory=()=>{};g.world.heights.fill(4);g.vision.fill(2);Object.assign(g.state,{units:[],trees:[],stones:[],wildlife:[],conflict:'quiet',time:4000,encounter:undefined});enableCombatDoctrine(g);g.state.buildings=[];
 const put=(type,x,z,team)=>{const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};
 if(target!==0)put('townhall',400,400,0);put('townhall',-170,0,1);put('townhall',-120,-150,4);const hall=put('townhall',110,0,target);put('warehouse',120,10,target);
 for(const t of [1,4,target])Object.assign(g.tribe(t),{age:1,alive:true,food:9000,wood:300,stone:100,items:{cordage:40}});g.rebuildWalk();
 const folk=(n,x,z,team,arm=true)=>{for(let i=0;i<n;i++){const u=g.spawnUnit(arm?(i%3===2?'archer':'spearman'):'worker',x+i%6,z+4+Math.floor(i/6),team);if(arm)u.militia=true;u.maturesAt=0;}};
 folk(18,-166,0,1);folk(8,-172,8,1,false);folk(14,-116,-150,4);folk(16,-124,-142,4,false);folk(theirs,112,0,target);folk(6,106,8,target,false);
 for(const [a,b] of [[1,4],[4,1]]){const r=societyRelation(g,a,b);r.known=true;r.trust=.8;}g.state.alliances={version:1,nextReviewAt:1e9,pacts:[{id:g.id(),a:1,b:4,phase:'active',formedAt:0,commonEnemy:target,reason:'test',relief:[]}]};declareSocietyHostility(g,4,target);
 const c={id:g.id(),team:1,target,hallId:hall.id,x:hall.x,z:hall.z,phase:'declared',prepareUntil:g.state.time,since:g.state.time,createdAt:g.state.time,reason:'strength',aim:'rule',armyIds:[],initialArmy:0,delivered:true,survey:{at:g.state.time,power:theirs,armed:theirs}};(g.state.rivalInvasion??={version:1,campaigns:[]}).campaigns.push(c);return{g,c,hall};}
const live=(g,c)=>g.state.rivalInvasion.campaigns.find(x=>x.id===c.id);
function follow(g,c,sec,each){for(let i=0;i<sec*10;i++){g.state.encounter=undefined;g.state.paused=false;g.step(.1);each?.(live(g,c),i);if(['won','withdrawn','appeased'].includes(live(g,c).phase))break;}return live(g,c);}
test('an ally raises a host, comes to the camp before the town, and both go in together; afterwards everybody is free',{timeout:400000},()=>{
 const {g,c}=world({theirs:10});assert.deepEqual(wouldJoin(g,1,2),[4]);const stages=[];let men=0,near=0,storm=0;
 const end=follow(g,c,1200,(n,i)=>{const h=alliedHosts(g)[0];if(h){men=Math.max(men,h.first);if(stages.at(-1)!==h.stage)stages.push(h.stage);}if(n.stage==='storm'&&!storm){storm=1;near=g.state.units.filter(u=>u.team===4&&u.hp>0&&Math.hypot(u.x-110,u.z)<120).length;}});
 console.log(stages.join(' '),men,'allies near at the storm',near,end.phase,end.outcome);assert.ok(men>=8);assert.ok(stages.includes('march'));assert.ok(near>=5,'they are there when it begins');assert.ok(end.phase==='won'||end.outcome==='Peace was made',end.outcome);
 for(let i=0;i<60;i++)g.step(.1);assert.equal(alliedHosts(g).length,0);assert.ok(g.state.units.every(u=>u.host===undefined));assert.deepEqual(g.simulationErrors,[]);
});
test('it survives a save, and a small village of the player is spared a coalition',{timeout:200000},()=>{
 const {g,c}=world();follow(g,c,40);assert.equal(alliedHosts(g).length,1);const r=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));assert.equal(alliedHosts(r).length,1);assert.deepEqual(live(r,c).asked,[4]);
 const w=world({target:0,theirs:8});follow(w.g,w.c,40);assert.equal(alliedHosts(w.g).length,0);
});
test('scouts who never return do not end the plan of a ruler who knows the place from before; where nothing is known and nothing was done to him they do',()=>{
 const go=(old,grievance)=>{const {g,c}=world({theirs:4});g.state.alliances.pacts=[];Object.assign(c,{phase:'scouting',survey:undefined,delivered:undefined,prepareUntil:undefined,scouts:4,scoutGone:g.state.time-1});declareSocietyHostility(g,1,2);Object.assign(societyRelation(g,1,2),{known:true,grievance});
  if(old)g.state.rivalInvasion.campaigns.unshift({...c,id:g.id(),phase:'withdrawn',endedAt:1,delivered:true,survey:{at:1,power:3,armed:2}});tickRivalInvasion(g);return live(g,c);};
 assert.equal(go(true,0).phase,'marching');assert.equal(go(false,0).outcome,'Scout failed to return');assert.notEqual(go(false,.8).outcome,'Scout failed to return','a deep wrong is reckoned through, not dropped');
});
test('two peoples who trust each other stand together against one who has grown twice as great and wars on others',()=>{
 const {g}=world({theirs:60});g.state.alliances.pacts=[];for(const [a,b] of [[1,4],[4,1]]){declareSocietyHostility(g,a,b);const r=g.state.societyRelations.find(r=>r.from===a&&r.to===b);r.hostile=false;r.known=true;r.trust=.8;}for(const t of [1,4]){declareSocietyHostility(g,t,2);societyRelation(g,t,2).known=true;}g.state.rivalInvasion.campaigns=[];
 const was=g.isFoe;g.isFoe=()=>false;try{reviewAlliances(g);assert.equal(!!activePact(g,1,4),false,'greatness alone is no reason');g.state.rivalInvasion.campaigns.push({team:2,target:5,phase:'won'});reviewAlliances(g);assert.equal(activePact(g,1,4)?.commonEnemy,2,JSON.stringify([g.popNow(1),g.popNow(4),g.popNow(2),societyRelation(g,1,2),societyRelation(g,4,2),g.state.alliances]));}finally{g.isFoe=was;}
});
