import test from 'node:test';import {measure} from './speed-measure.mjs';
test('measure 1000 people',async()=>{await measure(2080,1000,[240,700]);});
