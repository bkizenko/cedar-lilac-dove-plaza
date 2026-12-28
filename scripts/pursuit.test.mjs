import test from 'node:test';import assert from 'node:assert/strict';
import {town} from './helpers/future.mjs';import {chasing,PURSUIT} from '../src/game/pursuit.ts';
const run=(g,s)=>{for(let t=0;t<s;t+=.05){g.state.paused=false;g.step(.05);}};
const flight=(n,men)=>{const f=town(0,1,24),{g,hall}=f;g.started=true;g.banner=()=>{};g.state.raidWar=1;const party=[];for(let i=0;i<men;i++){const u=g.spawnUnit('spearman',hall.x+8+i%6,hall.z+10+Math.floor(i/6)*1.5,0);u.order='idle';party.push(u);}
 const foes=[];for(let i=0;i<n;i++){const e=g.spawnUnit('spearman',hall.x+22+i,hall.z+20,3);e.seaRaid={x:hall.x+160,z:hall.z+90,phase:'retreat'};e.order='hold';foes.push(e);}return{...f,party,foes};};
test('called-up villagers run after beaten raiders, a few more than flee and not the whole village',()=>{
 const {g,party}=flight(2,14);for(const u of party){u.type='worker';u.militia=true;}run(g,3);const n=chasing(g,0),want=Math.ceil(2*PURSUIT.share)+PURSUIT.more;assert.ok(n>=2&&n<=want,`${n} chase, at most ${want}`);
});
test('soldiers all go after beaten raiders and catch them',()=>{
 const {g,party,foes}=flight(2,14);run(g,3);const n=chasing(g,0);assert.ok(n>=8,`${n} chase`);
 const start=foes.map(e=>e.hp);run(g,60);assert.ok(foes.some((e,i)=>e.hp<=0||e.prisoner||e.hp<start[i]),'reached them');assert.ok(party.filter(u=>u.hp>0).length>10);
});
test('nobody is sent after an empty field, and the chase ends with the last of them',()=>{
 const {g,foes}=flight(1,8);run(g,3);assert.ok(chasing(g,0)>=1);for(const e of foes)e.hp=0;run(g,3);assert.equal(chasing(g,0),0);
});
