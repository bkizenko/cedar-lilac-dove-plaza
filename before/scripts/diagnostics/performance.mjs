import { Game } from "../../src/game/sim.ts";
import {mulberry32} from "../../src/game/rng.ts";
import assert from 'node:assert/strict';
// The synthetic workload is a simulation probe. Frame timings come from
// the rendered local trial, with the population and viewport in its output.
const matrix=process.argv.includes('--matrix');
const samples=Number(process.env.HW_SAMPLES??300),warmup=Number(process.env.HW_WARMUP??90);
assert.ok(Number.isSafeInteger(samples)&&samples>0&&Number.isSafeInteger(warmup)&&warmup>=0);
const methods = [
  "workerAI",
  "combatAI",
  "barbarianAI",
  "steer",
  "separate",
  "updateVision",
  "rebuildWalk",
  "tickWildlife",
  "tickPeople",
  "tickRegions",
  "defendHome",
];
for (const population of matrix?[50,175,500,1000]:[50,150,300]) for(const speed of matrix?[1,4,8]:[1]){
  Math.random=mulberry32(123456);
  const g = new Game();
  g.reset(123456);
  g.enterIsland();
  g.state.conflict = "quiet";
  g.tribe(0).food = 10000;
  const home = g.campOf(0);
  for (let i = g.popNow(0); i < population; i++)
    g.spawnUnit(
      i % 4 === 0 ? "spearman" : "worker",
      home.x + (i % 15) * 2 - 14,
      home.z + Math.floor(i / 15) * 2 + 15,
      0,
    );
  g.state.speed=speed;g.state.paused=false;
  assert.equal(g.popNow(0),population);
  for (let i = 0; i < warmup; i++) g.step(1 / 30);
  const start=g.state.time;
  const costs = {};
  for (const key of matrix?[]:methods) {
    const original = g[key].bind(g);
    costs[key] = 0;
    g[key] = (...args) => {
      const t = performance.now();
      try {
        return original(...args);
      } finally {
        costs[key] += performance.now() - t;
      }
    };
  }
  const frames = [];
  for (let i = 0; i < samples; i++) {
    const t = performance.now();
    g.step(1 / 30);
    frames.push(performance.now() - t);
  }
  assert.deepEqual(g.simulationErrors,[]);
  assert.ok(g.state.time>start);
  frames.sort((a, b) => a - b);
  const pct=q=>frames[Math.ceil(samples*q)-1];
  console.log(
    JSON.stringify({
      scope:'synthetic headless',population,speed,warmup,samples,finalPopulation:g.popNow(0),
      simSeconds:g.state.time-start,overBudget:frames.filter(n=>n>1000/30).length,
      totalUnits: g.state.units.filter((u) => u.hp > 0).length,
      p50: pct(.5),
      p95: pct(.95),
      p99: pct(.99),
      max: frames.at(-1),
      average: frames.reduce((a, b) => a + b, 0) / frames.length,
      methodMsPerStep: Object.fromEntries(
        Object.entries(costs).map(([k, v]) => [k, +(v / frames.length).toFixed(3)]),
      ),
    }),
  );
}
