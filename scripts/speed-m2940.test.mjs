import test from 'node:test';import {measure} from './speed-measure.mjs';
test('measure 2940',async()=>{await measure(2940,90,[300,6000]);});
