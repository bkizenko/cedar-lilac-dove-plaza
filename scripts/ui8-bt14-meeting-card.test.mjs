import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {meetingSizes,placeMeeting,MEET} from '../src/ui/meetingPlace.ts';
import {knowledgeReport} from '../src/game/knowledge.ts';
// UI8 (BT14-2/3/5/7). Reads the REAL stylesheets and sources.
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const strip=t=>t.replace(/\/\*[\s\S]*?\*\//g,'');
const css=strip(rd('../src/ui/leaderScreen.css')),styles=strip(rd('../src/styles.css')),enc=rd('../src/ui/EncounterDialog.tsx');
function rules(src,sel){const out=[];for(const m of src.matchAll(/([^{}@]+)\{([^{}]*)\}/g)){if(!m[1].split(',').map(x=>x.trim()).includes(sel))continue;const o={};for(const d of m[2].split(';')){const i=d.indexOf(':');if(i>0)o[d.slice(0,i).trim()]=d.slice(i+1).trim();}out.push(o);}return out;}
test('BT14-7: the x is a 28-32 px corner icon and its rule outranks styles.css `.encounter-dialog button` (display:block;width:100%)',()=>{
 const g=rules(styles,'.encounter-dialog button')[0];assert.equal(g.width,'100%');
 const d=rules(css,':root .encounter-dialog .ls-dismiss')[0];assert.ok(d,'override rule exists (3 classes + :root beats 1 class + 1 element)');
 for(const k of ['width','min-width','height','min-height']){const v=parseInt(d[k]);assert.ok(v>=28&&v<=32,`${k} ${d[k]}`);}
 assert.equal(d.padding,'0');assert.equal(d['margin'],'0 0 0 auto');
 // BT15-1: hearth.css `:root:not([data-hw-ui]) .encounter-dialog button{min-height:var(--hw-hit)}` is (0,3,1); the 0,3,0 rule lost and the x was 30x52.
 const h=rd('../src/ui/hearth/hearth.css'),hit=rules(strip(h),':root:not([data-hw-ui]) .encounter-dialog button')[0];assert.match(hit['min-height'],/--hw-hit/);
 const n=rules(css,':root:not([data-hw-ui]) .encounter-dialog .ls-dismiss')[0];assert.ok(n,'higher-specificity (0,4,0) dismiss rule');
 assert.equal(parseInt(n['min-height']),30);assert.equal(parseInt(n.height),30);
 const b=rules(css,':root:not([data-hw-ui]) .encounter-docked .ls-back')[0];assert.ok(b&&parseInt(b['min-height'])<=32,'BT15-2: Back bar stays 32 px under the hearth hit rule');
});
test('BT14-3: the card may grow taller than 420 when the viewport has room, and the speech/sub-panel keep real minimums',()=>{
 assert.ok(MEET.tall>=560&&MEET.tall>MEET.maxH);
 const nat=w=>w>=380?560:700;const tall=meetingSizes(1440,nat,()=>200,Math.min(MEET.tall,900-MEET.top-MEET.edge));
 assert.equal(tall[0].w,380);assert.ok(tall[0].h>420&&tall[0].h<=MEET.tall,'tallest candidate '+tall[0].h);
 const dflt=meetingSizes(1440,nat,()=>200);assert.ok(dflt[0].h<=MEET.maxH,'default cap unchanged');
 const talk=rules(css,':root .encounter-docked .ls-talk')[0],sub=rules(css,':root .encounter-docked .ls-sub')[0],back=rules(css,':root .encounter-docked .ls-back')[0];
 assert.ok(parseInt(talk['min-height'])>=72);assert.ok(parseInt(sub['min-height'])>=140);assert.ok(parseInt(back['min-height'])<=32,'Back bar compact');
 assert.equal(rules(css,':root .encounter-docked .fc-body.fc-compact')[0].overflow,'visible','only .ls-sub scrolls, no inner 151 px scroller');
});
test('BT14-2: a narrow candidate whose replies need more than 420 px is not capped to 420 (replies stay inside); 1024x768 picks the widest that fits',()=>{
 const floor=w=>w<=240?470:300,nat=w=>w<=240?520:420;
 const s=meetingSizes(1024,nat,floor,Math.min(MEET.tall,768-MEET.top-MEET.edge));
 for(const z of s)assert.ok(z.h>=Math.min(floor(z.w),664),`${z.w}x${z.h} keeps the floor`);
 const old=meetingSizes(1024,nat,floor);assert.ok(old.some(z=>z.w===240&&z.h<470),'(the capped default is what clipped replies)');
 const p=placeMeeting({w:1024,h:768},[],s);assert.equal(p.w,380);assert.ok(p.y+p.h<=768-MEET.edge);
});
test('BT14-2: placement re-measures after layout (rAF twice, fonts.ready, ResizeObserver) and re-checks every reply sits inside the dialog',()=>{
 assert.match(enc,/requestAnimationFrame\(\(\)=>\{fit\(true\);requestAnimationFrame\(\(\)=>fit\(true\)\)/);
 assert.match(enc,/document\.fonts\?\.ready/);assert.match(enc,/new ResizeObserver/);
 assert.match(enc,/\.ls-replies button/);assert.match(enc,/boost/);assert.match(enc,/MEET\.tall/);
 assert.equal(rules(css,':root .encounter-docked .ls-panel')[0]['overflow-y'],'auto','the panel scrolls as the last resort');
});
test('BT14-5: the Cultivate row names what the click does (found the first hall), not "Place town hall"',()=>{
 const src=rd('../src/game/knowledge.ts');assert.doesNotMatch(src,/Choose a town hall site/);assert.match(src,/Found the first hall/);
 assert.match(src,/placement:type as BldType/);
});
