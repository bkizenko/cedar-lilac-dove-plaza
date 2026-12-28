import test from 'node:test';import assert from 'node:assert/strict';
const {buildField,plainField,rosterOf,beginFight,resultOf,kindOfUnit,PLACES}=await import('../src/game/battleField.ts');const {TIMES,readyOf,armyOf,ageOfArmies}=await import('../src/game/battleTimes.ts');
const sea=(time,enemy='attack')=>{const s=plainField();s.place='sea';s.enemy=enemy;s.armies=[armyOf(readyOf(time,true),3),armyOf(readyOf(time,true),2)];s.age=ageOfArmies(s.armies);const g=buildField(s);g.banner=()=>{};g.state.paused=false;return{g,s,r:rosterOf(g)};};
test('two fleets lie on open water, ship by ship, and wait for the start',()=>{
 for(const [i,t] of TIMES.entries()){const {g,r}=sea(i);assert.ok(r.mine.length&&r.theirs.length,t.name);assert.equal(g.state.boats.length,2*Math.min(12,t.fleet.reduce((a,b)=>a+b,0)),t.name);
  for(const b of g.state.boats)assert.ok(g.waterAt(b.x,b.z)-g.height(b.x,b.z)>3);assert.ok(kindOfUnit(g,r.mine[0]));const was=g.state.boats.map(b=>[b.x,b.z]);for(let k=0;k<40;k++)g.step(.05);assert.ok(g.state.boats.every((b,k)=>Math.hypot(b.x-was[k][0],b.z-was[k][1])<3),t.name+' lies still');assert.equal(resultOf(g),null);}
});
test('they sail at each other, hurt each other, and one side wins',{timeout:300000},()=>{
 let ended=0;for(const i of [0,2,4]){const {g,s,r}=sea(i);beginFight(g,s);g.clearSelect();for(const u of r.mine)g.selectEntity(u,true);g.issueAssault();const full=g.state.boats.reduce((n,b)=>n+b.hp,0),folk=r.mine.length+r.theirs.length;let res=null;for(let k=0;k<9000&&!res;k++){g.step(.05);if(k%20===0)res=resultOf(g);}
  assert.ok(g.state.boats.reduce((n,b)=>n+b.hp,0)<full||r.mine.concat(r.theirs).filter(u=>u.hp>0).length<folk,TIMES[i].name);if(res)ended++;assert.deepEqual(g.simulationErrors,[]);}
 assert.ok(ended>=2,`${ended} of 3 came to an end`);
});
