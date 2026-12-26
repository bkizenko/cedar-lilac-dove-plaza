// Can every method, in every age, really be reached from the crafts everyone starts with? A fixpoint over the real tables:
// known methods open recipes, buildings, troops and mines; those give goods, workplaces and practice; those let the next be learnt.
import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {PRODUCTION_RECIPES} from '../src/game/production.ts';
import {BUILDINGS} from '../src/game/constants.ts';
import {LODE_ITEM,LODE_MIN_AGE} from '../src/game/ladder/ladderA.ts';
import {METHOD_DEFS,METHOD_GATES,methodDef,methodForRecipe,AGE_MARKS,AGE_BY_DOING,GROUND,trialCost} from '../src/game/methods/index.ts';
import {matchesWorkplace} from '../src/game/workplaceTypes.ts';
assert.ok(Game);
const OPEN_BUILDINGS=Object.entries(BUILDINGS).filter(([k,b])=>b.age===0&&!METHOD_GATES.has('building:'+k)).map(([k])=>k);
/** Picked up, hunted, herded or butchered with ancestral craft. */
const RAW=['clay','plantFibre','rawHide','rawMeat','hide','straw','bone','dung','rawWool','milk','grain','flint','feathers','sinew','bark','tannin','gold','oilseed','fat','tallow','fish'];
export function reach({without=[]}={}){
 const known=new Set(METHOD_DEFS.filter(d=>!d.parents.length).map(d=>d.id)),goods=new Set(RAW),made=new Set(),blds=new Set(OPEN_BUILDINGS),order=[];let age=0;
 for(const k of Object.values(LODE_ITEM))if(!without.includes(k))goods.add(k); // somebody has it, and it can be traded or fetched
 const missing=d=>{const out=[];if(!d.parents.some(p=>known.has(p)))out.push('parent '+d.parents.join(' or '));
  if([...known].filter(id=>id!==d.id&&methodDef(id).parents.length&&methodDef(id).eraHint>=d.eraHint-1).length<GROUND[d.eraHint])out.push('crafts of the time before');
  const site=s=>s&&![...blds].some(b=>matchesWorkplace(b,s))&&out.push('place '+s),good=k=>!goods.has(k)&&out.push('good '+k);const c=trialCost(d);if(d.id==='metal.oreSmelting'&&without.includes('copperOre')||d.id==='metal.ironSmelting'&&without.includes('ironOre'))out.push('ore');site(d.needs.site??c?.site);
  for(const k of d.needs.items??[])good(k);for(const k of Object.keys(c?.items??{}))good(k);
  const other=d.orElse&&!known.has(d.orElse.unless);for(const e of other?d.orElse.evidence:d.evidence){const[kind,key]=e.counter.split(':');if(kind==='practice'&&!made.has(key))out.push('practice '+key);if(kind==='built')site(key);if(kind==='stock'&&key!=='copperMetal')good(key);if(kind==='units'&&METHOD_GATES.has('unit:'+key)&&!known.has(METHOD_GATES.get('unit:'+key)))out.push('troops '+key);}
  return out;};
 for(let again=true;again;){again=false;
  if(known.has('metal.oreSmelting')&&!without.includes('copperOre')){goods.add('copperOre');goods.add('copperMetal');}if(known.has('metal.ironSmelting')&&!without.includes('ironOre')){goods.add('ironOre');}
  if(known.has('record.coinStriking'))goods.add('coins');for(const x of ['oliveOil','wine'])if(known.has('food.pressing'))goods.add(x);
  for(const[k,id]of METHOD_GATES)if(k.startsWith('building:')&&known.has(id))blds.add(k.slice(9));
  for(const[k,b]of Object.entries(BUILDINGS))if(b.age<=age&&!METHOD_GATES.has('building:'+k)&&!blds.has(k)){blds.add(k);again=true;} // what an age opens by itself
  for(const[r,q]of Object.entries(PRODUCTION_RECIPES)){if(made.has(r))continue;const m=methodForRecipe(r);if(m&&m.parents.length&&!known.has(m.id))continue;if(![...blds].some(b=>matchesWorkplace(b,q.workplace))||Object.keys(q.inputs).some(k=>!goods.has(k)))continue;made.add(r);again=true;for(const k of Object.keys(q.outputs))goods.add(k);}
  for(const d of METHOD_DEFS)if(!known.has(d.id)&&!missing(d).length){known.add(d.id);order.push(d.id);again=true;}
  while(AGE_MARKS[age+1]){const n=age+1,all=METHOD_DEFS.filter(d=>d.eraHint===n&&d.parents.length),have=all.filter(d=>known.has(d.id)).length;if(!(AGE_MARKS[n].marks.some(m=>known.has(m.id))&&have>=Math.min(AGE_BY_DOING.crafts,all.length)||have>=Math.max(4,Math.ceil(all.length*AGE_BY_DOING.wide))))break;age=n;}
 }
 return{known,made,blds,goods,order,age,blocked:METHOD_DEFS.filter(d=>!known.has(d.id)).map(d=>`${d.eraHint} ${d.id}: ${missing(d).join(', ')}`)};
}
test('every method of every age can be reached from what all peoples start with',()=>{
 const r=reach();if(process.env.SHOW)console.log(r.order.join('\n'),'\nMADE',[...r.made].join(' '),'\nUNMADE',Object.keys(PRODUCTION_RECIPES).filter(k=>!r.made.has(k)).join(' '));
 assert.deepEqual(r.blocked,[]);assert.equal(r.age,Math.max(...Object.keys(AGE_MARKS).map(Number)),'the last age is reached');
});
test('a land with iron and no copper still comes to metal',()=>{
 const r=reach({without:['copperOre']});assert.ok(r.known.has('metal.ironSmelting'));assert.ok(r.age>=2,`age ${r.age}`);if(process.env.SHOW)console.log('no copper',r.age,r.blocked.join('\n'));
 const i=reach({without:['ironOre']});if(process.env.SHOW)console.log('no iron',i.age,i.blocked.join('\n'));assert.ok(i.age>=1);
});
test('no single far deposit is needed for the ages up to the Renaissance',()=>{
 for(const k of Object.values(LODE_ITEM)){const a=reach({without:[k]}).age;assert.ok(a>=5,`without ${k} the ages stop at ${a}`);}
});
