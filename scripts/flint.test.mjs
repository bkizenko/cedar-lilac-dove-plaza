import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {FLINT,placeFlint,flintGround,flintOpen,fetchFlint,nearestFlint,tickFlint} from '../src/game/flint.ts';import {geologyAt} from '../src/game/mapgen/geology/read.ts';import {ROCK} from '../src/game/mapgen/geology/rocks.ts';
import {wayTo} from '../src/game/strategy/making.ts';import {age6Issue} from '../src/game/ladder/age6.ts';import {quarryPlacementIssue} from '../src/game/mining.ts';
const seeded=seed=>{let n=(seed*2654435761)>>>0;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};};
/** Chalk in the west, granite in the east, and one river across both. */
function valley(downTo){const n=41,size=1000,rock=new Uint8Array(n*n);for(let i=0;i<n*n;i++)rock[i]=i%n<n/2?ROCK.limestone:ROCK.granite;const zero=new Uint8Array(n*n),geology={n,size,rock,under:rock,strata:zero,soil:zero,landform:zero};
 const fall=x=>20-(downTo==='east'?x:-x)*.02,height=(x,z)=>fall(x)+(Math.abs(z)<6?-1:.6);return{seed:7,world:{size,waterY:0,rivers:[{pts:[{x:-450,z:0},{x:450,z:0}],w:10}],mapgen:{geology}},height,waterAt:(x,z)=>Math.abs(z)<6?fall(x):-9,taken:[],camps:[],firstId:1};}
test('a river carries flint down from the chalk, and none up from it',()=>{
 const down=placeFlint(valley('east')).nodes.filter(n=>flintGround(n)==='gravel'),up=placeFlint(valley('west')).nodes.filter(n=>flintGround(n)==='gravel');
 assert.ok(down.some(n=>n.x>150),'below the chalk, on granite');assert.ok(down.every(n=>n.x<520&&Math.abs(n.z)<30));assert.ok(up.length>0&&up.every(n=>n.x<80),'not above it');
 assert.deepEqual(placeFlint(valley('east')),placeFlint(valley('east')));const bare=valley('east');bare.world.mapgen.geology.rock.fill(ROCK.granite);assert.equal(placeFlint(bare).nodes.length,0,'no chalk, no flint');
});
function world(seed=2007){seeded(seed);const g=new Game();g.reset(seed,21,{...FULL_HEARTHWILD_FLAGS,preset:'island',size:1040,difficulty:'normal',yearLength:600,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});g.enterIsland();g.checkVictory=()=>{};g.vision.fill(1);g.state.rivalKnowledge=[1,2].map(team=>({team,cells:Array.from({length:1024},(_,i)=>i)}));return g;}
const spot=(g,team,maxAmt,r=30)=>{const h=g.campOf(team);for(let i=0;i<40;i++){const a=i*.7,x=h.x+Math.cos(a)*(r+i*.3),z=h.z+Math.sin(a)*(r+i*.3);if(g.walkable(x,z)&&g.workBoard.connected(g,h.x,h.z,x,z)){const n={id:g.id(),kind:'flint',x,z,y:g.height(x,z),amount:maxAmt,maxAmt,regenT:0,rich:1,scale:1};g.state.lodes.push(n);return n;}}assert.fail('no ground');};
test('in a real world nodules and seams lie on chalk, and stone no longer turns into flint',()=>{
 const g=world(),all=g.state.lodes.filter(n=>n.kind==='flint');assert.equal(g.state.flint,1);for(const n of all)if(flintGround(n)!=='gravel')assert.equal(geologyAt(g.world,n.x,n.z).rockName,'limestone');
 assert.ok(all.every(n=>g.height(n.x,n.z)>g.waterAt(n.x,n.z)));assert.match(age6Issue(g,'knapFlint'),/must be found/);assert.equal(age6Issue(g,'makeFlintAxe'),null);
});
test('the player and a rival each send somebody, who carries the flint home; it comes off one stock',()=>{
 const g=world();g.state.lodes=g.state.lodes.filter(n=>n.kind!=='flint');for(const team of [0,1]){for(let i=0;i<3;i++){const h=g.campOf(team);g.spawnUnit('worker',h.x+1,h.z+1,team);}for(const u of g.state.units)if(u.team===team)u.order='idle';}
 const nodes=[0,1].map(t=>spot(g,t,10));for(const t of [0,1]){assert.equal(nearestFlint(g,t),nodes[t]);assert.equal(fetchFlint(g,t),true);assert.equal(fetchFlint(g,t),false,'one errand at a time');}
 const have=t=>g.tribe(t).items?.flint??0;for(let i=0;i<4000&&[0,1].some(t=>have(t)<1);i++){g.state.speed=8;g.state.paused=false;/* as the planners do: whoever was called to fetch water is replaced */if(i%20===0)for(const t of [0,1])if(have(t)<1)fetchFlint(g,t);g.step(1/30);}
 for(const t of [0,1]){assert.ok(have(t)>=1,'flint came home to '+t);assert.ok(nodes[t].amount<10);const inHand=g.state.units.filter(u=>u.team===t).reduce((n,u)=>n+(u.itemCargo?.flint??0),0);assert.ok(have(t)+inHand<=10+1e-6);}
});
test('a seam waits for a quarry beside it; loose flint does not',()=>{
 const g=world();g.state.lodes=g.state.lodes.filter(n=>n.kind!=='flint');const n=spot(g,0,120);assert.equal(flintOpen(g,0,n),false);assert.equal(nearestFlint(g,0),undefined);assert.equal(quarryPlacementIssue(g,n.x,n.z,0),null,'a quarry may stand here for the seam alone');
 const b=g.makeBld('quarry',n.x+6,n.z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);assert.equal(flintOpen(g,0,n),true);assert.equal(nearestFlint(g,0),n);assert.equal(flintOpen(g,1,n),false,'only for those who dug');
});
test('floods bring gravel back, whole stones only; seams and slopes stay spent',()=>{
 const g=world(),[a,b]=[spot(g,0,10),spot(g,0,20)];a.amount=b.amount=0;tickFlint(g);const run=w=>{const was=a.amount;g.state.weather=w;for(let i=0;i<5;i++){g.state.time+=21;tickFlint(g);}return a.amount-was;};
 const calm=run('clear');assert.ok(Number.isInteger(a.amount));assert.ok(run('flood')>calm+3);assert.equal(b.amount,0);assert.ok(a.amount<=10);
});
test('a rival that wants a flint axe finds its way to loose flint, not to quarried stone',()=>{
 const g=world();g.state.lodes=g.state.lodes.filter(n=>n.kind!=='flint');g.tribe(1).stone=200;const none=wayTo(g,1,'flint');assert.ok(!none||none.first.do==='buy');spot(g,1,10);assert.deepEqual(wayTo(g,1,'flint').first,{do:'fetch',raw:'flint'});
});
test('flint comes back from a save; a world made before keeps the old way',()=>{
 const g=world();spot(g,0,10);const s=(d=>d.state??d)(decodeGame(encodeGame(g)));assert.equal(s.flint,1);assert.deepEqual(s.lodes.filter(n=>n.kind==='flint'),g.state.lodes.filter(n=>n.kind==='flint'));
 delete g.state.flint;assert.equal(age6Issue(g,'knapFlint'),null);
});
