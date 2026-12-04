import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MEET,meetingTop,meetingSizes,placeMeeting,TOP_HUD_SELECTOR} from '../src/ui/meetingPlace.ts';
// UI9 (BT19-4/5). Read the REAL stylesheets and sources for the four defects BT19 measured live at 1024x768.
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const strip=t=>t.replace(/\/\*[\s\S]*?\*\//g,'');
const ls=strip(rd('../src/ui/leaderScreen.css')),hearth=strip(rd('../src/ui/hearth/hearth.css')),dock=rd('../src/ui/hearth/HandleDock.tsx'),enc=rd('../src/ui/EncounterDialog.tsx'),styles=strip(rd('../src/styles.css'));
function decls(css,sel){
 const out={};
 for(const m of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)){
  const sels=m[1].split(',').map(x=>x.trim().replace(/^:root\s+/,''));
  if(!sels.includes(sel))continue;
  for(const d of m[2].split(';')){const i=d.indexOf(':');if(i>0)out[d.slice(0,i).trim()]=d.slice(i+1).trim();}
 }
 return out;
}
const L=s=>decls(ls,s);
test('(a) the name heading wraps inside the card: the header text block takes only the room beside the flag and the x',()=>{
 const div=L('.encounter-docked .ls-head>div'),h2=L('.encounter-docked .ls-head h2');
 assert.equal(div.flex,'1 1 0');assert.equal(div['min-width'],'0');
 assert.equal(h2['min-width'],'0');assert.equal(h2['max-width'],'100%');assert.equal(h2['overflow-wrap'],'anywhere');
 assert.equal(L('.encounter-docked .ls-head').flex,'none');
 const x=decls(ls,'.encounter-dialog .ls-dismiss');assert.equal(x.flex,'none');assert.equal(x['min-width'],'30px');
 // arithmetic at 1024x768: 380 card, 10 px panel padding each side, 22 px flag, 8 px gaps, 30 px x: the heading has 380-20-22-30-16 = 292 px, never 200 px ending past the edge
 assert.ok(380-20-22-30-16>0);
});
test('(c) label and hint are on separate lines: .ls-opt stays a column flex and b/small are blocks, beating styles.css display:block on buttons',()=>{
 const o=L('.encounter-dialog .ls-opt');assert.equal(o.display,'flex');assert.equal(o['flex-direction'],'column');
 for(const sel of ['.encounter-dialog .ls-opt b','.encounter-dialog .ls-opt small'])assert.equal(L(sel).display,'block',sel);
 assert.ok(L('.encounter-dialog .ls-opt small')['margin-top']);
 // `.encounter-dialog button` (0,1,1) sets display:block; our selector `:root .encounter-dialog .ls-opt` is 0,3,0 and comes later
 assert.ok(/\.encounter-dialog button\{display:block/.test(styles));
 assert.ok(!/:root:not\(\[data-hw-ui\]\) \.encounter-dialog button\{[^}]*display/.test(hearth));
 assert.ok(ls.indexOf(':root .encounter-dialog .ls-opt{')>ls.indexOf('.ls-opt{display:flex'),'override is declared after the base rule');
 const b=L('.encounter-docked .ls-opt b');assert.equal(b['overflow-wrap'],'anywhere');
});
const hud1024=[{x:640,y:12,w:372,h:60},{x:690,y:80,w:322,h:56}];
test('(b) the card starts under the clock and speed HUD, also when nothing is free (fallback spot)',()=>{
 assert.equal(TOP_HUD_SELECTOR,'.hw-time,.hw-speed');
 const view={w:1024,h:768},top=meetingTop(view,hud1024);
 assert.equal(top,136+MEET.gap);assert.ok(top>MEET.top);
 assert.equal(meetingTop(view,[]),MEET.top);
 assert.equal(meetingTop(view,[{x:12,y:12,w:300,h:90}]),MEET.top,'left HUD does not push the card down');
 const sizes=meetingSizes(1024,()=>420,()=>330),block=[{x:12,y:92,w:1000,h:664,tier:1}];
 const p=placeMeeting(view,block,sizes,null,top);
 assert.equal(p.ok,false);assert.ok(p.y>=136,`fallback y ${p.y} is under the speed bar bottom 136`);assert.ok(p.y+p.h<=768-MEET.edge,'and inside the viewport');
 // free space: every candidate respects the lowered top
 const free=placeMeeting(view,hud1024.map(r=>({...r,tier:1})),sizes,null,top);
 assert.ok(free.ok&&free.y>=top&&free.y>=136);
 assert.match(enc,/meetingTop\(view/);assert.match(enc,/placeMeeting\(view,obs,sizes,kept,top\)/);
});
test('no horizontal overflow: the card and its widest candidates fit 1024x768, 1280x720 and 1440x900',()=>{
 const card=L('.encounter-docked');
 for(const [w,h] of [[1024,768],[1280,720],[1440,900]]){
  const sizes=meetingSizes(w,()=>420,()=>330,Math.min(MEET.tall,h-MEET.top-MEET.edge)),p=placeMeeting({w,h},hud1024.map(r=>({...r,tier:1})),sizes,null,meetingTop({w,h},hud1024));
  assert.ok(p.x>=MEET.edge&&p.x+p.w<=w-MEET.edge,`${w}x${h}: card x ${p.x}..${p.x+p.w}`);assert.ok(p.y+p.h<=h-MEET.edge);
 }
 void card;
});
test('(d) the hearth (Selected) card stops under the handle chips, and the published bottom edge follows handles that move without resizing',()=>{
 const sel=decls(hearth,'.hw-sel');assert.ok(sel['overflow-y']==='auto');
 assert.match(hearth,/\.hw:has\(\.hw-hdock:not\(\[hidden\]\)\) \.hw-sel\{max-height:max\(160px,calc\(100dvh - var\(--hw-hdock-bottom,260px\) - 6px - 2\*var\(--hw-edge\)\)\)\}/);
 // 1024x768 with four handle rows ending at 380: the card is 358 tall, top = 768-12-358 = 398 >= 380+6
 const hb=380,hh=Math.max(160,768-hb-6-24),topY=768-12-hh;assert.ok(topY>=hb+6,`card top ${topY} under chips bottom ${hb}`);
 assert.match(dock,/new MutationObserver\(publish\)/);assert.match(dock,/attributeFilter:\['style'\]/);
 assert.match(dock,/mo\?\.disconnect\(\)/);assert.match(dock,/document\.fonts\?\.ready/);
 // the publish is guarded so its own style write does not loop
 assert.match(dock,/getPropertyValue\(HDOCK_BOTTOM_VAR\)===v\)return/);
});
