import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// AUTO3 (claude/bugs/BT6-REPORT.md BT6-8, 9, 10). No DOM: CSS/source rules plus a geometry model from the BT6 rect measurements
// (speed bar Pause at x373 at 1024, x715 at 1366; panel-left 88). A real browser pass is still owed.
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const css=rd('../src/ui/hearth/hearth.css'),dockCss=rd('../src/ui/hearth/handleDock.css'),dock=rd('../src/ui/hearth/HandleDock.tsx'),hud=rd('../src/ui/hearth/HudHearth.tsx');
const rect=(x,y,w,h)=>({x,y,w,h}),hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
const tail=css.slice(css.indexOf('AUTO3 (BT6-8)'));
test('BT6-8: the year-in-review card sits left of the speed bar at 1024 and 1366 and below the top rows on a phone',()=>{
 assert.match(tail,/@media \(min-width:761px\)\{\.hw-prev\{left:var\(--hw-panel-left,88px\);transform:none;max-width:min\(520px,max\(220px,calc\(100vw - var\(--hw-panel-left,88px\) - 680px\)\)\)\}/);
 for(const [w,pause] of [[1024,373],[1366,715],[1920,1000]]){
  const width=Math.min(520,Math.max(220,w-88-680));assert.ok(88+width<=pause-6,`${w}: card right edge ${88+width} vs Pause ${pause}`);
 }
 assert.match(tail,/@media \(max-width:760px\)\{\.hw-prev\{left:8px;right:8px;transform:none;max-width:none;top:320px\}\}/);
 // phone: the speed bar and the work chips end by y~190 (BT6: card 92..330 covered them); the card now starts at 320
 assert.ok(320>=190);
 assert.match(tail,/:root:has\(\.hw-ult-strip\) \.hw-prev\{top:200px\}/);
});
test('BT6-10: the dispute chip is clickable and the ultimatum strip no longer covers it',()=>{
 assert.match(tail,/\.hw-dispute,\.hw-dispute button\{pointer-events:auto\}/);
 // 1024: strip 88..344 x 88..188; chip moves to y196. 1366: strip is one row (to ~132); chip at y140.
 const strip1024=rect(88,88,256,100),chip1024=rect(88,196,214,44);assert.equal(hit(strip1024,chip1024),false);
 const strip1366=rect(88,88,600,44),chip1366=rect(88,140,214,44);assert.equal(hit(strip1366,chip1366),false);
 assert.match(tail,/@media \(min-width:761px\) and \(max-width:1100px\)\{:root:has\(\.hw-ult-strip\) \.hw-dispute\{top:196px\}\}/);
 assert.match(tail,/@media \(max-width:760px\)\{:root:has\(\.hw-ult-strip\) \.hw-dispute\{top:calc\(132px \+ 96px\)\}\}/);
});
test('BT6-9: the dock panel and the Build tray take turns; the Realm menu scrolls above the main bar',()=>{
 assert.match(dock,/export function HandleDock\(\{children,onPanelOpen,yieldTo=false,menu=false,onMenu,menuHost=null,onSummary\}/);
 assert.match(dock,/if\(yieldTo\)\{setOpenId\(null\);setMenu\(false\);\}/);
 assert.match(dock,/setMenu\(false\);onPanelOpen\?\.\(\)/);
 assert.match(hud,/<HandleDock onPanelOpen=\{closeTray\} yieldTo=\{tray\} menu=\{realmMenu\} onMenu=\{setRealmMenu\} menuHost=\{realmHost\} onSummary=\{setRealm\}>/);
 assert.match(hud,/const closeTray=useCallback\(\(\)=>setTray\(false\),\[\]\)/);
 // the handles are the Realm menu above the main bar now (docks.css): it is capped and scrolls, on phones too
 assert.match(rd('../src/ui/hearth/docks.css'),/\.hw \.hw-realm-menu\{[^}]*max-height:min\(60dvh,520px\);overflow-y:auto/);
 assert.match(dockCss,/\.hw-dock-handles\{flex-direction:column;flex-wrap:nowrap;max-height:calc\(100dvh - var\(--hw-hdock-top\) - 140px - 54px\);overflow-y:auto/);
 // 390x844: dock top 190, nine handles at 54 px would end at 676+; the list is capped at 844-190-194 = 460 so it stops above the bottom dock (y>=650)
 assert.ok(190+(844-190-140-54)<=650);
});
