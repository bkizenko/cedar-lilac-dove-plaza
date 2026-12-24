import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {defenseMobilizationStatus} from '../src/game/defense.ts';
import {visibleRaiders} from '../src/ui/hearth/glanceReads.ts';
import {alertAction,locateAlert} from '../src/ui/hearth/alertAction.ts';
import {openLedgerPause} from '../src/ui/ledgerPause.ts';
const {SettlementLedger}=await import('../src/ui/SettlementLedger.tsx');

function fixture(){
 const g=new Game();g.reset(42,10,{size:1040,layout:'pangaea'});g.enterIsland();
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.state.campSites=[{team:0,x:0,z:30}];
 g.state.units=[];g.state.buildings=[];for(const k of ['trees','stones','copper','iron','forage','fish','wildlife'])g.state[k]=[];
 g.state.autoWorkEnabled=false;g.state.conflict='quiet';g.state.visitorTimer=900;g.state.weather='clear';g.state.weatherT=10000;
 Object.assign(g.tribe(0),{food:800,foodLots:{provisions:800},cropSamples:{grain:4},cultivated:[],spears:3,bows:0,blades:0});
 g.rebuildWalk();g.vision.fill(2);return g;
}
function actor(g,team,x,z=30,type='worker'){const u=g.spawnUnit(type,x,z,team);u.y=4;u.order='hold';return u;}

test('closed ledger is not a live hidden world report',()=>{
 const engine={keyboard:{ledger:false},get game(){throw new Error('Closed ledger read the simulation');}};
 assert.equal(renderToStaticMarkup(h(SettlementLedger,{engine})), '');
});

test('opening ledger retains the actual default crop order and close control',()=>{
 const g=fixture();actor(g,0,20,30);g.started=true;
 const engine={game:g,keyboard:{ledger:true},sessionEpoch:1,pushHud(){}};
 const markup=renderToStaticMarkup(h(SettlementLedger,{engine}));
 assert.match(markup,/The village ledger/);assert.match(markup,/Test grain cultivation/);assert.match(markup,/Return to the village/);
});

test('ledger restores only a running original session, using authoritative pause API',()=>{
 const calls=[],game={state:{paused:false}},e={game,sessionEpoch:2,setPaused:p=>calls.push(['pause',p]),canvas:{focus:()=>calls.push(['focus'])}};
 const d={showModal:()=>calls.push(['open']),close:()=>calls.push(['close'])};
 openLedgerPause(e,d)();
 assert.deepEqual(calls,[['pause',true],['open'],['close'],['pause',false],['focus']]);
 calls.length=0;game.state.paused=true;openLedgerPause(e,d)();assert.deepEqual(calls,[['open'],['close'],['focus']]);
 calls.length=0;game.state.paused=false;const cleanup=openLedgerPause(e,d);e.sessionEpoch=3;e.game={state:{paused:true}};cleanup();
 assert.deepEqual(calls,[['pause',true],['open'],['close']]);assert.equal(e.game.state.paused,true);
});

test('a visible raid at a different hall triggers one horn with the exact actual target; prisoners and fog are excluded',()=>{
 const g=fixture();const capital=g.makeBld('townhall',0,30,0),daughter=g.makeBld('townhall',280,30,0);capital.build=daughter.build=1;g.state.buildings.push(capital,daughter);g.rebuildWalk();
 const enemy=actor(g,3,302,30,'spearman'),prisoner=actor(g,3,304,30,'spearman'),hidden=actor(g,3,360,30,'spearman');
 prisoner.prisoner={originTeam:3,captorTeam:0,phase:'released',food:0,waterLiters:0,unguardedSeconds:0};
 // Daughter has no inhabitants yet; the threat must be detected from its real
 // finished hall, not a phantom assignment or distance to an empty capital.
 g.vision.fill(2);const before=JSON.stringify(encodeGame(g));
 assert.ok(visibleRaiders(g).includes(enemy));assert.ok(!visibleRaiders(g).includes(prisoner));assert.equal(JSON.stringify(encodeGame(g)),before);
 const visible=g.visibleAt.bind(g);g.visibleAt=(x,z)=>x!==hidden.x&&visible(x,z);assert.ok(!visibleRaiders(g).includes(hidden));g.visibleAt=visible;
 const guard=actor(g,0,288,30,'spearman'),child=actor(g,0,282,30);child.ageT=0;child.maturesAt=99999;
 const sounds=[],camera=[],commands=[];g.onSfx=s=>sounds.push(s);
 const e={dispatch:c=>{commands.push(c);const r=applyEngineCommand(g,c);assert.ok(r.accepted,r.reason);return Promise.resolve(r);},focusMinimap:(x,z)=>camera.push([x,z]),pushHud(){}};
 const alert={kind:'raiders',severity:'critical',count:1,tip:'Raiders',at:{x:enemy.x,y:4,z:enemy.z}};
 locateAlert(alert,e);assert.equal(commands.length,0);assert.equal(sounds.length,0);
 alertAction(alert,e);assert.deepEqual(commands,[{kind:'defense-horn',empire:true}]);assert.deepEqual(sounds,['horn']);assert.equal(defenseMobilizationStatus(g).hornCalls,1);
 assert.equal(guard.order,'attack');assert.equal(guard.target?.id,enemy.id);assert.ok(child.emergency&&!child.emergency.defending);assert.equal(camera.length,2);
 const loaded=decodeGame(encodeGame(g));assert.equal(loaded.state.units.find(u=>u.id===guard.id).target?.id,enemy.id);
});

