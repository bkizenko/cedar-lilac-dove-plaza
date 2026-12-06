// ACH2 + STAND1: ~40 earned-in-play achievements for EVERY society, kept in the save (profile-level copy in localStorage), and the
// Standings board that ranks every known society on measured things. Default seeded worlds stay bit-identical (no ledger without the flag).
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {ACHIEVEMENT_FACTS,achievementsFor,unlockedAchievements} from '../src/game/achievementFacts.ts';
import {reviewAchievements,sanitizeAchievementsState} from '../src/game/achievements.ts';
import {standingsModel} from '../src/game/standings.ts';
import {applyEngineReadQuery,isEngineReadQuery} from '../src/game/engineReadModels.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {FULL_HEARTHWILD_FLAGS,newWorldArgs,defaultStartOptions} from '../src/game/startOptions.ts';
const world=(flags=FULL_HEARTHWILD_FLAGS)=>{const g=new Game();g.reset(345,21,{preset:'continents',size:1040,difficulty:'normal',...flags});g.enterIsland();return g;};
const put=(g,type,team,dx=0)=>{const c=g.campOf(team),b=g.makeBld(type,c.x+dx,c.z+30,team);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);return b;};

test('the table holds about forty deeds, unique, each with a group; shame is marked and one only gets a Steam name when it is a starter',()=>{
 const keys=ACHIEVEMENT_FACTS.map(a=>a.key);
 assert.equal(new Set(keys).size,keys.length);assert.ok(ACHIEVEMENT_FACTS.filter(a=>a.kind==='deed').length>=40);
 assert.ok(ACHIEVEMENT_FACTS.every(a=>a.title&&a.text&&a.group));
 assert.equal(ACHIEVEMENT_FACTS.filter(a=>a.apiName).length,10);
 assert.equal(ACHIEVEMENT_FACTS.find(a=>a.key==='LAST_OF_ITS_KIND').kind,'shame');
 assert.deepEqual(unlockedAchievements(world()),[],'a new game has earned nothing');
});
test('a deed is a fact about one society: the same table answers for a rival (rule 1)',()=>{
 const g=world();assert.deepEqual(achievementsFor(g,1),[]);
 put(g,'bridge',1);put(g,'well',1,8);put(g,'bridge',0,40);
 assert.deepEqual(achievementsFor(g,1).sort(),['FIRST_BRIDGE','FIRST_WELL']);
 assert.deepEqual(achievementsFor(g,0),['FIRST_BRIDGE']);
 g.tribe(1).productionPractice={bakeBread:{batches:1,usefulOutputs:2}};g.tribe(1).age=2;
 assert.ok(achievementsFor(g,1).includes('FIRST_BREAD'));assert.ok(achievementsFor(g,1).includes('AGE_IRON'));assert.ok(!achievementsFor(g,0).includes('FIRST_BREAD'));
 g.tribe(1).domestication={successes:1};assert.ok(achievementsFor(g,1).includes('FIRST_BEAST'));
});
test('walled needs a closed ring or a long wall with a gate; a wonder must be finished',()=>{
 const g=world();for(let i=0;i<24;i++)put(g,'palisade',0,i*4-50);assert.ok(!achievementsFor(g,0).includes('WALLED'));
 put(g,'gate',0,60);assert.ok(achievementsFor(g,0).includes('WALLED'));
 const h=world();h.state.wonders=[{id:1,team:0,family:'x',project:{}}];assert.ok(!achievementsFor(h,0).includes('FIRST_WONDER'));
 h.state.wonders=[{id:1,team:0,family:'x'}];assert.ok(achievementsFor(h,0).includes('FIRST_WONDER'));
});
test('shame: the society that took the last wild animal carries it, nobody else',()=>{
 const g=world();g.state.fauna??={version:1,founders:{},growth:{},extinct:{},lastLoss:{},dwindling:{},last:0};
 g.state.fauna.extinct.dodo={at:5,by:1};
 assert.ok(achievementsFor(g,1).includes('LAST_OF_ITS_KIND'));assert.ok(!achievementsFor(g,0).includes('LAST_OF_ITS_KIND'));
});
test('core on in a plain New game; seeded classic worlds keep no ledger and stay as they were',()=>{
 assert.equal(newWorldArgs(defaultStartOptions('new')).request.achievementsVersion,1);
 const g=world();assert.equal(g.state.achievements?.version,1);
 const classic=world({});assert.equal(classic.state.achievements,undefined);
 classic.step(6);assert.equal(classic.state.achievements,undefined,'no hook writes without the flag');
});
test('the ledger records every society once, survives save and load, and never forgets',()=>{
 const g=world();put(g,'well',0);put(g,'market',1);
 const fresh=reviewAchievements(g);assert.deepEqual(fresh,['FIRST_WELL']);
 assert.ok(g.state.achievements.teams['1'].FIRST_MARKET!==undefined,'a rival is reviewed too');
 assert.deepEqual(reviewAchievements(g),[],'recorded once');
 g.state.buildings=g.state.buildings.filter(b=>b.type!=='well');
 assert.ok(g.state.achievements.teams['0'].FIRST_WELL!==undefined,'a lost well does not unearn the deed');
 const back=decodeGame(encodeGame(g));assert.deepEqual(back.state.achievements.teams['0'],g.state.achievements.teams['0']);
 const m=applyEngineReadQuery(back,{kind:'achievements'});assert.ok(m.unlocked.includes('FIRST_WELL'));assert.equal(m.earned.FIRST_WELL,1);
});
test('the step hook reviews on its own clock', ()=>{
 const g=world();put(g,'well',0);g.step(.25);for(let i=0;i<30;i++)g.step(.25);
 assert.ok(g.state.achievements.teams['0'].FIRST_WELL!==undefined);
 assert.ok(g.state.lifeHistory.some(h=>h.text.startsWith('[Deed]')));
});
test('sanitizer drops junk keys and bad shapes and never throws',()=>{
 const s={achievements:{version:1,nextReview:'x',teams:{'0':{FIRST_FIRE:3,NOPE:1,FIRST_WELL:-2},'x':{},'1':[]}}};sanitizeAchievementsState(s);
 assert.deepEqual(s.achievements,{version:1,nextReview:0,teams:{'0':{FIRST_FIRE:3}}});
 const t={achievements:7};sanitizeAchievementsState(t);assert.equal(t.achievements,undefined);
});
test('standings: only societies met are listed, ranked by measured share, others rounded and counted when unmet',()=>{
 const g=world();assert.deepEqual(standingsModel(g).rows.map(r=>r.team),[0]);
 const others=g.state.tribes.filter(t=>t&&t.id!==0&&t.id!==3&&t.alive!==false).length;
 assert.equal(standingsModel(g).unmet,others);assert.match(standingsModel(g).line,/Meet your neighbours/);
 g.state.contacts=[1];
 const t1=g.tribe(1);t1.food=5000;t1.wood=1200;
 for(let i=0;i<40;i++)g.spawnUnit('worker',g.campOf(1).x+i%7,g.campOf(1).z+i/7,1);
 const s=standingsModel(g);assert.equal(s.rows.length,2);assert.equal(s.unmet,others-1);
 assert.deepEqual(s.rows.map(r=>r.rank),[1,2]);assert.ok(s.rows[0].score>=s.rows[1].score);
 const rival=s.rows.find(r=>!r.you);assert.equal(rival.values.people%5,0,'others are rounded');
 assert.ok(rival.kind&&rival.age);assert.ok(s.line.length>10);
 assert.ok(isEngineReadQuery({kind:'standings'}));assert.equal(isEngineReadQuery({kind:'standings',x:1}),false);
 assert.equal(applyEngineReadQuery(g,{kind:'standings'}).standings.rows.length,2);
});
test('standings never counts raiders or the fallen',()=>{
 const g=world();g.state.contacts=[1,3];g.tribe(1).alive=false;
 assert.deepEqual(standingsModel(g).rows.map(r=>r.team),[0]);
});
