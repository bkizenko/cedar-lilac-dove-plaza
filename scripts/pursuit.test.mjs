import test from 'node:test';import assert from 'node:assert/strict';
import {wantsOf,scoreWays,chooseWay} from '../src/game/strategy/pursuit.ts';
import {sanitizeStrategy} from '../src/game/strategy/state.ts';
import {mulberry32} from '../src/game/rng.ts';
const self={power:8,powerTrend:0,wealth:.4,fed:1,weary:0,thirdParty:0,lust:.4,greed:.4,pride:.5,honour:.5,boldness:.5,cunning:.5,ability:.9,years:2.5};
const want={good:'copper',amount:20,value:.85,use:'a forge'};
// the only copper known lies by a weaker neighbour's hall
const held=[{way:'dig',odds:0,years:0,effort:0,why:'',blocked:'none'},{way:'search',odds:.3,years:.55,effort:.12,why:''},{way:'poach',target:1,odds:.65,years:.5,effort:.3,resent:.7,trust:.1,why:''},{way:'trade',target:1,odds:.5,years:.5,effort:.1,trust:.1,why:''},{way:'court',target:1,odds:.45,years:1.3,effort:.12,trust:.1,why:''},{way:'take',target:1,odds:.75,years:.7,effort:.45,resent:1,trust:.1,why:''},{way:'forgo',odds:1,years:0,effort:0,why:''}];
const rank=(s,o=held,tried=[],lessons={},w=want)=>scoreWays(w,o,{...self,...s},lessons,tried,1000,600);
const top=(s,...r)=>rank(s,...r)[0].way;
test('the same need on the same ground is met differently by different rulers',()=>{
 assert.equal(top({lust:1,boldness:.9,honour:.15,pride:.8}),'take');assert.equal(top({greed:1,lust:.1,honour:.7,boldness:.4}),'trade');
 assert.equal(top({cunning:1,honour:.05,boldness:.65,lust:.2,greed:.4}),'poach');
});
test('nobody fights a hopeless war, or any war over a trifle',()=>{
 const w=held.map(o=>o.way==='take'?{...o,odds:.1}:o);assert.notEqual(top({lust:1,boldness:.9,honour:.15},w),'take');
 assert.notEqual(rank({lust:1,boldness:.9,honour:.15},held,[],{},{...want,value:.3})[0].way,'take');
});
test('open ground is simply dug, whoever rules',()=>{const o=held.map(x=>x.way==='dig'?{way:'dig',odds:.85,years:.3,effort:.2,why:''}:x);for(const s of [{greed:1},{honour:.9},{cunning:1,honour:.1}])assert.equal(top(s,o),'dig');});
test('a way that just failed with that people is passed over, then forgiven',()=>{
 const s={greed:1,lust:.1,honour:.7,boldness:.4},failed=[{good:'copper',way:'trade',target:1,at:950,why:'they have none to spare'}];
 assert.notEqual(top(s,held,failed),'trade');assert.equal(top(s,held,[{...failed[0],at:1000-600*6}]),'trade');
});
test('a blocked way is never chosen',()=>{const r=mulberry32(1);for(let i=0;i<50;i++)assert.equal(chooseWay(rank({ability:0}),{...self,ability:0},r).blocked,undefined);});
test('wants follow the road and the age, and stop when met',()=>{
 const h={age:1,copper:0,iron:0,stone:200,forge:false,tools:true};assert.equal(wantsOf('arms',h)[0].good,'copper');assert.ok(wantsOf('arms',h)[0].value>wantsOf('people',h)[0].value);
 assert.equal(wantsOf('arms',{...h,copper:40}).length,0);
});
test('a pursuit survives a save, and a damaged one is dropped',()=>{
 const team={road:'arms',since:0,rulerId:'a',yearAt:0,yieldAtYear:1,low:1,margin:.2,prepare:5,learned:{},bias:{},log:[],step:'',stepTitle:''},p={good:'copper',amount:20,use:'x',since:1,way:'take',target:2,site:{x:1,z:2},wayAt:1,got:0,stock:0,base:0,mark:0,markAt:1,by:9,blocker:''};
 const s=JSON.parse(JSON.stringify({strategy:{version:1,teams:{1:{...team,pursuit:p,tried:[{good:'copper',way:'trade',at:3,why:'no'}],deeds:[{t:1,text:'y'}],wayLessons:{trade:-.4}},2:{...team,pursuit:{...p,way:'wish'}}}}}));sanitizeStrategy(s);
 assert.deepEqual(s.strategy.teams[1].pursuit,p);assert.equal(s.strategy.teams[1].tried.length,1);assert.equal(s.strategy.teams[1].wayLessons.trade,-.4);assert.equal(s.strategy.teams[2].pursuit,undefined);
});
