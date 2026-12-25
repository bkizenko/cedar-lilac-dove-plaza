import test from 'node:test';
import assert from 'node:assert/strict';
import {buildField,plainField,rosterOf} from '../src/game/battleField.ts';
import {ownWay,BODY_RULES} from '../src/game/looseBody.ts';
import {isRunning} from '../src/game/running.ts';
import {formUp} from '../src/game/formUp.ts';
import {combatModel} from '../src/game/combatView.ts';
import {formationOf,setPreferredFormation} from '../src/game/combatDoctrine.ts';

const field=(place='field',n=16)=>{const s=plainField();s.place=place;for(const a of s.armies)a.groups=[{type:'spearman',count:n}];const g=buildField(s);g.banner=()=>{};return{g,r:rosterOf(g)};};
const pick=(g,l)=>{g.clearSelect();for(const u of l)g.selectEntity(u,true);};
const run=(g,s,each=()=>{})=>{for(let i=0;i<s*10;i++){g.step(.1);each();}};
const spread=(l,dx,dz)=>{const k=Math.hypot(dx,dz),q=l.map(u=>(-u.x*dz+u.z*dx)/k),w=l.map(u=>(u.x*dx+u.z*dz)/k);return{wide:Math.max(...q)-Math.min(...q),deep:Math.max(...w)-Math.min(...w)};};

test('people without ranks who are sent off go broader than deep, not one behind the other',()=>{
 for(const team of [0,1]){
  const {g,r}=field(),l=team?r.theirs:r.mine,o=l[0],d=team?1:-1;for(const e of team?r.mine:r.theirs)e.hp=0;
  const slots=g.slotOffsets(l.map(u=>Object.assign(u,{type:'worker',militia:false})),o.x,o.z+40*d);assert.equal(slots.length,16);
  const s=spread(slots.map(p=>({x:p.ox,z:p.oz})),0,1);assert.ok(s.wide>s.deep*1.5,`${team}: ${s.wide.toFixed(1)} wide, ${s.deep.toFixed(1)} deep`);
  for(let i=0;i<16;i++)for(let j=0;j<i;j++)assert.ok(Math.hypot(slots[i].ox-slots[j].ox,slots[i].oz-slots[j].oz)>.9);
 }
});
test('round an obstacle each keeps to their own side of the way, only on open ground, and closes up in a gap',()=>{
 const {g,r}=field(),fits=(x,z)=>x<28||x>32||Math.abs(z)<1.6,way=Array.from({length:60},(_,i)=>({x:i,z:0})),l=r.mine;g.slotOffsets(l,l[0].x+50,l[0].z);
 const gate={x0:28,x1:32},real=g.walkable;g.walkable=(x,z)=>x<gate.x0||x>gate.x1||Math.abs(z)<1.2;
 const ways=l.map((u,i)=>{u.x=-6;u.z=(i-8)*1.1;return ownWay(g,u,way.slice(),1);});
 for(const w of ways){let a=w[0];for(const b of w){for(let i=0;i<=10;i++)assert.ok(fits(a.x+(b.x-a.x)*i/10,a.z+(b.z-a.z)*i/10));a=b;}assert.deepEqual(w.at(-1),way.at(-1));}
 const z=ways.map(w=>w.filter(p=>p.x>8&&p.x<20).reduce((n,p,_,a)=>n+p.z/a.length,0));assert.ok(Math.max(...z)-Math.min(...z)>6,'abreast on open ground: '+z.map(v=>v.toFixed(1)));assert.ok(Math.max(...z.map(Math.abs))<=BODY_RULES.wide+.01);
 g.walkable=real;
});
test('a march with no enemy near is walked; the same order twice is run; and it is over when they arrive',()=>{
 const {g,r}=field(),l=r.mine;for(const e of r.theirs)e.hp=0;pick(g,l);const to={x:l[0].x,z:l[0].z+45};
 g.issueMove(to.x,to.z);let ran=0;run(g,4,()=>{ran+=l.filter(isRunning).length;});assert.equal(ran,0,'walked');
 g.issueMove(to.x+1,to.z);run(g,1);assert.ok(l.filter(isRunning).length>=14,'told twice');
 run(g,30);assert.ok(l.every(u=>Math.hypot(u.x-to.x,u.z-to.z)<20),'they are there');
 g.issueMove(to.x,to.z-45);run(g,2);assert.equal(l.filter(isRunning).length,0,'a new order is walked again');
});
test('they run the last stretch at a foe and past one, for both peoples',()=>{
 for(const team of [0,1]){
  const {g,r}=field(),[l,e]=team?[r.theirs,r.mine]:[r.mine,r.theirs],foe=e[0];for(const x of e.slice(1))x.hp=0;foe.maxHp=foe.hp=1e6;foe.order='hold';foe.dmg=0;
  l.forEach((u,i)=>{u.x=foe.x+(i-8)*1.5;u.z=foe.z+24;u.order='move';u.tx=u.x+30;u.tz=u.z;u.target=null;});run(g,.4);
  assert.ok(l.filter(isRunning).length>=8,`${team} on the move with a foe near: ${l.filter(isRunning).length}`);
 }
});
test('one of a chosen crowd clicked is picked alone, clicked again let go, and shift only drops that one',()=>{
 const {g,r}=field(),u=r.mine[3];pick(g,r.mine);g.selectEntity(u,true,true);assert.equal(g.selectedUnits().length,15);
 pick(g,r.mine);g.selectEntity(u,false,true);assert.deepEqual(g.selectedUnits(),[u]);g.selectEntity(u,false,true);assert.equal(g.selectedUnits().length,0);
});
test('the lit formation is the one the chosen people stand in, for every company of them',()=>{
 const {g,r}=field('field',60);pick(g,r.mine);assert.ok(formUp(g,r.mine,'wedge'));assert.equal(combatModel(g).preferred,'wedge');
 g.issueMove(r.mine[0].x,r.mine[0].z-20);assert.ok(new Set(r.mine.map(u=>formationOf(g,u)?.id)).size>1,'more than one company');assert.ok(formUp(g,r.mine,'shieldWall'));
 assert.ok(r.mine.every(u=>!formationOf(g,u)||formationOf(g,u).kind==='shieldWall'));assert.equal(combatModel(g).preferred,'shieldWall');
 setPreferredFormation(g,'line');assert.equal(combatModel(g).preferred,'shieldWall','what is, not what was pressed');g.clearSelect();assert.equal(combatModel(g).preferred,'line');
});
