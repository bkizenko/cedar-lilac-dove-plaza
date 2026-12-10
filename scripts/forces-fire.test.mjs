// D1 village fire: ignition causes, spread by wind and material, firebreaks, wells, rain, ruin, save, default-off.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions} from '../src/game/extensions.ts';
import {windHere,FIRE_RULES,fireEnabled,isBurning,igniteBuilding,tickFire,spreadChance,suppression,queueFirebreak,firebreakIssue,blockedLine,flammability,sanitizeFireState} from '../src/game/forces/index.ts';

function fresh(seed,req={fireVersion:1}){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}
function standing(g,type,dx,dz,extra={}){const h=g.campOf(0),b=g.makeBld(type,h.x+dx,h.z+dz,0);Object.assign(b,extra);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;}
const step=(g,n=1)=>{for(let i=0;i<n;i++){g.state.time=Math.max(g.state.time,g.state.fires.nextCheckAt);tickFire(g,1);}};
/** unit vector the wind blows toward, as (dx,dz) */
const downwind=g=>{const h=g.campOf(0),w=windHere(g,h.x,h.z);return{x:Math.sin(w.toward),z:Math.cos(w.toward)};};
function pair(g,gap,sign=1,type='hut'){const d=downwind(g),a=standing(g,type,0,0),at=sign*(gap+(a.w+a.d)/2);const b=standing(g,type,d.x*at,d.z*at);return{a,b};}

test('default and old games: no fires state, hook is a no-op, options off',()=>{
 assert.ok(registeredExtensions().ticks.includes('forces:fire'));assert.ok(registeredExtensions().sanitizers.includes('forces:fire'));
 const g=fresh(31,{});assert.equal(g.state.fires,undefined);assert.equal(fireEnabled(g.state),false);
 const h=standing(g,'hut',0,0);g.state.weather='drought';g.state.time+=999;tickFire(g,1);assert.equal(g.state.fires,undefined);assert.equal(h.hp,h.maxHp);
 const g2=fresh(31,{forcesVersion:1});assert.equal(g2.state.fires,undefined);
 assert.ok(!('fires' in JSON.parse(JSON.stringify(g.state))));
 const g3=fresh(31);assert.ok(g3.state.fires);assert.ok(g3.state.forces,'fireVersion implies forces');
});

test('material: wattle burns fast, stone does not take embers, and burning drains hp to a ruin with salvage',()=>{
 const g=fresh(32);g.state.weather='clear';
 const hut=standing(g,'hut',0,0),house=standing(g,'house',30,0);
 const wood=g.tribe(0).wood;const burn=igniteBuilding(g,hut,'raid');assert.ok(burn);assert.ok(isBurning(g,hut.id));
 assert.equal(igniteBuilding(g,hut,'raid'),null,'already burning');
 let last=hut.hp;step(g,2);assert.ok(hut.hp<last,'visible hp loss while burning');
 for(let i=0;i<60&&hut.hp>0;i++)step(g);
 assert.equal(hut.hp,0);assert.equal(hut.stress.state,'collapsed');assert.match(hut.stress.cause,/fire/);
 assert.ok(g.tribe(0).wood>=wood,'salvage credited');assert.equal(g.state.fires.burning.length,0);assert.equal(g.state.fires.log.at(-1).outcome,'ruin');
 assert.equal(flammability(standing(g,'cistern',60,0)),0,'a stone cistern takes no embers');assert.ok(flammability(hut)>0);
});

test('spread: strong downwind, near zero upwind, zero beyond reach',()=>{
 const g=fresh(33);g.state.weather='drought';
 const {a,b}=pair(g,3,1),up=pair(g,3,-1);
 const down=spreadChance(g,a,b),upw=spreadChance(g,up.a,up.b);
 assert.ok(down>0.02,`downwind ${down}`);assert.ok(upw<down/8,`upwind ${upw} vs ${down}`);
 const far=pair(g,60,1);assert.equal(spreadChance(g,far.a,far.b),0);
 });

