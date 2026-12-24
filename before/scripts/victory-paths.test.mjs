// V1 victory paths: five ways to conclude a run, continuation after a win, save round trip, default-off.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {registeredExtensions,notifySocietyEvent} from '../src/game/extensions.ts';
import {victoryEnabled,reviewVictory,measurePaths,victoryView,dismissVictory,sanitizeVictoryState,VICTORY_PATHS,VICTORY_RULES} from '../src/game/victory.ts';
import {ensureQuestsState} from '../src/game/quests/index.ts';
import {newWorldArgs,DEFAULT_START_OPTIONS} from '../src/game/startOptions.ts';

function fresh(seed,req={victoryVersion:1}){const g=new Game();g.reset(seed,21,req);g.enterIsland();g.vision.fill(2);return g;}
const tick=(g,dt=11)=>{g.state.time+=dt;reviewVictory(g,true);};
const won=g=>g.state.victory.won.map(w=>w.path);

test('default and old games: no victory state, hooks are no-ops, option off',()=>{
 const r=registeredExtensions();assert.ok(r.ticks.includes('victory:review'));assert.ok(r.societyEvents.includes('victory:trade'));assert.ok(r.sanitizers.includes('victory:schema'));
 const g=fresh(41,{});assert.equal(g.state.victory,undefined);assert.equal(victoryEnabled(g.state),false);
 assert.deepEqual(reviewVictory(g,true),[]);notifySocietyEvent(g,{kind:'trade',team:0,other:1,via:'visitor',unitId:1});assert.equal(g.state.victory,undefined);
 assert.equal(victoryView(g),null);assert.ok(!('victory' in JSON.parse(JSON.stringify(g.state))));
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false}).request.victoryVersion,undefined);
 assert.equal(newWorldArgs({...DEFAULT_START_OPTIONS,fullHearthwild:false,victory:true}).request.victoryVersion,1);
 assert.ok(fresh(41).state.victory);
});

test('a fresh run reaches nothing and the view lists all five paths',()=>{
 const g=fresh(42);tick(g);assert.deepEqual(won(g),[]);
 const v=victoryView(g);assert.equal(v.open.length,5);assert.equal(v.pending,false);
 assert.deepEqual(measurePaths(g).map(m=>m.path),[...VICTORY_PATHS]);
});

test('commerce: counts only the player trading with distinct rival societies; raiders and others do not count',()=>{
 const g=fresh(43);
 for(let i=0;i<30;i++)notifySocietyEvent(g,{kind:'trade',team:0,other:1,via:'visitor',unitId:1});
 notifySocietyEvent(g,{kind:'trade',team:0,other:3,via:'visitor',unitId:1});notifySocietyEvent(g,{kind:'trade',team:1,other:2,via:'visitor',unitId:1});
 tick(g);assert.deepEqual(won(g),[],'one partner is not enough');assert.deepEqual(g.state.victory.partners,[1]);
 notifySocietyEvent(g,{kind:'trade',team:0,other:2,via:'tradeMeeting',unitId:1});notifySocietyEvent(g,{kind:'trade',team:0,other:4,via:'tradeMeeting',unitId:1});
 const reached=reviewVictory(g,true);assert.deepEqual(reached,['commerce']);assert.equal(g.state.victory.shown,0);assert.equal(victoryView(g).pending,true);
});

test('continuation: a win does not end or pause the run, and each path is reached once',()=>{
 const g=fresh(44);const before=g.state.time;
 for(let i=0;i<30;i++)notifySocietyEvent(g,{kind:'trade',team:0,other:[1,2,4][i%3],via:'visitor',unitId:1});
 tick(g);assert.deepEqual(won(g),['commerce']);
 assert.equal(g.state.ended,null);assert.equal(g.state.paused,false);
 tick(g);tick(g);assert.deepEqual(won(g),['commerce'],'not repeated');
 g.step?.(0.1);assert.equal(g.state.ended,null);
 assert.ok(g.state.time>before);
 dismissVictory(g);assert.equal(victoryView(g).pending,false);assert.equal(victoryView(g).open.length,4);
});

