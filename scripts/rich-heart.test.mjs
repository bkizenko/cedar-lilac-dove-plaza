// "all resources are in the center and people have to fight to get there; everyone starts on their own island with basic stuff"
import test from 'node:test';import assert from 'node:assert/strict';
import {generateMapWorld} from '../src/game/mapgen/index.ts';import {MAP_PRESETS,RICH_HEART} from '../src/game/mapgen/presets.ts';
test('the rich heart: every people on an island of its own, the ore in the middle, the basics at home',()=>{
 assert.ok(MAP_PRESETS.includes('rich-heart'));
 for(const seed of [3,41,2026]){
  const w=generateMapWorld(seed,{preset:'rich-heart',size:1040,startSiteVersion:1,mountainVersion:1,forestEcologyVersion:1,geologyVersion:1,outerIslesVersion:1}),R=RICH_HEART.heart*w.size,mid=n=>Math.hypot(n.x,n.z)<R;
  const lands=w.mapgen.starts.map(s=>s.landmass),ore=[...w.copper,...w.iron];
  console.log(seed,'starts',w.camps.length,'islands',new Set(lands).size,'copper',w.copper.length,'mid',w.copper.filter(mid).length,'iron',w.iron.length,'mid',w.iron.filter(mid).length,'attempt',w.generation.attempt,w.generation.rejectedReasons.join('|').slice(0,200));
  assert.ok(w.camps.length>=3);assert.equal(new Set(lands).size,lands.length,'one people to an island');for(const c of w.camps)assert.ok(!mid(c),'nobody starts in the middle');
  assert.ok(ore.filter(mid).length>=ore.length*.6,`most ore in the middle: ${ore.filter(mid).length} of ${ore.length}`);assert.ok(w.iron.filter(mid).length>=4);
  for(const c of w.camps){const near=l=>l.filter(n=>Math.hypot(n.x-c.x,n.z-c.z)<120).length;assert.ok(near(w.trees)>=20&&near(w.stones)>=4&&near(w.forage)>=8,'wood, stone and wild food at home');}
 }
});
