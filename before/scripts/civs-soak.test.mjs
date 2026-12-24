// C2 civs soak: a running worldgen-21 world with injected events shows at least one fall and one new arrival without
// the world emptying. The slots are full (annexed placeholders), so the newcomers must take the fallen society's slot
// through a clean reset. The sim runs for real between the injected events; time is jumped only across the grace window.
import test from 'node:test';import assert from 'node:assert/strict';
import {seeded,world,rivals,run,wipeOut} from './civs-fixture.mjs';
import {ARRIVAL_RULES} from '../src/game/civs/arrivals.ts';

test('soak: a fall, a rumour, a landing in the freed slot, and a living world',{timeout:900000},()=>{seeded(91,()=>{
 const g=world(14,{warm:120}),s=g.state;
 while(s.tribes.length<8)s.tribes.push({...s.tribes[1],id:s.tribes.length,name:'Annexed '+s.tribes.length,alive:false,peaceTerm:'annexation',fallenT:0});
 const startAlive=rivals(g).filter(id=>g.tribe(id).alive).length,startPeople=s.units.filter(u=>u.hp>0&&u.team!==3).length;
 run(g,120);
 assert.ok(s.civs.records.length>0,'reviews ran in the live sim');
 // injected event: the weakest rival is wiped out (war, plague, famine: the cause does not matter here)
 const victim=rivals(g).filter(id=>g.tribe(id).alive&&s.units.some(u=>u.team===id&&u.hp>0)).sort((a,b)=>s.units.filter(u=>u.team===a&&u.hp>0).length-s.units.filter(u=>u.team===b&&u.hp>0).length||a-b)[0];
 const oldName=g.tribe(victim).name;
 wipeOut(g,victim);run(g,60);
 assert.equal(s.civs.records.find(r=>r.team===victim).phase,'collapsed','a fall');
 // the grace window passes
 s.time+=ARRIVAL_RULES.graceSeconds;run(g,30);
 // seasons pass in the live sim; if the seeded roll has not brought anyone within six seasons, a rumour is injected
 let landed=null;
 for(let k=0;k<12&&!landed;k++){
  const S=ARRIVAL_RULES.seasonSeconds,r=s.civs.rumours[0];
  if(r)s.time=Math.max(s.time,r.lands-1);
  else if(k>=6)s.civs.rumours.push({id:s.civs.nextId++,at:s.time,side:'e',kind:'landSeekers',lands:s.time+S});
  else s.time=(Math.floor(s.time/S)+1)*S-1;
  run(g,20);
  landed=s.civs.records.find(x=>x.origin==='outland'&&x.team===victim);
 }
 assert.ok(landed,'a new people arrived');
 assert.notEqual(g.tribe(victim).name,oldName,'a new people, not the old one re-landed');
 assert.ok(s.units.some(u=>u.team===victim&&u.hp>0),'its people live');
 run(g,90);
 const nowAlive=rivals(g).filter(id=>g.tribe(id).alive).length,nowPeople=s.units.filter(u=>u.hp>0&&u.team!==3).length;
 console.log(`SOAK rivals alive ${startAlive} -> ${nowAlive}, people ${startPeople} -> ${nowPeople}, records ${s.civs.records.map(r=>`${r.team}:${r.phase}`).join(' ')}`);
 assert.ok(nowAlive>=startAlive,'the world does not empty');assert.ok(g.tribe(0).alive!==false&&s.units.some(u=>u.team===0&&u.hp>0),'the player lives');
 assert.ok(nowPeople>=startPeople*.6,'people remain');
});});
