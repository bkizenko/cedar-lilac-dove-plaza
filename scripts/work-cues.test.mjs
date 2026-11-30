import test from 'node:test';import assert from 'node:assert/strict';
import {workCueSources,capCueSources,cueOfType,WORK_CUE_CAPS,clipForWorkAnim} from '../src/game/workCues.ts';
const B=(id,type,x=0,z=0)=>({id,type,x,y:0,z,w:5,d:5,hp:10});
const mk=({buildings,units,projects,done=true})=>({state:{buildings,units,production:{projects}},finished:()=>done});
const U=id=>({id,hp:5});
const P=(actorId,workplace,phase='working',blockedReason)=>({actorId,workplace,phase,blockedReason});
test('worked kiln/forge emit cues; idle or blocked ones do not',()=>{
 const g=mk({buildings:[B(1,'kiln'),B(2,'forge'),B(3,'tailor'),B(4,'forge')],units:[U(1),U(2),U(3),U(4)],projects:[P(1,1),P(2,2),P(3,3,'curing'),P(4,4,'working','no fuel')]});
 const s=workCueSources(g);assert.deepEqual(s.map(x=>[x.id,x.cue]),[[1,'smoke'],[2,'glow']]);
});
test('no cue for none-cue types, hearth/oven (drawn elsewhere), unfinished or unseen buildings; one per building',()=>{
 const base={buildings:[B(1,'tanner'),B(2,'hearth'),B(3,'oven'),B(4,'smokehouse')],units:[U(1),U(2),U(3),U(4),U(5)],projects:[P(1,1),P(2,2),P(3,3),P(4,4),P(5,4)]};
 assert.deepEqual(workCueSources(mk(base)).map(x=>x.id),[4]);
 assert.equal(workCueSources(mk({...base,done:false})).length,0);
 assert.equal(workCueSources(mk(base),()=>false).length,0);
 assert.equal(cueOfType('potter'),'glow');assert.equal(cueOfType('nope'),'none');
});
test('tier caps: low very few, high more; nearest kept',()=>{
 assert.ok(WORK_CUE_CAPS.low.sources<=2&&WORK_CUE_CAPS.high.sources>WORK_CUE_CAPS.med.sources&&WORK_CUE_CAPS.med.sources>WORK_CUE_CAPS.low.sources);
 const l=Array.from({length:30},(_,i)=>({...B(i,'kiln',i*10,0),cue:'smoke'}));
 assert.deepEqual(capCueSources(l,'low',0,0).map(x=>x.id),[0,1]);assert.equal(capCueSources(l,'high',0,0).length,WORK_CUE_CAPS.high.sources);
});
test('anim to clip fallback',()=>{assert.equal(clipForWorkAnim('weave'),'weave');assert.equal(clipForWorkAnim('hammer'),undefined);assert.equal(clipForWorkAnim(undefined),undefined)});
