import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {placeTip,TIP_MARGIN} from '../src/ui/tooltipPlace.ts';
import {publishRecap,clearRecap,recapNotes,expireRecap,RECAP_TTL_MS} from '../src/ui/hearth/recapStore.ts';
import {dockLayout,DOCK} from '../src/ui/hearth/handleDockModel.ts';
// UI5 (claude/bugs/BT10-REPORT.md BT10-2, 3, 4, 6, 8). Source/CSS rules plus a geometry model at 1024x768 and 1440x900; a real browser pass is still owed.
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const prev=rd('../src/ui/hearth/PreviouslyCard.tsx'),away=rd('../src/ui/WhileAwayDigest.tsx'),loaded=rd('../src/ui/LoadedSaveCard.tsx'),old=rd('../src/ui/hearth/OldSaveNoteCard.tsx');
const hud=rd('../src/ui/hearth/HudHearth.tsx'),parts=rd('../src/ui/hearth/parts.tsx'),css=rd('../src/ui/hearth/hearth.css'),ls=rd('../src/ui/leaderScreen.css'),enc=rd('../src/ui/EncounterDialog.tsx'),tip=rd('../src/ui/GameTooltip.tsx');
const rect=(x,y,w,h)=>({x,y,w,h}),hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
const VIEWS=[[1024,768],[1440,900]];

