import assert from 'node:assert/strict';
import {existsSync,linkSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {mulberry32} from '../src/game/rng.ts';
import {Game} from '../src/game/sim.ts';
import {advanceHungerCheckpoint} from './hunger-checkpoint-advance.mjs';

function generatedCheckpoint(path) {
  const seed = 11, seconds = 600;
  const prior = Math.random;
  const next = mulberry32(seed);
  let draws = 0;
  Math.random = () => {
    draws++;
    return next();
  };
  try {
    const game = new Game();
    game.reset(seed, 14, {size: 1040, layout: 'pangaea', yearLength: seconds});
    game.enterIsland();
    assert.ok(applyEngineCommand(game, {kind: 'set-full-autonomy', enabled: true}).accepted);
    const record = {seed, seconds, draws, raw: encodeGame(game)};
    const bytes = JSON.stringify(record);
    validateGameSnapshotForWrite(JSON.parse(bytes).raw);
    writeFileSync(path, bytes, {flag: 'wx'});
    return bytes;
  } finally {
    Math.random = prior;
  }
}

function nativeStep(record) {
  const prior = Math.random;
  const random = mulberry32(record.seed);
  try {
    Math.random = mulberry32(record.seed);
    const g = decodeGame(record.raw);
    let draws = record.draws;
    for (let i = 0; i < draws; i++) random();
    Math.random = () => {
      draws++;
      return random();
    };
    g.checkVictory = () => {};
    if (g.state.encounter) applyEngineCommand(g, {kind: 'answer-encounter', choice: 'observe'});
    g.state.speed = 512;
    g.state.paused = false;
    g.step(1 / 30);
    assert.deepEqual(g.simulationErrors, []);
    return {time: g.state.time, draws};
  } finally {
    Math.random = prior;
  }
}

test('bounded strict segments preserve source saves and continue with the original draw sequence', t => {
  const dir = mkdtempSync(join(tmpdir(), 'hunger-checkpoint-test-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const input = join(dir, 'input.json'), first = join(dir, 'first.json'), second = join(dir, 'second.json');
  const original = generatedCheckpoint(input);
  const random = Math.random;
  const expected = nativeStep(JSON.parse(original));
  const ticks = [0, 10, 1010];
  const a = advanceHungerCheckpoint({input, output: first, targetSeconds: 500, wallSeconds: 1, now: () => ticks.shift()});
  const firstBytes = readFileSync(first, 'utf8');
  assert.equal(a.reason, 'wall-limit');
  assert.equal(a.end, expected.time);
  assert.equal(a.draws, expected.draws);
  assert.equal(Math.random, random);

  const b = advanceHungerCheckpoint({input: first, output: second, targetSeconds: a.end + 1, wallSeconds: 120});
  const output = JSON.parse(readFileSync(second, 'utf8'));
  assert.equal(b.reason, 'target');
  assert.equal(b.start, a.end);
  assert.equal(b.drawsBefore, a.draws);
  assert.ok(b.end > a.end);
  assert.equal(output.raw.state.time, b.end);
  assert.equal(output.draws, b.draws);
  validateGameSnapshotForWrite(output.raw);
  assert.equal(readFileSync(input, 'utf8'), original);
  assert.equal(readFileSync(first, 'utf8'), firstBytes);
  assert.equal(Math.random, random);

  const alias = join(dir, 'alias.json');
  linkSync(input, alias);
  assert.throws(() => advanceHungerCheckpoint({input, output: alias, targetSeconds: 600, wallSeconds: 1}), /already exists/);
  assert.equal(readFileSync(alias, 'utf8'), original);
  const noProgress = join(dir, 'no-progress.json');
  const deadline = [0, 1000];
  assert.throws(() => advanceHungerCheckpoint({
    input, output: noProgress, targetSeconds: 500, wallSeconds: 1, now: () => deadline.shift(),
  }), /expired before simulation advanced/);
  assert.equal(existsSync(noProgress), false);
  assert.equal(Math.random, random);

  const record = JSON.parse(original);
  const invalid = join(dir, 'invalid.json');
  const options = {input: invalid, output: noProgress, targetSeconds: 600, wallSeconds: 1};
  for (const [payload, pattern] of [
    [record.raw, /generated hunger-study checkpoint/],
    [{...record, draws: -1}, /random cursor/],
    [{...record, seed: 12}, /seed does not match/],
    [{...record, seconds: 1200}, /year length does not match/],
  ]) {
    writeFileSync(invalid, JSON.stringify(payload));
    assert.throws(() => advanceHungerCheckpoint(options), pattern);
  }
  assert.equal(existsSync(noProgress), false);
});
