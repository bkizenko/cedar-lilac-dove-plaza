// L1: same seed gives the same genomes and words; no clock or Math.random (design section 11).
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {buildWorldLanguages,word,plural,CONCEPTS,outlandGenome,sampleGenome} from '../src/game/languages/index.ts';

const camps=[{team:0,x:-300,z:100},{team:1,x:200,z:-250},{team:2,x:350,z:300}];
test('same seed gives the same genomes and the same words',()=>{
 const a=buildWorldLanguages(77,camps,['A','B','C']),b=buildWorldLanguages(77,camps,['A','B','C']);
 assert.deepEqual(a,b);
 for(const g of a.langs)for(const c of CONCEPTS)assert.equal(word(g,c),word(structuredClone(g),c));
 assert.notDeepEqual(buildWorldLanguages(78,camps).langs.map(l=>l.feats),a.langs.map(l=>l.feats));
 assert.deepEqual(outlandGenome(5,3,'x',1040,'Far'),outlandGenome(5,3,'x',1040,'Far'));
 assert.equal(plural(a.langs[0],'child'),plural(a.langs[0],'child'));
});
test('words are non-empty, lowercase letters, and unlisted concepts still render',()=>{
 const g=sampleGenome(9,0,0,{x:0,z:0},'n');
 for(const c of [...CONCEPTS,'zebra','unlisted thing'])assert.match(word(g,c),/^[a-z]+$/,c);
 assert.equal(word(g,'zebra'),word(g,'zebra'));
});
test('a new worldgen-21 game builds identical languages for the same seed and none when off',()=>{
 const mk=(req)=>{const g=new Game();g.reset(21,21,req);return g;};
 const a=mk({languagesVersion:1}),b=mk({languagesVersion:1});
 assert.deepEqual(a.state.languages,b.state.languages);
 const L=a.state.languages;assert.equal(L.version,1);assert.ok(L.langs.length>=2);
 for(const c of a.world.camps)assert.ok(L.byTeam[String(c.team)]!==undefined,'team '+c.team);
 assert.equal(mk({}).state.languages,undefined);assert.equal(mk({languagesVersion:0}).state.languages,undefined);
});
test('the language module uses no clock and no Math.random',()=>{
 const dir=new URL('../src/game/languages/',import.meta.url);
 for(const f of readdirSync(dir)){const t=readFileSync(new URL(f,dir),'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,'');assert.ok(!/Math\.random|Date\.now|performance\.now|new Date/.test(t),f);}
});
