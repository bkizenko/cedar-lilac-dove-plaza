import test,{after} from 'node:test';import assert from 'node:assert/strict';
import {readFile,writeFile,unlink} from 'node:fs/promises';import ts from 'typescript';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {Game} from '../src/game/sim.ts';import {FULL_HEARTHWILD_FLAGS} from '../src/game/startOptions.ts';import {sendCamp,campOffers} from '../src/game/foragers/camps.ts';import {exchangeGifts} from '../src/game/foragers/gifts.ts';
const source=new URL('../src/ui/SeasonCamps.tsx',import.meta.url),compiled=new URL(`../src/ui/.season-camps-test-${process.pid}.mjs`,import.meta.url);
await writeFile(compiled,ts.transpileModule(await readFile(source,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText);after(()=>unlink(compiled));
const{SeasonCamps}=await import(compiled.href);
test('the Camp panel shows far food, camps that are out and friends, in few words',()=>{
 const g=new Game();g.reset(2007,21,{...FULL_HEARTHWILD_FLAGS,preset:'island',size:1040,difficulty:'normal',yearLength:600});g.enterIsland();g.vision.fill(1);g.state.time=.55*600;const h=g.campOf(0);for(let i=0;i<6;i++)g.spawnUnit('worker',h.x+1,h.z+1,0);for(const u of g.state.units)u.order='idle';
 const show=()=>renderToStaticMarkup(React.createElement(SeasonCamps,{engine:{game:g}})),offers=campOffers(g,0);assert.ok(offers.length);let html=show();
 assert.match(html,/Season camps/);assert.match(html,/Send \d/);assert.match(html,/\d+ m (north|south|east|west)/);assert.doesNotMatch(html,/Come home|NaN|undefined/);assert.ok(html.replace(/<[^>]*>/g,' ').split(/\s+/).length<90,'few words');
 exchangeGifts(g,0,1);assert.equal(sendCamp(g,0,offers[0].x,offers[0].z).accepted,true);html=show();assert.match(html,/Come home/);assert.match(html,/Friends in hunger/);
 delete g.state.foragers;assert.equal(show(),'');
});
