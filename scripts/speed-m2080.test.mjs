import test from 'node:test';import {measure} from './speed-measure.mjs';
test('measure 2080',async()=>{await measure(2080,90,[300,6000]);});
