import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {raisedBy} from '../src/game/raisedBy.ts';
test('a house keeps the way of those who built it when the town changes masters',()=>{
 assert.equal(raisedBy({team:0,raisedBy:2}),2);assert.equal(raisedBy({team:1}),1);
 const w=fs.readFileSync(new URL('../src/scene/world.ts',import.meta.url),'utf8');for(const f of ['skinOfTeam(game.state,b.team)','villageStyle(game,b.team,b)','TEAM_STYLE[b.team]'])assert.ok(!w.includes(f),f);assert.ok(w.includes('villageHeraldry(game.state.seed,b.team)'),'the flag is the new masters\'');
});
