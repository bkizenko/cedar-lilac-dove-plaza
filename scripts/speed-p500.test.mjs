import test from 'node:test';import {measure} from './speed-measure.mjs';
test('measure 500 people',async()=>{await measure(2080,500,[240,700]);});
