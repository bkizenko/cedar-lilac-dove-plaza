import test from 'node:test';import assert from 'node:assert';
const {deathCauseOf}=await import('../src/game/deathCause.ts');
test('causes',()=>{
 assert.equal(deathCauseOf({thirstSeconds:1500,coldSeconds:0,hunger:0}),'thirst');
 assert.equal(deathCauseOf({thirstSeconds:0,coldSeconds:2000,hunger:0}),'cold');
 assert.equal(deathCauseOf({thirstSeconds:0,coldSeconds:0,hunger:200}),'hunger');
 assert.equal(deathCauseOf({sickUntil:5}),'illness');
 assert.equal(deathCauseOf({}),'other');
});

test('fatal combat does not produce a false thirst warning and a recent thirst death does',async()=>{
 const {markFatal}=await import('../src/game/losses.ts');
 const {reportDeaths}=await import('../src/game/deathCause.ts');
 const u={team:0,type:'worker',hp:0,thirstSeconds:1500};
 const g={state:{time:1,units:[u]}};
 markFatal(u,'combat');assert.equal(reportDeaths(g),null);
 const other={...u,thirstSeconds:181};g.state.units.push(other);
 markFatal(other,'thirst');assert.match(reportDeaths(g),/water ran short/);
 assert.deepEqual(g.state.villageLosses.map(r=>r.cause),['combat','thirst']);
});

test('rolling population report follows Rapid years and retains actual fatal causes',async()=>{
 const {populationLossTip,markFatal,validLosses}=await import('../src/game/losses.ts');
 const {reportDeaths}=await import('../src/game/deathCause.ts');
 const state={time:20999,yearLength:600,units:[]};
 for(const cause of ['wildlife','combat','combat','cold']){
  const u={team:0,type:'worker',hp:0};state.units.push(u);markFatal(u,cause);
 }
 reportDeaths({state});reportDeaths({state});
 assert.ok(validLosses(state.villageLosses));
 state.time=21001;
 assert.match(populationLossTip(state),/Combat 2 · Wild animals 1 · Cold 1/);
 state.time+=600;
 assert.equal(populationLossTip(state),'');
 state.yearLength=1800;
 assert.match(populationLossTip(state),/Combat 2/);
});
