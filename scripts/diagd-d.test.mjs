import test from 'node:test';import {doors} from './diag-doors.mjs';test('doors d 345',{timeout:880000},()=>doors(345,{preset:'highland'}));
