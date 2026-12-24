// L1: a daughter starts equal to its parent, drifts at most the cap, slower with a link, from seed/id/time only (design section 11).
import test from 'node:test';import assert from 'node:assert/strict';
import {emptyLanguagesState,sampleGenome,addDaughter,driftedGenome,driftSteps,differingSlots,teamGenome,DRIFT_SPAN,DRIFT_CAP,LANG_CAP,distance} from '../src/game/languages/index.ts';

const mk=()=>{const s=emptyLanguagesState();s.langs.push(sampleGenome(5,0,0,{x:0,z:0},'Parent'));s.nextId=1;s.byTeam['0']=0;return s;};
const dau=(s,at)=>{const id=addDaughter(s,0,at,'D');return s.langs.find(l=>l.id===id);};
test('a daughter starts equal to its parent and never exceeds the cap',()=>{
 const s=mk(),id=addDaughter(s,0,1000,'Daughters');const d=s.langs.find(l=>l.id===id);
 assert.deepEqual(d.feats,s.langs[0].feats);assert.equal(d.parent,0);assert.equal(d.splitAt,1000);
 assert.equal(distance(d,s.langs[0]),0);
 assert.equal(driftedGenome(d,5,1000).feats.join(),d.feats.join());
 for(const t of [0.5,1,2,3,4,5,10,100,1e6]){const g=driftedGenome(d,5,1000+t*DRIFT_SPAN);assert.ok(differingSlots(g,d)<=DRIFT_CAP);assert.equal(differingSlots(g,d),Math.min(DRIFT_CAP,Math.floor(t)));}
});
test('drift grows by whole flips and earlier flips never change',()=>{
 const s=mk(),d=dau(s,0);let prev=d.feats;
 for(let n=1;n<=4;n++){const g=driftedGenome(d,5,n*DRIFT_SPAN);for(let i=0;i<16;i++)if(prev[i]!==d.feats[i])assert.equal(g.feats[i],prev[i]);prev=g.feats;}
});
test('a link halves drift',()=>{
 assert.equal(driftSteps(4*DRIFT_SPAN,false),4);assert.equal(driftSteps(4*DRIFT_SPAN,true),2);assert.equal(driftSteps(1.9*DRIFT_SPAN,true),0);
 const s=mk(),d=dau(s,0);
 assert.ok(differingSlots(driftedGenome(d,5,3*DRIFT_SPAN,true),d)<differingSlots(driftedGenome(d,5,3*DRIFT_SPAN,false),d));
});
test('result depends only on seed, id and elapsed time',()=>{
 const s=mk(),d=dau(s,500);
 const a=driftedGenome(d,5,500+3*DRIFT_SPAN),b=driftedGenome(structuredClone(d),5,500+3*DRIFT_SPAN);assert.deepEqual(a,b);
 assert.notDeepEqual(driftedGenome(d,6,500+3*DRIFT_SPAN).feats,a.feats);
 const e=structuredClone(d);e.id=77;assert.notDeepEqual(driftedGenome(e,5,500+3*DRIFT_SPAN).feats,a.feats);
 const shifted={...d,splitAt:9000};assert.deepEqual(driftedGenome(shifted,5,9000+3*DRIFT_SPAN).feats,a.feats);
 s.byTeam['4']=d.id;assert.deepEqual(teamGenome(s,4,5,500+3*DRIFT_SPAN).feats,a.feats);
});
test('the language cap of 24 holds',()=>{
 const s=mk();let last;for(let i=0;i<40;i++)last=addDaughter(s,0,i,'D');
 assert.equal(s.langs.length,LANG_CAP);assert.equal(last,undefined);assert.equal(addDaughter(s,999,0,'x'),undefined);
});
