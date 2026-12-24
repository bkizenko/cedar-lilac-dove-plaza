/** Advance one disposable checkpoint produced by hunger-work-trace.mjs. */
import assert from 'node:assert/strict';
import {existsSync,linkSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validYearLength,yearSecondsOf} from '../src/game/calendarPacing.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {readyFoodStock} from '../src/game/pantry.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {mulberry32} from '../src/game/rng.ts';

function loadStudyCheckpoint(record) {
  assert.ok(record && Number.isSafeInteger(record.seed) && validYearLength(record.seconds) &&
    Number.isSafeInteger(record.draws) && record.draws >= 0 && record.raw?.state,
  'expected a generated hunger-study checkpoint with a random cursor');
  const {seed, seconds, raw} = record;
  validateGameSnapshotForWrite(structuredClone(raw));
  assert.equal(raw.state.seed, seed, 'checkpoint seed does not match its saved world');
  assert.equal(yearSecondsOf(raw.state), seconds, 'checkpoint year length does not match its saved world');
  assert.equal(raw.state.fullAutonomy, true, 'expected a Full Auto study checkpoint');
  const time = raw.state.time;
  const population = raw.state.units.filter(u => u.team === 0 && u.hp > 0 && u.type !== 'leader').length;
  Math.random = mulberry32(seed);
  const game = decodeGame(raw);
  assert.equal(game.state.time, time);
  assert.equal(game.state.seed, seed);
  assert.equal(yearSecondsOf(game.state), seconds);
  assert.equal(game.popNow(), population);
  return game;
}

// Stage validated bytes beside the requested output. Linking publishes the
// whole file and fails if anything (including an alias) already has that path.
function writeNewCheckpoint(output, bytes) {
  const scratch = mkdtempSync(join(dirname(output), '.hunger-checkpoint-'));
  try {
    const file = join(scratch, 'checkpoint.json');
    writeFileSync(file, bytes, {flag: 'wx'});
    linkSync(file, output);
  } finally {
    rmSync(scratch, {recursive: true, force: true});
  }
}

export function advanceHungerCheckpoint({input, output, targetSeconds, wallSeconds, now = () => performance.now()}) {
  assert.ok(input && output && Number.isFinite(targetSeconds) && targetSeconds > 0 &&
    Number.isFinite(wallSeconds) && wallSeconds > 0, 'input, new output, target simulation seconds and wall seconds are required');
  assert.ok(!existsSync(output), 'output checkpoint already exists');
  const deadline = now() + wallSeconds * 1000;
  const originalRandom = Math.random;
  try {
    const record = JSON.parse(readFileSync(input, 'utf8'));
    const game = loadStudyCheckpoint(record);
    const start = game.state.time;
    const residentsBefore = game.popNow();
    assert.ok(!game.state.ended && start < targetSeconds, 'checkpoint must be active and before the simulation target');
    const {seed, seconds} = record;
    let draws = record.draws;
    const nextRandom = mulberry32(seed + Math.imul(draws, 0x6d2b79f5));
    Math.random = () => {
      draws++;
      return nextRandom();
    };
    game.checkVictory = () => {};
    game.state.speed = 512;
    game.state.paused = false;
    while (game.state.time < targetSeconds && !game.state.ended && now() < deadline) {
      if (game.state.encounter) applyEngineCommand(game, {kind: 'answer-encounter', choice: 'observe'});
      game.state.paused = false;
      const before = game.state.time;
      game.step(1 / 30);
      assert.deepEqual(game.simulationErrors, []);
      assert.ok(game.state.time > before, 'simulation did not advance');
    }
    const end = game.state.time;
    assert.ok(end > start, 'wall budget expired before simulation advanced');
    const reason = game.state.ended ? 'ended' : end >= targetSeconds ? 'target' : 'wall-limit';
    const cursor = draws;
    const bytes = JSON.stringify({seed, seconds, draws: cursor, raw: encodeGame(game)});
    const restored = loadStudyCheckpoint(JSON.parse(bytes));
    assert.equal(restored.state.time, end);
    assert.equal(restored.popNow(), game.popNow());
    writeNewCheckpoint(output, bytes);
    return {seed, seconds, start, end, reason, residentsBefore, residents: restored.popNow(),
      readyFood: readyFoodStock(restored.tribe(0)).units, losses: restored.state.villageLosses ?? [],
      drawsBefore: record.draws, draws: cursor, output};
  } finally {
    Math.random = originalRandom;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [input, output, target, wall] = process.argv.slice(2);
  assert.equal(process.argv.length, 6,
    'usage: node --import ./scripts/game-loader.mjs scripts/hunger-checkpoint-advance.mjs INPUT NEW_OUTPUT TARGET_SECONDS WALL_SECONDS');
  console.log(JSON.stringify(advanceHungerCheckpoint({input, output, targetSeconds: Number(target), wallSeconds: Number(wall)})));
}
