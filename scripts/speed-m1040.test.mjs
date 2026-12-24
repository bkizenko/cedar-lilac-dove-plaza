import test from 'node:test';import {measure} from './speed-measure.mjs';
test('measure 1040',async()=>{await measure(1040,90,[300,6000]);});
