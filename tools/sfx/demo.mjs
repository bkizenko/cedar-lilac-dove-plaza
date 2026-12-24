/** A scripted fight through the game's own mixer, as data for demo.py. usage: node --import ./scripts/game-loader.mjs tools/sfx/demo.mjs > plan.json */
import {FightMixer} from '../../src/game/fightSounds.ts';import {emitterGain} from '../../src/scene/audioMix.ts';
let s=20261224;const r=()=>{s=s*16807%2147483647;return s/2147483647;},pick=a=>a[Math.floor(r()*a.length)],m=new FightMixer(r),out=[],ev=[];
const at=(t,e,d,x=0,z=0)=>ev.push({t,e,d,x,z});
at(.2,'fight:horn',{},-60,20);at(2.2,'fight:roar',{heavy:true},45,15);for(let t=2.6;t<6.5;t+=.5)at(t,'fight:run',{heavy:true},45-9*(t-2.4),12);at(4.4,'fight:roar',{},25,-10);
for(let i=0;i<7;i++)at(4+i*.23,'fight:bow',{},-12-r()*4,r()*8),at(4.7+i*.23,'fight:arrow',{target:pick(['flesh','shield','ground'])},12+r()*6,r()*8);
const weapon=()=>pick(['spear','club','axe','tool','sword','knife']),target=()=>pick(['flesh','flesh','hide','shield','wood']);
for(let t=6.4;t<30;t+=(t<10?.45:t<20?.09:.6)*(.4+1.2*r())){const x=r()*24-12,z=r()*16-8,d={weapon:weapon(),target:target()};at(t,'fight:swing',d,x,z);if(r()<.7)at(t+.12,r()<.2?'fight:block':'fight:hit',d,x,z);if(r()<.1)at(t+.3,'fight:hurt',{},x,z);if(r()<.06)at(t+.3,'fight:fall',{},x,z);if(r()<.12)at(t,'fight:cry',{team:r()<.5?0:3},x,z);}
for(let t=13;t<17;t+=.5)at(t,'fight:horse',{heavy:true},-30+(t-13)*14,6);
ev.sort((a,b)=>a.t-b.t);for(const e of ev)for(const v of m.plan(e.e,e.d,emitterGain(e.x,e.z,{ref:14,max:150,rolloff:1},24,0),e.t))out.push({...v,t:e.t+v.delay});
console.log(JSON.stringify(out));console.error(ev.length,'events,',out.length,'recordings started');
