import test from 'node:test';
import assert from 'node:assert/strict';
import {GameAudio} from '../src/game/audio.ts';
import {probeWorld} from '../src/game/audioProbe.ts';
import {MomentGate,momentRecipe} from '../src/game/momentAudio.ts';

test('the find and milestone share a call, with richer resonance later and a distinct alarm',()=>{
 const early=momentRecipe('discovery',0),late=momentRecipe('discovery',4),grand=momentRecipe('major',4);
 assert.deepEqual(early.filter(n=>n.wave==='sine'&&n.f0<1000).map(n=>n.f0),[440,587.33,659.26]);
 assert.ok(late.length>early.length);
 assert.ok(grand.some(n=>n.f0===880));
 assert.deepEqual(momentRecipe('urgent',0).filter(n=>n.f0===196).map(n=>n.at),[0,.23]);
 for(const k of ['ordinary','discovery','urgent','major']){
  const notes=momentRecipe(k,4);
  assert.ok(notes.length<=17);
  for(const n of notes)assert.ok(n.atk>0&&n.gain>0&&n.gain<=.35&&(n.at??0)+n.atk+n.dur<2);
 }
});
test('a storm of notices cannot bury an alarm or replay every frame',()=>{
 const gate=new MomentGate();
 assert.ok(gate.admit('discovery',0));
 assert.ok(!gate.admit('ordinary',.1));
 assert.ok(gate.admit('urgent',.2));
 assert.ok(!gate.admit('major',.3));
 assert.ok(!gate.admit('urgent',2));
 assert.ok(!gate.admit('discovery',3));
 assert.ok(gate.admit('discovery',4));
});
test('the live cue enters the effects bus, ducks, and honors lock, pause, mute and zero volume',()=>{
 const a=new GameAudio(),p=a.proc,seen=[];
 assert.equal(a.playMoment('urgent'),false);
 a.unlocked=true;
 p.active=true;p.ctx={currentTime:5,state:'running'};p.buses={sfx:{}};
 p.play=(r,d,t)=>{seen.push({d,t});return t+1;};
 assert.ok(a.playMoment('major',3));
 assert.equal(seen[0].d,p.buses.sfx);
 assert.equal(seen[0].t,5.012);
 assert.ok(p.duckImpulse>0);
 p.ctx.currentTime=15;
 for(const settings of [{muted:true},{sfxOff:true},{master:0},{sfx:0}]){
  p.settings={...a.settings,...settings};assert.equal(a.playMoment('urgent'),false);
 }
 p.settings={...a.settings,musicPaused:true};p.ctx.state='suspended';
 assert.equal(a.playMoment('urgent'),false);
 p.ctx.state='running';assert.ok(a.playMoment('urgent'));
 assert.equal(seen.length,2);
});
test('only a real player trade enters world probe while the seasonal score receives precise context',()=>{
 const u={team:1,order:'trade',hp:1,x:190,z:0};
 const g={world:{size:1000},state:{tribes:[{}],units:[u],buildings:[],wildlife:[]},dayPhase:()=>.5,seasonMix:()=>({name:'Spring'}),height:()=>5,waterAt:()=>0};
 const probe=()=>probeWorld(g,{x:0,z:0,yaw:0,dist:10},1,false,'peace',false);
 assert.equal(probe().score.tradeActive,false);
 u.team=0;assert.equal(probe().score.tradeActive,true);
 const audio=new GameAudio(),stages=[];
 audio.score={calm:true,update:s=>stages.push(s),setSfxDuck(){}};
 const tick=(dt,mood='peace',season='Spring')=>{audio.updateWorld(dt,probe());audio.setMood(mood,0,2,dt,false,season);};
 tick(4);tick(1);tick(1,'peace','Winter');tick(1,'raid');
 u.order='idle';tick(16);
 assert.deepEqual(stages.map(s=>[s.mood,s.season]),[['peace','Spring'],['peace','Spring'],['peace','Winter'],['raid','Spring'],['peace','Spring']]);
});
