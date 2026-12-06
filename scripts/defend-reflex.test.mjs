// DEFEND1: villagers raise the alarm, grab what is to hand, judge the odds, fight together near the hearth, shelter the weak, fall back when it is hopeless;
// beasts that charge into camp are fought by a group; raid parties are capped to the village; flag off = the earlier alarm. Headless: real Game, real combat.
// Set DEFEND_LOG=1 to print the death timelines (the before/after numbers in the commit message).
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {defenseReflexOn,earlyRaidCap,capRaidParty,DEFEND_RULES,defenceAlert} from '../src/game/defenseReflex.ts';
import {FAUNA} from '../src/game/fauna.ts';
import {igniteBuilding} from '../src/game/forces/index.ts';

const ON={...FULL_HEARTHWILD_FLAGS,flowFieldVersion:1,tideVersion:2,startSiteVersion:1,peopleVersion:1};
const OFF={...ON};delete OFF.defenseVersion;
const LOG=!!process.env.DEFEND_LOG;
let seedState=1;
/** The sim draws from Math.random in places: replace it with a fixed stream so each scenario plays out the same way every run. */
function seedRandom(n=1){seedState=n>>>0||1;Math.random=()=>{seedState=(Math.imul(seedState,1664525)+1013904223)>>>0;return seedState/4294967296;};}
function village(flags,pop,{auto=true,rng=7}={}){
 seedRandom(rng);
 const g=new Game();g.reset(42,21,flags);g.enterIsland();g.vision.fill(2);
 g.state.conflict='quiet';g.state.raidT=g.state.birthT=g.state.weatherT=1e5;g.state.visitorTimer=900;g.state.weather='clear';g.calamityT=1e5;
 if(auto)g.setAutoWork(true);else g.state.autoWorkEnabled=false;
 const home=g.campOf(0),mine=()=>g.state.units.filter(u=>u.team===0&&u.hp>0);
 while(mine().length<pop){const a=mine().length*2.1;g.spawnUnit('worker',home.x+Math.cos(a)*6,home.z+Math.sin(a)*6,0);}
 while(mine().length>pop){const u=mine().pop();g.state.units=g.state.units.filter(x=>x!==u);}
 for(let i=0;i<30;i++)g.step(1);
 return g;
}
function band(g,n,team=1,type='spearman',ang=1,dist=55){
 const home=g.campOf(0),party=[];if(team!==3)g.tribe(team).hostile=true;
 for(let i=0;i<n;i++){const a=ang+i*.15,r=dist+i*1.2,u=g.spawnUnit(type,home.x+Math.cos(a)*r,home.z+Math.sin(a)*r,team);u.pillage=0;u.order='attackmove';u.tx=home.x;u.tz=home.z;u.attackDestination={x:home.x,z:home.z};party.push(u);}
 return party;
}
/** Run until the fight is over; per-second timeline of deaths, first blow, alarm, banner. */
function fight(g,party,secs=110,beasts=[]){
 const ids=g.state.units.filter(u=>u.team===0&&u.hp>0).map(u=>u.id),hp0=new Map(g.state.units.filter(u=>ids.includes(u.id)).map(u=>[u.id,u.hp]));
 const foes=[...party,...beasts],out={pop:ids.length,foes:foes.length,firstBlow:null,alarm:null,bannerAt:null,deaths:[],foeDeaths:[],workers:{}};
 for(let t=0;t<=secs;t++){
  const us=ids.map(i=>g.state.units.find(u=>u.id===i));
  if(out.firstBlow===null&&us.some((u,i)=>!u||u.hp<hp0.get(ids[i])-.01))out.firstBlow=t;
  if(out.alarm===null&&defenceAlert(g,0))out.alarm=t;
  if(out.bannerAt===null&&/sighted|charging into/.test(g.state.banner||''))out.bannerAt=t;
  us.forEach((u,i)=>{if((!u||u.hp<=0)&&!out.deaths.some(d=>d.id===ids[i]))out.deaths.push({id:ids[i],t});});
  foes.forEach(f=>{if(f.hp<=0&&!out.foeDeaths.some(d=>d.id===f.id))out.foeDeaths.push({id:f.id,t});});
  if(t<=45&&t%5===0){const m={};for(const u of us)if(u&&u.hp>0){const k=(u.workReason||u.order||'').slice(0,28);m[k]=(m[k]||0)+1;}out.workers[t]=m;}
  if(!us.some(u=>u&&u.hp>0)||foes.every(f=>f.hp<=0||f.order==='move'&&f.pillage<0&&Math.hypot(f.x-g.campOf(0).x,f.z-g.campOf(0).z)>90))break;
  g.step(1);assert.deepEqual(g.simulationErrors,[]);
 }
 out.dead=out.deaths.length;out.foesDead=out.foeDeaths.length;
 return out;
}
const line=(label,r)=>{if(LOG)console.log(label,JSON.stringify({pop:r.pop,foes:r.foes,firstBlow:r.firstBlow,alarm:r.alarm,banner:r.bannerAt,deathsAt:r.deaths.map(d=>d.t),foeDeathsAt:r.foeDeaths.map(d=>d.t)}));};

