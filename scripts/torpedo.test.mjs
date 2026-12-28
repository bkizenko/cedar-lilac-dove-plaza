import test from 'node:test';import assert from 'node:assert/strict';
const {buildField,plainField,beginFight,rosterOf}=await import('../src/game/battleField.ts');const {torpedoes}=await import('../src/game/sea/war.ts');
test('a submarine looses torpedoes that run through the water, leave a track and strike a hull later',{timeout:200000},()=>{
 const s=plainField();s.place='sea';s.enemy='attack';s.age=7;s.armies=[{skill:3,groups:[{type:'submarine',count:3}]},{skill:1,groups:[{type:'gunShip',count:3}]}];const g=buildField(s),r=rosterOf(g);g.banner=()=>{};beginFight(g,s);g.clearSelect();for(const u of r.mine)g.selectEntity(u,true);g.issueAssault();
 const foes=()=>g.state.boats.filter(b=>b.team!==0).reduce((n,b)=>n+b.hp,0);let ran=false,before=0,hit=false,track=false;
 for(let k=0;k<6000&&!hit;k++){g.state.paused=false;g.step(.05);if(torpedoes(g).length&&!ran){ran=true;before=foes();}if(ran&&g.state.guns?.bursts.some(b=>b.kind==='splash'&&b.r<1))track=true;if(ran&&foes()<before-60)hit=true;before=foes();}
 assert.ok(ran,'fired');assert.ok(track,'track');assert.ok(hit,'struck');assert.deepEqual(g.simulationErrors,[]);
});
