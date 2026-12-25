import test from 'node:test';import {natural} from './diag-jams.mjs';test('jams d 345 x',{timeout:880000},()=>natural(345,{preset:'highland'}));
