import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';import {CALLED_RULES} from '../src/game/calledUp.ts';import {armFromStock} from '../src/game/armingCall.ts';import {assignGuardDuty} from '../src/game/guardDuty.ts';
/** A quiet village of eight woodcutters, with weapons in the store. */
function village(auto){
 const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];const s=g.state;
 for(const k of ['copper','iron','wildlife','fish'])s[k]=[];s.raidT=1e9;s.conflict='quiet';s.campSites=[];s.units=[];s.buildings=[g.makeBld('townhall',0,30,0),g.makeBld('warehouse',16,30,0)];for(const b of s.buildings){b.build=1;b.hp=b.maxHp;}
 for(const t of s.tribes)if(t.id)t.alive=false;Object.assign(g.tribe(0),{food:4000,spears:20,bows:0,blades:0});s.autoWorkEnabled=auto;s.weather='clear';g.rebuildWalk();g.vision.fill(2);
 const people=Array.from({length:8},(_,i)=>{const u=g.spawnUnit('worker',-6+i*2,40,0);delete u.maturesAt;u.y=4;u.job='wood';u.jobLock=true;return u;});return{g,s,people};
}
const run=(g,sec)=>{for(let i=0;i<sec*4;i++){if(g.state.encounter)g.state.encounter=undefined;g.state.paused=false;g.state.raidT=1e9;g.step(.25);}assert.deepEqual(g.simulationErrors,[]);};
const horn=g=>assert.ok(applyEngineCommand(g,{kind:'defense-horn',empire:true}).accepted),arm=g=>{g.clearSelect();g.callToArms(0);g.clearSelect();};
const stuck=us=>us.filter(u=>u.militia&&(u.order==='hold'||u.order==='idle'));
const working=us=>us.every(u=>!u.militia&&u.job==='wood'&&!u.emergency&&!u.called);
for(const auto of [false,true])for(const [name,calls] of [['horn then army',[horn,arm]],['army then horn',[arm,horn]],['army alone',[arm]],['army twice',[arm,arm]],['horn alone',[horn]]])
 test(`${name}, Auto ${auto?'on':'off'}: with no order and no enemy everyone goes back to the same work`,()=>{
  const {g,people}=village(auto);for(const c of calls){c(g);run(g,2);}
  if(calls.includes(arm))assert.ok(people.some(u=>u.militia),'they did take up arms');
  run(g,140);assert.equal(stuck(people).length,0,stuck(people).map(u=>u.workReason).join());assert.ok(working(people),people.map(u=>[u.type,u.job,u.order,u.workReason].join('/')).join(' | '));
 });
test('they gather at one spot, and those given an order, a post or kept selected stay under arms',()=>{
 const {g,people}=village(false);arm(g);run(g,25);
 const xs=people.map(u=>u.x),zs=people.map(u=>u.z);assert.ok(Math.max(...xs)-Math.min(...xs)<16&&Math.max(...zs)-Math.min(...zs)<9,'one body: '+people.map(u=>`${u.x|0},${u.z|0}`).join(' '));
 const [sent,sent2,guard,held]=people;g.clearSelect();g.selectEntity(sent);g.selectEntity(sent2,true);g.issueMove(30,50);assert.ok(assignGuardDuty(g,guard.id,'post',-10,45).accepted);g.clearSelect();g.selectEntity(held);
 run(g,CALLED_RULES.waitSeconds+40);
 for(const u of [sent,sent2,guard,held])assert.ok(u.militia,u.workReason);assert.ok(Math.hypot(sent.x-30,sent.z-50)<8,'where they were sent');
 assert.ok(working(people.slice(4)),people.map(u=>[u.type,u.militia,u.job,u.order,u.workReason,!!u.called].join('/')).join(' | '));assert.ok(people.slice(4).every(u=>u.reserve),'arms kept ready');
 g.clearSelect();arm(g);assert.ok(people.slice(4).every(u=>u.militia),'and called up again at once');
});
test('an enemy near keeps them under arms',()=>{
 const {g,s,people}=village(false);g.revealMap=true;arm(g);run(g,20);g.tribe(2).alive=true;g.makeHostile(2);const e=g.spawnUnit('spearman',8,62,2);e.militia=true;e.order='hold';e.hp=e.maxHp=1e6;e.speed=0;
 run(g,40); // past the quiet wait, short of the time after which a mere loiterer is ignored
 assert.ok(people.filter(u=>u.militia).length>=people.length/2,people.map(u=>u.workReason).join());
 s.units=s.units.filter(u=>u!==e);for(const u of s.units)if(u.target===e)u.target=null;run(g,150);assert.equal(stuck(people).length,0);
});
test('a save made with people already stuck lets them go, and the remembered work survives a save',()=>{
 for(const auto of [false,true]){
  const {g,people}=village(auto);for(const u of people){u.job=null;u.jobLock=u.id%2===0;assert.ok(armFromStock(g,u,0));}assert.ok(people.every(u=>u.order==='hold'&&!u.called));
  const h=decodeGame(encodeGame(g));h.state.raidT=1e9;const us=h.state.units.filter(u=>people.some(p=>p.id===u.id));run(h,CALLED_RULES.waitSeconds+20);assert.equal(us.filter(u=>u.militia&&u.order==='hold').length,0,us.map(u=>u.workReason).join());
 }
 const {g,people}=village(false);arm(g);const h=decodeGame(encodeGame(g)),u=h.state.units.find(u=>u.id===people[0].id);assert.deepEqual({job:u.called.job,jobLock:u.called.jobLock},{job:'wood',jobLock:true});
 const bad=encodeGame(g);bad.state.units.find(u=>u.id===people[0].id).called={job:5};assert.throws(()=>decodeGame(bad));
});