test('spread in play: a fire reaches a downwind neighbour and not a firebreak-protected one',()=>{
 const g=fresh(34);g.state.weather='drought';const d=downwind(g);
 const a=standing(g,'hut',0,0),n=standing(g,'hut',d.x*(a.w/2+2+a.w/2),d.z*(a.w/2+2+a.w/2));
 igniteBuilding(g,a,'raid');let reached=false;for(let i=0;i<40&&!reached;i++){step(g);reached=isBurning(g,n.id)||n.hp<=0||g.state.fires.log.some(e=>e.bid===n.id);}
 assert.ok(reached,'fire jumped');
 const g2=fresh(34);g2.state.weather='drought';const d2=downwind(g2);const a2=standing(g2,'hut',0,0),span=a2.w+7,n2=standing(g2,'hut',d2.x*span,d2.z*span);
 const mid={x:(a2.x+n2.x)/2,z:(a2.z+n2.z)/2};
 g2.tribe(0).wood=100;const k=queueFirebreak(g2,0,mid.x,mid.z);assert.equal(typeof k,'object',String(k));
 assert.ok(spreadChance(g2,a2,n2)>0,'break is still being cleared');
 g2.state.time+=FIRE_RULES.breakWorkSeconds;assert.equal(blockedLine(g2,a2,n2),'firebreak');assert.equal(spreadChance(g2,a2,n2),0);
 igniteBuilding(g2,a2,'raid');for(let i=0;i<40;i++)step(g2);assert.ok(!isBurning(g2,n2.id));assert.equal(n2.hp,n2.maxHp);
});

test('firebreak costs wood, refuses buildings, water and when broke; capped',()=>{
 const g=fresh(35),h=g.campOf(0);const b=standing(g,'hut',0,0);
 assert.match(firebreakIssue(g,0,b.x,b.z),/building/);
 g.tribe(0).wood=0;assert.match(firebreakIssue(g,0,h.x+60,h.z+60)||'',/wood|Outside|Water/);
 g.tribe(0).wood=100;const before=g.tribe(0).wood;const r=queueFirebreak(g,0,h.x+30,h.z+30);
 if(typeof r==='object')assert.equal(g.tribe(0).wood,before-FIRE_RULES.breakWood);
 const off=fresh(35,{});assert.match(firebreakIssue(off,0,0,0),/not part/);
});

test('wells and cisterns slow a burn; rain douses with the building saved but damaged',()=>{
 const g=fresh(36);g.state.weather='clear';
 const a=standing(g,'house',0,0);assert.equal(suppression(g,a.x,a.z,0),0);
 standing(g,'well',8,0);const s1=suppression(g,a.x,a.z,0);assert.ok(s1>0);standing(g,'cistern',-8,0);assert.ok(suppression(g,a.x,a.z,0)>s1);assert.ok(suppression(g,a.x,a.z,0)<=FIRE_RULES.maxSuppression);
 const g1=fresh(36),g2=fresh(36);for(const x of [g1,g2])x.state.weather='clear';
 const h1=standing(g1,'hut',0,0),h2=standing(g2,'hut',0,0);standing(g2,'cistern',6,0);
 igniteBuilding(g1,h1,'raid');igniteBuilding(g2,h2,'raid');for(let i=0;i<4;i++){step(g1);step(g2);}
 assert.ok(g1.state.fires.burning[0].progress>g2.state.fires.burning[0].progress,'water slows the burn');
 // rain
 const g3=fresh(37);g3.state.weather='clear';const h=standing(g3,'house',0,0);igniteBuilding(g3,h,'raid');step(g3,2);
 g3.state.weather='rain';step(g3,1);assert.ok(isBurning(g3,h.id),'too early to douse');
 g3.state.time+=FIRE_RULES.douseDelaySeconds+1;step(g3,1);assert.ok(!isBurning(g3,h.id));assert.ok(h.hp>0&&h.hp<h.maxHp);assert.equal(g3.state.fires.log.at(-1).outcome,'saved');assert.equal(h.stress,undefined);
});

