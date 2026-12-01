import test from 'node:test';import assert from 'node:assert/strict';
import {leaderScreenView,moodFromRelation,expressionFor,gestureFor,faceForExpression,OPENING,MIN_OPTIONS,MAX_OPTIONS} from '../src/game/leaderScreenDialogue.ts';
const all=[{id:'greet',available:true},{id:'talk',available:true},{id:'trade',available:true},{id:'gift',available:true},{id:'peace',available:true},{id:'tribute',available:true},{id:'ally',available:true},{id:'marry',available:true},{id:'more',available:true},{id:'leave',available:true}];
const base={name:'Asha',society:'the Reed Folk',mood:'neutral',manner:'warm',culture:'river',actions:all,seed:7};
test('options are 2-5, end with Leave, and only ever come from the actions passed in',()=>{
 for(const mood of ['unknown','hostile','wary','neutral','friendly','allied'])for(const manner of ['warm','stern','guarded','proud','plain']){
  const v=leaderScreenView({...base,mood,manner});
  assert.ok(v.options.length>=MIN_OPTIONS&&v.options.length<=MAX_OPTIONS,`${mood}/${manner}: ${v.options.length}`);
  assert.equal(v.options.at(-1).id,'leave');assert.ok(v.line.length>0);
  for(const o of v.options)assert.ok(all.some(a=>a.id===o.id));
 }
 const only=leaderScreenView({...base,actions:[{id:'trade',available:true}]});
 assert.deepEqual(only.options.map(o=>o.id),['trade','leave'],'no invented actions; Leave always offered');
 const none=leaderScreenView({...base,actions:[]});
 assert.deepEqual(none.options.map(o=>o.id),['greet','leave'],'never fewer than two options');
});
test('mood orders the options: peace first when hostile, trade early when friendly; More survives the cut',()=>{
 const h=leaderScreenView({...base,mood:'hostile'});assert.equal(h.options[0].id,'peace');assert.ok(h.options.some(o=>o.id==='more'));
 const f=leaderScreenView({...base,mood:'friendly'});assert.equal(f.options[0].id,'trade');
 const withAccept=leaderScreenView({...base,mood:'hostile',actions:[...all,{id:'accept-peace',available:true,label:'Accept: White peace'}]});
 assert.equal(withAccept.options[0].id,'accept-peace');assert.equal(withAccept.options[0].label,'Accept: White peace');
});
test('blocked actions show disabled with their reason only when a slot is free',()=>{
 const v=leaderScreenView({...base,actions:[{id:'trade',available:true},{id:'peace',available:false,reason:'A messenger is already on the way'},{id:'leave',available:true}]});
 const p=v.options.find(o=>o.id==='peace');assert.equal(p.disabled,true);assert.equal(p.reason,'A messenger is already on the way');
 const crowded=leaderScreenView({...base,mood:'friendly',actions:[...all.filter(a=>a.id!=='more'),{id:'peace',available:false,reason:'x'}].filter((a,i,arr)=>arr.findIndex(b=>b.id===a.id)===i)});
 assert.ok(crowded.options.length<=MAX_OPTIONS);
});
test('expression and gesture follow mood, manner and the last reaction',()=>{
 assert.equal(expressionFor('hostile','warm'),'angry');assert.equal(expressionFor('friendly','warm'),'smile');assert.equal(expressionFor('friendly','stern'),'calm');
 assert.equal(expressionFor('neutral','warm',{action:'gift',ok:true}),'smile');assert.equal(expressionFor('neutral','warm',{action:'trade',ok:false}),'frown');
 assert.equal(expressionFor('neutral','plain',{action:'tribute',ok:false}),'angry');
 assert.equal(gestureFor('friendly','warm'),'welcome');assert.equal(gestureFor('neutral','proud'),'fold');assert.equal(gestureFor('neutral','warm',{action:'peace',ok:false}),'shake');
 assert.equal(faceForExpression('smile'),'friendly');assert.equal(faceForExpression('angry'),'hostile');
 const after=leaderScreenView({...base,last:{action:'gift',ok:true}});assert.equal(after.gesture,'nod');
 const told=leaderScreenView({...base,last:{action:'talk',ok:true,text:'Our herds are thin this year.'}});assert.equal(told.line,'Our herds are thin this year.','game text wins over the table');
});
test('lines fill names, are deterministic, and the backdrop follows culture and mood',()=>{
 const a=leaderScreenView({...base,mood:'unknown',manner:'proud',seed:0});assert.ok(!/\{name\}|\{society\}/.test(a.line));
 assert.deepEqual(leaderScreenView({...base,seed:3}),leaderScreenView({...base,seed:3}));
 assert.deepEqual(leaderScreenView({...base,culture:'steppe',mood:'hostile'}).backdrop,{culture:'steppe',sky:'storm'});
 assert.equal(leaderScreenView({...base,culture:'nowhere',manner:'odd'}).backdrop.culture,'river','unknown culture falls back');
 for(const m of Object.values(OPENING))for(const lines of Object.values(m))assert.ok(lines.length>0);
});
test('moodFromRelation matches the Council thresholds',()=>{
 assert.equal(moodFromRelation({hostile:true}),'hostile');assert.equal(moodFromRelation({ally:true,known:true}),'allied');
 assert.equal(moodFromRelation({}),'unknown');assert.equal(moodFromRelation({known:true,trust:.5}),'friendly');
 assert.equal(moodFromRelation({known:true,trust:.1,grievance:.5}),'wary');assert.equal(moodFromRelation({known:true,trust:.2}),'neutral');
});
test('leaderDialogue.ts re-exports the pure table',async()=>{
 const m=await import('../src/game/leaderDialogue.ts');assert.equal(typeof m.leaderScreenView,'function');assert.equal(typeof m.leaderDialogue,'function');
});
test('language hook wraps the final line with speaker context; a broken hook falls back',()=>{
 let seen=null;const v=leaderScreenView({...base,wrapLine:(l,c)=>{seen=c;return `[${c.culture}] ${l}`;}});
 assert.match(v.line,/^\[river\] /);assert.equal(seen.speaker,'Asha');assert.equal(seen.source,'opening');assert.ok(!/\{name\}/.test(v.line));
 assert.equal(leaderScreenView({...base,last:{action:'talk',ok:true,text:'Hi'},wrapLine:(l,c)=>c.source+':'+l}).line,'game:Hi');
 assert.equal(leaderScreenView({...base,wrapLine:()=>{throw new Error('x');}}).line,leaderScreenView(base).line);
});
