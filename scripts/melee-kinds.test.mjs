import test from 'node:test';import assert from 'node:assert/strict';
const {makeReach,makePace,makeBlow,MELEE}=await import('../src/game/meleeKinds.ts');const {hasShield}=await import('../src/game/arms/shields.ts');
const {buildField,plainField,rosterOf,kindOfUnit}=await import('../src/game/battleField.ts');
test('a long spear reaches farther and is slow up close; a curved sword is faster and slides off armour',()=>{
 const s=plainField();s.age=2;s.armies=[{skill:2,groups:[{type:'longSpear',count:4},{type:'curvedSword',count:4}]},{skill:2,groups:[{type:'spearman',count:4}]}];const g=buildField(s),r=rosterOf(g);
 const long=r.mine.find(u=>kindOfUnit(g,u)==='longSpear'),bent=r.mine.find(u=>kindOfUnit(g,u)==='curvedSword'),foe=r.theirs[0];assert.ok(long&&bent);assert.equal(long.type,MELEE.longSpear.body);assert.equal(hasShield(long),false);
 assert.ok(makeReach(long)>.8&&makeReach(foe)===0);assert.ok(makePace(bent)<makePace(foe)&&makePace(long)>makePace(foe));
 foe.x=long.x+3;foe.z=long.z;const far=makeBlow(g,long,foe);foe.x=long.x+1;assert.ok(makeBlow(g,long,foe)<far);
});
test('a phalanx is worth little until it has been practised, and practice comes with standing in it',async()=>{
 const {keepsShape,formationSlots,minimumSlotGap,FORMATION_RULES}=await import('../src/game/formations.ts');
 assert.ok(keepsShape({},'phalanx')<.5);assert.equal(keepsShape({ranks:{phalanx:1}},'phalanx'),1);assert.equal(keepsShape({},'line'),1);
 const s=formationSlots('phalanx',28);assert.equal(new Set(s.map(o=>o.oz.toFixed(2))).size,4);assert.ok(minimumSlotGap(s)>=FORMATION_RULES.minimumSpacingMeters);
 const {assignFormation}=await import('../src/game/combatDoctrine.ts');const f=plainField();f.age=2;f.armies=[{skill:0,groups:[{type:'spearman',count:12}]},{skill:0,groups:[{type:'spearman',count:4}]}];const g=buildField(f),r=rosterOf(g);g.state.paused=false;
 assert.ok(assignFormation(g,[...r.mine],r.mine[0].x,r.mine[0].z,false,'phalanx'));for(let i=0;i<200;i++)g.step(.1);assert.ok(r.mine.some(u=>(u.ranks?.phalanx??0)>0),'they learn it');
});
