// Horses, chariots and elephants have a length: nobody stands inside a team, and two teams do not stand inside each other.
import test from 'node:test';import assert from 'node:assert/strict';import {buildField,plainField,setEnemy,rosterOf} from '../src/game/battleField.ts';import {depth,lumpsOf} from '../src/game/longBodies.ts';
const army=o=>({skill:2,groups:Object.entries(o).map(([type,count])=>({type,count}))});
const field=(a,b)=>{const set={...plainField(),age:1,armies:[army(a),army(b)],enemy:'still'},g=buildField(set);g.fieldPlace='field1';setEnemy(g,set);return{g,r:rosterOf(g)};};
const run=(g,s,each)=>{for(let i=0;i<s*20;i++){g.state.paused=false;g.step(.05);each?.();}assert.deepEqual(g.simulationErrors,[]);};
test('two chariots set down in one another, and men among the horses, come apart',()=>{
 const {g,r}=field({chariot:2,spearman:6},{spearman:4}),[a,b]=r.mine.filter(u=>u.horse==='chariot'),men=r.mine.filter(u=>u.type==='spearman');r.theirs.forEach((u,i)=>{u.x=90+i;u.z=90;});
 a.x=0;a.z=0;a.facing=0;b.x=.9;b.z=1.6;b.facing=.4;men.forEach((u,i)=>{u.x=-1+i*.4;u.z=1.9;});for(const u of r.mine){u.order='idle';u.target=null;}
 assert.ok(depth(a,b).by>.6);run(g,5);assert.ok(depth(a,b).by<.25,'teams '+depth(a,b).by);for(const u of men)assert.ok(depth(a,u).by<.25&&depth(b,u).by<.25,'man in the team '+depth(a,u).by+' '+depth(b,u).by);
});
test('in a fight few stand inside a mount, and it still gets its blows in',{timeout:200000},()=>{
 const {g,r}=field({chariot:8,cavalry:6},{spearman:24});for(const u of g.state.units)u.selected=r.mine.includes(u);g.issueMove(r.theirs[0].x,r.theirs[0].z,true);let n=0,bad=0;
 run(g,30,()=>{for(const m of r.mine){if(m.hp<=0)continue;for(const o of g.state.units)if(o!==m&&o.hp>0&&Math.hypot(o.x-m.x,o.z-m.z)<4.5){n++;if(depth(m,o).by>.6)bad++;}}});
 assert.ok(n>50&&bad<n*.12,`inside ${bad} of ${n}`);/* set spears win this, but not unhurt */const left=r.theirs.reduce((n,u)=>n+Math.max(0,u.hp),0),all=r.theirs.reduce((n,u)=>n+u.maxHp,0);assert.ok(left<all*.93,`they are struck ${left|0} of ${all|0}`);assert.equal(lumpsOf({type:'spearman'}).length,0);
});
