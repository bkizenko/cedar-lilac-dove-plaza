import { chromium } from 'playwright';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';

// Compare two locally served releases through normal controls. Each gets a new,
// disposable profile. No paths to an existing user profile or save are accepted.
const folder = '.play/grand-checks/' + Date.now();
mkdirSync(folder, { recursive: true });
console.log(folder);
const seed = -1173128550;
const retryMain = process.argv.includes('--repeat-main');
const lastTick = process.argv.includes('--smoke') ? 1 : retryMain ? 30 : 40;
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const runs = [];
let start;
const elapsed = () => start ? Math.round((Date.now() - start) / 1000) : 0;
const errors = [];
async function prepare(port) {
  const base = 'http://127.0.0.1:' + port;
  const health = async () => (await (await fetch(base + '/__hearthwild_health')).json()).release;
  const release = await health();
  assert.ok(release, 'Expected a local Hearthwild release');
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', e => errors.push([port, elapsed(), e.message]));
  page.on('console', m => { if (m.type() === 'error') errors.push([port, elapsed(), m.text().slice(0, 200)]); });
  const button = name => page.getByRole('button', { name, exact: true });
  const capture = async label => {
    const prefix = folder + '/' + port + '-' + label;
    writeFileSync(prefix + '.txt', await page.locator('body').innerText());
    await page.screenshot({ path: prefix + '.jpg', quality: 80 });
  };
  const sample = async label => {
    const data = await page.evaluate(() => {
      const s = window.__engine.game.state;
      return {
        seed: s.seed, time: Math.round(s.time), speed: s.speed, paused: s.paused, ended: s.ended,
        council: !!s.fullAutonomy, auto: !!s.autoWorkEnabled, pending: !!s.pendingAge,
        encounter: s.encounter?.team, banner: s.bannerT > 0 ? s.banner : '',
        towns: s.tribes.filter(t => t && t.id !== 3).map(t => ({
          id: t.id, name: t.name, age: t.id === 0 ? s.age : t.age,
          stoneStage: t.stoneStage ?? 0,
          // Preserve the original measurement (living units including leaders).
          livingUnits: s.units.filter(u => u.team === t.id && u.hp > 0).length,
          residents: s.units.filter(u => u.team === t.id && u.hp > 0 && u.type !== 'leader').length,
          food: Math.floor(t.food), wood: Math.floor(t.wood), stone: Math.floor(t.stone),
          buildings: s.buildings.filter(b => b.team === t.id && b.hp > 0).map(b => b.type)
        }))
      };
    });
    const record = { port, release, label, seconds: elapsed(), ...data };
    appendFileSync(folder + '/samples.jsonl', JSON.stringify(record) + '\n');
    console.log(port, label, record.seconds, data.time, data.paused ? 'paused' : data.speed, data.towns.map(t => [t.residents, t.age, t.food, t.wood].join('/')).join(' '));
    assert.equal(data.seed, seed);
    return data;
  };
  const work = async () => {
    await button('Village').click();
    await page.getByRole('tab', { name: 'Work', exact: true }).click();
  };
  const closePanel = async () => {
    await page.keyboard.press('Escape');
    await page.mouse.move(615, 354);
  };
  runs.push({ port, capture, sample, page, button, work, closePanel, release, health });
  await page.goto(base + '/?start=1', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-start=new]').click();
  await page.locator('[data-saved-seeds] summary').click();
  const field = page.getByLabel('Enter a seed');
  await field.fill(String(seed));
  await field.press('Enter');
  await page.getByText('Using seed ' + seed, { exact: true }).waitFor();
  await capture('setup');
  await page.locator('.hw-start-go').click();
  await page.locator('.hw-start').waitFor({ state: 'detached', timeout: 90000 });
  await button('Pause').click();
  await sample('start');
  await work();
  await button('Enable full autonomy').click();
  await button('Take back control').waitFor();
  await capture('council');
  await closePanel();
}
async function together(tasks) {
  const results = await Promise.allSettled(tasks);
  const failures = results.filter(r => r.status === 'rejected').map(r => r.reason);
  if (failures.length) throw new AggregateError(failures, 'Comparison failed');
}
const both = fn => together(runs.map(fn));
try {
  await together((retryMain ? [8126] : [8126, 8130]).map(prepare));
  await both(async ({ button, page }) => {
    await button('Eight times speed').click();
    await page.mouse.move(615, 354);
  });
  start = Date.now();
  for (let i = 0; i <= lastTick; i++) {
    await sleep(Math.max(0, start + i * 30000 - Date.now()));
    await both(async ({ sample, capture, button, work, closePanel }) => {
      const state = await sample('tick-' + i);
      if (i === 0) assert.equal(state.speed, 8);
      assert.ok(state.council || state.ended);
      if (i % 4 === 0 || state.paused) await capture('tick-' + i);
      if (state.ended) return;
      if (state.paused && await button('Resume').isVisible()) {
        await button('Resume').click();
      }
      if ([8, 20, 32].includes(i) && !state.paused) {
        await work();
        await capture('work-' + i);
        await closePanel();
      }
    });
  }
  await both(async ({ sample, capture, page, button, release, health }) => {
    assert.equal(await health(), release);
    // A defeat has no continuing simulation. Keep its actual results and
    // don't let its New game screen mask the other session's reload check.
    if ((await sample('outcome')).ended) {
      await capture('defeat-or-victory');
      return;
    }
    if (await button('Pause').isVisible()) await button('Pause').click();
    await capture('end');
    const last = await sample('end');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-start=continue]').click({ timeout: 60000 });
    await page.locator('.hw-start').waitFor({ state: 'detached', timeout: 60000 });
    await capture('continued');
    const restored = await sample('continued');
    assert.ok(restored.council && restored.time > 0);
    console.log('Reload difference in game seconds', last.time - restored.time);
  });
} catch (e) {
  await Promise.allSettled(runs.map(r => r.capture('failure')));
  throw e;
} finally {
  writeFileSync(folder + '/errors.json', JSON.stringify(errors));
  await browser.close();
}
assert.deepEqual(errors, []);
