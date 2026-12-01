import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// No DOM here, so this is a geometry model of the desktop HUD (numbers copied from hearth.css) plus source checks that the rules exist (claude/bugs/BROWSER-REPORT.md BT1-2..6).
const css=readFileSync(new URL('../src/ui/hearth/hearth.css',import.meta.url),'utf8');
const dock=readFileSync(new URL('../src/ui/hearth/handleDock.css',import.meta.url),'utf8');
const roads=readFileSync(new URL('../src/ui/hearth/roadsCard.tsx',import.meta.url),'utf8');
const know=readFileSync(new URL('../src/ui/KnowledgePanel.tsx',import.meta.url),'utf8');
const rect=(x,y,w,h)=>({x,y,w,h}),hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
const EDGE=12,LEFT=EDGE+64+12;
// Right-hand obstacles: minimap (300 wide above 1100, 240 at or below; bottom 12 / 96) and the notes column (380 wide, 176 down).
const obstacles=(w,h)=>({map:rect(w-EDGE-(w<=1100?240:300),h-(w<=1100?112:EDGE)-300,w<=1100?240:300,300),notes:rect(w-EDGE-380,176,380,Math.max(0,h-176-330))});
// Tray and placement widths as the CSS now computes them.
const trayRect=(w,h)=>{const mid=w<=1100,bw=w-LEFT-EDGE,tw=mid?Math.min(760,bw,w-LEFT-EDGE-392):Math.min(760,bw-430-300-24);const x=mid?LEFT:LEFT+430+12+(bw-430-300-24-tw)/2,th=Math.min(.6*h,520);return rect(x,h-EDGE-86-8-th,tw,th);};
const placeRect=(w,h)=>{const mid=w<=1100,bw=w-LEFT-EDGE,pw=mid?Math.min(880,bw,w-LEFT-EDGE-264):Math.min(880,bw-300-12),x=mid?LEFT:LEFT+(bw-300-12-pw)/2,ph=Math.min(.36*h,300);return rect(x,h-EDGE-86-8-ph,pw,ph);};
for(const [w,h] of [[1024,768],[1366,768],[1920,1080]]){
 test(`${w}x${h}: tray and placement card clear of the minimap`,()=>{
  const o=obstacles(w,h);
  assert.equal(hit(trayRect(w,h),o.map),false,'tray vs minimap');
  assert.equal(hit(placeRect(w,h),o.map),false,'placement card vs minimap');
 });
 if(w<=1100)test(`${w}x${h}: tray clear of the notes column`,()=>assert.equal(hit(trayRect(w,h),obstacles(w,h).notes),false));
}
test('CSS carries the LAY1 rules',()=>{
 assert.match(css,/\.hw:has\(\.hw-tray\) \.hw-hint,\.hw:has\(\.hw-place\) \.hw-hint\{display:none\}/);
 assert.match(css,/@media \(min-width:761px\) and \(max-width:1100px\)\{[^}]*\.hw-bottom>\.hw-tray\{grid-column:1\/-1;[^}]*392px/);
 assert.match(css,/\.hw-bottom>\.hw-place\{grid-column:1\/3\}/);
 assert.match(css,/\.hw-tray \.hw-tabs button:not\(\[aria-selected=true\]\) span\{display:none\}/);
 assert.match(css,/\.hw:has\(\.hw-hdock:not\(\[hidden\]\)\) \.hw-sel\{max-height:/);
 assert.match(css,/\.hw \.hw-tut,\.hw \.hw-tut-chip\{left:var\(--hw-panel-left/);
});
test('handle dock starts below the Road stops card',()=>{
 assert.match(dock,/--hw-hdock-top:max\(164px,calc\(var\(--hw-roads-bottom,0px\) \+ 6px\),calc\(var\(--hw-goals-bottom,0px\) \+ 6px\)\)/);assert.match(css,/\.hw \.hw-goals\{left:var\(--hw-panel-left/);
 assert.match(roads,/--hw-roads-bottom/);assert.match(roads,/removeProperty\('--hw-roads-bottom'\)/);
});
test('Ages skill buttons wrap instead of truncating; the percent stays with its bar',()=>{
 assert.doesNotMatch(know,/max-w-36 truncate/);assert.match(know,/inline-flex items-center gap-1\.5 whitespace-nowrap"><progress/);
});
test('houseLabel never shows a bare team index (Council read "House 0")',async()=>{
 const {houseLabel}=await import('../src/game/rulersView.ts');
 assert.equal(houseLabel('0','Cedar band'),'Cedar band');assert.equal(houseLabel('0',undefined),'your people');assert.equal(houseLabel('Ashford','x'),'Ashford');
});
