// HUD docks (docs/DESIGN-PRINCIPLES.md rules 11 to 14): four fixed docks hold every always-visible control, no dock rectangle overlaps another,
// and no top-level HUD button exists outside them.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {HUD,DOCKS,REALM_GROUPS,realmGroupOf,hudDockRects,hudOverlaps,mainBarWidth,mapDockHeight,mapDockReserve,selWidth,mapWidth} from '../src/ui/hearth/hudDocks.ts';
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const css=rd('../src/ui/hearth/docks.css'),hud=rd('../src/ui/hearth/HudHearth.tsx'),parts=rd('../src/ui/hearth/parts.tsx'),mapDock=rd('../src/ui/hearth/mapDock.tsx'),handle=rd('../src/ui/hearth/HandleDock.tsx');
const SIZES=[{w:1280,h:720},{w:1440,h:900},{w:1920,h:1080}];
const bools=[false,true];

test('no dock rectangles overlap at 1280x720, 1440x900 and 1920x1080, map open and closed, tutorial chip shown, with every other dock state',()=>{
 let n=0;
 for(const v of SIZES)for(const minimap of bools)for(const tutorialChip of bools)for(const selection of bools)for(const column of bools)for(const journeys of bools)for(const neighbours of bools)for(const testLab of bools){
  const s={minimap,tutorialChip,selection,column,journeys,neighbours,testLab};
  assert.deepEqual(hudOverlaps(v,s),[],`${v.w}x${v.h} ${JSON.stringify(s)}`);n++;
 }
 assert.equal(n,3*128);
});
test('the named cases: minimap open and closed, tutorial chip shown',()=>{
 for(const v of SIZES){
  for(const minimap of bools){
   const r=hudDockRects(v,{minimap,tutorialChip:true,selection:true});
   assert.deepEqual(hudOverlaps(v,{minimap,tutorialChip:true,selection:true}),[]);
   for(const id of ['stores','stores.rail','clock','clock.notes','main','main.status','main.selection','map'])assert.ok(r.some(x=>x.id===id),`${id} at ${v.w}`);
   const map=r.find(x=>x.id==='map').rect;
   assert.equal(map.h,minimap?mapDockHeight(v.h,{minimap:true}):HUD.map.strip,'a closed minimap leaves only the tab strip');
   assert.equal(map.x+map.w,v.w-HUD.edge);assert.equal(map.y+map.h,v.h-HUD.edge);
  }
  // the tutorial chip widens the bar by exactly one small control and never pushes it out of its column
  assert.equal(mainBarWidth(v.w,{tutorialChip:true})-mainBarWidth(v.w,{}),HUD.ctlS+HUD.gap/2);
  const bar=hudDockRects(v,{tutorialChip:true,selection:true}).find(x=>x.id==='main').rect,sel=HUD.panelLeft+selWidth(v.w);
  assert.ok(bar.x>=sel+HUD.edge&&bar.x+bar.w<=v.w-HUD.edge-mapWidth(v.h)-HUD.edge,`bar stays between the selection card and the map dock at ${v.w}`);
  assert.equal(bar.h,HUD.ctl+2*HUD.pad,`one row at ${v.w}`);
 }
});
test('the model is not vacuous: a dock pushed onto another is reported',()=>{
 assert.ok(hudOverlaps({w:900,h:420},{minimap:true,selection:true,column:true,neighbours:true}).length>0);
});
test('Alerts and News stop above the tallest map dock',()=>{
 for(const v of SIZES){
  const r=hudDockRects(v,{minimap:true,neighbours:true}),notes=r.find(x=>x.id==='clock.notes').rect,map=r.find(x=>x.id==='map').rect,clock=r.find(x=>x.id==='clock').rect;
  assert.equal(notes.y,clock.y+clock.h+HUD.gap,'attached directly under the clock dock');
  assert.equal(notes.x+notes.w,clock.x+clock.w,'same right edge as the clock dock');
  assert.ok(notes.y+notes.h<=map.y,`${v.w}x${v.h}`);assert.ok(notes.h>=HUD.clock.notesMin);
  assert.equal(mapDockReserve(v.h),HUD.edge+mapWidth(v.h)+192+HUD.gap);
 }
});
test('docks.css uses the model numbers',()=>{
 assert.match(css,new RegExp(`--hw-ctl:${HUD.ctl}px; --hw-ctl-s:${HUD.ctlS}px; --hw-ctl-ico:${HUD.icon}px; --hw-ctl-r:${HUD.radius}px; --hw-u:${HUD.gap}px; --hw-dock-pad:${HUD.pad}px;`));
 assert.match(css,new RegExp(`--hw-sel-w:clamp\\(${HUD.sel.min}px,calc\\(100vw - ${HUD.sel.shave}px\\),${HUD.sel.max}px\\)`));
 assert.match(css,new RegExp(`--hw-mapdock-w:${HUD.map.w}px`));
 assert.match(css,new RegExp(`@media \\(max-height:${HUD.map.shortBelow-1}px\\)\\{:root:not\\(\\[data-hw-ui\\]\\)\\{--hw-mapdock-w:${HUD.map.wShort}px\\}\\}`));
 assert.match(css,new RegExp(`--hw-mapdock-h:calc\\(var\\(--hw-mapdock-w\\) \\+ ${HUD.map.strip+HUD.gap+HUD.map.overlays+HUD.gap+HUD.gap+HUD.map.neighMax}px\\)`));
 assert.match(css,new RegExp(`--hw-status-h:${HUD.main.statusH}px`));
 assert.match(css,new RegExp(`@media \\(min-width:${HUD.main.labelsFrom}px\\)\\{\\s*\\.hw \\.hw-dock \\.hw-dock-btn\\{width:${HUD.main.tileWide}px\\}`));
 assert.match(css,new RegExp(`\\.hw \\.hw-map \\.hw-map-neigh\\{max-height:${HUD.map.neighMax}px`));
 assert.match(css,new RegExp(`\\.hw:has\\(\\.hw-sel\\) \\.hw-hdock\\{max-height:max\\(160px,calc\\(${Math.round(HUD.column.split*100)}dvh - var\\(--hw-hdock-top\\)\\)\\)\\}`));
 // Alerts and News are positioned from the clock dock, not from a magic screen offset
 assert.match(css,/\.hw \.hw-top-right \.hw-notes\{position:absolute;right:0;top:calc\(100% \+ var\(--hw-u\)\)/);
 assert.match(css,new RegExp(`calc\\(100dvh - ${HUD.edge+HUD.clock.timeH+HUD.gap+HUD.ctl+2*HUD.pad+HUD.gap}px - var\\(--hw-edge\\) - var\\(--hw-mapdock-h\\) - var\\(--hw-u\\)\\)`));
});
test('one control language: two heights, one icon size, one radius, the same hover, pressed and focus states',()=>{
 const sizes=new Set([...css.matchAll(/min-height:var\((--hw-ctl[a-z-]*)\)/g)].map(m=>m[1]).filter(n=>n!=='--hw-ctl-ico'));
 assert.deepEqual([...sizes].sort(),['--hw-ctl','--hw-ctl-s']);
 for(const sel of ['.hw-btn','.hw-dock-btn','.hw-dock-handle','.hw-fold-handle','.hw-fold-min','.hw-mapdock-tab','.hw-tut-chip','.hw-dock-x']){
  const esc=sel.replace('.','\\.');
  assert.match(css,new RegExp(`${esc}:hover[^{]*\\{|${esc}:hover:not\\(:disabled\\)`),`${sel} hover`);
  assert.match(css,new RegExp(`${esc}:active`),`${sel} pressed`);
  assert.match(css,new RegExp(`${esc}:focus-visible`),`${sel} focus`);
 }
 assert.match(css,/svg\{width:var\(--hw-ctl-ico\);height:var\(--hw-ctl-ico\)/);
 // icons in the dock chrome are drawn at the one size
 for(const [name,src] of [['mapDock',mapDock],['Dock',parts.slice(parts.indexOf('export function Dock('),parts.indexOf('/* ---------- build tray'))]])
  for(const m of src.matchAll(/size=\{(\d+)\}/g))assert.equal(+m[1],HUD.icon,`${name} icon ${m[0]}`);
 // no one-off inline styles or utility-class positioning in the dock files
 for(const [name,src] of [['mapDock',mapDock],['HudHearth',hud],['explorationParties',rd('../src/ui/hearth/explorationParties.tsx')],['tradeExpeditions',rd('../src/ui/hearth/tradeExpeditions.tsx')],['StartupHint',rd('../src/ui/hearth/StartupHint.tsx')],['Lessons',rd('../src/ui/tutorial/Lessons.tsx')]]){
  assert.doesNotMatch(src,/style=\{\{/,`${name} has an inline style`);
  assert.doesNotMatch(src,/className=["'`{][^>]*\b(absolute|fixed|bottom-\d+|right-\d+|min-h-11|rounded-xl|hud-panel)\b/,`${name} positions itself with one-off classes`);
 }
});
test('rule 13: every top-level HUD control has a dock; nothing floats',()=>{
 assert.deepEqual(DOCKS.map(d=>d.id),['stores','clock','main','map']);
 const homes=new Map();for(const d of DOCKS)for(const c of d.holds){assert.ok(!homes.has(c),`${c} has two homes`);homes.set(c,d.id);}
 // the former floaters, each with exactly one home
 for(const [c,d] of [['Realm','main'],['Tips','main'],['Tutorial','main'],['Status line','main'],['Journeys','map'],['Trader','map'],['Home','map'],['Test lab','clock'],['Alerts','clock'],['News','clock'],['Paused','clock']])assert.equal(homes.get(c),d,c);
 // The HUD root may only mount docks, panels, screens and cards: a raw <button> or IconBtn directly in HudHearth must sit inside a dock prop or a dialog.
 const body=hud.slice(hud.indexOf('return <div className="hw" data-hw="hearth">'));
 const allowed=[/tools=\{[^\n]*<IconBtn label="Test lab"/,/className="hw-card hw-pick/,/className="hw-btn-wide" onClick=\{\(\)=>engine\?\.cancelAge\(\)\}/,/className="hw-primary" data-new-game/];
 for(const line of body.split('\n')){
  const controls=[...line.matchAll(/<button\b|<IconBtn\b/g)].length;if(!controls)continue;
  const ok=allowed.filter(a=>a.test(line)).length;
  assert.ok(ok>0,`a top-level HUD control outside the docks: ${line.trim().slice(0,140)}`);
 }
 // the floaters are gone from the HUD root
 for(const gone of ['<Foldable','hw-testlab"','<ExplorationParties','<TradeExpeditions','<MinimapReopen','<VisitingTrader','className="hw-paused"'])assert.ok(!hud.includes(gone),`${gone} still mounted at the HUD root`);
 // and each has its dock: Alerts and News under the clock, Realm/Tips/tutorial in the main bar, status line above it, Journeys/Trader/Home in the map dock
 assert.match(hud,/<TimeCard[\s\S]*?tools=\{[\s\S]*?below=\{<NotesStack/);
 assert.match(hud,/<Dock [\s\S]*?realm=\{[\s\S]*?small=\{engine&&<LessonChip engine=\{engine\}\/>\}/);assert.match(rd('../src/ui/hearth/parts.tsx'),/<QuietRow place=\"dock\" items=\{\[[\s\S]*?id:'tips',item:<TipsToggle\/>/);
 assert.match(hud,/<div className="hw-status">[\s\S]*?<PlacementUndoChip engine=\{engine\} docked\/>[\s\S]*?<StartupHint[\s\S]*?<HearthIdleStory engine=\{engine\} season=\{hud\.season\} docked\/>/);
 assert.match(hud,/<HandleDock [^>]*menu=\{realmMenu\}[^>]*menuHost=\{realmHost\}[^>]*><RealmCard/);assert.match(hud,/<VillageLessons engine=\{engine\}/);
 assert.match(hud,/<MapDock /);
 assert.match(mapDock,/data-tab="journeys"[\s\S]*?<JournalPanel engine=\{engine\}\/>:jr==='expeditions'\?<ExpeditionsPanel engine=\{engine\}\/>:<ExplorersPanel engine=\{engine\}\/>/); // Explorers, Expeditions and the Journal share the one Journeys control
 assert.match(mapDock,/label="Home"/);assert.match(mapDock,/<VisitingTrader engine=\{engine\}\/>/);
 // the main bar has a fixed set of tiles (rule 13: a new feature does not add one)
 const dock=parts.slice(parts.indexOf('export function Dock('),parts.indexOf('/* ---------- build tray'));
 assert.deepEqual([...dock.matchAll(/\{k:'(\w+)',label:'(\w+)'/g)].map(m=>m[2]),['Build','Village','Ages','Council','Wonders']);
 assert.equal([...dock.matchAll(/className=\{cx\('hw-dock-btn/g)].length,3,'tiles: the five screens (one map), Realm, and the phone Map');
 assert.equal(HUD.main.tiles,6);
});
test('the eight panel handles live in the grouped Realm menu, each in exactly one group',()=>{
 const eight=['realm','quests','neighbours','halls','peoples','legacy','forces','siege'];
 for(const id of eight){assert.equal(REALM_GROUPS.filter(g=>g.panels.includes(id)).length,1,id);assert.notEqual(realmGroupOf(id),'notices',id);}
 assert.equal(realmGroupOf('something-new'),'notices','an unlisted panel still gets a home in the menu, never a loose button');
 for(const id of eight)assert.ok(new RegExp(`<DockSlot id="${id}"`).test(['realm/RealmCard','quests/QuestCard','neighbours/NeighboursCard','settlements/SettlementsHud','victory/VictoryCard','forces/ForcesCard','siege/SiegeCard'].map(f=>rd(`../src/ui/${f}.tsx`)).join('\n')),`${id} still mounts a DockSlot`);
 assert.match(handle,/className="hw-realm-menu" role="group" aria-label="Realm panels" hidden=\{!menu\|\|count===0\}/);
 assert.match(handle,/useEscapeClose\(\(\)=>setMenu\(false\),menu\)/);
 assert.match(handle,/createPortal\(menuNode,menuHost\)/);
 assert.match(parts,/data-dock-entry="realm"[^>]*aria-haspopup="true" aria-expanded=\{realm\.menu\}/);
 assert.doesNotMatch(handle,/hw-dock-more/);
});
