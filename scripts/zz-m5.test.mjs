import test from 'node:test';import {execSync} from 'node:child_process';
test('m',()=>{let o='';try{o=execSync("env -u NODE_TEST_CONTEXT node --experimental-strip-types --no-warnings --import ./scripts/game-loader.mjs scripts/craft-field.mjs 12 'iron foot'",{encoding:'utf8',maxBuffer:1e8});}catch(e){o='FAILED '+(e.stdout||'')+(e.stderr||'').slice(-600);}
throw new Error(o.trim().split('\n').slice(-40).join(' ## '));});
