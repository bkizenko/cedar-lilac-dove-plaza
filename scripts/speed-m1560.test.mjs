import test from 'node:test';import {measure} from './speed-measure.mjs';
test('measure 1560',async()=>{await measure(1560,90,[300,6000]);});
