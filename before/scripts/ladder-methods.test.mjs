// P5: ladder A/B recipes are method rows; methods games gate them by practice with evidence on the real chain.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {ladderAgeIssue,LADDER_RECIPES} from '../src/game/ladder/ladderA.ts';
import {lateRecipeIssue} from '../src/game/lateAgeRules.ts';
import {runExtensionTicks} from '../src/game/extensions.ts';
import * as M from '../src/game/methods/index.ts';

const fresh=(request)=>{const g=new Game();g.reset(4242,10,request);g.enterIsland();return g;};
const issue=(g,r)=>r==='mixGunpowder'?lateRecipeIssue(g,0,r):ladderAgeIssue(g,0,r);
const RECIPES=['boilBrine','saltCureMeat','smeltLead','cupelSilver','castLeadedBronze','burnPitch','twistHeavyRope','weaveSailcloth','leachNitreBed','mixGunpowder'];

test('table: every ladder recipe has exactly one method, no cycles, eraHint equals the old age',()=>{
 assert.deepEqual(M.methodTableProblems(),[]);
 for(const r of RECIPES){assert.ok(LADDER_RECIPES.includes(r),r);const id=M.methodForGate(`recipe:${r}`);assert.ok(id,`${r} has a method`);const d=M.methodDef(id);assert.equal(d.effect.kind,'openRecipe');assert.deepEqual(d.trial,{recipe:r});assert.ok(d.evidence.length>0,`${id} has evidence`);}
 assert.equal(M.methodDef(M.methodForGate('recipe:burnPitch')).eraHint,4);assert.equal(M.methodDef(M.methodForGate('recipe:mixGunpowder')).eraHint,5);
 assert.ok(M.methodDef('arms.firearmsDrill').parents.includes('arms.mixPowder'),'firearms can be reached through real powder when the stand-in is closed');
});
test('methods game with ladder B: ladder recipes stay closed until the method works; evidence reads the real chain',()=>{
 const g=fresh({methodsVersion:1});runExtensionTicks(g,1);assert.equal(g.state.ladderB,1);g.tribe(0).age=5;
 for(const r of RECIPES)assert.match(issue(g,r),/Nobody here can do|learned and proven/,r);
 const id='fibre.heavyRope',t=g.tribe(0);t.items={...t.items,hemp:0};
 assert.ok(M.evidenceMissing(g,0,M.methodDef(id)).some(x=>x.startsWith('stock:hemp')),'rope asks for hemp in store');
 t.items.hemp=6;t.items.cordage=8;assert.equal(M.evidenceMissing(g,0,M.methodDef(id)).length,0);
 const pit='kiln.tarKiln';assert.ok(M.evidenceMissing(g,0,M.methodDef(pit)).some(x=>x.startsWith('practice:makeCharcoal')));
 // batches of the real recipe feed the next method's evidence
 t.productionPractice??={};t.productionPractice.smeltLead={batches:2,failedBatches:0,usefulOutputs:2,firstAt:0,lastAt:0,makers:[]};
 assert.equal(M.evidenceMissing(g,0,M.methodDef('metal.cupellation')).length,0);
 t.productionPractice.mixGunpowder={batches:3,failedBatches:0,usefulOutputs:3,firstAt:0,lastAt:0,makers:[]};
 assert.equal(M.readCounter(g,0,'practice:grindGunpowder'),3,'real powder feeds the stand-in counter');
});
test('a working method opens its recipe gate; a lapsed one closes it again; old worlds keep the age rule',()=>{
 const g=fresh({methodsVersion:1});runExtensionTicks(g,1);g.tribe(0).age=5;
 const worker=g.state.units.find(u=>u.team===0&&u.hp>0&&u.type==='worker');
 g.state.methods.teams['0']['kiln.tarKiln']={v:1,stage:'working',insight:1,ceiling:1,trials:1,failures:0,holders:[worker.id],provenance:[],firstAt:0,lastPractisedAt:0};
 assert.equal(issue(g,'burnPitch'),null);assert.match(issue(g,'twistHeavyRope'),/Nobody here/);
 g.state.methods.teams['0']['kiln.tarKiln'].stage='lapsed';assert.match(issue(g,'burnPitch'),/lost here/);
 const old=fresh();assert.equal(old.state.methods,undefined);old.tribe(0).age=3;assert.match(issue(old,'burnPitch'),/Medieval/);old.tribe(0).age=5;assert.equal(issue(old,'burnPitch'),null);
});
test('the paid trial of a ladder method runs the real recipe inputs', ()=>{
 const g=fresh({methodsVersion:1});runExtensionTicks(g,1);g.tribe(0).age=5;
 const t=g.tribe(0);t.items={...t.items,brine:20,charcoal:5};
 M.grantMethodInsight(g,0,'food.brineBoiling',1,'lesson');
 const c=M.trialCost(M.methodDef('food.brineBoiling'));assert.equal(c.items.brine,8);assert.equal(c.site,'kiln');
});
