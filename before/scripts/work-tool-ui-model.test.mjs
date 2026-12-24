import test from'node:test';import assert from'node:assert/strict';
import{residentToolRows,toolStockRows,replacementChoice,toolShortageAlerts}from'../src/ui/workToolModel.ts';
const kindOf=n=>n.kind==='tree'?'wood':n.kind==='stone'?'stone':n.kind==='fish'?'food':null;
test('wear rows show fraction and worn state; broken tools vanish',()=>{
 const r=residentToolRows({workTools:{axe:{id:'stoneAxe',left:210},pickaxe:{id:'stonePick',left:20}}});
 assert.equal(r.length,2);assert.equal(r[0].fraction,.5);assert.equal(r[0].state,'ok');assert.equal(r[1].state,'worn');
 assert.equal(residentToolRows({workTools:{axe:{id:'stoneAxe',left:0}}}).length,0);
 assert.equal(residentToolRows({},true).length,3);
});
test('stock groups by class and tier, skipping zeros',()=>{
 const rows=toolStockRows({stoneAxe:2,ironAxe:1,fishingNet:0,boneHook:3});
 assert.deepEqual(rows[0].tiers.map(t=>[t.id,t.count]),[['stoneAxe',2],['ironAxe',1]]);assert.equal(rows[0].total,3);
 assert.equal(rows[1].total,0);assert.equal(rows[2].total,3);
});
test('replacement picks the best craftable recipe at a bench and explains a blocked class',()=>{
 const wps=[{id:5,type:'workshop'},{id:6,type:'forge'}];
 const c=replacementChoice('axe',wps,(rec,id)=>rec==='makeStoneAxe'?null:'Need iron');
 assert.equal(c.recipe,'makeStoneAxe');assert.equal(c.workplaceId,5);assert.equal(c.issue,null);
 const none=replacementChoice('axe',wps,()=>'Need wood');assert.equal(none.recipe,null);assert.equal(none.issue,'Need wood');
 assert.match(replacementChoice('axe',[],()=>null).issue,/Build a/);
});
test('alert only when workers on the task hold nothing and stores have none',()=>{
 const w=(o)=>({team:0,hp:10,type:'worker',order:'gather',node:{kind:'tree'},...o});
 assert.equal(toolShortageAlerts([w({}),w({})],{},kindOf).length,1);
 assert.match(toolShortageAlerts([w({}),w({})],{},kindOf)[0],/Out of axes · 2 workers/);
 assert.equal(toolShortageAlerts([w({})],{stoneAxe:1},kindOf).length,0);
 assert.equal(toolShortageAlerts([w({workTools:{axe:{id:'stoneAxe',left:5}}})],{},kindOf).length,0);
 assert.equal(toolShortageAlerts([w({order:'idle'})],{},kindOf).length,0);
 assert.equal(toolShortageAlerts([w({node:{kind:'stone'}})],{},kindOf)[0].startsWith('Out of picks'),true);
});
