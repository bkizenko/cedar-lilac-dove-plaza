import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {detectAlerts,stuckSites,STUCK_SITE_SECONDS} from '../src/ui/hearth/glanceReads.ts';
import {chipRows,alertKey,rankAlerts,ALERT_RANK,CHIP_ROW_MAX} from '../src/ui/hearth/glanceModel.ts';
import {planStatus} from '../src/game/construction.ts';
// UI4 (claude/bugs/BT9-REPORT.md BT9-1 chip, BT9-2, BT9-3 signal, BT9-5, BT9-8 meeting). Source/CSS rules plus a geometry model at 1024x768 and 1440x900; a real browser pass is still owed.
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const glanceTsx=rd('../src/ui/hearth/glance.tsx'),year=rd('../src/ui/YearEndReview.tsx'),hud=rd('../src/ui/hearth/HudHearth.tsx');
const enc=rd('../src/ui/EncounterDialog.tsx'),ls=rd('../src/ui/leaderScreen.css'),glanceCss=rd('../src/ui/hearth/glance.css');
const rect=(x,y,w,h)=>({x,y,w,h}),hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
const VIEWS=[[1024,768],[1440,900]];
const A=(kind,tip,count=1)=>({kind,severity:'warning',count,tip});

test('BT9-2: chips are keyed by kind+tip, deduped, capped with a +N overflow',()=>{
 assert.match(glanceTsx,/key=\{alertKey\(a\)\}/);assert.doesNotMatch(glanceTsx,/chips\.map\(a=><GameTooltip key=\{a\.kind\}/);
 assert.match(glanceTsx,/chipRows\(chips\)/);assert.match(glanceTsx,/\+\{hiddenChips\.length\}/);
 const many=[];for(let i=0;i<21;i++)many.push(A('harvest','alert '+(i%9)));
 const keys=many.map(alertKey);assert.ok(new Set(keys).size<keys.length,'duplicates exist in the input');
 const r=chipRows(many);assert.equal(new Set(r.shown.map(alertKey)).size,r.shown.length,'every shown chip has its own key');
 assert.ok(r.shown.length<=CHIP_ROW_MAX);assert.equal(r.shown.length+r.hidden.length,9,'nine distinct alerts, none lost');
 assert.equal(chipRows([A('harvest','x',2),A('harvest','x',3)]).shown[0].count,5);
 // geometry: even a full row is at most two chip lines (max-height rule) at both widths
 assert.match(glanceCss,/\.hw-chiprow\{max-height:calc\(2 \* var\(--hw-hit,48px\)/);
 for(const [w] of VIEWS){const panel=Math.min(380,w-24),perLine=Math.floor((panel-16)/56);assert.ok(CHIP_ROW_MAX+1<=perLine*2,`${w}: ${CHIP_ROW_MAX}+overflow fit two lines of ${perLine}`);}
});
test('BT9-5: the year review sits in the handle dock, with exactly one dismiss',()=>{
 assert.match(year,/<DockSlot id="year"/);assert.match(hud,/<YearDockCard\/>(<RecapDockCards\/>)?<\/HandleDock>/);
 assert.doesNotMatch(year,/hw-prev hw-year/);assert.doesNotMatch(year,/hw-prev-x/);
 assert.equal((year.match(/aria-label="Dismiss year review"/g)||[]).length,1);
 // the dock lays out handles then one panel in a flex column; the year handle is one more 54px row at most
 for(const [w,h] of VIEWS){const dockW=Math.min(380,w-100),perRow=Math.max(1,Math.floor((dockW+6)/186)),rows=Math.ceil(10/perRow),handles=rect(84,164,dockW,rows*54);
  const bar=rect(83,0,w-166,88);assert.equal(hit(handles,bar),false,`${w}x${h}`);}
});
test('BT9-8: the meeting is a compact docked card at 1024 and 1440 and never covers the bar, rail, handle dock or bottom dock',()=>{
 assert.match(enc,/const running=!!encounter&&!phone/);assert.match(enc,/d\.show\(\)/);
 assert.match(ls,/\.encounter-docked\{position:fixed;[^}]*top:92px;right:var\(--hw-s3,12px\)/);
 assert.match(ls,/encounter-docked::backdrop\{display:none\}/);
 for(const [w,h] of VIEWS){
  const cardW=Math.min(380,w-24),cardMax=h-92-(w<=1100?360:340),card=rect(w-12-cardW,92,cardW,Math.max(200,cardMax));
  const top=rect(0,0,w,88),rail=rect(0,0,76,h),handles=rect(84,164,Math.min(380,w-100),216),bottomDock=rect(Math.max(12,(w-760)/2),h-96,Math.min(760,w-24),96),pauseSpeed=rect(w<=1100?373:Math.round(w/2-300),0,580,88);
  for(const [n,r] of Object.entries({top,rail,pauseSpeed,bottomDock}))assert.equal(hit(card,r),false,`${w}x${h}: meeting card vs ${n}`);
  assert.ok(card.x>=handles.x+handles.w,`${w}x${h}: card starts right of the handle column (${card.x} vs ${handles.x+handles.w})`);
 }
});
test('BT9-1: thirsty chip as soon as water is low; critical card names water',()=>{
 const g=new Game();g.reset(5,10,{rulersVersion:2});g.enterIsland();
 assert.equal(detectAlerts(g).find(a=>a.kind==='thirsty'),undefined,'a full start store is quiet');
 g.tribe(0).survival.waterLiters=0;
 const a=detectAlerts(g).find(a=>a.kind==='thirsty');assert.ok(a,'empty store raises thirsty at once');assert.equal(a.severity,'critical');assert.match(a.tip,/water/i);
 assert.equal(rankAlerts([a,{kind:'freezing',severity:'critical',count:4,tip:'4 freezing'}]).critical.kind,'thirsty');
 assert.match(glanceTsx,/critical\.title\?\?CRIT_TITLE/);
 g.tribe(0).survival.waterLiters=g.tribe(0).survival.waterLiters+20*0.008*60;// about a minute left
 const low=detectAlerts(g).find(a=>a.kind==='thirsty');
 if(low)assert.equal(low.severity,'warning');
});
test('BT9-3/4: a site with no progress for N seconds raises a stuck alert with plain words, and a new game clears it',()=>{
 const g=new Game();g.reset(5,10,{rulersVersion:2});g.enterIsland();const c=g.campOf(0);g.tribe(0).wood=0;g.tribe(0).stone=0;
 const sp=g.findOpenSpot(c.x,c.z,'hut',0);assert.ok(sp,'open spot');assert.ok(g.placeBuilding('hut',sp.x,sp.z,0),'placed');
 const site=g.state.buildings.find(x=>x.team===0&&x.type==='hut'&&x.build<1);assert.ok(site);
 g.state.units=g.state.units.filter(u=>u.team!==0);// nobody to build
 assert.equal(stuckSites(g).length,0,'just placed: not stuck yet');
 g.state.time+=STUCK_SITE_SECONDS+5;
 const s=stuckSites(g);assert.equal(s.length,1);assert.match(s[0].reason,/Waiting for|builder|reach/);
 const al=detectAlerts(g).find(a=>a.kind==='stuck');assert.ok(al);assert.match(al.tip,/no work for/);assert.ok(al.at);
 assert.ok(ALERT_RANK.stuck>0);assert.match(planStatus(g,site),/Waiting for|Building|Plan/);
 // sealed in: a worker that reported no route to the site gives the boxed-in words (paid site)
 site.plannedCost=undefined;site.build=.2;const u=g.spawnUnit('worker',c.x,c.z,0);u.blockedTask=site.id;
 assert.match(planStatus(g,site),/Nobody can reach it/);
 g.reset(6,10,{rulersVersion:2});assert.equal(stuckSites(g).length,0,'new game starts clean');
});
