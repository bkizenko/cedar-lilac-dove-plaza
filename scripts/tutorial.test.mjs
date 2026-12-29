import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {TUTORIAL_STEPS,TUTORIAL_CHECKS,startTutorial,advanceTutorial,nextTutorialStep,previousTutorialStep,skipTutorial,resumeTutorial,setTutorialHints,currentStep,validTutorial,cameraChange,tutorialProgress} from '../src/game/tutorial.ts';
import {TUTORIAL_STEP_DATA} from '../src/game/tutorialSteps.ts';
import {TutorialCard,TutorialChip} from '../src/ui/hearth/TutorialCard.tsx';

const fresh=()=>{const g=new Game();g.reset(1234,20);g.enterIsland();return g;};
const ids=()=>TUTORIAL_STEPS.map(s=>s.id);
const idOf=g=>currentStep(g.state.tutorial)?.id;
const player=g=>g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker');
const addB=(g,type,build=1)=>{g.state.buildings.push({kind:'building',id:g.state.nextId++,type,team:0,x:0,y:0,z:0,w:4,d:4,build,hp:50,maxHp:50,selected:false,queue:[],rally:null,cd:0,reclaimed:false});};

test('absent tutorial is off and advance is a no-op',()=>{const g=fresh();assert.equal(g.state.tutorial,undefined);assert.equal(advanceTutorial(g.state),false);assert.equal(currentStep(undefined),null);});
// The steps were rewritten on purpose (Boris, 28 Dec: "needs to be grandma proof"): one press at a time, no fields, hunting or reading steps.
test('steps progress from state changes and the camera, in order',()=>{
 const g=fresh();startTutorial(g.state);
 for(const u of g.state.units)u.selected=false;
 const cam={x:0,z:0,yaw:1,dist:58},ctx=c=>({season:'Spring',camera:c});
 assert.equal(idOf(g),'camera-move');advanceTutorial(g.state,'Spring',ctx(cam));assert.equal(idOf(g),'camera-move','no movement yet');
 advanceTutorial(g.state,'Spring',ctx({...cam,x:3}));assert.equal(idOf(g),'camera-move','small nudge does not count');
 advanceTutorial(g.state,'Spring',ctx({...cam,x:10}));assert.equal(idOf(g),'camera-turn');
 advanceTutorial(g.state,'Spring',ctx({...cam,x:10,dist:40}));assert.equal(idOf(g),'select');
 player(g)[0].selected=true;advanceTutorial(g.state,'Spring');assert.equal(idOf(g),'gather');
 player(g)[0].order='gather';advanceTutorial(g.state,'Spring');assert.equal(idOf(g),'shelter');
 addB(g,'hut',0.5);advanceTutorial(g.state,'Spring');assert.equal(idOf(g),'shelter','unfinished hut does not count');
 g.state.buildings.at(-1).build=1;advanceTutorial(g.state,'Spring');assert.equal(idOf(g),'hearth');
 addB(g,'hearth');advanceTutorial(g.state,'Spring');assert.equal(idOf(g),'storage');
 addB(g,'warehouse');advanceTutorial(g.state,'Spring');assert.equal(idOf(g),'seasons');
 assert.equal(g.state.tutorial.stepSeason,'Spring','season recorded when the step began');
 advanceTutorial(g.state,'Spring');assert.equal(idOf(g),'seasons');advanceTutorial(g.state,'Summer');assert.equal(idOf(g),'winter');
 advanceTutorial(g.state,'Autumn');assert.equal(idOf(g),'winter');advanceTutorial(g.state,'Winter');assert.equal(idOf(g),'defence','manual step waits');
 nextTutorialStep(g.state);assert.equal(idOf(g),'done');
 previousTutorialStep(g.state);assert.equal(idOf(g),'defence','Back re-shows a step');nextTutorialStep(g.state);
 nextTutorialStep(g.state);assert.equal(g.state.tutorial.active,false);assert.equal(g.state.tutorial.step,ids().length);
});
test('content is data: every step has chapter, goal and text; checks resolve; teaches the first-hour topics',()=>{
 const chapters=new Set(TUTORIAL_STEP_DATA.map(s=>s.chapter));
 for(const c of ['Camera','Gathering','Building','Storage','Seasons'])assert.ok(chapters.has(c),c);
 assert.equal(new Set(ids()).size,ids().length,'unique ids');
 for(const s of TUTORIAL_STEP_DATA){assert.ok(s.title&&s.goal&&s.text,s.id);assert.ok(s.text.split(' ').length<=14,s.id+' says little');for(const x of s.stages??[])assert.ok(x.text.split(' ').length<=9,x.text);if(s.check)assert.equal(typeof TUTORIAL_CHECKS[s.check],'function',s.id);for(const sel of s.highlight??[])assert.equal(typeof sel,'string');}
 assert.equal(TUTORIAL_STEPS.length,TUTORIAL_STEP_DATA.length);
 const p=tutorialProgress({step:0});assert.equal(p.chapter,'Camera');assert.equal(p.fraction,0);
});
test('cameraChange measures pan, turn (wrapping) and zoom',()=>{
 const a={x:0,z:0,yaw:0.1,dist:50};
 assert.deepEqual(cameraChange(undefined,a),{moved:0,turned:0,zoomed:0});
 const c=cameraChange(a,{x:3,z:4,yaw:Math.PI*2+0.1-0.2,dist:40});
 assert.equal(c.moved,5);assert.ok(Math.abs(c.turned-0.2)<1e-9,'turn wraps around 2π');assert.equal(c.zoomed,10);
});
test('card renders chapter, goals and highlight data; chip when hidden; nothing when absent',()=>{
 const g=fresh();const engine={game:g,view:{look:{x:0,z:0},yaw:1,dist:58},pushHud(){}};
 assert.equal(renderToStaticMarkup(React.createElement(TutorialCard,{engine,season:'Spring'})),'');
 startTutorial(g.state);
 const html=renderToStaticMarkup(React.createElement(TutorialCard,{engine,season:'Spring'}));
 assert.match(html,/Look around/);assert.match(html,/Press the arrow keys/);assert.match(html,/<kbd>↑<\/kbd>/);assert.match(html,/role="progressbar"/);
 // few words, a Skip and a Close; its chip in the main bar shows the step counter, minimises, restores and resumes
 assert.match(html,/>Skip</);assert.match(html,/aria-label="Close tutorial"/);
 const chip=()=>renderToStaticMarkup(React.createElement(TutorialChip,{engine}));
 assert.match(chip(),/aria-pressed="true" aria-label="Minimise tutorial, step 1 of \d+"/);assert.match(chip(),/<b>1\/\d+<\/b>/);
 setTutorialHints(g.state,false);assert.equal(renderToStaticMarkup(React.createElement(TutorialCard,{engine,season:'Spring'})),'');assert.match(chip(),/aria-pressed="false" aria-label="Show tutorial, step 1 of/);
 skipTutorial(g.state);assert.equal(renderToStaticMarkup(React.createElement(TutorialCard,{engine,season:'Spring'})),'');assert.match(chip(),/Resume tutorial, step/);
});
test('existing buildings at start do not count; skip, hide and resume work',()=>{
 const g=fresh();addB(g,'hut');startTutorial(g.state);for(const u of g.state.units)u.selected=false;
 advanceTutorial(g.state);assert.equal(g.state.tutorial.base.shelter>=1,true);
 skipTutorial(g.state);assert.equal(currentStep(g.state.tutorial),null);
 resumeTutorial(g.state);assert.equal(g.state.tutorial.active,true);
 setTutorialHints(g.state,false);assert.equal(g.state.tutorial.hints,false);
});
test('persistence round trip keeps tutorial state',()=>{
 const g=fresh();startTutorial(g.state);g.state.tutorial.step=3;setTutorialHints(g.state,false);
 const enc=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSave(enc);
 const g2=decodeGame(enc);assert.deepEqual(g2.state.tutorial,g.state.tutorial);
});
test('old saves without tutorial load; malformed tutorial is dropped not fatal',()=>{
 const g=fresh();const enc=JSON.parse(JSON.stringify(encodeGame(g)));
 delete enc.state.tutorial;assert.equal(decodeGame(enc).state.tutorial,undefined);
 enc.state.tutorial={version:1,step:'x'};const g3=decodeGame(JSON.parse(JSON.stringify(enc)));assert.equal(g3.state.tutorial,undefined);
 assert.equal(validTutorial({version:1,step:99,active:true,hints:true,startedAt:0,base:{}}),false);
 const ok={version:1,step:2,active:true,hints:true,startedAt:0,base:{shelter:0,storage:0,farm:0,food:0,wood:0}};
 assert.equal(validTutorial(ok),true,'older saves without stepSeason/cam stay valid');
 assert.equal(validTutorial({...ok,stepSeason:'Spring',cam:{x:1,z:2,yaw:0,dist:50}}),true);
 assert.equal(validTutorial({...ok,cam:{x:'a'}}),false);
});
test('strangers who come by during the tutorial are greeted, and no window opens or stops the clock',async()=>{
 const {tickEncounters}=await import('../src/game/encounters.ts');
 for(const learning of [true,false]){const g=fresh();g.started=true;g.awaitingStart=false;g.state.contacts=[];if(learning)startTutorial(g.state);
  const u=player(g)[0],team=g.state.tribes.find(t=>t.id!==0&&t.id!==3&&!g.isFoe(0,t.id)).id,s=g.spawnUnit('worker',u.x+2,u.z,team);g.visibleAt=()=>true;s.x=u.x+2;s.z=u.z;g.state.paused=false;
  tickEncounters(g);assert.ok(g.state.contacts.includes(team),'they have met');assert.equal(!!g.state.encounter,!learning);assert.equal(g.state.paused,!learning);}
});
