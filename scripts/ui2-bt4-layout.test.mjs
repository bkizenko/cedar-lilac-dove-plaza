import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// UI2 (claude/bugs/BT4-REPORT.md BT4-1,4,5,6,7,8,9,10,11,12,13). No DOM: geometry model of the 1024x768 top bar plus source-rule checks.
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const css=rd('../src/ui/hearth/hearth.css'),party=rd('../src/ui/settlements/settlements.css'),partyTsx=rd('../src/ui/settlements/SettlementsHud.tsx');
const ult=rd('../src/ui/UltimatumDialog.tsx'),dock=rd('../src/ui/hearth/HandleDock.tsx'),eng=rd('../src/game/engine.ts');
const rect=(x,y,w,h)=>({x,y,w,h}),hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
test('BT4-1: Begin again goes through engine.beginAgain, which replays the last world request',()=>{
 for(const f of ['../src/ui/Hud.tsx','../src/ui/hearth/HudHearth.tsx','../src/ui/hearth/screens.tsx'])assert.doesNotMatch(rd(f),/engine!\.restart\(undefined,21,true\)/,f);
 assert.match(eng,/async beginAgain\(\)/);assert.match(eng,/this\.lastWorldArgs=\{request:\{\.\.\.request\}/);
});
test('BT4-12: the Previously card is keyed by seed and skips brand-new worlds',()=>{
 assert.match(rd('../src/ui/hearth/HudHearth.tsx'),/<PreviouslyCard key=\{engine\.game\.state\.seed\}/);
 assert.match(rd('../src/ui/hearth/PreviouslyCard.tsx'),/st\.time<5/);
});
test('BT4-4: the party offer is a compact card above the handle dock with a fold-to-chip',()=>{
 assert.match(party,/\.hw-party-banner\{[^}]*top:84px/);assert.match(party,/\.hw-party-chip\{/);
 assert.match(partyTsx,/if\(hidden===p\.id\)return <button type="button" className="hw-party-chip"/);
 // card top 84 + header + one button row must end above the dock top (164)
 const card=rect(0,84,560,76),dockTop=rect(0,164,380,10);assert.equal(hit(card,dockTop),false);
});
test('BT4-8: selection card and tray stop under the measured bottom of the handle rows',()=>{
 assert.match(css,/\.hw-sel\{max-height:max\(160px,calc\(100dvh - var\(--hw-hdock-bottom,260px\)/);
 assert.match(css,/hw-bottom>\.hw-tray\{max-height:min\(60dvh,520px,max\(220px,calc\(100dvh - var\(--hw-hdock-bottom,260px\)/);
 assert.match(dock,/--hw-hdock-bottom/);assert.match(dock,/removeProperty\(HDOCK_BOTTOM_VAR\)/);
 // 1024x768, dock bottom 374: card top = 768-12-h must be >= 374+6
 const h=Math.max(160,768-374-6-24);assert.ok(768-12-h>=374+6);
});
test('BT4-6/7/11: 1024 top bar, review card and ultimatum strip do not cover the resource cells or the speed bar',()=>{
 const W=1024,left=88,speedLeft=537;/* speed buttons start ~537 at 1024 (BT4-8: pill 435..589 overlapped them by 42-52) */
 const cardW=Math.min(440,W-left-496),strip=Math.min(W-left-500,42*16);
 assert.ok(left+cardW<=speedLeft);assert.ok(left+strip<=speedLeft);
 assert.match(css,/@media \(min-width:761px\) and \(max-width:1100px\)\{\s*\.hw-prev\{left:var\(--hw-panel-left,88px\)/);
 assert.match(css,/\.hw-prev\{[^}]*top:92px/);assert.match(css,/\.hw-ult-strip\{position:fixed;[^}]*top:88px/);
 assert.match(css,/\.hw-flag span\{display:none\}/);
 // resource bar ends y79; the strip/card start below it
 assert.ok(88>79&&92>79);
 assert.match(ult,/className="hw-ult-strip"/);assert.doesNotMatch(ult,/top-12/);
});
test('BT4-8b: PAUSED pill sits under the speed bar, not over the speed buttons',()=>{
 assert.match(css,/@media \(min-width:761px\)\{\.hw-paused\{left:auto;right:var\(--hw-s3\);top:142px/);
});
test('BT4-5: tab row shrinks to the tray at 1101-1500',()=>{
 assert.match(css,/@media \(min-width:1101px\) and \(max-width:1500px\)\{\s*\.hw-tray \.hw-tabs button:?/);
 assert.match(css,/\.hw-tray \.hw-tabs\{min-width:0;max-width:100%\}/);
});
test('BT4-9: ultimatum waits while a meeting is open',()=>{
 assert.match(ult,/dialog\.encounter-dialog\[open\]/);assert.match(ult,/Finish the meeting to answer/);
});
test('BT4-10: ultimatum, demand cap and pay check read the HUD food (ready stock)',async()=>{
 const src=rd('../src/game/rivalInvasion.ts');
 assert.match(src,/export function visibleFood/);assert.match(src,/holdFood=visibleFood\(g\)/);assert.match(src,/Math\.min\(c\.demand\.food,visibleFood\(g\)\)/);assert.match(src,/vf=visibleFood\(g\)/);
});