test('coordinate-free alerts still dispatch one horn; the look-only option and unrelated alerts never dispatch one',()=>{
 const commands=[],camera=[],e={dispatch:c=>{commands.push(c);return Promise.resolve({accepted:true});},focusMinimap:(x,z)=>camera.push([x,z]),pushHud(){}};
 const alert={kind:'raiders',severity:'critical',count:1,tip:'Raiders'};
 alertAction(alert,e);locateAlert(alert,e);alertAction({...alert,kind:'starving',at:{x:2,z:3,y:4}},e);
 assert.deepEqual(commands,[{kind:'defense-horn',empire:true}]);assert.deepEqual(camera,[[2,3]]);
});

test('authoritative seed trial refuses missing samples, then assigns actual travel and survives strict save without paying twice',()=>{
 const g=fixture(),u=actor(g,0,20,30); const t=g.tribe(0);t.cropSamples.grain=3;
 assert.equal(isEngineDispatchCommand({kind:'crop-trial',crop:'imaginary'}),false);
 const refused=applyEngineCommand(g,{kind:'crop-trial',crop:'grain'});assert.equal(refused.accepted,false);assert.match(refused.reason,/samples/);assert.equal(t.cropSamples.grain,3);
 t.cropSamples.grain=4;g.state.paused=true;const accepted=applyEngineCommand(g,{kind:'crop-trial',crop:'grain'});assert.ok(accepted.accepted,accepted.reason);assert.equal(t.cropSamples.grain,0);assert.equal(u.studyCrop,'grain');assert.equal(t.cropTrial.progress,0);
 assert.equal(applyEngineCommand(g,{kind:'crop-trial',crop:'grain'}).accepted,false);assert.equal(t.cropSamples.grain,0);
 let restored=decodeGame(encodeGame(g));const saved=restored.state.units.find(p=>p.id===u.id);assert.equal(saved.studyCrop,'grain');assert.equal(restored.tribe(0).cropSamples.grain,0);assert.equal(restored.tribe(0).cropTrial.progress,0);
 restored.world.heights.fill(4);restored.world.rivers=[];restored.world.features=[];restored.rebuildWalk();restored.state.paused=false;
 const beginning=saved.x;restored.step(.1);assert.ok(saved.x<beginning);assert.equal(restored.tribe(0).cropTrial.progress,0);
 for(let i=0;i<500&&!restored.tribe(0).cultivated.includes('grain');i++)restored.step(.2);
 assert.ok(restored.tribe(0).cultivated.includes('grain'));assert.equal(restored.tribe(0).cropSamples.grain,0);assert.deepEqual(restored.simulationErrors,[]);
});

test('seed-search dispatch refuses no adult and orders a real visible finite crop patch, not free seed samples',()=>{
 const g=fixture();g.tribe(0).cropSamples={};
 const refusal=applyEngineCommand(g,{kind:'seek-crop-samples'});assert.equal(refusal.accepted,false);assert.match(refusal.reason,/adult/);
 const u=actor(g,0,10,30);const patch={id:g.id(),kind:'forage',x:30,z:30,y:4,amount:16,maxAmt:16,regenT:0,scale:1,rich:1,cropCandidate:'grain'};
 g.state.forage=[patch];g.vision.fill(2);
 const result=applyEngineCommand(g,{kind:'seek-crop-samples'});assert.ok(result.accepted,result.reason);assert.equal(u.node,patch);assert.equal(u.order,'gather');assert.equal(g.tribe(0).cropSamples.grain,undefined);assert.equal(patch.amount,16);
});
