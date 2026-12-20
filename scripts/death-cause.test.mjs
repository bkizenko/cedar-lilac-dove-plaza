import test from 'node:test';import assert from 'node:assert';
const {deathCauseOf}=await import('../src/game/deathCause.ts');
test('causes',()=>{
 assert.equal(deathCauseOf({thirstSeconds:1500,coldSeconds:0,hunger:0}),'thirst');
 assert.equal(deathCauseOf({thirstSeconds:0,coldSeconds:2000,hunger:0}),'cold');
 assert.equal(deathCauseOf({thirstSeconds:0,coldSeconds:0,hunger:200}),'hunger');
 assert.equal(deathCauseOf({sickUntil:5}),'illness');
 assert.equal(deathCauseOf({}),'other');
});
