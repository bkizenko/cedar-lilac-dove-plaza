import test from 'node:test';import assert from 'node:assert/strict';
import {thinker,forecastOf,liking,purposes,can,PLAIN_CRAFT} from '../src/game/strategy/imagine.ts';
import {sanitizeStrategy,SEEN} from '../src/game/strategy/state.ts';
import '../src/game/strategy/instinct.ts';
import {mulberry32} from '../src/game/rng.ts';
const heart=x=>({free:1,safe:.7,people:.6,might:.5,plenty:.7,renown:.4,honour:.5,rule:.6,win:1.4,star:'plenty',...x});
const GREAT={futures:2200,ahead:9,blur:.12},ABLE={futures:900,ahead:7,blur:.35},DULL={futures:250,ahead:4,blur:.65};
const person=(id,n,x={})=>({id,pop:16,food:14,land:16,room:30,wild:9,beds:20,ore:0,metal:0,wares:8,arms:2,tools:0,walls:0,renown:0,towns:1,smith:false,over:-1,alive:true,bold:.4,broken:0,far:id?.3:0,quiet:0,trust:Array(n).fill(0),grudge:Array(n).fill(0),pact:Array(n).fill(false),met:Array(n).fill(true),seat:Array(n).fill(true),hold:.6,fallen:0,store:0,water:0,road:0,cash:0,prized:0,river:false,tin:0,tinOre:0,...x});
const world=(...xs)=>({p:xs.map((x,i)=>person(i,xs.length,x))});
const plan=(w,h,m=GREAT,seed=1,slice=1e9)=>{const t=thinker(w,0,h,m,PLAIN_CRAFT,seed);while(t.think(slice)>0);return t.plan();};
const line=p=>p.steps.map(a=>a.v+(a.to>=0?a.to:'')).join(' ');
const hearts=[heart({might:1.8,honour:.1,safe:.3}),heart({plenty:1.8}),heart({renown:1.8}),heart({people:1.8}),heart({safe:1.8,honour:1.2})];
const metalUse=['arm','tools','master','buyFood','gift'];

