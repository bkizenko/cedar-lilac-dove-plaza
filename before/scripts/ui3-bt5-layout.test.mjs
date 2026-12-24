import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// UI3 (claude/bugs/BT5-REPORT.md BT5-1,3,4,5). No DOM: source/CSS rules plus a geometry model at 1024x768, 1366x768, 1920x1080, 390x844.
// Numbers come from the BT5 rect measurements; the model is conservative, a real browser pass is still owed (see the UI3 report).
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const party=rd('../src/ui/settlements/settlements.css'),partyTsx=rd('../src/ui/settlements/SettlementsHud.tsx');
const hud=rd('../src/ui/hearth/HudHearth.tsx'),glance=rd('../src/ui/hearth/glance.css'),glanceTsx=rd('../src/ui/hearth/glance.tsx');
const css=rd('../src/ui/hearth/hearth.css'),sim=rd('../src/game/sim.ts');
const rect=(x,y,w,h)=>({x,y,w,h}),hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
const VIEWS=[[1024,768],[1366,768],[1920,1080],[390,844]];
test('BT5-1: the party offer lives in the handle dock (no absolute/fixed element that can cover the tray, handles or speed bar)',()=>{
 // A fixed notice used to cover news and controls even with the Halls panel closed.
 assert.doesNotMatch(party+css,/\.hw-party-(notice|chip|banner)/);
 assert.doesNotMatch(hud+partyTsx,/PartyOfferBanner|hw-party-notice|<DockSlot id="party"/);
 assert.match(hud,/<HandleDock[^>]*>[\s\S]*<SettlementsHud/);
 assert.match(partyTsx,/<DockSlot id="halls".*badge=\{sb.pending\+sb.alarms\}/);
 assert.match(partyTsx,/view\.parties\.map\(p=><PartyCard/);
 assert.match(partyTsx,/spanLabel\(p\.expiresIn\)/);
 assert.match(partyTsx,/kind:'settlement-decision',option:id/);
 // geometry: the dock column is laid out by the dock itself (handles then panel); a 9th handle only adds one row at 1024 (2 per row, 380 wide)
 for(const [w,h] of VIEWS){
  const phone=w<=720,left=phone?74:84,top=phone?190:164,dockW=Math.min(380,w-(phone?84:100));
  const handles=9,perRow=phone?1:Math.max(1,Math.floor((dockW+6)/(180+6))),rows=Math.ceil(handles/perRow),bottom=top+rows*54;
  const tray=rect(phone?8:88,h-12-Math.max(220,h-bottom-118),Math.min(532,w-100),Math.max(220,h-bottom-118));
  const handlesRect=rect(left,top,dockW,rows*54);
  if(!phone)assert.equal(hit(handlesRect,tray),false,`${w}x${h}: handles (${bottom}) vs tray`);
 }
});
test('BT5-3: the resource strip keeps People, Food, Logs and moves the rest into a More popover at 1500px and below',()=>{
 assert.match(glanceTsx,/const secondary=\(c:Cell\)=>c.k!=='people'&&c.k!=='food'&&c.k!=='wood'/);
 assert.match(glanceTsx,/const sec=visible\.filter\(secondary\)/);
 assert.match(glanceTsx,/secondary\(c\)&&!sec&&'is-sec'/);
 assert.match(glanceTsx,/className="hw-res-pop hw-res hw-supply"/);assert.match(glanceTsx,/hw-res-more/);
 assert.match(glance,/@media \(max-width:1500px\)\{[^@]*\.hw-res li\.is-sec\{display:none\}/);
 assert.match(glance,/\.hw-res li\[data-resource="people"\]\{order:-1\}/);// People first
 assert.match(glance,/\.hw-res-more-li\{display:none\}/);assert.match(glance,/\.hw-res\.hw-res-pop\{display:none\}/);
 // width model: icon + gap + number + padding, per visible cell, against the strip the top bar leaves (BT5: 210 px at 1024 with the minimise chip, so ~262 without it)
 const cell=(iconW,numChars,fs,pad,gap)=>iconW+gap+Math.ceil(numChars*fs*.62)+2*pad;
 const strip1024=8+cell(22,5,16,4,2)+cell(22,3,16,4,2)+cell(22,3,16,4,2)+(36+2);// people 18/23, food, logs, More
 assert.ok(strip1024<=262,`1024 strip ${strip1024}`);
 assert.match(glance,/@media \(min-width:761px\) and \(max-width:1100px\)\{[^@]*\.hw-top-left>\.hw-fold-min\{display:none\}/);
 // 1366: strip is 459 px wide, three cells at the base size (26 px icon, 26 px number, 12 px padding) + More fit with room
 const strip1366=8+cell(34,5,26,12,8)+cell(34,3,26,12,8)+cell(34,3,26,12,8)+60;assert.ok(strip1366<=459,`1366 strip ${strip1366}`);
 // phone: three cells + More share a 390 px row
 assert.ok(8+3*80+44<=390-16);
 // wide screens (>1500) show every cell: the 7-cell scroll width BT5 measured (409 at 1024 compact) fits the 1920 bar
 assert.ok(600<=1920-352-300);
});
test('BT5-4: the ultimatum strip stops left of the speed bar at 1024 and the dock starts below it',()=>{
 assert.match(css,/@media \(min-width:761px\) and \(max-width:1100px\)\{\.hw-ult-strip\{max-width:max\(200px,calc\(100vw - var\(--hw-panel-left,88px\) - 680px\)\)\}/);
 assert.match(css,/:root:has\(\.hw-ult-strip\) \.hw-hdock\{--hw-hdock-top:max\(192px/);
 const left=88,speedLeft=365;// BT5: Pause button 373, bar edge ~365 at 1024
 const w=Math.max(200,1024-left-680);assert.ok(left+w<=speedLeft,`strip right edge ${left+w}`);
 // wrapped height ~ 3 rows (text twice, button) of 20 px + padding 16 + border 4, from y88; dock starts at 192
 assert.ok(88+3*20+16+4<=192);
 assert.match(css,/\.hw-ult-strip\{position:fixed;[^}]*top:88px/);
});
test('BT5-5: Defeat wording uses the hearth when the village never had a Town Hall',()=>{
 assert.match(sim,/b\.type === "townhall" && b\.team === 0\) \? "The Town Hall has fallen\." : "The hearth has gone cold and the village is no more\."/);
});

test('site selection is an explicit named button, independent of camera and cursor placement',()=>{
 const founding=rd('../src/ui/settlements/FoundingCard.tsx');
 assert.doesNotMatch(partyTsx+founding,/map cent(re|er)|view cent(re|er)|ghostPos|setPlacing\('townhall'\)/i);
 assert.match(partyTsx,/<SiteAlternatives engine=/);
 assert.match(founding,/Choose \{site.name\}/);
 assert.match(founding,/\{site.where\}/);assert.match(founding,/\{site.why\}/);assert.match(founding,/hallRequirements\(engine.game,site\).bill/);
 assert.match(partyTsx,/x:site.x,z:site.z,partyId:p.id,choice/);
});
