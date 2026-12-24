// Siege means of every age: what each does to which wall, what it eats, how a town answers, and how a commander chooses.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {DEVICE_KINDS,DEVICE_DEFS,GATE_ERA,VERSUS,breachTime,tickSiege,commissionDevice,deployDevice,buildOnSpot,rankMeans,meansSeconds,wallAdvice,bankWall,OTHER_MEANS,placeEngine,useEngines} from '../src/game/siege/index.ts';
import {METHOD_DEFS} from '../src/game/methods/defs.ts';import {effectGates} from '../src/game/methods/legacy.ts';
import {choicesFor} from '../src/game/eras/choices.ts';

function field(age=5){const g=new Game();g.reset(123456,10,{siegeVersion:1});g.enterIsland();g.world.heights.fill(4);g.vision.fill(2);g.state.units=[];g.state.trees=[];g.state.wildlife=[];
 g.state.buildings=[put(g,'townhall',-60,0,0),put(g,'workshop',-50,0,0),put(g,'townhall',60,0,1)];for(const t of [0,1])Object.assign(g.tribe(t),{age,wood:900,stone:400,iron:200,copper:50,food:3000,items:{cordage:90,rawHide:30,cloth:9,gunpowder:60,shell:20}});
 g.rebuildWalk();g.makeHostile(1);g.state.siege.nextReview=1e9;return g;}
function put(g,type,x,z,team){const b=g.makeBld(type,x,z,team);b.build=1;b.hp=b.maxHp;return b;}
const add=(g,...a)=>{const b=put(g,...a);g.state.buildings.push(b);g.rebuildWalk();return b;};
const men=(g,n,x,z,team=0,type='spearman')=>Array.from({length:n},(_,i)=>{const u=g.spawnUnit(type,x+i%4,z+Math.floor(i/4),team);u.militia=true;return u;});
function run(g,d,crew,sec,stop){for(let i=0;i<sec;i++){for(const u of crew)if(Math.hypot(u.x-d.x,u.z-d.z)>1.5){u.x=d.x;u.z=d.z;}g.state.time+=1;tickSiege(g,1);if(stop?.())return i;}return sec;}
function engine(g,kind,target,crewN){const shop=g.state.buildings[1],r=commissionDevice(g,0,kind,shop.id);assert.ok(r.accepted,r.reason);const d=g.state.siege.devices.find(x=>x.id===r.id);d.phase='ready';d.progress=d.total;
 const crew=men(g,crewN??DEVICE_DEFS[kind].minCrew,20,0);d.x=22;d.z=0;const o=deployDevice(g,d.id,target.id,crew.map(u=>u.id));assert.ok(o.accepted,o.reason);return{d,crew};}

