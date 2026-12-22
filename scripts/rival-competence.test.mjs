import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {generateRivalProfiles,overallOf,tierOf,multipliersOf,rivalMultipliers,strengthReadout,validRivalCompetence,COMPETENCE_AXES,NEUTRAL} from '../src/game/rivalCompetence.ts';
import {rivalDifficulty,difficulty} from '../src/game/difficulty.ts';
import {societyPower,conquestTarget,reviewRivalConquest,tickRivalConquest,CONQUEST_PRESSURE_RULES} from '../src/game/rivalConquest.ts';
import {isRivalTeam} from '../src/game/factions.ts';

const teams=[1,2];
const ALL=['wood','stone','copper','iron','spears','bows','blades'];

test('profiles are seeded, bounded, deterministic and span weak to dominant',()=>{
 const a=generateRivalProfiles(4242,[1,2,3]),b=generateRivalProfiles(4242,[1,2,3]);
 assert.deepEqual(a,b,'same seed, same cast');
 assert.notDeepEqual(a,generateRivalProfiles(4243,[1,2,3]),'a new seed changes it');
 const seen=new Set();let strongWorlds=0,dominantWorlds=0,weakest=1,N=600;
 for(let s=1;s<=N;s++){
  const p=generateRivalProfiles(s*7919,teams);
  for(const k of Object.keys(p))for(const ax of COMPETENCE_AXES){assert.ok(p[k][ax]>=0&&p[k][ax]<=1,'axis in 0..1');}
  const o=Object.values(p).map(overallOf);for(const x of o)seen.add(tierOf(x));
  if(Math.max(...o)>=.6)strongWorlds++;if(Math.max(...o)>=.78)dominantWorlds++;
  weakest=Math.min(weakest,...o);
 }
 for(const t of ['Weak','Modest','Capable','Strong','Dominant'])assert.ok(seen.has(t),'tier '+t+' occurs');
 assert.ok(strongWorlds/N>=.9,`at least one strong rival in most worlds (${strongWorlds/N})`);
 assert.ok(strongWorlds/N<1,'but not every world is guaranteed one');
 assert.ok(dominantWorlds/N>.15,'some worlds have a dominant rival');
 assert.ok(weakest<.25,'and some rivals are genuinely weak');
});

test('multipliers are monotonic in ability and a dominant rival is clearly ahead of a weak one',()=>{
 const lo=multipliersOf({economy:.1,growth:.1,military:.1,expansion:.1,diplomacy:.1}),hi=multipliersOf({economy:.9,growth:.9,military:.9,expansion:.9,diplomacy:.9});
 for(const k of Object.keys(lo))assert.ok(hi[k]>lo[k]*1.5,k+' separates strong from weak');
 assert.ok(lo.econ>0&&lo.growth>0&&lo.military>0&&lo.expansion>0&&lo.trade>0,'never zero or negative');
});

function newGame(seed=777){const g=new Game();g.reset(seed,14,{size:1040,layout:'pangaea'});g.enterAsBand();return g;}

test('a new world carries a profile for each rival; rival behaviour reads it; the player and legacy worlds do not',()=>{
 const g=newGame(),ids=g.state.tribes.filter(t=>isRivalTeam(t.id)).map(t=>t.id);
 assert.ok(g.state.rivalCompetence&&ids.length>=2);
 assert.deepEqual(Object.keys(g.state.rivalCompetence.profiles).sort(),ids.map(String).sort());
 assert.deepEqual(rivalDifficulty(g,0),{work:1,growth:1,aggression:1},'the player is never scaled');
 const base=difficulty(g);
 g.state.rivalCompetence.profiles[String(ids[0])]={economy:.95,growth:.95,military:.95,expansion:.95,diplomacy:.95};
 g.state.rivalCompetence.profiles[String(ids[1])]={economy:.05,growth:.05,military:.05,expansion:.05,diplomacy:.05};
 const d1=rivalDifficulty(g,ids[0]),d2=rivalDifficulty(g,ids[1]);
 assert.ok(d1.work<d2.work,'strong gathers faster (shorter work period)');assert.ok(d1.growth>d2.growth*2,'strong grows faster');assert.ok(d1.aggression>d2.aggression*2,'strong presses harder');
 assert.ok(d1.work<base.rivalWork&&d2.work>base.rivalWork);
 delete g.state.rivalCompetence;
 assert.deepEqual(rivalDifficulty(g,ids[0]),{work:base.rivalWork,growth:base.rivalGrowth,aggression:base.rivalAggression},'old saves keep legacy behaviour exactly');
 assert.deepEqual(rivalMultipliers(g,ids[0]),NEUTRAL);
 assert.equal(strengthReadout(g,ids[0]),undefined);
});