test('nobody tells a ruler what copper is for: it digs it because of what it then does with it, and that depends on its neighbours',()=>{
 const threat={bold:.6,arms:5},calm={bold:.05,arms:0,trust:[.7,0]},found={};
 for(const [k,them] of [['threat',threat],['calm',calm]]){const c=found[k]={dug:0,used:0,arm:0,tools:0};
  for(let s=1;s<=3;s++)for(const h of hearts){const p=plan(world({ore:50,smith:true},them),h,GREAT,s),i=p.steps.findIndex(a=>a.v==='dig');if(i<0)continue;c.dug++;const u=p.steps.slice(i+1).map(a=>a.v).filter(v=>metalUse.includes(v));if(u.length)c.used++;if(u.includes('arm'))c.arm++;if(u.includes('tools'))c.tools++;}
  assert.ok(c.dug>=6&&c.used>=c.dug*.7,`${k}: ${JSON.stringify(c)}`);}
 assert.ok(found.threat.arm/found.threat.dug>found.calm.arm/found.calm.dug&&found.calm.tools/found.calm.dug>found.threat.tools/found.threat.dug,JSON.stringify(found));
});
test('the reason given for a step is what is lost without it',()=>{
 const w=world({ore:50,smith:true},{bold:.6,arms:5}),steps=[{v:'dig',to:-1},{v:'tools',to:-1}],h=heart({plenty:1.8});
 const why=purposes(w,0,{steps},h,PLAIN_CRAFT,GREAT,3);assert.deepEqual(why[0].enables,[1]);assert.ok(why[1].gains.some(g=>g.k==='plenty'));
});
test('one world, five characters: they do not settle on one answer',()=>{
 const w=world({ore:20,smith:true,pop:22,food:25,beds:26,arms:5},{pop:10,arms:1,ore:40,metal:6,wares:14,food:20,bold:.2},{pop:26,arms:9,bold:.8,far:.5});
 const lines=hearts.map(h=>line(plan(w,h)));assert.ok(new Set(lines).size>=4,lines.join(' | '));
 const force=l=>/take|raid|demand/.test(l);assert.ok(force(lines[0]),lines[0]);assert.ok(!/take|raid/.test(lines[4]),lines[4]);
});
test('better minds make better futures, and any mind beats none',()=>{
 const r=mulberry32(11),R=(a,b)=>a+(b-a)*r(),sum={great:0,able:0,dull:0,idle:0},truth={futures:0,ahead:8,blur:0};
 for(let t=0;t<24;t++){const who=()=>({pop:R(10,32),food:R(6,35),land:R(9,24),beds:R(12,34),ore:r()<.5?R(10,50):0,metal:R(0,6),wares:R(0,14),arms:R(0,8),smith:r()<.6,bold:r(),far:R(.1,.7),trust:[0,0,0].map(()=>R(-.4,.4)),grudge:[0,0,0].map(()=>R(0,.4))}),w=world(who(),who(),who()),h=hearts[t%5];
  const worth=steps=>liking(forecastOf(w,0,steps,PLAIN_CRAFT,truth,77,150).mean,h);
  for(const [k,m] of [['great',GREAT],['able',ABLE],['dull',DULL]])sum[k]+=worth(plan(w,h,m,t+1).steps)/24;sum.idle+=worth(Array(6).fill({v:'rest',to:-1}))/24;}
 assert.ok(sum.great>sum.able&&sum.able>sum.dull+.01&&sum.dull>sum.idle+.01,JSON.stringify(sum));
});
test('a hopeless war is not begun, and an honourable ruler does not turn on a sworn friend',()=>{
 for(let s=1;s<=4;s++){assert.ok(!/take1/.test(line(plan(world({pop:15,arms:1},{pop:70,arms:40,walls:1}),hearts[0],GREAT,s))));
  const w=world({pop:26,arms:9,trust:[0,.8]},{pop:9,arms:0,trust:[.8,0]});w.p[0].pact[1]=w.p[1].pact[0]=true;assert.ok(!/take|raid/.test(line(plan(w,heart({honour:1.6}),GREAT,s))));}
});
test('what cannot be done, or has just failed, is not where a plan begins',()=>{
 const w=world({ore:0,metal:0,quiet:3},{});for(const v of ['dig','tools','arm']){const ok=can(w,0,{v,to:-1});if(v!=='arm')assert.equal(ok,false);}
 assert.equal(can(w,0,{v:'take',to:1}),false);const p=plan(world({ore:50,smith:true},{}),hearts[1]);
 const shut={...world({ore:50,smith:true},{}),shut:{[p.steps[0].v+(p.steps[0].to>=0?p.steps[0].to:'')]:4}};assert.notDeepEqual(plan(shut,hearts[1]).steps[0],p.steps[0]);
});
test('the same mind in the same world thinks the same thought, however it is spread over time',()=>{
 const w=world({ore:30,smith:true},{});assert.equal(line(plan(w,hearts[1],ABLE,5,8)),line(plan(w,hearts[1],ABLE,5)));
});
test('damaged records are repaired or dropped, never fatal, and older saves simply think again',()=>{
 const seen=Object.fromEntries(SEEN.map(k=>[k,1])),team={steps:[{v:'dig',why:'x'},{v:'fly',why:'x'},{v:'take',to:2,why:'x'}],at:0,stepAt:1,stepBy:2,blocker:'',hope:.5,seen,setback:{take2:{n:99,until:5},'../x':{n:1,until:1}},craft:{till:9},temper:{2:4},news:'',thoughtAt:0,rulerId:'r',course:{2:'take',3:'dance'},prepare:5,margin:9,low:1,yearAt:0,deeds:[{t:1,text:'y'},7]};
 const s={strategy:{version:2,teams:{1:team,2:{...team,hope:'high'},x:team}}};sanitizeStrategy(s);assert.deepEqual(Object.keys(s.strategy.teams),['1']);const t=s.strategy.teams[1];
 assert.deepEqual(t.steps.map(q=>q.v),['dig','take']);assert.deepEqual(t.setback,{take2:{n:6,until:5}});assert.equal(t.craft.till,1.8);assert.equal(t.temper[2],1);assert.deepEqual(t.course,{2:'take'});assert.equal(t.deeds.length,1);
 const old={strategy:{version:1,teams:{1:{road:'arms'}}}};sanitizeStrategy(old);assert.equal(old.strategy,undefined);
 const again=JSON.parse(JSON.stringify(s));sanitizeStrategy(again);assert.deepEqual(again,s);
});
