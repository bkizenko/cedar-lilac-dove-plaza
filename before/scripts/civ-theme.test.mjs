// Every people, also a generated one, gets an interface of its own that can be read.
import test from 'node:test';import assert from 'node:assert/strict';
import {generateCiv} from '../src/game/civGenerator.ts';import {skinFromCiv,listSkins,NEUTRAL_SKIN} from '../src/scene/civSkin.ts';
import {themeOf,contrast} from '../src/ui/theme/civTheme.ts';import {paintFrame,PATTERN} from '../src/ui/theme/civFrame.ts';import {MOTIFS} from '../src/scene/cultureGrammar.ts';
const skins=[NEUTRAL_SKIN,...listSkins(),...Array.from({length:300},(_,i)=>skinFromCiv(generateCiv(500+i*13,i%6,['free','generated','remix'][i%3])))];
test('text can be read on every people\'s panels',()=>{for(const s of skins){const t=themeOf(s);for(const c of [t.text,t.quiet,t.title])assert.ok(contrast(c,t.dress.field)>=4.5,`${s.id} ${c} on ${t.dress.field}: ${contrast(c,t.dress.field).toFixed(2)}`);}});
test('the pattern stands out from its ground',()=>{for(const s of skins){const d=themeOf(s).dress;assert.ok(contrast(d.raised,d.painted?d.ground:d.base)>=1.5,`${s.id} ${JSON.stringify(d)}`);}});
test('peoples do not share one interface',()=>{const seen=new Set(skins.map(s=>JSON.stringify(themeOf(s).dress)));assert.ok(seen.size>skins.length*.97,`${seen.size} of ${skins.length}`);assert.ok(new Set(skins.map(s=>themeOf(s).dress.stuff)).size===4);});
test('every pattern is a real pattern: neither empty nor solid',()=>{for(const m of MOTIFS){let n=0;for(let i=0;i<60;i++)for(let j=0;j<30;j++){const v=PATTERN[m](i/20,(j+.5)/30);assert.ok(v>=0&&v<=1.001,m);n+=v>.5?1:0;}assert.ok(n>120&&n<1500,`${m} ${n}`);}});
test('the same people always gets the same panel, quickly enough',()=>{const d=themeOf(skins[4]).dress,s={width:760,height:112,band:18,sides:'top',scale:1};const a=paintFrame(d,s),t=performance.now(),b=paintFrame(d,s);assert.deepEqual(a.data,b.data);assert.ok(performance.now()-t<700);});