test('the same seed rolls the same profiles in a fresh game',()=>{
 const a=newGame(31337),b=newGame(31337),c=newGame(31338);
 assert.deepEqual(a.state.rivalCompetence,b.state.rivalCompetence);
 assert.notDeepEqual(a.state.rivalCompetence.profiles,c.state.rivalCompetence.profiles);
});

test('the profile round-trips through a save, a damaged one is rejected, an absent one is legacy',()=>{
 const g=newGame(99),raw=JSON.parse(JSON.stringify(encodeGame(g)));
 assert.deepEqual(decodeGame(raw).state.rivalCompetence,g.state.rivalCompetence);
 const bad=JSON.parse(JSON.stringify(raw));bad.state.rivalCompetence.profiles['1'].economy=7;
 assert.throws(()=>validateGameSave(bad));
 for(const mutate of [s=>{s.rivalCompetence.version=2;},s=>{s.rivalCompetence.profiles['9']={economy:.5,growth:.5,military:.5,expansion:.5,diplomacy:.5};},s=>{s.rivalCompetence.pressure=[{from:1,to:1,value:1,since:0}];},s=>{s.rivalCompetence.annexed=[{time:1,winner:1,loser:3,people:1,buildings:1}];},s=>{s.rivalCompetence.profiles['1'].growth=NaN;}]){
  const x=JSON.parse(JSON.stringify(raw));mutate(x.state);assert.equal(validRivalCompetence(x.state,x.state.tribes.length),false);
 }
 const legacy=JSON.parse(JSON.stringify(raw));delete legacy.state.rivalCompetence;
 const old=decodeGame(legacy);assert.equal(old.state.rivalCompetence,undefined,'no profile is invented for an old world');
 assert.deepEqual(rivalMultipliers(old,1),NEUTRAL);
});

test('the neighbour strength readout is a coarse tier, never raw numbers',()=>{
 const g=newGame();g.state.rivalCompetence.profiles['1']={economy:.9,growth:.8,military:.85,expansion:.8,diplomacy:.7};
 const r=strengthReadout(g,1);assert.equal(r.tier,'Dominant');
 for(const ax of COMPETENCE_AXES)assert.ok(['poor','fair','good','great'].includes(r.axes[ax]),r.axes[ax]);
});

// ---- Conquest ------------------------------------------------------------------------------------------------------------------

function conquestWorld(){
 const g=new Game();g.reset(123456,10);g.enterIsland();g.world.heights.fill(4);g.state.units=[];
 const hall1=g.makeBld('townhall',-150,38,1),hall2=g.makeBld('townhall',-60,38,2),barn=g.makeBld('warehouse',-52,50,2),hut=g.makeBld('hut',-70,50,2);
 g.state.buildings=[g.makeBld('townhall',300,300,0),hall1,hall2,barn,hut];
 for(const b of g.state.buildings){b.build=1;b.hp=b.maxHp;}g.vision.fill(2);g.rebuildWalk();
 for(const t of [1,2]){g.tribe(t).food=6000;g.tribe(t).wood=300;g.tribe(t).stone=120;}
 const mk=(type,x,team,n)=>Array.from({length:n},(_,i)=>{const u=g.spawnUnit(type,x+i*.7,46,team);u.order='hold';u.homeHall=(team===1?hall1:hall2).id;return u;});
 mk('worker',-146,1,6);mk('spearman',-146,1,10);mk('worker',-56,2,5);mk('spearman',-56,2,1);
 // a team-1 resident stands at the neighbour's hall: that sighting is the only way it knows where they live
 const scout=g.spawnUnit('worker',-62,44,1);scout.order='hold';
 g.state.time=2000;
 g.state.rivalCompetence={version:1,profiles:{1:{economy:.8,growth:.8,military:.9,expansion:.7,diplomacy:.5},2:{economy:.2,growth:.2,military:.1,expansion:.1,diplomacy:.3}}};
 g.state.rivalCompetence.profiles={'1':g.state.rivalCompetence.profiles[1],'2':g.state.rivalCompetence.profiles[2]};
 return {g,hall1,hall2};
}
const totals=g=>{const out={people:g.state.units.filter(u=>u.hp>0).length,buildings:g.state.buildings.filter(b=>b.hp>0).length,food:0};for(const k of ALL)out[k]=0;
 for(const t of g.state.tribes){out.food+=t.food;for(const k of ALL)out[k]+=t[k]||0;}return out;};

