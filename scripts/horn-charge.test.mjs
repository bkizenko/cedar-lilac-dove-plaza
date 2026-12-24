import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
/** A flat village with its hall at 0,30. Tribe 2 is at war with us; its own hall is far off. */
function village(){
 const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();const s=g.state;g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];
 for(const k of ['trees','stones','forage','copper','iron','wildlife','fish'])s[k]=[];s.raidT=1e9;s.campSites=[];s.units=[];s.weather='clear';s.weatherT=1e5;s.autoWorkEnabled=false;s.conflict='quiet';
 const hall=g.makeBld('townhall',0,30,0),rival=g.makeBld('townhall',420,30,2);s.buildings=[hall,rival];for(const b of s.buildings){b.build=1;b.hp=b.maxHp;}
 for(const t of s.tribes)if(t.id&&t.id!==2)t.alive=false;g.tribe(2).alive=true;Object.assign(g.tribe(0),{food:4000,spears:0,bows:0,blades:0});g.makeHostile(2);g.rebuildWalk();g.vision.fill(2);return{g,s,hall};
}
const worker=(g,x,z,team=0)=>{const u=g.spawnUnit('worker',x,z,team);delete u.maturesAt;u.y=4;u.job='wood';u.jobLock=true;return u;};
const spear=(g,x,z,team=0)=>{const u=g.spawnUnit('spearman',x,z,team);delete u.maturesAt;u.y=4;u.militia=true;u.order='hold';return u;};
const still=u=>{u.hp=u.maxHp=1e6;u.speed=0;u.dmg=0;return u;};
const run=(g,sec,each)=>{for(let i=0;i<sec*5;i++){if(g.state.encounter)g.state.encounter=undefined;g.state.paused=false;g.state.raidT=1e9;g.vision.fill(2);g.step(.2);each?.();}assert.deepEqual(g.simulationErrors,[]);};
const horn=g=>assert.ok(applyEngineCommand(g,{kind:'defense-horn',empire:true}).accepted);
const away=(u,e)=>Math.hypot(u.x-e.x,u.z-e.z),show=us=>us.map(u=>`${u.type}${u.militia?'*':''} ${u.x|0},${u.z|0} ${u.order} ${u.workReason}`).join(' | ');

