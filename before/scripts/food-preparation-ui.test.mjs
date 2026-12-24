import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import '../src/game/sim.ts';
import {FoodPreparation} from '../src/ui/FoodPreparation.tsx';
import {mealStock} from '../src/ui/FoodStoreReadout.tsx';
import {foodInventory} from '../src/game/pantry.ts';

function panel({jobs=[],units=[],sites=[{id:1,type:'hearth'}],wood=20}={}){
 const t={food:1400,foodLots:{fish:2800},wood,items:{rawMeat:20,flour:108}};
 const game={tribe:()=>t,state:{units}};
 const html=renderToStaticMarkup(createElement(FoodPreparation,{game,sites,jobs,focus(){}}));
 return {html,tip:mealStock({...t,foodLots:foodInventory(t)},t.items).text};
}
test('empty ready counter separates normalized fish, raw meat and flour from food on the table',()=>{
 const {html,tip}=panel();
 assert.match(tip,/0 ready to eat.*1,420 meat & fish to cook.*108 flour to bake/);
 assert.match(html,/Ready to eat<\/b><b>0<\/b>.*1,420.*108/);
 assert.match(html,/Cook fish at a hearth/);assert.match(html,/Find cooking hearth/);
 assert.match(panel({sites:[]}).html,/Build a hearth/);
 assert.match(panel({wood:0}).html,/Bring fuel/);
});
test('only working cooks count, while finished meals in transit and loading stay separate',()=>{
 const phases=['working','paused','stored','collecting','returning','working','working'];
 const jobs=phases.map((phase,i)=>({id:i+1,actorId:i+1,recipe:'cookFish',workplace:1,phase,blockedReason:i===5?'Blocked':''}));
 const units=jobs.map(p=>({id:p.actorId,hp:20,team:0,productionProjectId:p.id===7?99:p.id,node:{id:1}}));
 const {html}=panel({jobs,units});
 assert.match(html,/1 cook working · 1 loading · 1 on the way/);
 assert.doesNotMatch(html,/cooks working|Choose Cook/);
 assert.match(panel({jobs:[jobs[5]],units}).html,/Blocked/);
});

test('grain is an ingredient and exposes the water blocker before proposing milling',()=>{
 const t={food:120,foodLots:{grain:120},items:{grainSheaves:40,roughGrain:8},survival:{waterLiters:0},wood:10};
 const game={tribe:()=>t,state:{units:[]}};
 const html=renderToStaticMarkup(createElement(FoodPreparation,{game,sites:[{id:1,type:'hearth'}],jobs:[],focus(){}}));
 assert.match(html,/Collect water to cook porridge/);
 assert.match(mealStock(t,t.items).text,/0 ready.*120 grain.*40 sheaves.*8 rough grain/);
});
