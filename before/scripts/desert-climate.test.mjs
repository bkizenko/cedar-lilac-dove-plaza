import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {desertWeatherAt} from '../src/game/yearClimate.ts';
import {climateAt,desertFieldWater} from '../src/game/ecology.ts';
import {effectiveDroughtWater} from '../src/game/irrigation.ts';
import {clayGroundFrozen} from '../src/game/pottery.ts';
import {foodSpoilage} from '../src/game/pantry.ts';
import {farmHarvestEstimate,crop} from '../src/game/settlement.ts';
import {dryingConditions} from '../src/game/foodPreservation.ts';

test('Desert river weather gives advance warning of rare floods and summer droughts across year lengths',()=>{
  for(const year of [600,1800,7200,14400]){
    let wet=0,dry=0,floods=0;
    for(let t=0,previous=null;t<100*year;){
      const spell=desertWeatherAt(41,t,year);
      assert.deepEqual(spell,desertWeatherAt(41,t,year));
      assert.ok(spell.remaining>0);
      if(spell.weather==='flood'){
        floods++;
        assert.equal(previous?.weather,'rain');
        assert.match(previous.message,/river rises/);
      }
      if(spell.weather==='drought'){
        assert.equal(previous?.weather,'golden');
        assert.match(previous.message,/fresh water/);
        dry+=spell.remaining;
      }
      if(['rain','storm','flood'].includes(spell.weather))wet+=spell.remaining;
      assert.notEqual(spell.weather,'frost');
      previous=spell;
      t+=spell.remaining+.001;
    }
    assert.ok(wet<6*year && dry>wet && floods>0 && floods<35);
  }
});

test('the clock, rising water, drying racks, spoilage and farms respond to one regional climate for both sides',()=>{
  const g=new Game();
  g.reset(41,21,{preset:'desert',size:1040,startSiteVersion:1,mountainVersion:1,forestEcologyVersion:1,geologyVersion:1});
  g.enterIsland();
  const messages=[];
  g.banner=message=>messages.push(message);
  const at=time=>{g.state.time=time;g.state.weatherT=0;g.tickWeather(.1);};
  at(390);
  assert.equal(g.state.weather,'rain');
  assert.match(messages.at(-1),/river rises/);
  assert.equal(dryingConditions(g,g.campOf(0)).rate,0);
  at(435);
  assert.equal(g.state.weather,'flood');
  assert.ok(g.world.waterY>g.world.baseWaterY);
  at(605);
  assert.match(g.clockState().weather,/Hot wind/);
  at(700);
  assert.equal(g.state.weather,'drought');
  assert.ok(g.world.waterY<g.world.baseWaterY);
  const summer=Number(g.clockState().weather.match(/(-?\d+)°C/)[1]);
  assert.ok(summer>30);
  const teams=[0,1],loss=teams.map(team=>foodSpoilage(g,team,100,1,false));
  const e=g.world.ecology;
  const site=kind=>{
    const id=e.kinds.findIndex((k,i)=>k===kind && e.slope[i]<.1 && (kind===6 ? e.freshwaterDistanceMeters[i]>70 : e.freshwaterDistanceMeters[i]<15));
    assert.ok(id>=0);
    return [(id%e.width+.5)*e.cellMeters-e.size/2,(Math.floor(id/e.width)+.5)*e.cellMeters-e.size/2];
  };
  const bank=site(0),sand=site(6);
  for(const team of teams){
    const a=g.makeBld('farm',...bank,team),b=g.makeBld('farm',...sand,team);
    for(const f of [a,b]){
      const c=crop(g,f);
      c.water=desertFieldWater(g,1,effectiveDroughtWater(g,f),300);
    }
    assert.ok(a.crop.water>b.crop.water);
    assert.ok(farmHarvestEstimate(g,a)>farmHarvestEstimate(g,b));
    assert.ok(dryingConditions(g,b).rate>0);
  }
  at(1575);
  assert.equal(g.seasonMix().snow,0);
  assert.doesNotMatch(g.clockState().weather,/Snow|frost|Blizzard/);
  assert.equal(clayGroundFrozen(g),false);
  for(const team of teams){
    const p=g.campOf(team);
    assert.ok(climateAt(g,p.x,p.z).temperature>0);
    assert.ok(loss[team]>foodSpoilage(g,team,100,3,false));
  }
});