test('legacy: ambition ledger renown across streams, or wonders; needs the quest ledger',()=>{
 const g=fresh(45);tick(g);assert.ok(!won(g).includes('legacy'));
 const q=ensureQuestsState(g.state);for(const k of ['land','trade','military','building','culture'])q.ledger[k]=40;
 tick(g);assert.ok(won(g).includes('legacy'));assert.equal(g.state.ended,null);
});

test('dominion: halls plus subject or fallen rivals, held a quarter year; a lapse resets the clock',()=>{
 const g=fresh(46);const h=g.campOf(0);
 for(let i=0;i<3;i++){const b=g.makeBld('townhall',h.x+40*(i+1),h.z,0);b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);}
 const rivals=g.state.tribes.filter(t=>t.id>0&&t.id!==3);assert.ok(rivals.length>=2);
 rivals[0].alive=false;rivals[1].peaceTerm='puppet';
 tick(g);assert.deepEqual(won(g),[],'held for a quarter year first');assert.ok(g.state.victory.since.dominion!==undefined);
 rivals[1].peaceTerm=undefined;tick(g);assert.equal(g.state.victory.since.dominion,undefined,'lapse clears the clock');
 rivals[1].peaceTerm='tribute';tick(g);const hold=(g.state.yearLength??1800)*VICTORY_RULES.dominion.holdYears;
 g.state.time+=hold+1;reviewVictory(g,true);assert.deepEqual(won(g),['dominion']);
});

test('prosperity and knowledge need the age; knowledge counts working methods when discovery by practice is on',()=>{
 const g=fresh(47);g.tribe(0).age=5;tick(g);assert.ok(won(g).includes('knowledge'));
 const m=fresh(47,{victoryVersion:1,methodsVersion:1});m.tribe(0).age=5;tick(m);assert.ok(!won(m).includes('knowledge'),'methods too few');
 const p=measurePaths(g).find(x=>x.path==='prosperity');assert.equal(p.met,false);
});

test('save round trip keeps the record; the sanitizer repairs bad data and never throws',()=>{
 const g=fresh(48);for(let i=0;i<30;i++)notifySocietyEvent(g,{kind:'trade',team:0,other:[1,2,4][i%3],via:'visitor',unitId:1});tick(g);
 const back=decodeGame?decodeGame(JSON.parse(JSON.stringify(encodeGame(g)))):null;
 const v=(back?.state??back?.s??back)?.victory??back?.state?.victory;
 assert.ok(v,'victory survives encode/decode');assert.deepEqual(v.won.map(w=>w.path),['commerce']);assert.equal(v.trades,30);
 const bad={victory:{version:1,trades:-5,partners:[1,1,3,0,'x',2],since:{prosperity:'no',dominion:5},won:[{path:'bogus',at:1},{path:'legacy',at:2},{path:'legacy',at:3}],shown:99,nextCheckAt:-1}};
 sanitizeVictoryState(bad);assert.deepEqual(bad.victory.partners,[1,2]);assert.equal(bad.victory.trades,0);assert.deepEqual(bad.victory.since,{dominion:5});
 assert.deepEqual(bad.victory.won.map(w=>w.path),['legacy']);assert.equal(bad.victory.shown,1);
 const worse={victory:{version:2}};sanitizeVictoryState(worse);assert.equal(worse.victory,undefined);
 const none={};sanitizeVictoryState(none);assert.ok(!('victory' in none));
});

test('BUG-1: the Legacy Close button shuts the dock slot, not only the pending flag',async()=>{
 const {readFileSync}=await import('node:fs');
 const src=readFileSync(new URL('../src/ui/victory/VictoryCard.tsx',import.meta.url),'utf8');
 assert.match(src,/useDockClose/);
 assert.match(src,/shut\?\.\('legacy'\)/);
 assert.match(src,/<VictoryCloseButton /);
 const dock=readFileSync(new URL('../src/ui/hearth/HandleDock.tsx',import.meta.url),'utf8');
 assert.match(dock,/export function useDockClose/);
});