test('the horn sends every able adult at an enemy seen far from the hall, armed as they are; children and the hurt stay out',()=>{
 const {g}=village();g.tribe(0).spears=30;
 const people=Array.from({length:8},(_,i)=>worker(g,20+i*2,48)),spears=Array.from({length:10},(_,i)=>spear(g,90+i%5*2,40+(i/5|0)*2)),child=worker(g,8,42),hurt=worker(g,-8,42);child.maturesAt=1e6;hurt.hp=hurt.maxHp*.2;
 const e=still(spear(g,130,40,2)),before=people.map(u=>away(u,e));horn(g);
 assert.match(g.state.banner,/^18 charging/);
 run(g,6);assert.ok(people.every((u,i)=>away(u,e)<before[i]-8),show(people));assert.ok(spears.every(u=>u.target===e),show(spears));
 run(g,25);assert.ok([...people,...spears].every(u=>away(u,e)<14),show([...people,...spears]));
 assert.ok(!child.emergency?.defending&&!hurt.emergency?.defending);assert.ok(away(child,e)>90&&away(hurt,e)>90);
});
test('a weapon on the way is picked up, one behind them is not',()=>{
 const {g}=village();g.tribe(0).spears=30;const behind=worker(g,-30,30),ahead=worker(g,45,30),e=still(spear(g,88,30,2));
 horn(g);run(g,30);assert.ok(behind.militia,'passed the hall: '+show([behind]));assert.ok(!ahead.militia&&away(ahead,e)<14,show([ahead]));
});
test('people already fighting or marching at the enemy keep on, and the horn is no reason to turn home',()=>{
 const {g}=village(),fighting=Array.from({length:6},(_,i)=>spear(g,120+i,40)),e=still(spear(g,128,42,2)),march=Array.from({length:4},(_,i)=>spear(g,60+i*2,40));
 g.clearSelect();for(const u of march)g.selectEntity(u,true);g.issueMove(300,40,true);g.clearSelect();for(const u of fighting){u.order='attack';u.target=e;}
 run(g,1);const x=march.map(u=>u.x);horn(g);run(g,3);
 assert.ok(fighting.every(u=>u.target===e&&away(u,e)<12),show(fighting));assert.ok(march.every((u,i)=>u.x>x[i]+2),show(march));
});
test('no enemy in sight: the armed gather on the side one was last seen, then take up their work with arms at home',()=>{
 const {g,s}=village(),armed=Array.from({length:6},(_,i)=>{const u=spear(g,-10+i*2,44);u.job='wood';return u;}),e=still(spear(g,75,30,2));
 run(g,1);s.units=s.units.filter(u=>u!==e);run(g,60);for(const u of armed){if(u.reserve||!u.militia)Object.assign(u,{type:'spearman',militia:true,reserve:undefined,demobilizing:undefined,recalled:undefined,emergency:undefined,order:'hold',job:'wood'});}
 horn(g);assert.match(g.state.banner,/No enemy in sight/);run(g,20);
 assert.ok(armed.every(u=>u.x>8&&away(u,{x:0,z:30})<50),show(armed));
 const h=decodeGame(encodeGame(g));assert.equal(h.state.units.filter(u=>u.emergency?.horn).length,6);
 run(g,50);assert.ok(armed.every(u=>!u.militia&&u.reserve&&u.job==='wood'&&!u.emergency),show(armed));
});
test('those he placed return to their place after the horn, still armed',()=>{
 const {g}=village(),us=Array.from({length:4},(_,i)=>spear(g,20+i*2,60));g.clearSelect();for(const u of us)g.selectEntity(u,true);g.issueMove(-40,60);g.clearSelect();run(g,30);
 assert.ok(us.every(u=>away(u,{x:-40,z:60})<8),show(us));horn(g);run(g,75);assert.ok(us.every(u=>u.militia&&u.order==='hold'&&away(u,{x:-40,z:60})<9),show(us));
});
test('armed people do not walk home from an armed enemy standing before them',()=>{
 const {g}=village(),us=Array.from({length:12},(_,i)=>spear(g,60+i%6*2,30+(i/6|0)*2)),e=still(spear(g,72,30,2));for(const u of us)u.order='idle';
 run(g,8);e.x+=22;run(g,12);assert.ok(us.filter(u=>away(u,e)<12).length>=10,show(us));assert.ok(us.every(u=>!u.demobilizing),show(us));
});
for(const [ours,name] of [[0,'our'],[2,'rival']])test(`twenty ${name} spears do not run from ten`,()=>{
 for(const seed of [1,2,3]){
  const {g,s}=village(),them=ours?0:2,x=220;for(let i=0;i<seed*7;i++)s.nextId++;
  const many=Array.from({length:20},(_,i)=>spear(g,x-14-(i%4)*2,30+(i/4|0)*2,ours)),few=Array.from({length:10},(_,i)=>spear(g,x+(i%2)*2,30+(i/2|0)*2,them));
  for(const u of many){u.order='attack';u.target=few[u.id%10];}for(const u of few){u.order='attack';u.target=many[u.id%20];}
  let ran=0,why='';run(g,45,()=>{for(const u of many)if(u.hp>0&&(u.rout||u.withdraw)){const a=many.filter(v=>v.hp>0&&!v.rout).length,b=few.filter(v=>v.hp>0&&!v.rout&&!v.prisoner).length;if(a>=b&&u.hp>u.maxHp*.4&&!u.seenRun){u.seenRun=1;ran++;why=u.rout?.why??u.workReason;}}});
  assert.equal(ran,0,`seed ${seed}: ${ran} ran (${why})`);
 }
});
test('hopeless odds still break people, and the reason is said in a few words',()=>{
 const {g}=village(),few=Array.from({length:4},(_,i)=>spear(g,220,30+i*2)),many=Array.from({length:24},(_,i)=>spear(g,228+(i%4)*2,24+(i/4|0)*2,2));
 for(const u of few){u.order='attack';u.target=many[0];}for(const u of many){u.order='attack';u.target=few[u.id%4];}
 const why=new Set();run(g,60,()=>{for(const u of few)if(u.rout)why.add(u.rout.why);});assert.ok(why.size,show(few));for(const w of why)assert.ok(w.split(' ').length<=4,w);
});
for(const ours of [0,2])test(`twenty of ${ours?'theirs':'ours'} coming up in a long file do not turn from nine`,()=>{
 const {g}=village(),x=220,many=Array.from({length:20},(_,i)=>spear(g,x-10-i*5,30+i%2*2,ours)),few=Array.from({length:9},(_,i)=>spear(g,x+(i%3)*2,28+(i/3|0)*2,ours?0:2));
 for(const u of many){u.order='attack';u.target=few[u.id%9];}for(const u of few){u.order='attack';u.target=many[0];}
 const ran=new Set();run(g,45,()=>{const a=many.filter(v=>v.hp>0&&!v.rout).length,b=few.filter(v=>v.hp>0&&!v.rout&&!v.prisoner).length;for(const u of many)if(u.hp>u.maxHp*.4&&a>b&&(u.rout||u.withdraw))ran.add(`${u.id} ${u.workReason} ${a}:${b}`);});
 assert.equal(ran.size,0,[...ran].join(' | '));
});
test('men struck from behind stand while they are clearly more than the enemy',()=>{
 const {g}=village(),x=220,front=still(spear(g,x+12,32,2)),many=Array.from({length:20},(_,i)=>spear(g,x+(i/5|0)*2,28+i%5*2)),few=Array.from({length:12},(_,i)=>spear(g,x-10-(i/6|0)*2,26+i%6*2,2));front.dmg=0;
 for(const u of many){u.order='attack';u.target=front;}for(const u of few){u.order='attack';u.target=many[u.id%5];u.dmg*=1.3;}
 const ran=new Set();run(g,45,()=>{const a=many.filter(v=>v.hp>0&&!v.rout).length,b=few.filter(v=>v.hp>0&&!v.rout&&!v.prisoner).length+1;for(const u of many)if(u.hp>u.maxHp*.4&&a>b&&(u.rout&&g.state.time-u.rout.since<.3||u.withdraw))ran.add(`${u.workReason} ${a}:${b}`);}); // judged when they turn to run, not by who has rallied since
 assert.equal(ran.size,0,[...ran].join(' | '));
});
test('those who ran and rallied do not stand about for good: with no enemy near they go home',()=>{
 const {g}=village(),us=Array.from({length:4},(_,i)=>spear(g,20+i*2,50));for(const u of us){u.stationOnArrival=true;u.workReason='Rallied — ready again';}
 run(g,60);assert.ok(us.every(u=>!u.militia&&u.reserve),show(us));
});
