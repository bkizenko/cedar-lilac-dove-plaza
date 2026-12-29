import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {FIGHT_EVENTS,FightMixer,FIGHT_MIX,FIGHT_CAP,fightParts,fightEvent} from '../src/game/fightSounds.ts';
import {FIGHT_CLIPS,FIGHT_LEVEL,FIGHT_FILE,FIGHT_SECONDS} from '../src/game/fightClips.ts';
import {ProceduralAudio} from '../src/game/proceduralAudio.ts';
const root=new URL('../',import.meta.url).pathname;
const rng=s=>()=>{s=s*16807%2147483647;return s/2147483647;};
const near={gain:1,pan:0,dist:5};
test('the recordings are in the build, small, and every clip lies inside the file without overlap',()=>{
 for(const e of['.ogg','.mp3']){const n=fs.statSync(root+'public'+FIGHT_FILE+e).size;assert.ok(n>100000&&n<900000,e+n);}
 const all=Object.values(FIGHT_CLIPS).flat().sort((a,b)=>a[0]-b[0]);
 for(let i=0;i<all.length;i++){assert.ok(all[i][0]+all[i][1]<=FIGHT_SECONDS);if(i)assert.ok(all[i][0]>=all[i-1][0]+all[i-1][1]);}
 assert.ok(FIGHT_SECONDS*24000*4<8e6,'under 8 MB while a fight is near');
 assert.match(fs.readFileSync(root+'THIRD_PARTY_ASSETS.md','utf8'),/fight\.ogg/);
});
test('every event has a sound, whatever the rules leave out; old names still work',()=>{
 for(const e of FIGHT_EVENTS){if(e!=='fight:cry'&&e!=='fight:hurt')assert.ok(fightParts(e).length>0,e);assert.ok(!fightParts(e).some(p=>['cry','roar','hurt','scrap'].includes(p.clip)),'no monster voices: '+e);for(const weapon of['club','axe','spear','sword','knife','tool','sling','arrow','fist','gun','zzz'])for(const target of['flesh','hide','wood','bone','metal','stone','shield','zzz'])for(const p of fightParts(e,{weapon,target}))assert.ok(FIGHT_CLIPS[p.clip]);}
 assert.equal(fightEvent('hit'),'fight:hit');assert.equal(fightEvent('death'),'fight:fall');assert.equal(fightEvent('click'),null);assert.equal(fightEvent('toString'),null);
});
test('weapon and target change what is heard',()=>{
 const c=(weapon,target)=>fightParts('fight:hit',{weapon,target}).map(p=>p.clip).join();
 assert.equal(c('spear','flesh'),'cut');assert.equal(c('club','flesh'),'flesh');assert.equal(c('axe','wood'),'wood');assert.match(c('sword','metal'),/metal/);assert.ok(new Set(['flesh','hide','wood','bone','metal','stone','shield'].map(t=>c('club',t))).size===7);
});
test('the same take is not heard twice running, and strength varies',()=>{
 const m=new FightMixer(rng(5)),seen=[];for(let i=0;i<60;i++)seen.push(m.plan('fight:hit',{weapon:'club'},near,i*2)[0]);
 for(let i=1;i<seen.length;i++)assert.notEqual(seen[i].take,seen[i-1].take);assert.ok(new Set(seen.map(v=>v.gain)).size>40);
});
test('a big battle stays under the ceiling, merges, and still lets the horn and the charge through',()=>{
 for(const rate of[10,40,160]){const r=rng(9+rate),m=new FightMixer(rng(3)),live=[];let started=0,worst=-99,scrap=0,most=0;
  for(let t=0;t<30;t+=1/rate){
   const x=r(),e=x<.45?'fight:swing':x<.85?'fight:hit':x<.9?'fight:hurt':x<.95?'fight:cry':'fight:fall';
   for(const v of m.plan(e,{weapon:'spear'},{gain:.3+.7*r(),pan:r()*2-1,dist:20},t)){started++;if(v.clip==='run')scrap++;live.push({a:t+v.delay,b:t+v.delay+v.length/v.rate,p:10**(FIGHT_LEVEL[v.clip]/10)*v.gain**2});}
   const on=live.filter(v=>v.a<=t&&v.b>t);most=Math.max(most,on.length);if(on.length)worst=Math.max(worst,10*Math.log10(on.reduce((s,v)=>s+v.p,0)));}
  assert.ok(worst<=FIGHT_MIX.ceiling+1.5,`${rate}/s reached ${worst}`);assert.ok(most<=FIGHT_MIX.voices+4);assert.ok(started/30<14,`${started/30} a second`);
  if(rate>=40)assert.ok(scrap>=10,'the crowd is heard as a scuffle');
  assert.ok(m.plan('fight:roar',{},near,30.1).some(v=>v.clip==='run'));}
});
test('few blows are never merged, and far ones are duller and quieter',()=>{
 const m=new FightMixer(rng(2));for(let i=0;i<10;i++)assert.ok(m.plan('fight:hit',{},near,i).every(v=>v.clip!=='scrap'));
 const a=new FightMixer(rng(2)).plan('fight:hit',{},near,1)[0],b=new FightMixer(rng(2)).plan('fight:hit',{},{gain:.2,pan:.5,dist:120},1)[0];assert.ok(b.cut<a.cut/2&&b.gain<a.gain&&b.delay>a.delay);
 for(const c of Object.values(FIGHT_CAP))assert.ok(c<=8);
});
test('the player loads the file once, plays from it in place, and drops it after a long peace',async()=>{
 class N{constructor(k){this.k=k;this.out=[];for(const p of['gain','frequency','detune','playbackRate','Q','pan'])this[p]={value:1,setTargetAtTime(v){this.value=v;},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};}connect(n){this.out.push(n);return n;}disconnect(){}start(...a){this.a=a;}stop(){}}
 const made=[],ctx={currentTime:1,state:'running',sampleRate:8000,createGain:()=>new N('gain'),createOscillator:()=>new N('osc'),createBiquadFilter:()=>new N('f'),createStereoPanner:()=>new N('pan'),createBuffer:(c,l)=>({getChannelData:()=>new Float32Array(l)}),createBufferSource:()=>{const n=new N('src');made.push(n);return n;},decodeAudioData:async()=>({duration:70})};
 const f=globalThis.fetch,doc=globalThis.document;let asked=0;globalThis.document={hidden:false};globalThis.fetch=async u=>{if(String(u).includes('fight'))asked++;return{ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};};
 try{const p=new ProceduralAudio();p.attach(ctx,new N('dest'),1);p.playFight('fight:roar',{},4,4,20,0);assert.equal(made.length,0);await new Promise(r=>setTimeout(r,20));
  assert.ok(made.length>=1,'the roar that asked for the file is still heard');assert.ok(p.playFight('fight:hit',{weapon:'club'},4,4,20,0)>=1);assert.equal(asked,1);
  const s=made.at(-1);assert.ok(FIGHT_CLIPS.flesh.some(c=>c[0]===s.a[1]&&c[1]===s.a[2]));assert.equal(p.playFight('fight:hit',{},9000,0,20,0),0);
  ctx.currentTime=400;p.restReels(400);assert.equal(p.fightReel.buffer,null);p.dispose();
 }finally{globalThis.fetch=f;globalThis.document=doc;}
});
