// STEAM3: the read-only achievement observer. Derivation from small seeded games, de-duplication, and "observing changes nothing".
import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{Game}from'../src/game/sim.ts';
import{ACHIEVEMENT_FACTS,unlockedAchievements}from'../src/game/achievementFacts.ts';
import{applyEngineReadQuery,isEngineReadQuery}from'../src/game/engineReadModels.ts';
import{takeNewUnlocks,loadUnlocked,ACHIEVEMENT_STORAGE_KEY}from'../src/ui/achievementStore.ts';
import{encodeGame}from'../src/game/persistence.ts';
import{ACHIEVEMENT_LIST}from'../desktop/steam/achievements.mjs';
const fresh=()=>{const g=new Game();g.reset(345,2);g.enterIsland();return g;};
const prod=g=>(g.state.production??={version:1,projects:[],metrics:{consumed:{},produced:{},spoiled:{},lost:{},logsUsed:0,waterUsedLiters:0,completed:0,interrupted:0}}).metrics;
const memory=()=>{const m=new Map();return{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{m.set(k,String(v));},m};};

test('src achievement table matches the desktop data (api names, titles, hidden flag)',()=>{
 assert.deepEqual(ACHIEVEMENT_FACTS.filter(a=>a.apiName).map(a=>[a.key,a.apiName,a.title,a.hidden]),ACHIEVEMENT_LIST.map(a=>[a.key,a.apiName,a.title,a.hidden]));
});
test('a new game unlocks nothing',()=>{assert.deepEqual(unlockedAchievements(fresh()),[]);});
test('FIRST_WINTER needs the clock at winter and a living villager of team 0',()=>{
 const g=fresh(),Y=g.state.yearLength||1800;
 g.state.time=Y*.74;assert.ok(!unlockedAchievements(g).includes('FIRST_WINTER'));
 g.state.time=Y*.76;assert.ok(unlockedAchievements(g).includes('FIRST_WINTER'));
 for(const u of g.state.units)if(u.team===0)u.hp=0;
 assert.ok(!unlockedAchievements(g).includes('FIRST_WINTER'),'a dead village does not count');
});
test('production achievements read the produced ledgers, one fact each',()=>{
 const cases=[['FIRST_COAT','produced','hideCoat'],['FIRST_COAT','produced','woolCoat'],['FIRST_WOOL_CLOTH','produced','woolCloth'],['FIRST_COPPER','produced','copperMetal'],['FIRST_BRONZE','produced','bronze'],['FIRST_IRON','produced','ironBloom'],['FIRST_BREAD','foodOutputsProduced','bread'],['FIRST_BEER','foodOutputsProduced','smallBeer']];
 for(const[key,ledger,kind]of cases){
  const g=fresh();assert.ok(!unlockedAchievements(g).includes(key));
  const m=prod(g);(m[ledger]??={})[kind]=2;
  assert.deepEqual(unlockedAchievements(g),[key],`${key} via ${kind}`);
 }
});
test('FIRST_TRADE needs a completed offer involving team 0, not a proposed or foreign one',()=>{
 const g=fresh();g.state.tradeNeeds={version:1,teams:[],offers:[{id:1,from:0,to:2,phase:'proposed'},{id:2,from:2,to:3,phase:'complete'}],cooldowns:[],receipts:[]};
 assert.ok(!unlockedAchievements(g).includes('FIRST_TRADE'));
 g.state.tradeNeeds.offers.push({id:3,from:2,to:0,phase:'complete'});assert.ok(unlockedAchievements(g).includes('FIRST_TRADE'));
 const h=fresh();h.state.tradeNeeds={version:1,teams:[{team:0,completed:1}],offers:[],cooldowns:[],receipts:[]};assert.ok(unlockedAchievements(h).includes('FIRST_TRADE'));
});
test('FIRST_COINS reads team 0 coin stock only',()=>{
 const g=fresh();g.state.tribes[1].items={...(g.state.tribes[1].items||{}),coins:6};assert.ok(!unlockedAchievements(g).includes('FIRST_COINS'),'another people minting is not ours');
 g.state.tribes[0].items={...(g.state.tribes[0].items||{}),coins:6};assert.ok(unlockedAchievements(g).includes('FIRST_COINS'));
});
test('a malformed old save never throws',()=>{const g=fresh();g.state.production={};g.state.tradeNeeds={};assert.doesNotThrow(()=>unlockedAchievements(g));});
test('the owner read model serves the same answer and rejects extra fields',()=>{
 const g=fresh();prod(g).produced.bronze=1;
 assert.ok(isEngineReadQuery({kind:'achievements'}));assert.equal(isEngineReadQuery({kind:'achievements',x:1}),false);
 assert.deepEqual(applyEngineReadQuery(g,{kind:'achievements'}),{kind:'achievements',unlocked:['FIRST_BRONZE']});
});
test('de-duplication: each id is reported once, survives a reload, ignores junk and a broken store',()=>{
 const s=memory();
 assert.deepEqual(takeNewUnlocks(['FIRST_BREAD','FIRST_BREAD','FIRST_IRON'],s),['FIRST_BREAD','FIRST_IRON']);
 assert.deepEqual(takeNewUnlocks(['FIRST_BREAD','FIRST_IRON'],s),[]);
 assert.deepEqual(takeNewUnlocks(['FIRST_IRON','FIRST_COINS'],s),['FIRST_COINS']);
 assert.deepEqual([...loadUnlocked(s)].sort(),['FIRST_BREAD','FIRST_COINS','FIRST_IRON']);
 s.setItem(ACHIEVEMENT_STORAGE_KEY,'{not json');assert.deepEqual([...loadUnlocked(s)],[]);
 s.setItem(ACHIEVEMENT_STORAGE_KEY,JSON.stringify(['NOPE','FIRST_BEER',7]));assert.deepEqual([...loadUnlocked(s)],['FIRST_BEER']);
 const throwing={getItem(){throw new Error('denied');},setItem(){throw new Error('denied');}};
 assert.doesNotThrow(()=>takeNewUnlocks(['FIRST_BEER'],throwing));assert.doesNotThrow(()=>takeNewUnlocks(['FIRST_BEER'],null));
});
test('observing does not change encodeGame output or the clock',()=>{
 const g=fresh();prod(g).produced.copperMetal=1;g.state.tribes[0].items={...(g.state.tribes[0].items||{}),coins:6};
 const before=JSON.stringify(encodeGame(g)),t=g.state.time;
 for(let i=0;i<5;i++){unlockedAchievements(g);applyEngineReadQuery(g,{kind:'achievements'});}
 assert.equal(JSON.stringify(encodeGame(g)),before);assert.equal(g.state.time,t);
});
test('the observer is only mounted by the HUD, never by sim or test code, and writes nothing',()=>{
 const obs=readFileSync(new URL('../src/ui/AchievementObserver.tsx',import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
 assert.ok(!/engine\.dispatch|\.state\.[a-zA-Z.]+\s*=[^=]|Math\.random|\brng\b/i.test(obs));
 const facts=readFileSync(new URL('../src/game/achievementFacts.ts',import.meta.url),'utf8');assert.ok(!/Math\.random|\.rng|g\.id\(/.test(facts));
 for(const f of ['../src/game/sim.ts','../src/game/engine.ts','../src/game/persistence.ts'])assert.ok(!/AchievementObserver/.test(readFileSync(new URL(f,import.meta.url),'utf8')),f);
});
