// BUG-5: trees sway about a third of the old amount (tip drift grows with height squared).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('tree sway constants stay gentle, grass unchanged',()=>{
 const a=readFileSync(new URL('../src/scene/painterVegetationMaterial.ts',import.meta.url),'utf8'),b=readFileSync(new URL('../src/scene/botanicalMaterial.ts',import.meta.url),'utf8');
 assert.ok(Number(/treeSway:([.\d]+)/.exec(a)[1])<=.0025);assert.match(a,/grassSway:\.34/);
 assert.ok(Number(/sway:([.\d]+),flutter/.exec(b)[1])<=.0025);
});
