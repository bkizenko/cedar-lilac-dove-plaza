// L2: time passing with no events changes nothing in state.languages; reading understanding, speech and gates writes nothing.
import test from 'node:test';import assert from 'node:assert/strict';
import {understanding,speechFor,languageGate,languageKnowledgeTopics} from '../src/game/languages/index.ts';
import {leaderDialogue} from '../src/game/leaderDialogue.ts';
import {world,meeting} from './languages-fixture.mjs';

test('sim steps with no contact events leave state.languages untouched',()=>{
 const g=world();g.state.units=g.state.units.filter(u=>u.team===0);const snap=JSON.stringify(g.state.languages);
 for(let i=0;i<300;i++){g.state.paused=false;g.step(.2);}
 assert.deepEqual(g.simulationErrors,[]);assert.equal(JSON.stringify(g.state.languages),snap);
});
test('many sim-years of reads (drift, understanding, speech, dialogue, topics) write nothing',()=>{
 const g=world();const {player,speaker}=meeting(g,1);const snap=JSON.stringify(g.state.languages);
 for(let y=0;y<40;y++){g.state.time+=1800;
  for(const t of g.state.tribes){understanding(g,t.id,{x:0,z:0});speechFor(g,t.id,'We want peace and copper.');languageGate(g,t.id,'leader:ally');}
  for(const topic of ['welcome','needs','trade','relations','treaties'])leaderDialogue(g,player.id,speaker.id,topic);languageKnowledgeTopics(g);}
 assert.equal(JSON.stringify(g.state.languages),snap);
});
