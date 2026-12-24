/** Summarize a HUNGER_DETAILS=1 hunger-work-trace JSONL segment. */
import assert from 'node:assert/strict';
import {createReadStream} from 'node:fs';
import {createInterface} from 'node:readline';
import {pathToFileURL} from 'node:url';

function sample(row) {
  return {
    time: row.time,
    population: row.pop,
    readyFood: row.ready,
    totalFood: row.food,
    reserveSeconds: row.reserve,
    waterLiters: row.water,
    villageMouths: row.meals.mouths,
    villageExposed: row.meals.exposed,
    villageMaxHunger: row.meals.max,
    awayMaxHunger: row.meals.awayMax,
    defenders: row.defense,
    foodJobs: row.jobs?.food ?? 0,
    produced: row.produced,
    consumed: row.consumed,
    spoiled: row.spoiled,
  };
}

const signals = {
  emptyReadyFood: row => row.ready === 0 && row.meals.mouths > 0,
  villageHunger: row => row.meals.exposed > 0,
  awayHunger: row => row.meals.awayMax >= 45,
};

// Record only a positive change on the same adult while both samples
// classify them as dependent on village meals. Children are in the
// aggregate meals counters but not in the trace's worker details.
function risingVillageAdults(previous, current) {
  const prior = new Map(previous.hands.filter(u => !u.independent).map(u => [u.id, u.hunger]));
  return current.hands
    .filter(u => !u.independent && prior.has(u.id) && u.hunger > prior.get(u.id))
    .map(u => ({id: u.id, before: prior.get(u.id), after: u.hunger, order: u.order, job: u.job, reason: u.reason}));
}

export async function summarizeHungerTrace(lines) {
  let header, previous, final, firstRisingVillageAdults, lowestReadyFood, sampleCount = 0, lineNumber = 0;
  const windows = Object.fromEntries(Object.keys(signals).map(key => [key, []]));
  const active = {};
  const fatalEvents = new Map();
  for await (const line of lines) {
    lineNumber++;
    if (!line.trim()) continue;
    const row = JSON.parse(line);
    assert.ok(!final, `unexpected row after strict final check on line ${lineNumber}`);
    if (!header) {
      assert.ok(Number.isSafeInteger(row.seed) && Number.isFinite(row.start) && row.Y > 0, 'missing hunger-work-trace header');
      header = row;
      continue;
    }
    if (row.end !== undefined) {
      assert.ok(previous && Number.isFinite(row.end) && Math.abs(previous.time - row.end) <= .051 && previous.pop === row.pop,
        'final strict check disagrees with the last sample');
      final = row;
      continue;
    }
    assert.ok(Number.isFinite(row.time) && row.time > (previous?.time ?? header.start - .051),
      `samples must belong to one ordered trace segment (line ${lineNumber})`);
    assert.ok([row.ready, row.meals?.mouths, row.meals?.exposed, row.meals?.max, row.meals?.awayMax].every(Number.isFinite) &&
      Array.isArray(row.hands) && Array.isArray(row.fatal),
      `detailed hunger sample required on line ${lineNumber}; run with HUNGER_DETAILS=1`);

    const current = sample(row);
    sampleCount++;
    if (!lowestReadyFood || current.readyFood < lowestReadyFood.readyFood) lowestReadyFood = current;
    if (previous && !firstRisingVillageAdults) {
      const actors = risingVillageAdults(previous, row);
      if (actors.length) firstRisingVillageAdults = {from: previous.time, at: current.time, actors};
    }
    for (const [key, matches] of Object.entries(signals)) {
      if (matches(row)) {
        const window = active[key] ??= {before: previous ? sample(previous) : null, first: current, last: current, samples: 0};
        window.last = current;
        window.samples++;
      } else if (active[key]) {
        windows[key].push({...active[key], nextSample: current});
        delete active[key];
      }
    }
    for (const fatal of row.fatal) {
      const key = `${fatal.at}:${fatal.cause}`;
      if (!fatalEvents.has(key) || fatalEvents.get(key).count < fatal.count) fatalEvents.set(key, fatal);
    }
    previous = row;
  }
  assert.ok(header && previous, 'trace has no detailed samples');
  for (const [key, window] of Object.entries(active)) windows[key].push({...window, nextSample: null});
  return {
    seed: header.seed,
    yearSeconds: header.Y,
    start: {time: header.start, population: header.pop},
    end: sample(previous),
    sampleCount,
    finalStrictReloadObserved: !!final,
    lowestReadyFood,
    firstRisingVillageAdults: firstRisingVillageAdults ?? null,
    windows,
    recordedFatalEvents: [...fatalEvents.values()],
    inferredDeaths: previous.deaths ?? {},
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [input] = process.argv.slice(2);
  assert.ok(input && process.argv.length === 3, 'usage: node scripts/hunger-episode-evidence.mjs TRACE.jsonl');
  const lines = createInterface({input: createReadStream(input), crlfDelay: Infinity});
  console.log(JSON.stringify(await summarizeHungerTrace(lines), null, 2));
}
