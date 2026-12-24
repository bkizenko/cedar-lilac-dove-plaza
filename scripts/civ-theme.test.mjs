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
test('the glass look touches nothing outside itself: every rule asks for the glass look',async()=>{
 const {readFileSync}=await import('node:fs');const css=readFileSync(new URL('../src/ui/theme/glassLook.css',import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
 let depth=0,head='';for(const c of css){if(c==='{'){const h=head.trim();if(depth===0&&!h.startsWith('@'))assert.match(h,/^:root:not\(\[data-hw-ui\]\)\[data-hw-glass\]/,h);if(depth===1&&/^:root/.test(h))assert.match(h,/\[data-hw-glass\]/,h);depth++;head='';}else if(c==='}'){depth--;head='';}else if(c===';')head='';else head+=c;}
 assert.equal(depth,0);
});
test('buttons and writing on the glass read for every people',async()=>{const {GLASS_VARS}=await import('../src/ui/theme/glassLook.ts');
 for(const s of skins){const t=themeOf(s),v=GLASS_VARS(t),btn=v['--btn'].match(/#[0-9a-f]{6}/g);for(const b of btn)assert.ok(contrast(v['--btn-ink'],b)>=4.5,`${s.id} button ${v['--btn-ink']} on ${b} ${contrast(v['--btn-ink'],b).toFixed(2)}`);
  for(const g of t.glass)for(const k of ['--hw-text','--hw-dim','--hw-gold-2','--hw-good','--hw-bad','--hw-warn'])assert.ok(contrast(v[k],g)>=4.2,`${s.id} ${k} ${v[k]} on ${g} ${contrast(v[k],g).toFixed(2)}`);}});
