import test from 'node:test';
import assert from 'node:assert/strict';
import {beginFight,buildField,plainField,rosterOf} from '../src/game/battleField.ts';
import {keeps,placeOf} from '../src/game/heldRanks.ts';
import {formUp} from '../src/game/formUp.ts';
import {formationOf} from '../src/game/combatDoctrine.ts';

const field=(n=21,bows=8,enemy='still')=>{const s=plainField();s.enemy=enemy;for(const a of s.armies)a.groups=[{type:'spearman',count:n},{type:'archer',count:bows}];const g=buildField(s);g.banner=()=>{};return{g,s,r:rosterOf(g)};};
const pick=(g,l)=>{g.clearSelect();for(const u of l)g.selectEntity(u,true);};
const run=(g,s,each=()=>{})=>{for(let i=0;i<s*10;i++){g.step(.1);each(i);}};
const off=(g,l)=>{let n=0,q=0;for(const u of l){const p=u.hp>0&&placeOf(g,u);if(p){n++;q+=Math.hypot(p.x-u.x,p.z-u.z);}}return{n,mean:n?q/n:99};};
const mid=l=>({x:l.reduce((n,u)=>n+u.x,0)/l.length,z:l.reduce((n,u)=>n+u.z,0)/l.length});

test('every shape falls in, marches, turns and comes to rest in its own places',()=>{
 for(const kind of ['wedge','line','shieldWall']){
  const {g,r}=field(),l=r.mine;pick(g,l);assert.ok(formUp(g,l,kind));run(g,8);assert.ok(off(g,l).mean<1.3,`${kind} stands ${off(g,l).mean.toFixed(1)} m off`);
  const c=mid(l);g.issueMove(c.x+26,c.z+6);run(g,7);let worst=0;run(g,3,()=>worst=Math.max(worst,off(g,l).mean));assert.equal(off(g,l).n,l.length,kind+': all in the ranks');assert.ok(worst<1.6,`${kind} on the way ${worst.toFixed(1)} m off`);
  const d=mid(l);g.issueMove(d.x-24,d.z-14);run(g,18);assert.ok(off(g,l).mean<1,`${kind} after a turn ${off(g,l).mean.toFixed(1)} m off`);
 }
});
test('the man behind steps into the place of the fallen, and the rank closes',()=>{
 const {g,r}=field(24,0),l=r.mine;pick(g,l);formUp(g,l,'line');run(g,6);const gr=formationOf(g,l[0]),fx=Math.sin(gr.facing),fz=Math.cos(gr.facing),depth=u=>{const p=placeOf(g,u);return p.x*fx+p.z*fz;};
 const top=Math.max(...l.map(depth)),front=l.filter(u=>depth(u)>top-.5);assert.equal(front.length,12);for(const u of front.slice(3,6))u.hp=0;run(g,5);
 const live=l.filter(u=>u.hp>0);assert.equal(live.length,21);assert.ok(off(g,live).mean<.8);const now=Math.max(...live.map(depth));assert.ok(live.filter(u=>depth(u)>now-.5).length>=11,'the front is whole again');
});
test('a wedge keeps its shape in the fight, for both peoples; the practised keep it better than the raw',()=>{
 const {g,s,r}=field(21,0,'attack');beginFight(g,s);pick(g,r.mine);formUp(g,r.mine,'wedge');g.issueAssault();run(g,14);let sum=0,n=0;run(g,5,()=>{const o=off(g,r.mine.filter(u=>u.hp>0&&!u.rout));if(o.n){sum+=o.mean;n++;}});assert.ok(n>30&&sum/n<4,`${(sum/n).toFixed(1)} m off in the fight`);
 assert.ok(keeps({discipline:.9,combatXP:150})>keeps({discipline:0,combatXP:0})+.4);
});
test('a host of one company comes on as one line; nobody is sent off round the side',()=>{
 const {g,s,r}=field(34,14,'attack');beginFight(g,s);const l=r.theirs.filter(u=>u.type==='spearman');let seen=0;run(g,8,()=>{if(l.some(u=>u.rout||u.order==='attack'))return;seen++;const z=l.map(u=>u.z);assert.ok(Math.max(...z)-Math.min(...z)<4,'one line, '+(Math.max(...z)-Math.min(...z)).toFixed(1)+' m deep');});assert.ok(seen>50,'the whole approach was watched');
 assert.ok(off(g,r.theirs.filter(u=>!u.rout)).n>=44);
});
