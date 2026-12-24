import test from 'node:test';import {measure} from './speed-measure.mjs';
test('measure 100 people',async()=>{await measure(2080,100,[240,3000]);});
