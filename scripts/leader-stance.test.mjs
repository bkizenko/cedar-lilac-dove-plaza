// A leader's body says how things stand between you: checked in numbers, not in pictures.
import test from 'node:test';import assert from 'node:assert/strict';
import {after,answers,bearing,feelingOf,moveFor,warmth} from '../src/ui/relations/stance.ts';
const calm=feelingOf({trust:.4,grievance:.1}),friend=feelingOf({trust:.9}),foe=feelingOf({grievance:.9,hostile:true,fear:0}),cowed=feelingOf({grievance:.6,fear:1});
test('a friend sits open handed, an enemy stands with a hand on the blade, the frightened bend',()=>{
 assert.equal(bearing(calm).stand,0);assert.ok(bearing(friend).open>.5&&bearing(friend).weapon===0);assert.equal(bearing(foe).stand,1);assert.ok(bearing(foe).weapon>.7);assert.equal(bearing(foe).sky,'storm');
 assert.ok(bearing(cowed).lean>.15&&bearing(cowed).chin>.1);assert.ok(bearing(foe).chin<0);});
test('hate without war turns the body away, and nobody turns from a friend',()=>{assert.ok(bearing(feelingOf({grievance:.8,fear:0})).turn>.2);assert.equal(bearing(friend).turn,0);});
test('what is offered is answered by how they feel, and the body says which',()=>{assert.ok(answers(friend,'pact')&&!answers(foe,'pact')&&!answers(foe,'trade'));assert.deepEqual(moveFor(friend,'trade',true),['nod']);assert.ok(moveFor(calm,'pact',false).includes('refuse'));assert.ok(moveFor(foe,'peace',false).includes('weapon'));assert.ok(answers(cowed,'threat')&&!answers(foe,'threat'));});
test('gifts warm, threats sour',()=>{assert.ok(warmth(after(calm,'gift',true))>warmth(calm));assert.ok(warmth(after(calm,'threat',false))<warmth(calm));assert.equal(after(foe,'peace',true).war,false);});