test('every engine has an age, a craft that opens it, plain words, and one table says what it does to each wall',()=>{
 const open=new Set(METHOD_DEFS.flatMap(m=>effectGates(m.effect)));
 for(const k of DEVICE_KINDS){const d=DEVICE_DEFS[k];assert.ok(open.has(d.gate),k);assert.ok(GATE_ERA[d.gate]>=1,k);for(const w of [d.good,d.bad,d.answer,d.note])assert.ok(w.length>4,k);if(d.role==='missile')assert.ok(VERSUS[k],k);}
 const at=(k,type,hp,banked)=>breachTime(k,{type,hp,banked});
 assert.ok(at('ram','stonewall',1000)>4*at('ram','gate',350),'a ram is for gates');assert.ok(at('catapult','stonewall',1000)>1500,'stone throwers do not break stone');
 for(const k of ['trebuchet','bombard','siegeGun'])assert.ok(at(k,'stonewall',1000,1)>2.5*at(k,'stonewall',1000),k+' against earth');
 assert.ok(at('heavyGun','stonewall',1000,1)<200,'high explosive cares for no wall');assert.ok(OTHER_MEANS.some(m=>m.id==='tank'));
});
test('a ramp lets everybody walk over a wall that still stands; the town digs it away when the danger is gone',()=>{
 const g=field(2),w=add(g,'stonewall',40,0,1),{d,crew}=engine(g,'ramp',w,8);assert.equal(g.walkable(40,0),false);
 const took=run(g,d,crew,400,()=>!!w.crossing);assert.equal(w.crossing,'ramp');assert.ok(took>40&&took<200,String(took));assert.equal(w.hp,w.maxHp);g.rebuildWalk();assert.equal(g.walkable(40,0),true);
 for(const u of crew)u.x=-200;const hand=g.spawnUnit('worker',46,0,1);void hand;run(g,d,[],120);assert.equal(w.crossing,undefined);g.rebuildWalk();assert.equal(g.walkable(40,0),false);
});
test('a mine brings down stone with its neighbours; powder does more; water in the ditch ends it',()=>{
 const g=field(2);g.tribe(0).items.gunpowder=0;const w=add(g,'stonewall',40,0,1),n=add(g,'stonewall',40,4,1),{d,crew}=engine(g,'mine',w,4);run(g,d,crew,500,()=>w.hp<=0);assert.ok(w.hp<=0);assert.ok(n.hp<n.maxHp&&n.hp>0);assert.ok(Math.abs(d.x-40)>12,'they dig from a distance');
 const m=field(2),v=add(m,'stonewall',40,0,1);add(m,'moat',36,0,1);const e=engine(m,'mine',v,4);run(m,e.d,e.crew,300);assert.equal(v.hp,v.maxHp);assert.match(e.d.blocked,/moat/);
});
test('a cannon eats iron and powder; a bank of earth makes it many times slower',()=>{
 const shots=b=>{const g=field(5),w=add(g,'stonewall',40,0,1);if(b)w.banked=1;const t=g.tribe(0);t.iron=400;t.items.gunpowder=400;const {d,crew}=engine(g,'siegeGun',w,4),i=t.iron,p=t.items.gunpowder;run(g,d,crew,150);assert.ok(d.shots>5&&w.hp<w.maxHp);assert.equal(i-t.iron,d.shots);assert.equal(p-t.items.gunpowder,d.shots);return (w.maxHp-w.hp)/d.shots;};
 const bare=shots(false),earth=shots(true);assert.ok(bare>earth*3,`${bare} ${earth}`);
 const g=field(5),w=add(g,'stonewall',40,0,1),{d,crew}=engine(g,'siegeGun',w,4);g.tribe(0).items.gunpowder=0;run(g,d,crew,120);assert.equal(d.shots,0);assert.match(d.blocked,/powder/);
});
test('brands burn wood and not iron; an engine left among the enemy is theirs',()=>{
 let burnt=0;for(let s=0;s<6;s++){const g=field(3),w=add(g,'palisade',40,0,1);w.maxHp=w.hp=1e5;g.state.seed=1000+s*77;g.state.siege.devices=[];const {d,crew}=engine(g,'ram',w,3);d.x=36;men(g,4,34,2,1,'archer');run(g,d,crew,60+s*7,()=>!!d.fire);if(d.fire)burnt++;}assert.ok(burnt>=1,'someone threw a brand that took');
 const g=field(5),w=add(g,'palisade',40,0,1),{d}=engine(g,'mortar',w,2);d.phase='ready';d.crew=[];g.state.units=[];men(g,2,d.x+1,d.z,1);run(g,d,[],12);assert.equal(d.team,1,'captured');
});
test('on the spot: timber from the trees that stand there, none without them; engines are made at home',()=>{
 const g=field(2);men(g,6,20,0);assert.match(buildOnSpot(g,0,'ram',{x:20,z:0}).reason,/timber/);for(let i=0;i<4;i++)g.state.trees.push({kind:'tree',id:g.id(),x:10+i,z:20,y:4,amount:16,maxAmt:16,regenT:0,scale:1,rich:1});
 const wood=g.tribe(0).wood,left=()=>g.state.trees.reduce((n,t)=>n+t.amount,0),was=left(),r=buildOnSpot(g,0,'ram',{x:20,z:0});assert.ok(r.accepted,r.reason);assert.equal(g.tribe(0).wood,wood,'no timber from home');assert.equal(was-left(),38);
 const d=g.state.siege.devices.at(-1);for(let i=0;i<120&&d.phase==='building';i++){g.state.time+=1;tickSiege(g,1);}assert.equal(d.phase,'ready');assert.match(buildOnSpot(g,0,'catapult',{x:20,z:0}).reason,/home|known/);
 const back=decodeGame(encodeGame(g)).state.siege.devices.at(-1);assert.deepEqual(back.site,d.site);
});
test('a commander chooses by the wall and by who stands on it',()=>{
 const g=field(4),all=()=>true,from={x:0,z:0},p=add(g,'palisade',40,0,1);assert.equal(meansSeconds(g,'ladder',p,from,16,12),Infinity,'nobody climbs into a hedge of spears');
 const free=rankMeans(g,0,p,from,16,0,k=>DEVICE_DEFS[k].age<=2)[0].kind;assert.equal(free,'ladder');assert.notEqual(rankMeans(g,0,p,from,16,12,k=>DEVICE_DEFS[k].age<=2)[0].kind,'ladder');
 const s=add(g,'stonewall',40,8,1),best=rankMeans(g,0,s,from,16,6,k=>DEVICE_DEFS[k].age<=5&&!['escalade'].includes(DEVICE_DEFS[k].role)).slice(0,4).map(x=>x.kind);assert.ok(!best.includes('catapult')&&!best.includes('ballista'),best.join());void all;
});
test('a town that fears guns banks its wall with earth, by hand on the card and with real hands',()=>{
 const g=field(5),w=add(g,'stonewall',-40,0,0);const a=wallAdvice(g,0);assert.equal(a.earth,true);assert.ok(choicesFor(g,w).some(c=>/earth/.test(c.label)));
 const wood=g.tribe(0).wood;assert.ok(bankWall(g,w));assert.ok(g.tribe(0).wood<wood);run(g,{x:0,z:0},[],30);assert.ok(w.banked<.05,'no hands, no earth');const u=g.spawnUnit('worker',-42,3,0);u.maturesAt=0;u.order='idle';run(g,{x:0,z:0},[],90);assert.equal(w.banked,1);
 assert.equal(decodeGame(encodeGame(g)).state.buildings.find(b=>b.id===w.id).banked,1);
 const old=field(1);old.tribe(1).age=0;assert.equal(wallAdvice(old,0).earth,false);
});
test('a prepared field: one call puts an engine there with shot, one call sends every engine at the right wall',()=>{
 const g=field(5),hall=g.state.buildings[2];for(const [x,z] of [[44,-4],[44,0],[44,4],[44,-8],[44,8],[60,-8],[60,8],[52,-8],[52,8],[56,-8],[56,8],[48,-8],[48,8],[64,-8],[64,8],[68,-8],[68,8],[72,-8],[72,8],[76,-8],[76,8],[76,-4],[76,0],[76,4]])add(g,'stonewall',x,z,1);
 g.tribe(0).items.gunpowder=0;const crew=men(g,6,0,0),id=placeEngine(g,0,'siegeGun',{x:0,z:0},crew);assert.ok(g.tribe(0).items.gunpowder>=40);useEngines(g,0,hall);const d=g.state.siege.devices.find(d=>d.id===id);assert.equal(d.phase,'moving');assert.equal(g.state.buildings.find(b=>b.id===d.target).type,'stonewall');assert.ok(d.crew.length>=3);
});