test('a strong rival with a clear edge builds pressure on a known weaker rival, deterministically, and annexes it with everything conserved',()=>{
 const run=()=>{
  const {g}=conquestWorld();
  assert.ok(societyPower(g,1,false)>3*societyPower(g,2,true),'fixture: aggressor is much stronger');
  g.state.time+=1;const sight=g.state.observedSettlements;void sight;
  // the knowledge comes from the sighting; let the existing observation rules record it
  for(let i=0;i<4;i++){g.step(.5);}
  const target=conquestTarget(g,1);assert.ok(target,'target found from a real sighting');assert.equal(target.team,2);
  const before=totals(g),log=[];let first=null,annexedAt=null;
  for(let m=0;m<80&&annexedAt===null;m++){
   g.state.time+=CONQUEST_PRESSURE_RULES.reviewSeconds;
   const res=reviewRivalConquest(g,1);const p=g.state.rivalCompetence.pressure?.find(x=>x.from===1);if(p)log.push(Math.round(p.value));
   if(p&&first===null&&p.value>=CONQUEST_PRESSURE_RULES.threshold*CONQUEST_PRESSURE_RULES.warShare)first=m;
   if(res!==undefined){annexedAt=m;assert.equal(res,2);}
  }
  assert.notEqual(annexedAt,null,'annexed within the run');
  assert.ok(first!==null&&first<annexedAt,'war is declared before the annexation');
  return {g,before,log,annexedAt};
 };
 const a=run(),b=run();
 assert.equal(a.annexedAt,b.annexedAt,'deterministic');assert.deepEqual(a.log,b.log);
 const {g,before}=a;
 assert.equal(g.tribe(2).alive,false);assert.ok(g.tribe(1).alive);
 assert.equal(g.state.units.filter(u=>u.team===2&&u.hp>0).length,0,'every resident joined the winner');
 assert.equal(g.state.buildings.filter(b=>b.team===2&&b.hp>0).length,0,'every building joined the winner');
 const after=totals(g);for(const k of Object.keys(before))assert.ok(Math.abs(after[k]-before[k])<1e-6,k+' conserved: nothing created or destroyed by annexation');
 assert.equal(g.state.rivalCompetence.annexed.length,1);assert.equal(g.state.rivalCompetence.annexed[0].winner,1);
 assert.equal(g.state.rivalCompetence.pressure.length,0);
 validateGameSave(JSON.parse(JSON.stringify(encodeGame(g))));
});

test('weak or modest rivals never annex, and an even match builds no pressure',()=>{
 const {g}=conquestWorld();for(let i=0;i<4;i++)g.step(.5);
 g.state.rivalCompetence.profiles['1'].military=.3;assert.equal(conquestTarget(g,1),undefined,'a modest soldier-state does not press');
 g.state.rivalCompetence.profiles['1'].military=.9;
 for(const u of g.state.units)if(u.team===2&&u.type==='worker')g.spawnUnit('spearman',u.x,u.z,2).order='hold';
 for(let i=0;i<12;i++)g.spawnUnit('spearman',-58+i*.5,52,2).order='hold';
 assert.equal(conquestTarget(g,1),undefined,'no edge, no pressure');
});

test('worlds without a profile never run conquest, and the player is never a target',()=>{
 const {g}=conquestWorld();delete g.state.rivalCompetence;for(let i=0;i<4;i++)g.step(.5);
 g.state.time+=600;tickRivalConquest(g);assert.equal(g.state.rivalCompetence,undefined);assert.ok(g.tribe(2).alive);
 const h=conquestWorld().g;for(let i=0;i<4;i++)h.step(.5);
 for(const u of h.state.units)if(u.team===2)u.hp=0;h.tribe(2).alive=false; // only the player is left as a neighbour
 assert.equal(conquestTarget(h,1),undefined,'the player is not annexed by a rival');
});

test('the throttled tick reviews each rival once a minute and may annex through the real step loop',()=>{
 const {g}=conquestWorld();for(let i=0;i<4;i++)g.step(.5);
 let n=0;for(let i=0;i<60*60*2&&g.tribe(2).alive;i++){g.state.time+=1;tickRivalConquest(g);n++;}
 assert.equal(g.tribe(2).alive,false,'annexed through the minute-by-minute tick');assert.ok(n>600&&n<7000,'takes tens of minutes, not seconds ('+n+')');
});

test('rapid conquest can escalate within two short years while classic keeps its opening protection',()=>{
 const {g}=conquestWorld();g.state.time=510;
 assert.equal(conquestTarget(g,1),undefined);
 g.state.yearLength=600;
 assert.equal(conquestTarget(g,1)?.team,2);
 while(g.state.time<1200){
  tickRivalConquest(g);
  if(g.state.rivalCompetence.pressure?.some(p=>p.from===1&&p.to===2&&p.value>=CONQUEST_PRESSURE_RULES.threshold*CONQUEST_PRESSURE_RULES.warShare))return;
  g.state.time+=60;
 }
 assert.fail('no declaration pressure during the second year');
});
