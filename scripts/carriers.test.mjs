import test from 'node:test';import assert from 'node:assert/strict';
const {buildField,plainField,beginFight,rosterOf,resultOf}=await import('../src/game/battleField.ts');const {craftOf}=await import('../src/game/air/index.ts');const {PLAN_TEMPLATES}=await import('../src/game/ships/sections.ts');const {armsOf}=await import('../src/game/sea/war.ts');
test('a carrier stays far off, sends up planes, and they harm the enemy ships',{timeout:300000},()=>{
 assert.ok(PLAN_TEMPLATES.carrier.fuel>0);assert.ok(armsOf({planId:'carrier'}));
 const s=plainField();s.place='sea';s.enemy='attack';s.age=8;s.armies=[{skill:3,groups:[{type:'carrier',count:2}]},{skill:1,groups:[{type:'ironclad',count:2}]}];const g=buildField(s),r=rosterOf(g);g.banner=()=>{};beginFight(g,s);g.clearSelect();for(const u of r.mine)g.selectEntity(u,true);g.issueAssault();
 const foes=()=>g.state.boats.filter(b=>b.team!==0).reduce((n,b)=>n+b.hp,0),full=foes();let up=0,res=null;
 for(let k=0;k<5000&&!res;k++){g.state.paused=false;g.step(.05);up=Math.max(up,craftOf(g,0).length);if(k%40===0)res=resultOf(g);}
 console.log('up',up,'foe hull',full,foes(),'mine',g.state.boats.filter(b=>b.team===0).map(b=>b.hp|0).join(),'t',g.state.time|0,JSON.stringify(res)?.slice(0,80));
 assert.ok(up>=3);assert.ok(foes()<full*.7);assert.deepEqual(g.simulationErrors,[]);
});
