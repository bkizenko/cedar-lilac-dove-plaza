import test from 'node:test';import {execSync} from 'node:child_process';
test('m',()=>{let o='';try{o=execSync("node --experimental-strip-types --no-warnings --import ./scripts/game-loader.mjs scripts/combat-matchups.mjs 8 'archer v spear heads'",{encoding:'utf8',maxBuffer:1e8});}catch(e){o='FAILED '+(e.stdout||'')+(e.stderr||'').slice(-600);}
throw new Error(o.trim().split('\n').slice(-12).join(' ## '));});