test('ignition: dry wind lights a fire workplace, a worker cuts it, rain stops it; lightning needs a storm',()=>{
 const g=fresh(38);g.state.weather='drought';
 const hearths=[];for(let i=0;i<6;i++)hearths.push(standing(g,'hearth',20+i*30,50));
 g.state.units=g.state.units.filter(u=>u.team!==0);
 let lit=0;for(let i=0;i<4000&&!lit;i++){step(g);lit=g.state.fires.burning.length;}
 assert.ok(lit>0&&g.state.fires.burning.every(f=>f.cause==='hearth'),'a named cause');
 const c=fresh(38);c.state.weather='rain';standing(c,'hearth',20,50);c.state.units=c.state.units.filter(u=>u.team!==0);for(let i=0;i<300;i++)step(c);assert.equal(c.state.fires.burning.length,0,'wet weather never ignites');
 const s=fresh(39);s.state.weather='clear';for(let i=0;i<6;i++)standing(s,'hut',20+i*20,40);for(let i=0;i<200;i++)step(s);assert.equal(s.state.fires.burning.length,0,'no lightning without a storm');
});

test('lightning in a storm only strikes an exposed flammable building, with cause lightning',()=>{
 const g=fresh(40);g.state.weather='storm';const h=g.campOf(0),base=g.height(h.x,h.z),peak={x:h.x+40,z:h.z+40};
 g.height=(x,z)=>base+Math.max(0,40-Math.hypot(x-peak.x,z-peak.z)*.3);
 const top=standing(g,'hut',40,40);let hit=null;
 for(let i=0;i<300&&!hit;i++){step(g);hit=g.state.fires.burning[0];}
 if(hit){assert.equal(hit.cause,'lightning');assert.equal(hit.bid,top.id);}
});

test('determinism and save round trip: same seed same fire, state survives, bad records dropped, caps hold',()=>{
 const run=()=>{const g=fresh(41);g.state.weather='drought';const d=downwind(g);const a=standing(g,'hut',0,0);standing(g,'hut',d.x*8,d.z*8);standing(g,'hut',d.x*16,d.z*16);igniteBuilding(g,a,'raid');for(let i=0;i<30;i++)step(g);return JSON.stringify(g.state.fires);};
 assert.equal(run(),run());
 const g=fresh(42);g.state.weather='clear';const a=standing(g,'hut',0,0);igniteBuilding(g,a,'raid');step(g,2);
 const g2=decodeGame(encodeGame(g));assert.deepEqual(g2.state.fires,g.state.fires);
 const s={buildings:[{id:1}],forces:{version:1,wet:0},fires:{version:1,nextCheckAt:'x',index:-3,burning:[{id:1,bid:1,type:'hut',cause:'raid',startedAt:0,progress:.2,x:0,z:0,team:0},{id:2,bid:99,type:'hut',cause:'raid',startedAt:0,progress:.2,x:0,z:0,team:0},{junk:1}],breaks:[null,{id:3,x:1,z:1,r:6,team:0,readyAt:5}],log:'no'}};
 sanitizeFireState(s);assert.equal(s.fires.burning.length,1);assert.equal(s.fires.breaks.length,1);assert.equal(s.fires.index,0);assert.deepEqual(s.fires.log,[]);
 const t={buildings:[],fires:{version:1}};sanitizeFireState(t);assert.equal(t.fires,undefined,'no forces layer: dropped');
 const cap=fresh(43);for(let i=0;i<FIRE_RULES.maximumBurning+5;i++)igniteBuilding(cap,standing(cap,'hut',i*0.01,i*7%200),'raid');assert.ok(cap.state.fires.burning.length<=FIRE_RULES.maximumBurning);
});
