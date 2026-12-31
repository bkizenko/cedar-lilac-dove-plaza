// A soldier is given the armour of his people's age, and it is seen and works; what he had made for him is worn where it is better.
import test from 'node:test';import assert from 'node:assert/strict';import {town} from './helpers/future.mjs';import {armorCombatDamage,bodyArmor,wearArmor,wornArmor} from '../src/game/armor.ts';import {ISSUE,issueFor} from '../src/game/armorIssue.ts';import {ARMOR_BY_KIND} from '../src/game/armorRules.ts';import {dress} from '../src/scene/human/wardrobe.ts';
test('each age gives something else, every people alike, raiders a step behind, villagers nothing',()=>{
 const {g}=town(0,8);g.fieldOnly=false;const u=g.spawnUnit('swordsman',0,70,0),o=g.spawnUnit('swordsman',3,70,1),r=g.spawnUnit('swordsman',6,70,3),w=g.spawnUnit('worker',9,70,0);const seen=[];
 for(let a=0;a<=10;a++){for(const t of [0,1,3])g.tribe(t).age=a;seen.push(bodyArmor(g,u)?.kind??'-');assert.equal(bodyArmor(g,o)?.kind??'-',seen[a]);assert.equal(bodyArmor(g,r)?.kind,issueFor({...u,team:0},a-1));assert.equal(bodyArmor(g,w),undefined);}
 assert.deepEqual(seen,['-','hideCuirass','scaleCuirass','mail','mail','plate','-','helmet','vest','vest','shell']);assert.equal(ISSUE.length,11);
 g.tribe(0).age=4;const n=armorCombatDamage(g,u,100);assert.ok(Math.abs(n-100*(1-ARMOR_BY_KIND.mail.protection))<.01);assert.equal(wornArmor(g,u),undefined,'nothing is made out of nothing');
 wearArmor(g,u,'plate');assert.equal(bodyArmor(g,u).kind,'plate');g.tribe(0).age=10;assert.equal(bodyArmor(g,u).kind,'shell','old plate is laid aside for better');
});
test('on the battle page nobody is given anything: there the box decides',()=>{const {g}=town(0,8);g.fieldOnly=true;g.tribe(0).age=5;assert.equal(bodyArmor(g,g.spawnUnit('swordsman',0,70,0)),undefined);});
