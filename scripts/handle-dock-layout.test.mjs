import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import ts from 'typescript';
// No DOM test setup in this repo, so this is a pure layout-model test (handleDockModel.ts) plus source checks that the CSS and the cards agree with it.
registerHooks({load(url,ctx,next){if(url.endsWith('.ts'))return{format:'module',source:ts.transpileModule(readFileSync(new URL(url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText,shortCircuit:true};return next(url,ctx);}});
const {DOCK,dockLayout,overlapsIn,isPhone}=await import('../src/ui/hearth/handleDockModel.ts');
const read=p=>readFileSync(new URL('../src/ui/'+p,import.meta.url),'utf8');
const ALL=[{id:'realm',label:'Realm',badge:12},{id:'quests',label:'Quests',badge:3},{id:'halls',label:'Halls',badge:9},{id:'peoples',label:'Peoples',badge:7},{id:'legacy',label:'Legacy',badge:120},{id:'forces',label:'Forces',badge:4}];
// Fixed neighbours of the dock: the left rail (x 12..76) and the Roads handle (left 84, top 92, 48 tall).
const obstaclesFor=phone=>[{id:'rail',rect:phone?{x:8,y:132,w:52,h:400}:{x:12,y:92,w:64,h:400}},{id:'roads',rect:{x:84,y:92,w:150,h:48}}];
const sizes=[[1920,1080],[1440,900],[1280,720],[1024,768],[820,1180],[720,900],[430,932],[390,844],[360,640],[320,568]];
test('every system enabled: no handle, panel or neighbour overlaps at desktop and phone sizes',()=>{
 for(const [w,h] of sizes){
  const phone=isPhone(w);
  const states=[{},...ALL.map(a=>({openId:a.id})),...(phone?[{moreMenu:true}]:[])];
  for(const st of states){
   const l=dockLayout({w,h},ALL,st);
   assert.deepEqual(overlapsIn(l,obstaclesFor(phone)),[],`${w}x${h} ${JSON.stringify(st)}`);
   for(const {id,rect:r} of [...l.rects,...(l.panel?[{id:'panel',rect:l.panel}]:[])]){
    assert.ok(r.x>=DOCK.left[phone?'phone':'desktop'],`${id} clear of the rail at ${w}`);
    assert.ok(r.x+r.w<=w,`${id} inside the viewport width at ${w}`);
    assert.ok(r.h>=DOCK.handleH||id==='panel');
   }
   if(l.panel){assert.ok(l.panel.h>=DOCK.panelMinH);assert.ok(l.panel.y>=Math.max(...l.rects.map(x=>x.rect.y+x.rect.h)),'panel sits below every handle');}
   if(h>=640&&l.panel)assert.ok(l.bottom<=h-(phone?DOCK.bottomReserve.phone:DOCK.bottomReserve.desktop)+DOCK.panelMinH,`${w}x${h} panel stays off the action dock (or at its minimum height)`);
  }
 }
});
test('phones collapse to one More button; desktop shows each present handle',()=>{
 const p=dockLayout({w:390,h:844},ALL,{});assert.deepEqual(p.rects.map(r=>r.id),['more']);
 assert.equal(dockLayout({w:390,h:844},ALL,{moreMenu:true}).rects.length,ALL.length+1);
 assert.equal(dockLayout({w:1440,h:900},ALL,{}).rects.length,ALL.length);
 assert.equal(dockLayout({w:390,h:844},ALL,{openId:'quests'}).rects.some(r=>r.id==='halls'),false,'phone panel hides the handle list');
});
test('absent state renders nothing, and a subset lays out cleanly',()=>{
 assert.equal(dockLayout({w:1440,h:900},[],{openId:'realm'}).rects.length,0);
 assert.equal(dockLayout({w:1440,h:900},[],{openId:'realm'}).panel,null);
 const some=dockLayout({w:1440,h:900},[ALL[2]],{openId:'halls'});assert.deepEqual(overlapsIn(some),[]);
 assert.equal(dockLayout({w:1440,h:900},[ALL[2]],{openId:'realm'}).panel,null,'unknown open id opens nothing');
});
test('CSS agrees with the model numbers',()=>{
 const css=read('hearth/handleDock.css');
 assert.match(css,new RegExp(`\\.hw-hdock\\{position:absolute;left:${DOCK.left.desktop}px;top:${DOCK.top}px;z-index:${DOCK.z};`));
 assert.match(css,new RegExp(`width:min\\(${DOCK.panelMaxW}px,calc\\(100vw - ${DOCK.rightMargin.desktop}px\\)\\)`));
 assert.match(css,new RegExp(`max-height:calc\\(100dvh - ${DOCK.top}px - ${DOCK.bottomReserve.desktop}px\\)`));
 assert.match(css,new RegExp(`@media \\(max-width:${DOCK.phoneMaxWidth}px\\)\\{\\s*\\.hw-hdock\\{left:${DOCK.left.phone}px;width:calc\\(100vw - ${DOCK.rightMargin.phone}px\\);--hw-hdock-top:max\\(${DOCK.topPhone}px,[^;]*;top:var\\(--hw-hdock-top\\);max-height:calc\\(100dvh - var\\(--hw-hdock-top\\) - ${DOCK.bottomReserve.phone}px\\)`));
 assert.match(css,/min-height:48px/);
});
test('no package positions its own handle or panel any more; every card mounts a DockSlot',()=>{
 for(const f of ['realm/realm.css','quests/quests.css','settlements/settlements.css','victory/victory.css'])assert.doesNotMatch(read(f),/left:(84|64)px|top:(164|224|284)px|^\.hw-(realm|quest|hl|victory)[a-z-]*\{position:absolute/m,f);
 for(const [f,ids] of [['realm/RealmCard.tsx',['realm']],['quests/QuestCard.tsx',['quests']],['settlements/SettlementsHud.tsx',['halls','peoples','party']],['victory/VictoryCard.tsx',['legacy']]]){
  const s=read(f);for(const id of ids)assert.match(s,new RegExp(`<DockSlot id="${id}"`),f);
 }
 const hud=read('hearth/HudHearth.tsx');assert.match(hud,/<HandleDock[^>]*>(\{engine&&<TutorialCard engine=\{engine\} season=\{hud\.season\}\/>\})?(\{engine&&<PartyOfferBanner engine=\{engine\}\/>\})?<RealmCard[\s\S]*<QuestCard[\s\S]*<SettlementsHud[\s\S]*<VictoryCard/);
});
test('walk mode: no "Look there" in first person, bearings stay visible',()=>{
 const q=read('quests/QuestCard.tsx'),r=read('realm/RealmCard.tsx'),s=read('settlements/SettlementsHud.tsx');
 assert.match(q,/!fp&&(?:q\.where&&)?<button[^]*?>Look there/);assert.match(s,/!fp&&<button[^]*?>Look there/);
 assert.match(r,/return fp\s*\?<div[^]*Dismiss[^]*:<button[^]*Look there/);
 assert.match(q,/Bearing:/);assert.match(r,/whereOf\(from,r\)\.text/);
});
test('dock behaviour is wired: Escape, focus, one open panel, pointer containment',()=>{
 const d=read('hearth/HandleDock.tsx');
 assert.match(d,/useEscapeClose\(onClose,true\)/);assert.match(d,/\.focus\(\{preventScroll:true\}\)/);
 assert.match(d,/setOpenId\(o=>o===id\?null:id\)/);
 for(const ev of ['onPointerDown','onMouseDown','onWheel','onClick','onContextMenu','onTouchStart'])assert.match(d,new RegExp(ev+':stop'));
});
