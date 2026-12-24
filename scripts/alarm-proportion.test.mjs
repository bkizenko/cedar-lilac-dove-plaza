import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {applyEngineCommand} from '../src/game/engineDispatch.ts';
/** A flat village of eighty adults, thirty of them on food, and ten raiders walking in. `team` is who is attacked. */
function raid(team,{raiders=10,trained=0}={}){
 const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();const s=g.state;g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];
 for(const k of ['trees','stones','forage','copper','iron','wildlife','fish'])s[k]=[];s.raidT=1e9;s.campSites=[];s.units=[];s.weather='clear';s.weatherT=1e5;s.autoWorkEnabled=false;s.conflict='quiet';
 s.buildings=[g.makeBld('townhall',0,30,team)];for(const b of s.buildings){b.build=1;b.hp=b.maxHp;}for(const t of s.tribes)if(t.id)t.alive=t.id===team;
 Object.assign(g.tribe(team),{food:9000,spears:0,bows:0,blades:0});g.rebuildWalk();g.vision.fill(2);
 const people=Array.from({length:80},(_,i)=>{const u=g.spawnUnit('worker',-45+i%10*7,2+(i/10|0)*8,team);delete u.maturesAt;u.y=4;u.job=i%8<3?'food':'wood';u.jobLock=true;return u;});
 if(team){const u=g.spawnUnit('worker',-300,30,0);u.y=4;u.order='hold';} // our own people must live for the world to run
 for(const u of people.slice(0,trained)){const k=g.spawnUnit('spearman',-300,0,team);Object.assign(u,{type:'spearman',militia:true,dmg:k.dmg,range:k.range,rof:k.rof,combatXP:200,order:'hold',job:null});s.units=s.units.filter(v=>v!==k);}
 const band=Array.from({length:raiders},(_,i)=>{const r=g.spawnUnit('spearman',62+(i/5|0)*2,24+i%5*3,3);r.y=4;r.seaRaid={x:200,z:r.z,goalX:0,goalZ:30,phase:'raid',thinkAt:0,departAt:480};r.order='move';return r;});
 return{g,s,people,band};
}
const step=(g,sec,each)=>{for(let i=0;i<sec*5;i++){if(g.state.encounter)g.state.encounter=undefined;g.state.paused=false;g.state.raidT=1e9;g.vision.fill(2);g.step(.2);each?.();}assert.deepEqual(g.simulationErrors,[]);};
const out=us=>us.filter(u=>u.hp>0&&u.emergency?.defending).length;
for(const team of [0,2])test(`ten raiders on a village of eighty call about twenty, and the rest work on (${team?'a rival':'ours'})`,()=>{
 const {g,people,band}=raid(team);let first=0,most=0;step(g,team?8:4,()=>first=Math.max(first,out(people)));
 assert.ok(first>=12&&first<=26,`${first} called at first`);
 const farmers=people.filter(u=>u.job==='food'||u.emergency?.job==='food');assert.ok(farmers.filter(u=>!u.emergency).length>=farmers.length*.7,'food goes on');
 step(g,110,()=>most=Math.max(most,out(people)));assert.ok(most<=52,`${most} at the worst`);
 assert.ok(band.filter(r=>r.hp>0&&!r.prisoner&&!r.rout&&r.seaRaid?.phase==='raid').length<=2,'and the raid is beaten: '+band.map(r=>`${r.hp|0} ${r.order} ${r.x|0},${r.z|0}`).join(' '));
 assert.ok(people.filter(u=>u.hp>0).length>=60);
});
test('trained and armed defenders answer first; enough of them, and nobody leaves work',()=>{
 const farmers=n=>{const {g,people,band}=raid(0,{trained:n});let most=0;const upon=new Set(); // running raiders reach a few within these seconds: those look to themselves
  step(g,5,()=>{for(const u of people.slice(n))if(band.some(r=>Math.hypot(r.x-u.x,r.z-u.z)<=10))upon.add(u);most=Math.max(most,out(people.slice(n).filter(u=>!upon.has(u))));});assert.ok(n<22||upon.size<=4,`${upon.size} reached`);assert.ok(people.slice(0,n).every(u=>u.emergency?.defending));return most;};
 const few=farmers(12),enough=farmers(22);assert.ok(few>0&&few<=8,`${few} from work beside twelve`);assert.equal(enough,0,`${enough} from work beside twenty-two`);
});
test('more join when the first ones are beaten back',()=>{
 const {g,people,band}=raid(0,{raiders:6});step(g,3);const first=out(people);for(const u of people)if(u.emergency?.defending)u.hp=u.maxHp*.55;for(const r of band)r.hp=r.maxHp=400;
 let most=0;step(g,15,()=>most=Math.max(most,out(people)));assert.ok(most>first+3,`${first} then ${most}`);
});
test('the horn still calls everybody',()=>{
 const {g,people}=raid(0);step(g,2);g.vision.fill(2);assert.ok(applyEngineCommand(g,{kind:'defense-horn',empire:true}).accepted);assert.equal(out(people),80,g.state.banner);assert.match(g.state.banner,/^80 charging/);
});
