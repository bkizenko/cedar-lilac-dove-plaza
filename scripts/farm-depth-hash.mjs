// Seeded digest of default-game farming + storage behaviour. Imports nothing from farmDepth, so it runs unchanged on a checkout without the package.
globalThis.__legacyCereal=true;
import {createHash} from 'node:crypto';
import {Game} from '../src/game/sim.ts';
import {crop,farmHarvestEstimate} from '../src/game/settlement.ts';
import {foodSpoilage,consumeAndSpoilFood} from '../src/game/pantry.ts';
export function defaultFarmHash(req={}){
 const g=new Game();g.reset(123456,21,req);g.enterIsland();g.world.heights.fill(4);g.state.weather='clear';
 const hall=g.makeBld('townhall',0,38,0),f=g.makeBld('farm',55,60,0);g.state.buildings=[hall,f];g.state.units=[];g.vision.fill(2);
 const Y=g.state.yearLength??1800,h=createHash('sha256');
 for(let y=0;y<5;y++){
  g.state.time=y*Y+Y*.1;f.cropType=['grain','grain','pulses','tubers','grain'][y];const c=crop(g,f);
  if(y!==3){c.planted=1;c.tended=1;c.sownAt=g.state.time;}
  g.state.time=y*Y+Y*.6;crop(g,f);h.update(JSON.stringify([y,f.fertility,f.crop,farmHarvestEstimate(g,f)]));
  for(const w of['rain','drought','clear']){g.state.weather=w;Object.assign(g.tribe(0),{food:400,foodLots:{grain:300,pulses:50,bread:50}});h.update(JSON.stringify([w,foodSpoilage(g,0,400)]));consumeAndSpoilFood(g,0,.5,30);h.update(JSON.stringify(g.tribe(0).foodLots));}
 }
 return h.digest('hex');
}
if(import.meta.url===`file://${process.argv[1]}`)console.log(defaultFarmHash());
