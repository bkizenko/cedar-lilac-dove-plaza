import test from 'node:test';
import assert from 'node:assert/strict';
import {prisonerAI} from '../src/game/captivity.ts';
import {buildField,plainField} from '../src/game/battleField.ts';
import {detectAlerts,visibleRaiders} from '../src/ui/hearth/glanceReads.ts';
import {crisisAlerts} from '../src/ui/hearth/criticalNoticeModel.ts';
import {firstNeeds} from '../src/ui/hearth/firstNeeds.ts';

test('a 200 vs 200 practice battle can see its opponents without a village emergency blocking Attack',()=>{
  const field=plainField();
  for(const army of field.armies)army.groups=[{type:'spearman',count:104},{type:'archer',count:56},{type:'swordsman',count:40}];
  const g=buildField(field);
  assert.equal(g.fieldOnly,true);
  assert.equal(g.state.units.length,400);
  assert.ok(visibleRaiders(g).length>=67,'enough enemies to interrupt village play');
  assert.deepEqual(detectAlerts(g,100),[]);
  assert.deepEqual(firstNeeds(g),[]);
});

test('the same visible threat in a village still interrupts manual play, even in Test Lab',()=>{
  const g=buildField(plainField());
  g.fieldOnly=false;
  assert.ok(g.testMode);
  const threats=visibleRaiders(g);
  assert.ok(threats.length>=16);
  const alerts=crisisAlerts(detectAlerts(g),48,false);
  assert.equal(alerts.find(a=>a.kind==='raiders')?.count,threats.length);
  assert.equal(firstNeeds(g).length,4);
});

test('escort and release use travel provisions only when village life is running',()=>{
  for(const phase of ['escorting','released']){
    const g=buildField(plainField());
    const u=g.state.units.find(p=>p.team===1);
    u.type='worker';
    u.prisoner={originTeam:0,captorTeam:1,phase,food:0,waterLiters:0,unguardedSeconds:0};
    const hp=u.hp;
    prisonerAI(g,u,1);
    assert.equal(u.hunger??0,0);
    assert.equal(u.thirstSeconds??0,0);
    assert.equal(u.hp,hp);
    assert.equal(u.prisoner.phase,phase);
    g.fieldOnly=false;
    prisonerAI(g,u,1);
    assert.equal(u.hunger,1);
  }
});
