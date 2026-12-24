import test from 'node:test';import {sceneMeasure} from './speed-scene.mjs';
test('scene',async()=>{await sceneMeasure([2080,1040]);});
