// Seeded digest of default-game behaviour the neighbours package could touch: ruin sites and looting (the ruin-find seam), language gates, relations, goods. Imports nothing from the package, so it runs unchanged on a checkout without it.
// No sim stepping: g.step is not reproducible across processes, so the digest drives the touched functions directly.
globalThis.__legacyCereal=true;
import {createHash} from 'node:crypto';
import {Game} from '../src/game/sim.ts';
import {enableRuins,tickRuins,lootRuins,ruinsOf,ruinViews} from '../src/game/ruinsWorld.ts';
import {resolveGate} from '../src/game/extensions.ts';
import {societyRelation,nudgeSocietyRelation} from '../src/game/societyRelations.ts';
export function defaultNeighboursHash(req={}){
 const g=new Game();g.reset(777,21,req);g.enterIsland();g.vision.fill(2);
 const h=createHash('sha256');
 enableRuins(g);for(let i=0;i<4;i++){g.state.time=5+i*30;tickRuins(g,25);}
 h.update(JSON.stringify(ruinsOf(g)));h.update(JSON.stringify(ruinViews(g).length));
 const w=g.state.units.find(u=>u.team===0&&u.type==='worker');
 for(const site of ruinsOf(g).slice(0,3)){w.x=site.x;w.z=site.z;for(let k=0;k<6;k++){w.carry=0;w.hp=Math.max(1,w.hp);site.dugAt=undefined;g.state.time+=9000;h.update(JSON.stringify([lootRuins(g,w),w.carry,w.carryType,site.loot.filter(l=>l.taken).length]));}}
 h.update(JSON.stringify(g.state.ruins));
 for(const gate of ['topic:needs','leader:marry','term:tribute','contact:question','request:food'])h.update(JSON.stringify([gate,resolveGate(g,1,gate)??null]));
 nudgeSocietyRelation(g,0,1,{trust:.2,grievance:.1});h.update(JSON.stringify([societyRelation(g,0,1),g.tribe(1).trust,g.tribe(0).food,g.tribe(0).wood]));
 h.update(JSON.stringify(Object.keys(g.state).sort()));
 return h.digest('hex');
}
if(import.meta.url===`file://${process.argv[1]}`)console.log(defaultNeighboursHash(process.argv[2]?JSON.parse(process.argv[2]):{}));
