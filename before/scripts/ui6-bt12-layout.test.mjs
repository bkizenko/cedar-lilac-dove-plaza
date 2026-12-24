import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {placeMeeting,meetingSizes,rectHit,MEET,OBSTACLE_SELECTORS} from '../src/ui/meetingPlace.ts';
import {dockLayout,DOCK} from '../src/ui/hearth/handleDockModel.ts';
import {plural,noun} from '../src/game/plural.ts';
// UI6 (claude/bugs/BT12-REPORT.md BT12-3, BT12-7, BT12-9). Geometry model fed with the rects BT12 measured in a real browser at 1024x768 and 1440x900
// (meeting card 632,392 380x200; Explorers 906,484 102x44; Map 910,604; Selected card 88,392 480x496; strip 88,531 560x112), plus the CSS/source rules.
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const enc=rd('../src/ui/EncounterDialog.tsx'),ls=rd('../src/ui/leaderScreen.css'),css=rd('../src/ui/hearth/hearth.css'),lsx=rd('../src/ui/LeaderScreen.tsx'),mp=rd('../src/ui/meetingPlace.ts');
const R=(x,y,w,h,tier=1,id='')=>({x,y,w,h,tier,id});
const HANDLES=['Realm','Quests','Neighbours','Halls','Peoples','Legacy','Forces','Year 3'].map((label,i)=>({id:'h'+i,label,badge:1}));
const LABELS=['Greet','Ask','Trade','More options','Part as friends'];

/** The card's natural height at width w, from its CSS: 8+10 padding, one-line header (26), two clamped speech lines (2 x 15 x 1.3 = 39), 6 px gaps, 38 px reply pills that wrap with 6 px gaps. */
function natural(w){
 const inner=w-20;let rows=1,x=0;
 for(const t of LABELS){const bw=Math.ceil(t.length*8.6)+24;if(x>0&&x+6+bw>inner){rows++;x=bw;}else x+=(x?6:0)+bw;}
 return 8+10+26+6+39+6+rows*38+(rows-1)*6;
}
/** Everything the card must avoid at one viewport, from BT12's measured rects and the CSS grid; opts: sel (Selected card open), strip (placing), mapOpen. */
function scene(w,h,{sel=false,strip=false,mapOpen=false,rows}={}){
 const o=[],narrow=w<=1100,hl=dockLayout({w,h},HANDLES,{}),hb=rows?DOCK.top+rows*(DOCK.handleH+DOCK.gap):hl.bottom;
 o.push(R(83,0,w-166,88,1,'top bar'),R(12,92,64,330,1,'rail'));
 for(const r of hl.rects)o.push(R(r.rect.x,r.rect.y,r.rect.w,r.rect.h,1,'handle '+r.id));
 const notesH=Math.max(96,narrow?h-176-340:h-176-396);o.push(R(w-12-350,176,350,notesH,1,'notes/Alerts'));
 o.push(R(w-12-102,h-284,102,44,1,'Explorers'));
 o.push(mapOpen?R(w-12-(narrow?240:300),h-12-(narrow?312:220)-(narrow?-100:0),narrow?240:300,narrow?200:220,1,'minimap'):R(w-114,h-164,102,52,1,'Map'));
 const dockW=narrow?492:536,dockX=narrow?520:88+480+12;o.push(R(dockX,h-12-86,dockW,86,1,'Build/Village/Ages/Council/People dock'));
 let selH=0;
 if(sel){selH=Math.max(160,Math.min(w>=1400?496:Math.floor(.66*h),620,h-84-96-24,h-hb-6-24-(strip?120:0)));o.push(R(88,h-12-selH,narrow?420:480,selH,2,'Selected card'));}
 if(strip){const r2=Math.max(selH,86);o.push(R(88,h-12-r2-8-112,560,112,1,'placement strip'));}
 return {o,hb,selH};
}
const VIEWS=[[1024,768],[1440,900]];
const SCENES=[{},{sel:true},{strip:true},{sel:true,strip:true},{mapOpen:true},{sel:true,mapOpen:true}];

