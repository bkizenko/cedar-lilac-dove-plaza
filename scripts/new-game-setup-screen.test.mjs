// Owner rule: after a lost (or won) game, and from the menu, "New game" opens the New game setup screen. It never restarts behind the player's back with the last options.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {OPEN_START_EVENT,openNewGameScreen,startRequestMode} from '../src/ui/openStart.ts';
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const hud=rd('../src/ui/hearth/HudHearth.tsx'),screens=rd('../src/ui/hearth/screens.tsx'),app=rd('../src/ui/GameApp.tsx'),start=rd('../src/ui/StartScreen.tsx');
test('a request for a new game asks for the New game options page',()=>{
 const seen=[];
 assert.equal(openNewGameScreen({dispatchEvent:e=>{seen.push(e);return true;}}),true);
 assert.equal(seen.length,1);assert.equal(seen[0].type,OPEN_START_EVENT);assert.equal(startRequestMode(seen[0].detail),'new');
 assert.equal(openNewGameScreen(undefined),false);
 assert.equal(startRequestMode(undefined),null);assert.equal(startRequestMode({mode:'anything'}),null);assert.equal(startRequestMode({mode:'tutorial'}),'tutorial');
});
test('the defeat and victory dialog opens the setup screen and does not restart the world itself',()=>{
 const end=hud.slice(hud.indexOf('{hud.ended&&<div className="hw-scrim">'));
 assert.match(end,/<button type="button" className="hw-primary" data-new-game onClick=\{\(\)=>openNewGameScreen\(\)\}>New game<\/button>/);
 assert.doesNotMatch(hud,/beginAgain\(|configureNewWorld\(|engine!?\.restart\(/);
});
test('New game in the menu opens the setup screen too',()=>{
 assert.match(screens,/data-new-game[^>]*onClick=\{\(\)=>\{onClose\(\);openNewGameScreen\(\);\}\}>New game<\/button>/);
 assert.doesNotMatch(screens,/beginAgain\(|configureNewWorld\(|engine!?\.restart\(/);
});
test('the app opens the start screen on that request, on the New game page, and a world is only built from its Begin button',()=>{
 assert.match(app,/window\.addEventListener\(OPEN_START_EVENT, open\)/);
 assert.match(app,/setStartMode\(startRequestMode\(\(ev as CustomEvent\)\.detail\)\)/);
 assert.match(app,/<StartScreen key=\{startVisit\} initialMode=\{startMode\}/);
 assert.match(start,/useState<null\|'new'\|'tutorial'>\(initialMode\)/);
 // the options form (people, map, size, difficulty, year length) is what that page shows, and Begin is the only way on
 assert.match(start,/\{mode&&<section className="hw-start-setup"[\s\S]*?<WorldOptionsForm value=\{opts\} onChange=\{setOptsFromForm\}[\s\S]*?onClick=\{\(\)=>onBegin\(mode,opts\)\}/);
 assert.equal([...app.matchAll(/beginNewGame\(/g)].length,1,'one path builds a new world: the start screen Begin button');
});
