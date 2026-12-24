import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld, sampleHeight, waterSurfaceAt } from '../src/game/worldgen.ts';
import { generateMapWorld } from '../src/game/mapgen/index.ts';
import { MAP_PRESETS, PRESETS, randomPreset } from '../src/game/mapgen/presets.ts';
import { TAG } from '../src/game/mapgen/geology/rocks.ts';

const request = { preset: 'desert', size: 1040, startSiteVersion: 1, mountainVersion: 1, forestEcologyVersion: 1, geologyVersion: 1 };

test('Desert river is selectable without shifting the eight historical random layouts', () => {
  const historic = ['archipelago', 'island', 'continents', 'pangaea', 'river-valley', 'highland', 'steppe', 'lakeland'];
  assert.ok(MAP_PRESETS.includes('desert'));
  assert.equal(PRESETS.desert.name, 'Desert river');
  for (let seed = 0; seed < 256; seed++) {
    const old = Math.imul(seed ^ 0x6d2b79f5, 0x9e3779b1) >>> 0;
    assert.equal(randomPreset(seed), historic[old % historic.length]);
  }
});

test('hot inland dunes surround fertile banks and every society can reach water, farms and materials', () => {
  for (const seed of [3, 41]) {
    const w = generateWorld(seed, 21, request);
    const { mapgen, ecology, heights, size, camps } = w;
    assert.equal(w.options.preset, 'desert');
    assert.ok(mapgen.rivers && mapgen.lakes && mapgen.seaTemperatureC >= 27);
    assert.ok(camps.length >= 3);
    const region = name => ecology.metrics.regions.find(r => r.kind === name);
    const sand = region('arid'), bank = region('meadow');
    assert.ok(sand.areaSquareMeters / ecology.metrics.landAreaSquareMeters > 0.3);
    assert.ok(sand.meanFreshwaterDistanceMeters > bank.meanFreshwaterDistanceMeters);
    assert.ok(sand.meanSoil < bank.meanSoil && sand.meanMoisture < bank.meanMoisture);
    const { landform, n } = mapgen.geology;
    let ridges = 0;
    for (let i = n; i < heights.length - n; i++) {
      if (landform[i] !== TAG.dune) continue;
      const relief = Math.hypot(heights[i - 1] - heights[i + 1], heights[i - n] - heights[i + n]);
      if (relief > 0.5) ridges++;
    }
    assert.ok(ridges > 10, 'dunes have physical relief');
    for (const { x, z, features } of mapgen.starts) {
      assert.ok(features.fresh <= 66 && features.farmM2 >= 1000);
      assert.ok(sampleHeight(heights, x, z, size) > waterSurfaceAt(w, x, z) + 0.5);
      for (const nodes of [w.trees, w.stones, w.forage]) {
        assert.ok(nodes.some(p => Math.hypot(x - p.x, z - p.z) <= 150));
      }
    }
    if (seed === 3) {
      // Rebuild from exactly what the save retains, bypassing the session memo.
      const replay = generateMapWorld(seed, w.options);
      assert.deepEqual(replay.heights, heights);
      assert.deepEqual(replay.camps, camps);
      assert.deepEqual(replay.ecology.kinds, ecology.kinds);
      assert.deepEqual(replay.trees, w.trees);
    }
  }
});
