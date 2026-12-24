import test from 'node:test';import {measure} from './speed-measure.mjs';
test('measure 300 people',async()=>{await measure(2080,300,[240,700]);});
