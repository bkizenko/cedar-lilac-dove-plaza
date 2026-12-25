import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {WORLD_CLIPS,WORLD_FILE,WORLD_SECONDS} from '../src/game/worldClips.ts';
import {ProceduralAudio} from '../src/game/proceduralAudio.ts';import {probeWorld} from '../src/game/audioProbe.ts';
import {LEGACY_SFX,SFX_SPECS} from '../src/scene/audioMix.ts';
const root=new URL('../',import.meta.url).pathname,wait=()=>new Promise(r=>setTimeout(r,20));
class N{constructor(k){this.k=k;this.out=[];for(const p of['gain','frequency','detune','playbackRate','Q','pan'])this[p]={value:1,setTargetAtTime(v){this.value=v;},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};}connect(n){this.out.push(n);return n;}disconnect(){}start(...a){this.a=a;}stop(){}}
function rig(ok=true){const made=[],osc=[],ctx={currentTime:1,state:'running',sampleRate:8000,createGain:()=>new N('gain'),createOscillator:()=>{const n=new N('osc');osc.push(n);return n;},createBiquadFilter:()=>new N('f'),createStereoPanner:()=>new N('pan'),createBuffer:(c,l)=>({getChannelData:()=>new Float32Array(l)}),createBufferSource:()=>{const n=new N('src');made.push(n);return n;},decodeAudioData:async()=>({duration:70})};
 globalThis.document={hidden:false};globalThis.fetch=async()=>({ok,arrayBuffer:async()=>new ArrayBuffer(8)});const p=new ProceduralAudio();p.attach(ctx,new N('dest'),1);return{p,ctx,made,osc};}
test('the recordings of work and water ship, small, inside their file, with a licence line',()=>{
 for(const e of['.ogg','.mp3']){const n=fs.statSync(root+'public'+WORLD_FILE+e).size;assert.ok(n>50000&&n<700000);}
 const all=Object.values(WORLD_CLIPS).flat().sort((a,b)=>a[0]-b[0]);for(let i=1;i<all.length;i++)assert.ok(all[i][0]>=all[i-1][0]+all[i-1][1]);assert.ok(all.at(-1)[0]+all.at(-1)[1]<=WORLD_SECONDS);assert.ok(WORLD_SECONDS*24000*4<7e6);
 const l=fs.readFileSync(root+'THIRD_PARTY_ASSETS.md','utf8');for(const s of['world.ogg','ocean drum','40 CC0 water','Pull Saw'])assert.ok(l.includes(s),s);
});
test('a pick is a recording: silent while the file loads, then real takes that change, never a made-up clink',async()=>{
 const {p,ctx,made,osc}=rig();p.playSfx('pick',3,3,10,0);assert.equal(made.length,0);assert.equal(p.budget.active,0);await wait();
 const takes=[];for(let i=0;i<8;i++){ctx.currentTime+=2;p.playSfx('pick',3,3,10,0);takes.push(made.at(-1).a[1]);for(const s of [...p.stopSounds])s();}
 for(let i=1;i<8;i++)assert.notEqual(takes[i],takes[i-1]);for(const t of takes)assert.ok(WORLD_CLIPS.pick.some(c=>c[0]===t));assert.equal(osc.length,0);
 ctx.currentTime=900;p.restReels(900);assert.equal(p.worldReel.buffer,null);p.dispose();
});
test('without the file, old work sounds remain and water stays silent',async()=>{
 const {p,ctx,made,osc}=rig(false);p.playSfx('splash');await wait();ctx.currentTime=9;const n=made.length+osc.length;p.playSfx('wave',3,3,10,0);assert.equal(made.length+osc.length,n);p.playSfx('splash');assert.ok(made.length+osc.length>n);p.dispose();
});
test('names for the sea lane reach a sound',()=>{for(const k of['oar','hull','sail','splash','ram'])assert.ok(SFX_SPECS[LEGACY_SFX['sea:'+k]]);});
test('oars only on a boat that moves, a sail on a rigged one, surf only at the sea, nothing from an unseen boat',()=>{
 const boats=[{id:1,team:0,hp:9,x:0,z:0},{id:2,team:0,hp:9,x:9,z:0,sailRig:{}},{id:3,team:2,hp:9,x:5,z:5}],g={state:{units:[],buildings:[],wildlife:[],livestock:[],boats,tribes:[{age:0}],weather:'clear',seed:1},world:{size:400,biomes:[]},dayPhase:()=>.5,seasonMix:()=>({name:'Spring'}),height:()=>5,waterAt:()=>0,visibleAt:()=>false};
 const kinds=(cam={x:0,z:0,yaw:0,dist:20})=>probeWorld(g,cam,1,false,'peace',false).emitters.map(e=>e.kind+':'+e.x);
 kinds();assert.ok(!kinds().some(k=>/oar|sail|wave/.test(k)));boats[0].x=2;boats[1].x=12;boats[2].x=8;const k=kinds();assert.ok(k.includes('oar:2'));assert.ok(k.includes('sail:12'));assert.ok(!k.some(q=>q.endsWith(':8')));
 g.height=(x)=>x>190?-3:5;assert.ok(kinds({x:180,z:0,yaw:0,dist:20}).some(q=>q.startsWith('wave')));g.height=(x)=>x>20?-3:5;assert.ok(!kinds({x:10,z:0,yaw:0,dist:20}).some(q=>q.startsWith('wave')),'a pond inland has no surf');
});