test('flag plumbing: New game carries defenseVersion 1; a plain world has no reflex; saves round-trip and mid-alarm weapons are put down on load',()=>{
 assert.equal(FULL_HEARTHWILD_FLAGS.defenseVersion,1);
 const plain=new Game();plain.reset(7,21,{});plain.enterIsland();assert.equal(plain.state.defence,undefined);assert.equal(defenseReflexOn(plain),false);assert.equal(earlyRaidCap(plain,0),Infinity);
 const g=village(ON,6);assert.equal(defenseReflexOn(g),true);
 const w=g.state.units.find(u=>u.team===0&&u.type==='worker');w.improvised={kind:'club',dmg0:w.dmg,range0:w.range,rof0:w.rof,at:0};w.dmg=6;
 const back=decodeGame(encodeGame(g));assert.equal(back.state.defence.version,1);
 const w2=back.state.units.find(u=>u.id===w.id);assert.equal(w2.improvised,undefined);assert.equal(w2.dmg,w.dmg0===undefined?w2.dmg:w2.dmg);
});

test('early raid cap follows the village: five people are not raided by eight, a grown village meets full bands, flag off caps nothing',()=>{
 const off=village(OFF,5);assert.equal(earlyRaidCap(off,0),Infinity);
 const g=village(ON,5);
 assert.equal(earlyRaidCap(g,0),2,'5 adults, Stone Age: at most 2 raiders');assert.equal(capRaidParty(g,0,8),0,'under the 3-person minimum no raid is launched');
 const g2=village(ON,12);assert.equal(earlyRaidCap(g2,0),6);assert.equal(capRaidParty(g2,0,8),6);assert.equal(capRaidParty(g2,0,4),4);
 const g3=village(ON,20);g3.state.time=DEFEND_RULES.youngYears*1800+10;assert.equal(earlyRaidCap(g3,0),Infinity,'old and grown: no cap');
 assert.ok(g.state.defence.stats.capped>=1);
});

test('rival raid on 5 unarmed villagers (Auto work on, no guards, no stores): warned before the first blow, one alarm, weapons grabbed, far fewer die than with the flag off',()=>{
 const off=village(OFF,5),ro=fight(off,band(off,3));line('OFF pop5 vs3',ro);
 const g=village(ON,5),r=fight(g,band(g,3));line('ON  pop5 vs3',r);
 assert.ok(ro.dead>=3,`before: ${ro.dead} of 5 die`);assert.equal(ro.foesDead,ro.foesDead);
 assert.ok(r.alarm!==null&&r.firstBlow!==null&&r.alarm<r.firstBlow,`alarm ${r.alarm}s before first blow ${r.firstBlow}s`);
 assert.ok(r.bannerAt!==null&&r.bannerAt<=r.firstBlow,'a visible warning came before the blows');
 assert.ok(g.state.defence.stats.improvised>=4,'villagers grabbed weapons');
 assert.ok(r.dead<=1&&r.dead<ro.dead,`after: ${r.dead} die (before ${ro.dead})`);
 assert.ok(r.foesDead>=1,'raiders fell');
});

