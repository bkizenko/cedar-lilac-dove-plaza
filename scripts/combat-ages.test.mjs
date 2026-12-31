// What marks the fights of each age: a breath between two bouts, bowmen on horseback, elephants, a wall of shells before the infantry.
import test from 'node:test';import assert from 'node:assert/strict';
import {buildField,plainField,setEnemy,rosterOf,kindOfUnit} from '../src/game/battleField.ts';
import {lullNow} from '../src/game/lull.ts';import {arrowsOnHorse,runsWild} from '../src/game/mountedArms.ts';
const make=(age,mine,theirs,enemy='attack')=>{const army=o=>({skill:2,groups:Object.entries(o).map(([type,count])=>({type,count}))}),set={...plainField(),age,armies:[army(mine),army(theirs)],enemy},g=buildField(set);g.fieldPlace='field'+age;setEnemy(g,set);return{g,r:rosterOf(g)};};
const run=(g,s,each)=>{for(let i=0;i<s*20;i++){g.state.paused=false;g.step(.05);if(each?.()===false)break;}assert.deepEqual(g.simulationErrors,[]);};
const attack=(g,r)=>{for(const u of g.state.units)u.selected=r.mine.includes(u);const t=r.theirs[0];g.issueMove(t.x,t.z,true);};
test('two even shield lines draw off to breathe and go in again; riflemen never do',{timeout:200000},()=>{
 let lulls=0;for(let k=0;k<5&&!lulls;k++){const {g,r}=make(2,{spearman:28,swordsman:14},{spearman:28,swordsman:14});attack(g,r);let was=false,left=0;run(g,90,()=>{const l=lullNow(g);if(l&&!was){lulls++;left=g.state.units.length;}was=l;return true;});if(lulls)assert.ok(g.state.units.length<left,'the fight goes on');}assert.ok(lulls>=1,'no breath in five even fights');
 const b=make(7,{boltRifle:20},{boltRifle:20});attack(b.g,b.r);run(b.g,40,()=>!lullNow(b.g));assert.ok(!lullNow(b.g));});
test('horse archers shoot from the saddle, keep their distance and ride off from foot',{timeout:200000},()=>{
 const {g,r}=make(3,{horseArcher:10},{spearman:16});assert.equal(kindOfUnit(g,r.mine[0]),'horseArcher');attack(g,r);let near=0,n=0;const hp=r.theirs.reduce((s,u)=>s+u.hp,0);run(g,30,()=>{for(const u of r.mine){if(u.hp<=0)continue;const d=Math.min(...r.theirs.filter(o=>o.hp>0).map(o=>Math.hypot(o.x-u.x,o.z-u.z)));if(d<25){n++;if(d<4)near++;}}return true;});
 assert.ok(r.mine.some(u=>arrowsOnHorse(u)<24),'arrows are spent');assert.ok(r.theirs.reduce((s,u)=>s+Math.max(0,u.hp),0)<hp-60,'they hit');assert.ok(near<n*.15,`close ${near} of ${n}`);assert.ok(r.mine.filter(u=>u.hp>0).length>=8);});
test('an elephant tramples ranks, horses fear it, and hurt it may run wild among its own',{timeout:200000},()=>{
 const {g,r}=make(2,{elephant:3},{swordsman:24});attack(g,r);run(g,25);/* since round 61 most of them break and run before they are trodden down */const fell=r.theirs.filter(u=>u.hp<=0).length,ran=r.theirs.filter(u=>u.hp>0&&u.rout).length;assert.ok(fell>=1&&fell+ran>=8,`fell ${fell} ran ${ran}`);
 const h=make(2,{elephant:2},{lightHorse:8},'still');h.r.mine.forEach((u,i)=>{const o=h.r.theirs[i];u.x=o.x+5;u.z=o.z;});run(h.g,3);assert.ok(h.r.theirs.some(u=>u.hp>0&&(u.nerve??1)<.95),'horses lose heart');
 let wild=0;for(let k=0;k<3;k++){const w=make(2,{elephant:6,spearman:12},{spearman:8},'still');for(const u of w.r.mine)if(u.horse==='elephant')u.hp=u.maxHp*.3;run(w.g,2);wild+=w.r.mine.filter(u=>runsWild(w.g,u)).length;}assert.ok(wild>=3&&wild<=16,'wild '+wild);});
test('from the great war on, high guns lay a wall of fire ahead of their own advancing foot',{timeout:200000},()=>{
 const {g,r}=make(7,{boltRifle:30,heavyHowitzer:3},{boltRifle:20},'still');g.state.guns.list.forEach(q=>{q.phase='ready';q.set=1;q.load=1;});const foot=r.mine.filter(u=>u.gunId===undefined&&u.type!=='leader');for(const u of g.state.units)u.selected=foot.includes(u);
 foot.forEach((u,i)=>{u.x=(i%10)*1.6-8;u.z=Math.floor(i/10)*1.6+60;});r.theirs.forEach((u,i)=>{u.x=(i%10)*1.6-8;u.z=-70+Math.floor(i/10)*1.6;});const z=-68;g.issueMove(0,z,true);let ground=0;run(g,14,()=>{for(const q of g.state.guns.list)if(q.team===0&&q.mark&&q.mark.unit===undefined)ground++;return true;});assert.ok(ground>10,'laid on the ground ahead '+ground);});
