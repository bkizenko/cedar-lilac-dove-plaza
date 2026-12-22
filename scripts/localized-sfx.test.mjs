import test from 'node:test';
import assert from 'node:assert/strict';
import {ProceduralAudio} from '../src/game/proceduralAudio.ts';
import {probeWorld} from '../src/game/audioProbe.ts';
import {VoiceBudget} from '../src/scene/audioMix.ts';

function rig(){
 const nodes=[],starts=[];
 function node(kind){
  const p={value:1,setTargetAtTime(v){this.value=v;},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
  const n={kind,gain:{...p},frequency:{...p},detune:{...p},playbackRate:{...p},Q:{...p},pan:{...p},connect(to){this.out=to;},disconnect(){this.disconnected=true;},start(){starts.push(this);},stop(){this.stopped=true;}};
  nodes.push(n);return n;
 }
 const ctx={currentTime:1,state:'running',sampleRate:8000,createGain:()=>node('gain'),createOscillator:()=>node('osc'),createBufferSource:()=>node('sample'),createBiquadFilter:()=>node('filter'),createStereoPanner:()=>node('pan'),createBuffer:(c,l)=>({getChannelData:()=>new Float32Array(l)})};
 const proc=new ProceduralAudio();proc.attach(ctx,node('dest'));proc.axeBuffers=[{duration:.7,id:1},{duration:.8,id:2},{duration:.9,id:3}];return {proc,ctx,nodes,starts};
}
test('recorded axe strikes use a cached sample, pan, attenuate and stop at the audible radius',()=>{
 const {proc,ctx,nodes,starts}=rig();
 try {
  proc.playSfx('axe');proc.playSfx('axe',100,0,8,0);proc.playSfx('hammer',2,0,8,0);
  assert.equal(starts.length,0,'no global axe, distant strike or hammer');
  proc.playSfx('axe',8,0,10,0);assert.equal(starts.length,1);
  assert.equal(starts[0].kind,'sample');assert.equal(starts[0].buffer.id,1);
  assert.ok(starts[0].out.out.pan.value>0);const near=starts[0].out.gain.value;
  starts[0].onended();assert.equal(proc.budget.active,0);
  assert.ok(starts[0].disconnected);
  ctx.currentTime+=1;proc.playSfx('axe',-25,0,50,0);
  assert.equal(starts[1].buffer.id,2);assert.ok(starts[1].out.gain.value<near);
  assert.ok(starts[1].out.out.pan.value<0);
  starts[1].onended();ctx.currentTime+=1;proc.playSfx('axe',1,0,8,0);
  assert.equal(starts[2].buffer.id,3);
  proc.setSettings({...proc.settings,sfxOff:true});ctx.currentTime+=2;proc.playSfx('axe',1,0);
  assert.equal(starts.length,3);assert.ok(nodes.some(n=>n.kind==='pan'));
 }finally{proc.dispose();}
 assert.equal(proc.budget.active,0);assert.ok(starts.every(n=>n.disconnected));
});

test('a louder urgent sound evicts and stops the quiet sample rather than leaving a leaked voice',()=>{
 const {proc,ctx,starts}=rig();try{
  proc.budget=new VoiceBudget(1);
  proc.playSfx('axe',6,0,10,0);const old=starts[0];assert.equal(proc.budget.active,1);
  ctx.currentTime+=.1;proc.playSfx('horn');
  assert.ok(old.stopped&&old.disconnected);assert.equal(proc.budget.active,1);
 }finally{proc.dispose();}
 assert.equal(proc.budget.active,0);
});

test('the nearest visible sources are selected even with many residents; hidden rivals do not leak audio',()=>{
 const units=Array.from({length:8},(_,i)=>({team:0,x:24-i*3,z:0,vx:1,vz:0,hp:100,order:'move',job:null}));
 units.push({team:1,x:1,z:0,vx:1,vz:0,hp:100,order:'move',job:null});
 const g={world:{size:1000},state:{tribes:[{}],units,buildings:[],wildlife:[{species:'sheep',x:3,z:4,hp:10},{species:'sheep',x:1,z:0,hp:10}]},dayPhase:()=>.5,seasonMix:()=>({name:'Spring'}),height:()=>5,waterAt:()=>0,visibleAt:x=>x>1};
 const result=probeWorld(g,{x:0,z:0,yaw:0,dist:10},1,false,'peace',false);
 assert.deepEqual(result.emitters.filter(e=>e.kind==='step_grass').map(e=>e.x).sort((a,b)=>a-b),[3,6,9,12,15,18]);
 assert.deepEqual(result.emitters.filter(e=>e.kind==='sheep'),[{kind:'sheep',x:3,z:4}]);
 assert.equal(result.env.livestock,0,'no duplicate synthesized herd ambience');
});
