import test from 'node:test';
import assert from 'node:assert/strict';
import {beginFight,buildField,plainField,resultOf,rosterOf} from '../src/game/battleField.ts';
import {stageOf} from '../src/game/company/breaking.ts';
const field=(skill=[2,2],n=30)=>{const s=plainField();s.enemy='attack';for(const i of [0,1])s.armies[i]={groups:[{type:'spearman',count:n},{type:'archer',count:10}],skill:skill[i]};const g=buildField(s);g.banner=()=>{};beginFight(g,s);g.issueAssault();return{g,r:rosterOf(g)};};
/** Fight until one side has run; share of it struck down at the moment it broke, and the steps it went through. */
const fight=(skill)=>{const {g,r}=field(skill),steps=[new Set(),new Set()];let share=null,side=null;
 for(let i=0;i<2400&&!resultOf(g);i++){g.step(.1);[r.mine,r.theirs].forEach((l,k)=>{const u=l.find(u=>u.hp>0&&!u.rout)??l.find(u=>u.hp>0);if(u)steps[k].add(stageOf(u));if(share===null&&l.some(u=>stageOf(u)==='running')){side=k;share=l.filter(u=>u.hp<=0||u.prisoner).length/l.length;}});}
 return{share,side,steps,end:resultOf(g),time:g.state.time};};
test('a company gives way in steps, together, long before it is half dead, and that ends the fight',()=>{
 const runs=[0,1,2,3].map(()=>fight([2,2]));
 for(const q of runs){assert.ok(q.end,'it ends');assert.ok(q.share!==null&&q.share>=.02&&q.share<=.25,`broke at ${q.share}`);assert.ok(q.steps[q.side].has('wavering')||q.steps[q.side].has('yielding'),[...q.steps[q.side]].join());}
});
test('raw people give way to tried ones',()=>{let n=0;for(let i=0;i<4;i++)if(fight([5,0]).side===1)n++;assert.ok(n>=3,`${n} of 4`);});
test('forty who are called back at contact get away: they live, stand behind their line in plain sight, and can be led back',()=>{
 for(let k=0;k<2;k++){const s=plainField();s.enemy='attack';for(const a of s.armies)a.groups=[{type:'spearman',count:40}];const g=buildField(s);g.banner=()=>{};beginFight(g,s);const r=rosterOf(g);g.clearSelect();for(const u of r.mine)g.selectEntity(u,true);g.issueAssault();
  let i=0;while(i++<400&&r.mine.filter(u=>u.hp<u.maxHp).length<6)g.step(.1);g.issueRetreat();for(let i=0;i<110;i++)g.step(.1);
  const live=r.mine.filter(u=>u.hp>0&&!u.prisoner);assert.ok(live.length>=37,`${live.length} of 40 live`);assert.ok(live.every(u=>g.state.units.includes(u)),'nobody vanishes');
  const well=live.filter(u=>!u.rout&&u.hp>u.maxHp*.35);assert.ok(well.length>=34,`${well.length} ready again`);
  g.clearSelect();for(const u of well)g.selectEntity(u,true);assert.ok(g.issueAssault()>=well.length*.8,'they hear orders again');}
});
