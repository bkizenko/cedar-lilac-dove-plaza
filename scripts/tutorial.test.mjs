import test from 'node:test';import assert from 'node:assert/strict';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {Game} from '../src/game/sim.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {LESSONS,TUTORIAL_CHECKS,advanceTutorial,cameraChange,currentLesson,nextTutorialStep,resumeTutorial,skipTutorial,startTutorial,validTutorial} from '../src/game/tutorial.ts';
import {villageGuide,fieldGuide,fieldDone,FIELD_LESSONS} from '../src/ui/tutorial/guide.ts';
import {VillageLessons,LessonChip} from '../src/ui/tutorial/Lessons.tsx';

const fresh=()=>{const g=new Game();g.reset(1234,20);g.enterIsland();for(const u of g.state.units)u.selected=false;return g;};
const now=g=>currentLesson(g.state.tutorial),people=g=>g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker');
const add=(g,type,build=1)=>g.state.buildings.push({kind:'building',id:g.state.nextId++,type,team:0,x:0,y:0,z:0,w:4,d:4,build,hp:50,maxHp:50,selected:false,queue:[],rally:null,cd:0,reclaimed:false});

test('without lessons nothing happens',()=>{const g=fresh();assert.equal(g.state.tutorial,undefined);assert.equal(advanceTutorial(g.state),false);assert.equal(now(g),null);});
test('each lesson ends when the thing is done, in order, and never before',()=>{
 const g=fresh(),s=g.state;delete s.stoneCampVersion;for(const u of people(g))u.job=null;startTutorial(s);
 const cam={x:0,z:0,yaw:1,dist:58},home={x:0,z:0},go=(c={},more={})=>advanceTutorial(s,{season:'Spring',camera:{...cam,...c},home,...more});
 go();assert.equal(now(g),'look');go({x:4});assert.equal(now(g),'look','a nudge is not a walk');go({x:30});assert.equal(now(g),'closer');
 go({x:30,dist:70});assert.equal(now(g),'closer','farther is not closer');go({x:30,dist:44});assert.equal(now(g),'home');
 go({x:12,dist:44});assert.equal(now(g),'home');go({x:1,dist:44});assert.equal(now(g),'pick');
 people(g)[0].selected=true;go();assert.equal(now(g),'food');people(g)[0].job='food';go();assert.equal(now(g),'wood');people(g)[1].job='wood';go();assert.equal(now(g),'roof');
 add(g,'hut',.5);go();assert.equal(now(g),'roof','half a hut is no roof');s.buildings.at(-1).build=1;go();assert.equal(now(g),'store','no stone-age camp: the fire is there');
 add(g,'warehouse');go();assert.equal(now(g),'alone');s.autoWorkEnabled=true;go();assert.equal(now(g),'faster');s.speed=4;go();assert.equal(now(g),'winter');
 go({},{stored:.6});assert.equal(now(g),'winter');go({},{stored:1});assert.equal(now(g),'horn');go({},{pressed:'Build'});assert.equal(now(g),'horn');go({},{pressed:'Defense horn'});assert.equal(now(g),'end');
 go();assert.equal(now(g),'end','the last word waits for him');nextTutorialStep(s);assert.equal(s.tutorial.active,false);assert.equal(s.tutorial.step,LESSONS.length);
});
test('whoever has done a thing already is not taught it',()=>{
 const g=fresh();delete g.state.stoneCampVersion;add(g,'hut');add(g,'warehouse');g.state.autoWorkEnabled=true;const t=startTutorial(g.state);t.step=LESSONS.indexOf('food');
 advanceTutorial(g.state,{season:'Spring'});assert.equal(now(g),'faster');
});
test('it can be left and taken up again where it was',()=>{
 const g=fresh(),t=startTutorial(g.state);t.step=4;skipTutorial(g.state);assert.equal(now(g),null);resumeTutorial(g.state);assert.equal(now(g),LESSONS[4]);
 g.state.tutorial.step=LESSONS.length;g.state.tutorial.active=false;resumeTutorial(g.state);assert.equal(g.state.tutorial.step,0,'finished: from the beginning');
});
test('every sentence is short and plain, and points at one thing or offers one button',()=>{
 const states=[{picked:0},{picked:1},{picked:1,pickedBusy:true},{picked:0,tray:true,enough:true},{picked:0,tray:true,enough:false},{picked:0,placing:'hut'},{picked:0,placing:'hut',site:true},{picked:0,site:true},{picked:0,screen:true}];
 for(const f of states)for(const say of [...LESSONS.map(id=>villageGuide(id,f)),...FIELD_LESSONS.map(id=>fieldGuide(id,f))]){
  assert.ok(say.say.split(' ').length<=14,say.say);assert.ok(say.at||say.pad||say.go||/Wait/.test(say.say),say.say);assert.doesNotMatch(say.say,/shift|ctrl|alt|drag|panel|toggle|interface/i,say.say);}
});
test('building is told step by step, and a mistake is put right',()=>{
 const at=f=>villageGuide('roof',{picked:0,...f});
 assert.match(at({}).at.css,/Build/);assert.match(at({tray:true}).at.css,/Hut/);assert.deepEqual(at({placing:'hut'}).at,{world:'ground'});assert.deepEqual(at({site:true}).at,{world:'site'});
 assert.match(at({placing:'hut',site:true}).at.css,/Cancel placing/);assert.match(at({screen:true}).say,/Close/);assert.match(at({tray:true,enough:false}).say,/wood/);
});
test('the battle lessons end by doing',()=>{
 const f={picked:0,moved:0};assert.equal(fieldDone('look',f),false);assert.equal(fieldDone('look',{...f,moved:12}),true);assert.equal(fieldDone('pick',{...f,picked:3}),true);assert.equal(fieldDone('send',{...f,picked:3}),false);
 assert.equal(fieldDone('send',{...f,marching:true}),true);assert.equal(fieldDone('shape',{...f,pressed:'Shield wall'}),true);assert.equal(fieldDone('attack',{...f,fighting:true}),true);assert.equal(fieldDone('end',f),false);
});
test('the card shows one sentence; the way back is in the main bar',()=>{
 const g=fresh(),engine={game:g,view:{look:{x:0,z:0},yaw:1,dist:58},pushHud(){}};globalThis.document??={querySelector:()=>null,querySelectorAll:()=>[]};
 const card=()=>renderToStaticMarkup(React.createElement(VillageLessons,{engine,season:'Spring'})),chip=()=>renderToStaticMarkup(React.createElement(LessonChip,{engine}));
 assert.equal(card(),'');assert.equal(chip(),'');startTutorial(g.state);const html=card();assert.match(html,/Press an arrow/);assert.equal(html.split('<p>').length,2);assert.match(html,/aria-label="Left"/);assert.match(html,/>Stop</);assert.equal(chip(),'');
 skipTutorial(g.state);assert.equal(card(),'');assert.match(chip(),/Go on with the lessons/);
});
test('saves keep the place; the lessons of older saves are dropped, never the save',()=>{
 const g=fresh();startTutorial(g.state).step=3;const enc=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSave(enc);assert.deepEqual(decodeGame(enc).state.tutorial,g.state.tutorial);
 g.state.tutorial={version:1,step:3,active:true,hints:true,startedAt:0,base:{shelter:0,storage:0,farm:0,food:0,wood:0}};const old=JSON.parse(JSON.stringify(encodeGame(g)));assert.equal(decodeGame(old).state.tutorial,undefined);
 assert.equal(validTutorial({version:2,step:LESSONS.length+1,active:true,startedAt:0}),false);assert.equal(Object.keys(TUTORIAL_CHECKS).length,LESSONS.length);
 const c=cameraChange({x:0,z:0,yaw:.1,dist:50},{x:3,z:4,yaw:Math.PI*2-.1,dist:40});assert.equal(c.moved,5);assert.ok(Math.abs(c.turned-.2)<1e-9);assert.equal(c.zoomed,10);
});
