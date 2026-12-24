import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {meetingSizes,placeMeeting,fixedHeight,SHRINK,MEET} from '../src/ui/meetingPlace.ts';
// UI7 (BT13-4). The UI6 tests used a modelled height; these read the REAL stylesheet and sources: the speech region is the only scroller, the replies sit outside it and never shrink,
// the card floor comes from the measured height, and Escape / a visible button dismisses the card.
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const css=rd('../src/ui/leaderScreen.css').replace(/\/\*[\s\S]*?\*\//g,''),lsx=rd('../src/ui/LeaderScreen.tsx'),enc=rd('../src/ui/EncounterDialog.tsx');
/** Declarations of every top-level rule whose selector list contains `sel` (exact, after dropping a leading ":root "). */
function decls(sel){
 const out={};
 for(const m of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)){
  const sels=m[1].split(',').map(x=>x.trim().replace(/^:root\s+/,''));
  if(!sels.includes(sel))continue;
  for(const d of m[2].split(';')){const i=d.indexOf(':');if(i>0)out[d.slice(0,i).trim()]=d.slice(i+1).trim();}
 }
 return out;
}
const D=s=>decls('.encounter-docked '+s);
test('the speech region is the scroller: overflow-y:auto, shrinkable, with a real minimum',()=>{
 const t=D('.ls-talk');
 assert.equal(t['overflow-y'],'auto');assert.match(t.flex,/^1 1 auto$/);assert.equal(t['min-height'],'72px');
});
test('the replies are outside the scrolling speech region and never shrink',()=>{
 const r=D('.ls-replies');assert.equal(r.flex,'0 0 auto');
 const a=lsx.indexOf('className="ls-talk"'),close=lsx.indexOf('</div>',lsx.indexOf('<TongueChip',a)),b=lsx.indexOf('className="ls-replies"');
 assert.ok(a>0&&b>close,'ls-replies comes after ls-talk closes (it is a sibling, not a child)');
 assert.equal((lsx.match(/className="ls-replies"/g)||[]).length,2,'both the text replies and the gesture choices are pinned');
 assert.equal(D('.ls-opts').flex,'none');
});
test('the panel never clips: it scrolls as a last resort, is not overflow:hidden, and stretches to the card width',()=>{
 const p=D('.ls-panel');
 assert.equal(p['overflow-y'],'auto');assert.notEqual(p.overflow,'hidden');assert.equal(p['align-self'],'stretch');assert.equal(p['min-height'],'0');
 assert.equal(D('.ls-line').flex,'none');assert.notEqual(D('.ls-line').overflow,'auto');
 assert.match(D('.ls-sub')['overflow-y'],/auto/);assert.equal(D('.ls-sub')['min-height'],'140px');
});
test('the replies lay out in a grid of at least two columns where the card is 380 wide',()=>{
 const o=D('.ls-opts');assert.equal(o.display,'grid');
 const min=+/minmax\((\d+)px/.exec(o['grid-template-columns'])[1],inner=380-20;
 assert.ok(Math.floor((inner+6)/(min+6))>=2,`${min}px columns: ${Math.floor((inner+6)/(min+6))} per row`);
});
test('SHRINK minimums in meetingPlace.ts equal the CSS min-heights',()=>{
 for(const {css:sel,min} of SHRINK)assert.equal(decls('.encounter-docked '+sel)['min-height'],min+'px',sel);
});
test('the card floor comes from the measured height: BT13-4 numbers (scrollHeight 502, speech 150) never size the card below the replies',()=>{
 const floor=fixedHeight(502,[{h:150,min:48}]);assert.equal(floor,400);
 for(const w of [380,320,264,240]){
  const sizes=meetingSizes(1024,()=>502,()=>floor);
  assert.ok(sizes.every(s=>s.h>=Math.min(floor,MEET.maxH)),`${w}: every candidate >= ${floor}`);
 }
 // the old behaviour (no floor) offered a 260 px card for 502 px of content, which is what clipped the replies at 1024x768
 assert.ok(meetingSizes(1024,()=>502).some(s=>s.h===260));
 assert.ok(!meetingSizes(1024,()=>502,()=>floor).some(s=>s.h===260));
 // short content keeps its natural height
 assert.deepEqual(meetingSizes(1024,()=>200,()=>200).filter(s=>s.w===380),[{w:380,h:200}]);
 assert.equal(fixedHeight(300,[{h:30,min:48}]),300);
 assert.equal(fixedHeight(500,[{h:150,min:48},{h:100,min:96}]),500-102-4);
});
test('a placed card is never shorter than the measured floor even when space is tight',()=>{
 const sizes=meetingSizes(1024,()=>420,()=>330),p=placeMeeting({w:1024,h:768},[],sizes);
 assert.ok(p.ok&&p.h>=330);
});
test('the measured height (not a formula) drives placement; Escape and a visible button dismiss',()=>{
 assert.match(enc,/getBoundingClientRect\(\)\.height/);assert.match(enc,/fixedHeight\(/);assert.match(enc,/offsetHeight/);
 assert.match(enc,/useEscapeClose\(dismiss,running\)/);assert.match(enc,/answerEncounter\(engine\.game,'observe'\)/);
 assert.match(enc,/onDismiss=\{running\?dismiss:undefined\}/);
 assert.match(lsx,/className="ls-dismiss"/);assert.match(lsx,/onClick=\{onDismiss\}/);
 assert.ok(decls('.ls-dismiss')['min-height']);
});
