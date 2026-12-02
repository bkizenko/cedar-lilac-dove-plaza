// FP1: walk-mode interaction rules: meet a peaceful stranger from first person, quest line by bearing. Headless, no browser.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {beginMeeting,meetableIssue,meetingSpeaker,questHudLine} from '../src/game/firstPersonInteract.ts';
import {ensureQuestsState} from '../src/game/quests/index.ts';
import {CONTACT_RULES} from '../src/game/encounters.ts';

const fresh=(req)=>{const g=new Game();g.reset(4242,10,req);g.enterIsland();return g;};
const own=g=>g.state.units.find(u=>u.team===0&&u.hp>0);
function stranger(g,team,at){const u=g.spawnUnit('worker',at.x,at.z,team);g.exploredAt=()=>true;g.visibleAt=()=>true;return u;}

test('meeting: refused when the stranger is hostile, ours, a prisoner, unseen, or no villager is in talk range',()=>{
 const g=fresh(),p=own(g),t=g.state.tribes.find(x=>x.id>=1&&x.id!==3)?.id??1;
 const s=stranger(g,t,{x:p.x+60,z:p.z});
 g.isFoe=()=>false;
 assert.match(beginMeeting(g,s.id).reason,/Walk closer/);assert.equal(g.state.encounter,undefined);
 assert.equal(meetableIssue(g,p),'That is one of your own people');
 g.isFoe=()=>true;assert.match(meetableIssue(g,s),/Hostile/);g.isFoe=()=>false;
 s.prisoner={captorTeam:0,originTeam:t};assert.match(meetableIssue(g,s),/prisoner/);delete s.prisoner;
 g.visibleAt=()=>false;assert.equal(meetableIssue(g,s),'Out of sight');g.visibleAt=()=>true;
 assert.equal(meetableIssue(g,undefined),'Nobody there');
});

test('meeting: a peaceful stranger in talk range opens the same encounter a first contact does, pauses, and is not offered twice',()=>{
 const g=fresh(),p=own(g),t=g.state.tribes.find(x=>x.id>=1&&x.id!==3)?.id??1;g.isFoe=()=>false;
 const s=stranger(g,t,{x:p.x+CONTACT_RULES.talkMeters-2,z:p.z});g.state.paused=false;
 assert.ok(meetingSpeaker(g,s,{x:p.x,z:p.z}));
 const r=beginMeeting(g,s.id,{x:p.x,z:p.z});assert.equal(r.ok,true);
 assert.deepEqual({team:g.state.encounter.team,stranger:g.state.encounter.stranger,resume:g.state.encounter.resume},{team:t,stranger:s.id,resume:true});
 assert.equal(g.state.paused,true);assert.ok(g.state.contacts.includes(t));
 assert.equal(beginMeeting(g,s.id).reason,'A meeting is already open');
});

test('quest line: nothing without quest state; names the nearest open quest by bearing from the eye',()=>{
 const g=fresh();assert.equal(questHudLine(g,{x:0,z:0,yaw:0}),'');
 const st=ensureQuestsState(g.state);assert.equal(questHudLine(g,{x:0,z:0,yaw:0}),'');
 const h=g.campOf(0);
 st.open.push({id:1,kind:'putDownCamp',status:'open',title:'Break the raider camp',text:'x',offeredAt:0,x:h.x,z:h.z-120,target:999,team:3,glory:'battleWon',gloryMult:1});
 const line=questHudLine(g,{x:h.x,z:h.z,yaw:0});
 assert.match(line,/^Quest: Break the raider camp · 120 m ahead$/);
 st.open.push({...st.open[0],id:2,title:'Second',z:h.z+400,target:998});
 assert.match(questHudLine(g,{x:h.x,z:h.z,yaw:0}),/\(\+1 more\)$/);
});
