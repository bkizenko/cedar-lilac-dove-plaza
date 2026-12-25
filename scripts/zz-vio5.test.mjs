import test from 'node:test';import {execFileSync} from 'node:child_process';
test('v',()=>{const o=execFileSync(process.execPath,['--experimental-strip-types','--no-warnings','--import','./scripts/game-loader.mjs','scripts/violence.mjs',...'raid 150 0 1'.split(' ')],{encoding:'utf8',maxBuffer:1e8});
const r=o.split('\n').filter(l=>l[0]==='{').map(l=>JSON.parse(l)),s=k=>r.reduce((n,x)=>n+(x[k]||0),0);
throw new Error('raid 150 0 1 runs '+r.length+' died '+s('died')+' down '+s('down')+' taken '+s('taken')+' foeDied '+s('foeDied')+' foeDown '+s('foeDown')+' loot '+s('loot')+' fires '+s('fires')+' halls '+r.filter(x=>x.hall).length+' ours '+r.filter(x=>x.ours).length);});
