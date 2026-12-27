import test from 'node:test';import assert from 'node:assert/strict';import {saved} from './helpers/age-buildings.mjs';
const {Game}=await import('../src/game/sim.ts');const {newWorldArgs,defaultStartOptions,coreStartOptions}=await import('../src/game/startOptions.ts');const {noteLoot,RAIDER_LIFE}=await import('../src/game/raiderLife.ts');
const world=(o,seed=77)=>{const g=new Game(seed);g.reset(seed,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),...o})).request);g.started=true;g.awaitingStart=false;return g;};
test('a raider start is a band under arms among towns, and it lives from what it carries home',()=>{
 const g=world({raiders:true}),mine=g.state.units.filter(u=>u.team===0),arms=mine.filter(u=>u.type!=='worker');assert.equal(arms.length,15);assert.equal(g.state.buildings.filter(b=>b.team===0&&b.type==='townhall').length,0);assert.ok(g.state.buildings.filter(b=>b.team===0&&b.type==='hut').length>=3,'tents, no town');assert.ok(g.state.tribes.some(t=>t.id!==0&&t.id!==3&&g.state.buildings.some(b=>b.team===t.id&&b.type==='townhall')));
 g.revealMap=true;g.updateVision(0);for(const u of arms)g.selectEntity(u,true);const foe=g.state.tribes.find(t=>t.id!==0&&t.id!==3&&t.alive),store=g.state.buildings.find(b=>b.team===foe.id&&['warehouse','townhall'].includes(b.type));
 g.raidRival();console.log('#',g.state.banner,arms.map(u=>u.order+':'+u.pillage).join());let most=0;for(let i=0;i<6000&&!(g.state.raiderLife.loot>0);i++){g.state.paused=false;g.step(.1);most=Math.max(most,...arms.map(u=>u.carry));}
 console.log('#',Math.round(g.state.time),'loot',g.state.raiderLife.loot,'most carried',most,'alive',arms.filter(u=>u.hp>0).length,arms.map(u=>u.order+' '+u.workReason).join('|'),!!store);
 const n=g.popNow(0),u=arms.find(u=>u.hp>0)??g.spawnUnit('spearman',g.campOf(0).x,g.campOf(0).z,0);g.tribe(0).food=200;u.plunder=1;u.carry=RAIDER_LIFE.share;u.carryType='food';noteLoot(g,u);assert.equal(g.popNow(0),n+1);u.carry=0;u.carryType=null;assert.ok(saved(g).state.raiderLife);
});
test('a beast is led home on its own feet and feeds the camp; nobody leads it past a fighter',async()=>{
 const {rustle}=await import('../src/game/rustling.ts');const g=world({raiders:true},58);const pen=g.state.buildings.find(b=>b.type==='pen'&&b.team!==0&&g.state.livestock.some(a=>a.pen===b.id));assert.ok(pen);
 const u=g.state.units.find(u=>u.team===0&&u.type==='spearman'),at=g.nearestWalk(u,pen.x+pen.w/2+3,pen.z);u.x=at.x;u.z=at.z;g.state.units=g.state.units.filter(v=>v.team!==pen.team);const herd=g.state.livestock.filter(a=>a.pen===pen.id&&a.hp>0).length;
 assert.equal(rustle(g,u,pen),true);assert.equal(g.state.livestock.filter(a=>a.pen===pen.id&&a.hp>0&&a.ledBy===undefined).length,herd-1);assert.ok(saved(g).state.livestock.some(a=>a.ledBy===u.id));
 let most=0;for(let i=0;i<5000&&!(g.state.raiderLife.loot>0);i++){g.state.paused=false;g.step(.1);u.hp=u.maxHp;most=Math.max(most,u.carry);}assert.ok(most>=8,'meat '+most);assert.ok(g.state.raiderLife.loot>=8);
});
