// A war that names the player (people 0) must never make a world that cannot be opened again.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {encodeGame,decodeGame} from '../src/game/persistence.ts';
import {recordConflict,validConflictJournal} from '../src/game/conflictMetrics.ts';
test('a world where another people joined a war against the player saves and opens',()=>{
 const g=new Game();g.reset(11,3);g.enterIsland();
 recordConflict(g,'ally_joined_war',1,1,{targetId:0});recordConflict(g,'alliance_formed',2,1,{targetId:0});
 const back=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));
 assert.equal(back.state.conflictJournal.recent.length,2);assert.equal(back.state.conflictJournal.recent[0].targetId,0);
});
test('a broken journal is still refused',()=>{
 const j={version:1,nextSequence:2,totals:{},recent:[{sequence:1,timeSeconds:1,kind:'surrender',team:1,amount:1,targetId:-1}]};
 assert.equal(validConflictJournal(j),false);j.recent[0].targetId=1.5;assert.equal(validConflictJournal(j),false);
});
