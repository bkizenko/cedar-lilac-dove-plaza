import test from 'node:test';import assert from 'node:assert/strict';
import {chooseRoad,scoreRoads,learnMargin,learnRoad,peopleToPrepareFor,stepsFor,currentStep,STRATEGY_RULES} from '../src/game/strategy/core.ts';
import {forecast,chooseCourse,danger} from '../src/game/strategy/regard.ts';
import {sanitizeStrategy} from '../src/game/strategy/state.ts';
import {birthsWithoutCarcass} from '../src/game/populationBirths.ts';
import {fleeceIssue} from '../src/game/sheep.ts';
import {mulberry32} from '../src/game/rng.ts';
const facts={pop:14,adults:11,foodSeconds:700,age:0,armed:3,halls:1,subjects:0,workplaces:5,methods:.3,trade:.1,works:.1,partners:2,prize:.3,threat:0,openLand:.6,stone:60};
const ruler=(ambitions,x={})=>({id:'r',ability:.9,boldness:.5,patience:.5,cunning:.5,ambitions,...x});
const them={id:1,strength:4,strengthTrend:.3,wealth:.3,wealthTrend:0,confidence:.8,distance:.3,trust:.1,grievance:.1,hostile:false,allied:false,hasWhatWeLack:.3,dependence:0};
const us={power:5,powerTrend:.5,wealth:.4,fed:1,weary:0,thirdParty:2,lust:.4,greed:.4,pride:.5,honour:.5,boldness:.5,cunning:.5,ability:.8,years:2};
const usual=(b,s,n=300)=>{const r=mulberry32(3),rows=forecast({...them,...b},{...us,...s}),c={};for(let i=0;i<n;i++){const k=chooseCourse(rows,{...us,...s},r).course;c[k]=(c[k]||0)+1;}return Object.fromEntries(Object.entries(c).map(([k,v])=>[k,v/n]));};
test('a ruler\'s ambition decides the road when the openings are alike',()=>{
 const top=a=>scoreRoads(ruler(a),facts,{},1,1,1)[0].road;
 assert.equal(top(['wealth','security']),'trade');assert.equal(top(['knowledge','reform']),'craft');assert.equal(top(['conquest','glory']),'arms');
});
test('a road that fails is given up, one that pays is kept',()=>{
 let trust=0;for(let i=0;i<4;i++)trust=learnRoad(trust,10,8,.9);assert.ok(trust<=STRATEGY_RULES.giveUp);
 const s=[{road:'arms',score:.5},{road:'trade',score:.4}];
 assert.deepEqual(chooseRoad(s,{road:'arms',years:2,sameRuler:true,trust}),{road:'trade',change:'gave up'});
 assert.equal(chooseRoad([{road:'trade',score:.52},{road:'arms',score:.5}],{road:'arms',years:9,sameRuler:true,trust:0}).road,'arms');
});
test('hungry years widen the margin, fat years narrow it, and a dull people learns slower',()=>{
 assert.ok(learnMargin(.15,100,.9)>learnMargin(.15,100,.1));assert.ok(learnMargin(.3,1200,.5)<.3);
});
test('a capable society prepares for more people than it has',()=>{assert.ok(peopleToPrepareFor(20,ruler(['dynasty']),'people')>=26);});
test('later steps wait for the earlier ones',()=>{
 assert.equal(currentStep(stepsFor('arms',{...facts,foodSeconds:100},ruler(['conquest']))).id,'granary');
 assert.equal(currentStep(stepsFor('arms',{...facts,pop:20},ruler(['conquest']))).id,'arms');
});
test('one weak and rich neighbour is prey, market or dupe depending on who rules',()=>{
 const prey={strength:2,wealth:.8},c=usual(prey,{lust:1,boldness:.8,honour:.3}),m=usual(prey,{greed:1,lust:.1}),s=usual(prey,{cunning:1,honour:.05,lust:.6});
 assert.ok((c.take||0)+(c.ripen||0)>.7);assert.ok((m.trade||0)>.5);assert.ok((s.lull||0)>.3);assert.ok(!(c.lull>.1));
});
test('a rising enemy is braced for, and a friend is not attacked for being weak',()=>{
 const b={strength:9,strengthTrend:1.5,grievance:.6,hostile:true};assert.ok(danger({...them,...b},us)>.4);assert.ok((usual(b,{}).brace||0)>.5);
 const f=usual({trust:.8,allied:true,wealth:.8,strength:2,dependence:.5},{lust:.7});assert.ok((f.take||0)+(f.squeeze||0)<.05);
});
test('a poor judge is less predictable than a good one',()=>{const most=o=>Math.max(...Object.values(o));assert.ok(most(usual({},{ability:.05}))<most(usual({},{ability:.95})));});
test('damaged strategy records are repaired, never fatal',()=>{
 const s={strategy:{version:1,teams:{1:{road:'arms',since:0,rulerId:'a',yearAt:0,yieldAtYear:1,low:1,margin:9,prepare:5,learned:{arms:4},bias:{raid:999},log:[{t:1,text:'x'},3],step:'arms',stepTitle:'t',regard:{2:{course:'nonsense'}}},2:{road:'nope'}}}};
 sanitizeStrategy(s);assert.deepEqual(Object.keys(s.strategy.teams),['1']);assert.equal(s.strategy.teams[1].margin,STRATEGY_RULES.leanMax);assert.equal(s.strategy.teams[1].learned.arms,1);assert.deepEqual(s.strategy.teams[1].regard,{});
 const bad={strategy:7};sanitizeStrategy(bad);assert.equal(bad.strategy,undefined);
});
test('a lamb without a fleece record is healed so the world can be saved',()=>{
 const lamb={id:1,species:'sheep',hp:1};birthsWithoutCarcass({state:{fauna:{growth:{}},wildlife:[lamb],time:5,seed:1}},{clearAt:()=>true});
 assert.equal(fleeceIssue(lamb,5),null);
});