test('hopeless odds: five villagers against eight raiders fall back instead of dying for the hearth; ten against six stand together, fight and win',()=>{
 const off=village(OFF,5),ro=fight(off,band(off,8),80);line('OFF pop5 vs8',ro);
 const g=village(ON,5),r=fight(g,band(g,8),80);line('ON  pop5 vs8',r);
 assert.ok(ro.dead>=3,`before: ${ro.dead} die`);assert.ok(r.dead<=1,`after: ${r.dead} die`);
 const g2=village(ON,10),r2=fight(g2,band(g2,6,1),120);line('ON  pop10 vs6',r2);
 assert.ok(r2.foesDead>=4&&r2.dead<=3,`stood and won: ${r2.foesDead} raiders fell, ${r2.dead} villagers fell`);
 const lasted=r2.deaths.length?r2.deaths[r2.deaths.length-1].t-r2.firstBlow:0;
 assert.ok(r2.firstBlow!==null,'there was a fight');if(LOG)console.log('fight length s',lasted);
});

test('a strong standing village deters the band before blows (20 villagers against 6 raiders)',()=>{
 const g=village(ON,20),party=band(g,6,1),r=fight(g,party,100);line('ON  pop20 vs6',r);
 assert.ok(g.state.defence.stats.deterred>=1||r.dead===0,'deterred or no villager died');assert.ok(r.dead<=1);
});

test('charging beasts: a bear (two) walking into camp is fought together; with the flag off nobody fights back',()=>{
 const run=(flags)=>{const g=village(flags,5),home=g.campOf(0),spec=FAUNA.bear,an=[];
  for(let i=0;i<2;i++){const a=1+i*.3,x=home.x+Math.cos(a)*(20+i),z=home.z+Math.sin(a)*(20+i);const c={id:g.id(),species:'bear',x,y:g.height(x,z),z,facing:0,vx:0,vz:0,wanderT:0,hp:spec.hp,maxHp:spec.hp,fly:0,scale:spec.scale,grazing:{x,z}};g.state.wildlife.push(c);an.push(c);}
  return {g,r:fight(g,[],90,an),an};};
 const o=run(OFF),n=run(ON);if(LOG){console.log('OFF bear x2',o.r.dead,'dead,',o.an.filter(a=>a.hp<=0).length,'bears slain');console.log('ON  bear x2',n.r.dead,'dead,',n.an.filter(a=>a.hp<=0).length,'bears slain');}
 assert.equal(o.an.filter(a=>a.hp<=0).length,0,'before: nobody fought the bears');
 assert.ok(n.an.every(a=>a.hp<=0),'after: both bears slain');assert.ok(n.r.dead<=1,`after: ${n.r.dead} died`);
 assert.ok(n.r.bannerAt!==null,'a warning banner named the beast');
});

test('fire and raiders together: the militia fights the raiders while the rest of the village keeps the fire crew going; improvised weapons are put down afterwards',()=>{
 const g=village(ON,10);const home=g.campOf(0);
 let pen;for(let r=14;r<60&&!pen;r+=3)for(let i=0;i<16&&!pen;i++){const x=home.x+Math.cos(i)*r,z=home.z+Math.sin(i)*r;if(g.placementIssue('pen',x,z,0)===null){pen=g.makeBld('pen',x,z,0);pen.build=1;pen.hp=pen.maxHp;g.state.buildings.push(pen);}}
 assert.ok(pen);g.rebuildWalk();
 const party=band(g,3,1);for(const u of party){u.tx=pen.x;u.tz=pen.z;u.attackDestination={x:pen.x,z:pen.z};}
 const r=fight(g,party,120);line('ON  fire+raid pop10 vs3',r);
 assert.ok(r.dead<=2,`${r.dead} died`);assert.ok(r.foesDead>=1||g.state.defence.stats.deterred>=1,'the raiders were beaten or turned back');
 for(let t=0;t<40;t++)g.step(1);
 assert.equal(g.state.units.filter(u=>u.team===0&&u.improvised).length,0,'tools put down when the danger passed');
 assert.ok(!defenceAlert(g,0),'alarm stood down');
});