test('BT10-2: Previously / While away / Loaded / Older save ride in one dock handle, never as a floating card over the handle rows',()=>{
 for(const [n,src] of Object.entries({prev,away,loaded,old}))assert.match(src,/useRecapNote\(/,n);
 for(const [n,src] of Object.entries({prev,away,loaded}))assert.match(src,/if\(!\w+\|\|!classic\)return null/,n+': the floating card is the classic HUD only');
 assert.doesNotMatch(old,/<section/);
 assert.match(hud,/<YearDockCard\/><RecapDockCards\/><\/HandleDock>/);
 // the existing wording survives (docked body and classic card)
 assert.match(prev,/Last year in the village/);assert.match(prev,/Dismiss recap/);assert.match(away,/While you were away/);assert.match(loaded,/Started fresh in this older save/);
 // geometry: the dock with the recap handle added (plus year) never overlaps itself or the top bar, and ends clear of the bottom reserve
 const hs=['realm','quests','neighbours','halls','peoples','legacy','forces','riding','year','recap'].map((id,i)=>({id,label:['Realm','Quests','Neighbours','Halls','Peoples','Legacy','Forces','Riding','Year 3','Previously'][i],badge:1}));
 for(const [w,h] of VIEWS){
  const l=dockLayout({w,h},hs,{}),bar=rect(83,0,w-166,88);
  for(const a of l.rects){assert.equal(hit(a.rect,bar),false,`${w}: ${a.id} vs top bar`);for(const b of l.rects)if(a!==b)assert.equal(hit(a.rect,b.rect),false,`${w}: ${a.id} vs ${b.id}`);}
  assert.ok(l.bottom<=h-DOCK.bottomReserve.desktop,`${w}x${h}: handles end at ${l.bottom}, above the bottom reserve`);
  // the old card was 88,92 and 256x352 / 520x196: it is gone, and the first handle row starts at 164
  assert.ok(Math.min(...l.rects.map(r=>r.rect.y))>=164);
 }
});
test('BT10-2: a recap clears itself (store + ttl), a new publish replaces by id',()=>{
 let gone=0;const n={id:'previously',label:'Previously',heading:'Previously',lines:['a'],dismiss:()=>{gone++;}};
 publishRecap(n);publishRecap({...n,lines:['b']});assert.equal(recapNotes().length,1);assert.deepEqual(recapNotes()[0].lines,['b']);
 let fire=null,cleared=0;const stop=expireRecap(n,{set:(f,ms)=>{assert.equal(ms,RECAP_TTL_MS);fire=f;return 1;},clear:()=>{cleared++;}});
 assert.ok(RECAP_TTL_MS<=120000,'a recap is not still there minutes later');
 fire();assert.equal(gone,1);assert.equal(recapNotes().length,0,'expired note is gone');
 stop();assert.equal(cleared,1);
 publishRecap({...n,id:'oldsave',ttlMs:0});let armed=false;expireRecap({...n,id:'oldsave',ttlMs:0},{set:()=>{armed=true;return 1;},clear:()=>{}});assert.equal(armed,false,'ttl 0 means no expiry');clearRecap('oldsave');
});
test('BT10-3: a finished raid card clears itself in seconds and speaks in words',()=>{
 const m=parts.match(/export const RAID_NOTE_MS=(\d+)/);assert.ok(m,'timeout constant');assert.ok(+m[1]>=3000&&+m[1]<=15000,'a few seconds');
 assert.match(parts,/setTimeout\(\(\)=>setGone\(doneId\),RAID_NOTE_MS\)/);
 for(const w of ['of ours lost','of theirs lost','goods carried off','Nothing carried off'])assert.ok(parts.includes(w),w);
 assert.doesNotMatch(parts,/<Skull size=\{18\}\/>\{r\.lostOurs\}<\/span>/,'no bare number chip');
});
test('BT10-4: the placement card is a compact strip at 1024 and 1440',()=>{
 assert.match(css,/\.hw-bottom>\.hw-place\{width:min\(560px,100%,calc\(100vw - var\(--hw-panel-left,88px\) - var\(--hw-edge,12px\) - 264px\)\);max-height:112px/);
 assert.match(css,/\.hw-bottom>\.hw-place \.hw-forces-row:not\(\.s-strained\):not\(\.s-failing\):not\(\.s-collapsed\)>small\{display:none\}/);
 assert.match(css,/-webkit-line-clamp:2/);
 for(const [w,h] of VIEWS){
  const card=rect(88,h-12-96-8-112,Math.min(560,w-88-12-264),112),handles=rect(84,164,Math.min(380,w-100),5*54),minimap=rect(w-12-(w<=1100?240:300),h-112-(w<=1100?0:0)-200,w<=1100?240:300,200);
  assert.ok(card.w<=560&&card.h<=112,`${w}: ${card.w}x${card.h}`);assert.ok(card.h*100/h<=15,'under 15% of the height');
  assert.equal(hit(card,handles),false,`${w}x${h}: placement strip vs handle dock`);assert.equal(hit(card,minimap),false,`${w}x${h}: vs minimap`);
 }
});
test('BT10-6: the docked meeting covers neither the Alerts toggle / chip rows nor needs an inner scroll to answer',()=>{
 assert.match(ls,/@media \(min-width:1240px\)\{[^}]*encounter-docked\{right:calc\(var\(--hw-s3,12px\) \+ 350px \+ var\(--hw-s3,12px\)\)[;}]/);
 assert.match(ls,/@media \(max-width:1239px\)\{[^}]*encounter-docked\{top:var\(--meet-top,176px\);max-height:var\(--meet-max/);
 assert.match(ls,/\.encounter-docked \.ls-panel>\.ls-opts\{position:sticky;bottom:0/);
 assert.match(enc,/--meet-top/);assert.match(enc,/\.hw-notes>\*:not\(\.hw-note\)/);assert.match(enc,/MEET_BESIDE_NOTES=1240/);
 const NOTES_W=350,notesTop=176,chipBottom=notesTop+2*48+8+4;
 for(const [w,h] of VIEWS){
  const notes=rect(w-12-NOTES_W,notesTop,NOTES_W,chipBottom-notesTop),handles=rect(84,164,Math.min(380,w-100),5*54),cardW=Math.min(380,w-24);
  let card;
  if(w>=1240)card=rect(w-12-NOTES_W-12-cardW,92,cardW,Math.max(200,h-92-340));
  else{const top=Math.max(92,chipBottom+8),floor=h-360;card=rect(w-12-cardW,top,cardW,Math.max(220,floor-top));}
  assert.equal(hit(card,notes),false,`${w}x${h}: meeting card vs Alerts toggle and chip rows`);
  assert.equal(hit(card,handles),false,`${w}x${h}: meeting card vs handle dock`);
  assert.ok(card.y>=88,'below the top bar');assert.ok(card.y+card.h<=h-120+1||w>=1240,`${w}x${h}: ends above the minimap/bottom dock (${card.y+card.h})`);
 }
});
test('BT10-8: tips are clamped inside the viewport at both edges',()=>{
 for(const [w,h] of VIEWS){
  for(const tipH of [60,140,260]){
   for(const ay of [4,40,120,160,300,h-60,h-8]){
    for(const ax of [0,20,w/2,w-30]){
     const a={left:ax,top:ay,bottom:ay+48,width:40},p=placeTip(a,tipH,{w,h}),top=p.above?p.top-tipH:p.top;
     assert.ok(top>=TIP_MARGIN-.001,`${w}x${h} anchor y${ay} tip ${tipH}: top ${top}`);assert.ok(top+tipH<=h-TIP_MARGIN+.001,`${w}x${h} anchor y${ay} tip ${tipH}: bottom ${top+tipH}`);
     assert.ok(p.left>=12&&p.left<=w-280-12+.001,'horizontal clamp');
    }}}
 }
 assert.equal(placeTip({left:300,top:100,bottom:148,width:90},220,{w:1024,h:768}).above,false,'a tall tip under a top-of-screen chip opens downward');
 assert.equal(placeTip({left:300,top:600,bottom:648,width:90},100,{w:1024,h:768}).above,true,'a low anchor still opens upward');
 assert.match(tip,/placeTip\(/);assert.match(tip,/useLayoutEffect/);
});