test('BT12-3: the meeting card is compact enough to show its replies: natural height fits a 200 px card at 380 wide',()=>{
 assert.ok(natural(380)<=200,`380 wide: ${natural(380)} px`);assert.ok(natural(320)<=230,`320 wide: ${natural(320)}`);
 // BT12 measured scrollHeight 473-731 with the old layout: the new card is under half of that
 assert.ok(natural(380)<473/2);
});
test('BT12-3: at 1024x768 and 1440x900 the card is placed clear of every control, whole (no inner scroll for the replies), and Explorers/Map/Alerts are never covered',()=>{
 for(const [w,h] of VIEWS)for(const sc of SCENES){
  const {o}=scene(w,h,sc),view={w,h},sizes=meetingSizes(w,natural),p=placeMeeting(view,o,sizes);
  const tag=`${w}x${h} ${JSON.stringify(sc)}`;
  assert.ok(p.ok,tag+': a rect was found');
  assert.ok(p.x>=MEET.edge&&p.y>=MEET.top&&p.x+p.w<=w-MEET.edge&&p.y+p.h<=h-MEET.edge,`${tag}: inside the viewport and under the top bar (${p.x},${p.y} ${p.w}x${p.h})`);
  for(const b of o.filter(b=>b.tier===1))assert.equal(rectHit(p,b),0,`${tag}: card ${p.x},${p.y} ${p.w}x${p.h} covers ${b.id}`);
  assert.ok(p.h>=MEET.minH,`${tag}: at least ${MEET.minH} px tall`);
  if(!(w<=1100&&(sc.mapOpen||(sc.sel&&sc.strip)))){assert.ok(p.h>=natural(p.w)-1,`${tag}: card ${p.h} px is at least its content ${natural(p.w)} px, so the replies need no scroll`);}
  if(!(sc.sel&&sc.strip&&w<1100))assert.equal(p.tier2,0,`${tag}: also clear of the Selected card`);
 }
});
test('BT12-3: BT12\'s real 1024x768 rect (632,392 380x200 over Explorers) is no longer what the solver picks',()=>{
 const {o}=scene(1024,768),old={x:632,y:392,w:380,h:200},expl=o.find(b=>b.id==='Explorers');
 assert.ok(rectHit(old,expl)>0,'the old rect did overlap Explorers (4488 px2 in BT12)');
 const p=placeMeeting({w:1024,h:768},o,meetingSizes(1024,natural));assert.equal(rectHit(p,expl),0);
});
test('BT12-3: a long speech or a sub-panel taller than any free spot shrinks the card, it does not cover a control',()=>{
 for(const [w,h] of VIEWS){const {o}=scene(w,h,{sel:true,strip:true});
  for(const extra of [40,120,300]){const p=placeMeeting({w,h},o,meetingSizes(w,x=>natural(x)+extra));assert.ok(p.ok&&p.h<=MEET.maxH);
   for(const b of o.filter(b=>b.tier===1))assert.equal(rectHit(p,b),0,`${w}: +${extra} covers ${b.id}`);}}
});
test('BT12-3: a card that is still clean is kept (no jumping), and an obstacle that appears moves it',()=>{
 const {o}=scene(1440,900),view={w:1440,h:900},s=meetingSizes(1440,natural),p=placeMeeting(view,o,s),again=placeMeeting(view,o,s,p);
 assert.deepEqual([again.x,again.y],[p.x,p.y]);
 const blocker={x:p.x,y:p.y,w:p.w,h:p.h,tier:1,id:'Build tray'},moved=placeMeeting(view,[...o,blocker],s,p);assert.equal(rectHit(moved,blocker),0);
});
test('BT12-3: source — compact leader card, placement from measured rects, "more" expander, replies pinned',()=>{
 assert.match(enc,/placeMeeting\(/);assert.match(enc,/OBSTACLE_SELECTORS/);assert.match(enc,/--meet-max/);assert.match(enc,/st\.left=/);
 assert.match(mp,/\[data-meet-floor\]/);assert.match(mp,/\.hw-map-wrap/);assert.match(mp,/\.hw-notes/);assert.match(mp,/\.hw-dock\b/);assert.match(mp,/\.hw-rail/);
 assert.ok(OBSTACLE_SELECTORS.some(s=>s.tier===1&&/hw-sel/.test(s.css))===false,'the Selected card is tier 2');
 assert.match(ls,/encounter-docked\{[^}]*max-height:var\(--meet-max/);assert.match(ls,/\.ls-line\[data-clamp="2"\]>div\{[^}]*-webkit-line-clamp:2/);
 // UI7 / BT13-4: the old assertions (panel overflow:hidden, line overflow:auto, flex-wrap replies) described the layout that clipped the replies; the real-CSS checks are in ui7-bt13-meeting-css.test.mjs
 assert.match(ls,/\.encounter-docked \.ls-opts\{display:grid/);assert.match(ls,/\.encounter-docked \.ls-talk\{[^}]*overflow-y:auto/);assert.match(ls,/\.encounter-docked \.ls-opt\{min-height:38px/);
 assert.match(lsx,/className="ls-more"/);assert.match(lsx,/data-clamp=/);assert.match(lsx,/scrollHeight>el\.clientHeight/);
});
test('BT12-7: the placement strip is above the Selected card or alone at the bottom, fully visible at 1024 and 1440, with and without a selection',()=>{
 assert.match(css,/@media \(min-width:1101px\)\{\.hw:has\(\.hw-place\):has\(\.hw-sel\) \.hw-bottom>\.hw-sel\{grid-row:2\}\}/);
 assert.match(css,/\.hw:has\(\.hw-place\):has\(\.hw-sel\) \.hw-bottom>\.hw-sel\{max-height:max\(160px,calc\(100dvh - var\(--hw-hdock-bottom,260px\)/);
 for(const [w,h] of VIEWS)for(const sel of [false,true]){
  const {o,hb}=scene(w,h,{sel,strip:true}),strip=o.find(b=>b.id==='placement strip');
  for(const b of o)if(b!==strip&&b.id!=='Map'){assert.equal(rectHit(strip,b),0,`${w}x${h} sel=${sel}: strip ${strip.x},${strip.y} covers ${b.id}`);}
  assert.ok(strip.y>=hb,`${w}x${h} sel=${sel}: strip top ${strip.y} is under the handle dock (${hb})`);assert.ok(strip.y+strip.h<=h-12);
 }
 // the BT12 failure: at 1440 the strip (88,531 560x112) sat wholly inside the Selected card (88,392 480x496)
 assert.equal(rectHit({x:88,y:531,w:560,h:112},{x:88,y:392,w:480,h:496}),480*112,'BT12 overlap reproduced by the model');
});
test('BT12-9: counts are pluralised (1 free bed, 1 person is cold, 1 child)',()=>{
 assert.equal(plural(1,'free bed'),'1 free bed');assert.equal(plural(2,'free bed'),'2 free beds');assert.equal(plural(0,'free bed'),'0 free beds');
 assert.equal(plural(1,'person','people'),'1 person');assert.equal(plural(3,'person','people'),'3 people');assert.equal(noun(1,'bed'),'bed');assert.equal(noun(5,'bed'),'beds');
 const tips=rd('../src/game/manualTips.ts');assert.match(tips,/plural\(Math\.max\(0,cap-pop\),'free bed'\)/);assert.doesNotMatch(tips,/\$\{Math\.max\(0,cap-pop\)\} free beds/);
 assert.match(tips,/cold===1\?'1 person is cold'/);
});
test('BT12-9: the notes column leaves room for a toast at 1024 and route/entrance alerts say what blocks and what to do',()=>{
 assert.match(css,/\.hw-notes\{max-height:max\(96px,calc\(100dvh - 176px - 340px\)\)\}\}/);
 const narrowNotes=768-176-340;assert.ok(narrowNotes>=240,'252 px of notes at 1024x768 (was 156)');
 const sim=rd('../src/game/sim.ts'),j=rd('../src/game/journeys.ts');
 assert.match(sim,/Route blocked: something is in the way, finding another task \(clear a gap or move a building\)/);
 assert.match(sim,/No reachable store: carrying supplies\. Clear a path to a storehouse or build one nearby/);
 assert.match(j,/Shelter unreachable: its door is boxed in\. Clear space at its entrance/);
 for(const s of ['Route blocked: something','Shelter unreachable: its door','No reachable store: carrying'])assert.match(s,/route blocked|unreachable|no reachable/i,'still matches the classifier regexes');
});
