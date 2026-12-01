#!/usr/bin/env node
// Hearthwild play-test tour, Tier 1: headless Chromium (software GL) against a built game.
//
// Usage (from the repo root; serialise heavy runs with flock on shared boxes):
//   node scripts/playtest/tour.mjs --build                 # npm run build:dev, serve a copy, tour it
//   node scripts/playtest/tour.mjs --build-dir /tmp/build  # serve an existing .vercel/output copy
//   node scripts/playtest/tour.mjs --url http://127.0.0.1:8086/   # tour an already-running server
// Options: --seed N (default 12345) --years N (default 3) --only id,id --out DIR --bugs DIR --no-bugs
//          --wall-minutes N (overall budget for the long run, default 25)
//
// Each stop records pass/fail, console and page errors, a screenshot, seed and commit into
// <out>/summary.json, and every failure becomes one bug file in claude/bugs/<date>-<n>-<slug>.md,
// numbered crash > data loss > blocked flow > wrong visual. When the tour has to change state to
// get past a gate (exploration, seeds, finishing a site), that is recorded as an "assist" on the
// stop and carried into later bug files so a reproduction knows what was skipped.
import {spawn, execFileSync} from 'node:child_process';
import {cpSync, existsSync, mkdirSync, mkdtempSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {dirname, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {PAGE_HELPERS} from './page-helpers.mjs';
import {STOPS} from './stops.mjs';
import {rankBugs, writeBugFiles} from './bugs.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const opt = (name, dflt) => { const i = argv.indexOf('--' + name); return i < 0 ? dflt : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const today = new Date().toISOString().slice(0, 10);
const git = (...a) => { try { return execFileSync('git', ['-C', root, ...a], {encoding: 'utf8'}).trim(); } catch { return 'unknown'; } };
const commit = git('rev-parse', '--short=10', 'HEAD');
const dirty = git('status', '--porcelain', '--untracked-files=no', '--', 'src') ? '+dirty' : '';
const SEED = Number(opt('seed', 12345)) | 0;
const YEARS = Number(opt('years', 3));
const WALL_MIN = Number(opt('wall-minutes', 25));
const only = opt('only', null);
const outDir = resolve(root, opt('out', `artifacts/playtest/${today}-${commit}`));
const bugsDir = resolve(root, opt('bugs', 'claude/bugs'));
mkdirSync(outDir, {recursive: true});

/** Environment noise in a sandbox without internet: recorded, never a bug. */
const IGNORED_CONSOLE = [/ERR_TUNNEL_CONNECTION_FAILED/, /ERR_NAME_NOT_RESOLVED/, /ERR_INTERNET_DISCONNECTED/, /fonts\.googleapis/, /grok\.com\/grok-app-builder/, /ERR_PROXY/];
const ignored = (t) => IGNORED_CONSOLE.some((r) => r.test(t));

async function freePort() {
  return await new Promise((res, rej) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });
}

async function buildCopy() {
  const out = join(root, '.vercel/output');
  const wasClean = !git('status', '--porcelain', '--', '.vercel/output');
  console.error('[tour] npm run build:dev …');
  execFileSync('npm', ['run', 'build:dev'], {cwd: root, stdio: ['ignore', 'ignore', 'inherit']});
  const copy = mkdtempSync(join(tmpdir(), 'hw-playtest-build-'));
  cpSync(out, copy, {recursive: true});
  // .vercel/output is tracked in this repo: put it back so the tour never leaves build churn in the tree.
  if (wasClean) { git('checkout', '-q', '--', '.vercel/output'); git('clean', '-fdq', '--', '.vercel/output'); }
  return copy;
}

async function serve(dir) {
  const port = await freePort();
  const child = spawn(process.execPath, [join(root, 'scripts/play-server.mjs'), dir], {cwd: root, env: {...process.env, PLAY_PORT: String(port)}, stdio: ['ignore', 'ignore', 'inherit']});
  for (let i = 0; i < 80; i++) {
    await new Promise((r) => setTimeout(r, 250));
    try { const r = await fetch(`http://127.0.0.1:${port}/__hearthwild_health`); if (r.ok) return {url: `http://127.0.0.1:${port}/`, child}; } catch { /* starting */ }
  }
  child.kill();
  throw new Error('play server did not start');
}

async function launch() {
  const args = ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
  if (process.env.PLAYTEST_CHROME) return chromium.launch({headless: true, executablePath: process.env.PLAYTEST_CHROME, args});
  try { return await chromium.launch({headless: true, args}); } catch (e) {
    try { return await chromium.launch({headless: true, channel: 'chrome', args}); } catch { throw e; }
  }
}

let server = null, browser = null;
const summary = {date: today, commit: commit + dirty, seedSalt: SEED, years: YEARS, stops: [], bugs: [], notes: []};
try {
  let url = opt('url', null), build = 'external server';
  if (!url) {
    let dir = opt('build-dir', null);
    if (opt('build', false) === true) { dir = await buildCopy(); build = 'npm run build:dev (development mode) served by scripts/play-server.mjs'; }
    else if (dir) build = `prebuilt ${dir} served by scripts/play-server.mjs`;
    if (!dir || !existsSync(join(dir, 'functions/__server.func/index.mjs'))) throw new Error('Pass --build, --build-dir <copy of .vercel/output> or --url');
    server = await serve(dir); url = server.url;
  }
  summary.url = url; summary.build = build;
  browser = await launch();
  const context = await browser.newContext({viewport: {width: 1280, height: 800}});
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const log = {console: [], page: [], ignored: 0, crashed: false};
  page.on('console', (m) => { if (m.type() !== 'error') return; const t = m.text(); if (ignored(t)) log.ignored++; else log.console.push(t); });
  page.on('pageerror', (e) => log.page.push(String(e?.stack || e?.message || e).slice(0, 1500)));
  page.on('crash', () => { log.crashed = true; log.page.push('Renderer process crashed'); });
  // Fixed world seed: the first fresh world in a profile uses the allocator salt (worldSeeds.ts seedAt(0,salt) === salt).
  await page.addInitScript((salt) => {
    try { if (!localStorage.getItem('hearthwild.world-sequence.v1')) localStorage.setItem('hearthwild.world-sequence.v1', JSON.stringify({version: 1, salt: salt >>> 0, next: 0})); localStorage.setItem('hearthwild:graphics-quality', 'low'); } catch { /* storage blocked */ }
  }, SEED);

  const ctx = {
    page, log, url, outDir, years: YEARS, wallMinutes: WALL_MIN, assists: [], seed: null, commit: commit + dirty, build,
    async boot() {
      await page.goto(url, {waitUntil: 'commit', timeout: 60000});
      await page.waitForFunction(() => window.__engine?.game?.started && !window.__engine.game.awaitingStart, {}, {timeout: 120000});
      await page.evaluate(PAGE_HELPERS);
      await page.waitForTimeout(1500);
    },
    ev: (fn, arg) => page.evaluate(fn, arg),
    facts: () => page.evaluate(() => window.__pt.facts()),
    /** Advance sim time in slices, closing stray encounter dialogs the way a player would (Escape). */
    async advance(simSeconds, until = null, {wallMs = 10 * 60000, keepEncounter = false} = {}) {
      const w0 = Date.now(); let advanced = 0, encounters = 0, last = null;
      while (advanced < simSeconds && Date.now() - w0 < wallMs) {
        last = await page.evaluate(([s, u]) => window.__pt.run(s, u, 5000), [simSeconds - advanced, until]);
        advanced += last.advanced;
        if (last.done === 'until' || last.done === 'ended' || last.done === 'sim-error' || last.done === 'stuck') break;
        if (last.done === 'encounter') {
          if (keepEncounter) break;
          encounters++;
          await page.keyboard.press('Escape');
          await page.waitForTimeout(400);
          if (await page.evaluate(() => !!window.__engine.game.state.encounter)) {
            await page.evaluate(() => { const g = window.__engine.game; g.state.encounter = undefined; g.state.paused = false; });
            ctx.assist('An encounter dialog did not close on Escape; the tour cleared it from state');
          }
        }
        await page.waitForTimeout(120); // let a frame or two render between slices
      }
      return {advanced, encounters, done: last?.done ?? 'none', wallMs: Date.now() - w0};
    },
    assist(text) { ctx.assists.push(text); ctx.current?.assists.push(text); },
    note(text) { ctx.current?.notes.push(text); },
    fail(kind, title, detail, facts, screenshot) { ctx.current?.failures.push({kind, title, detail, facts, screenshot}); },
    async shot(name) { const file = join(outDir, name + '.jpg'); await page.screenshot({path: file, type: 'jpeg', quality: 60}).catch(() => {}); return file; },
    /** Software GL renders ~1 frame/s here: wait for real frames (camera, projection and HUD refresh on frames). */
    async frames(n = 2, timeout = 20000) { const f0 = await page.evaluate(() => window.__engine.view.renderer.info.render.frame); await page.waitForFunction(([f, k]) => window.__engine.view.renderer.info.render.frame >= f + k, [f0, n], {timeout}).catch(() => {}); },
    /** HUD click that tolerates a 1 fps page: Playwright's "stable" check needs two animation frames, so skip it (outcomes are verified separately). */
    async press(locator) { await locator.click({force: true, timeout: 30000, noWaitAfter: true}); await ctx.frames(2); },
    async focusHome(dist = 55) { await page.evaluate((d) => { const h = window.__pt.home(); window.__pt.focus(h.x, h.z, d); }, dist); await ctx.frames(3); },
  };

  const stops = only ? STOPS.filter((s) => String(only).split(',').includes(s.id)) : STOPS;
  const tourStart = Date.now();
  for (const [i, stop] of stops.entries()) {
    const rec = {id: stop.id, title: stop.title, status: 'pass', failures: [], assists: [], notes: [], consoleErrors: [], pageErrors: [], screenshot: null, seed: null, commit: ctx.commit, wallSeconds: 0};
    ctx.current = rec;
    const c0 = log.console.length, p0 = log.page.length, t0 = Date.now();
    console.error(`[tour] ${i + 1}/${stops.length} ${stop.id} …`);
    try {
      if (log.crashed) throw new Error('page crashed earlier in the tour');
      await stop.run(ctx);
    } catch (e) {
      await page.keyboard.press('Escape').catch(() => {});
      rec.failures.push({kind: log.crashed ? 'crash' : 'blocked-flow', title: `${stop.title}: the tour step threw`, detail: 'The harness could not complete this stop: ' + String(e?.message || e).slice(0, 1200)});
    }
    try { rec.facts = await ctx.facts(); rec.seed = rec.facts.seed; ctx.seed = rec.seed; } catch { /* page gone */ }
    rec.screenshot = rec.screenshotOverride ?? await ctx.shot(String(i + 1).padStart(2, '0') + '-' + stop.id);
    rec.consoleErrors = log.console.slice(c0);
    rec.pageErrors = log.page.slice(p0);
    if (rec.pageErrors.length) rec.failures.unshift({kind: 'crash', title: `Uncaught page error during "${stop.title}"`, detail: 'The page threw uncaught errors while this stop ran:\n\n' + rec.pageErrors.map((e) => '- ' + e.split('\n')[0]).join('\n')});
    if (rec.facts?.simulationErrors?.length && !rec.failures.some((f) => f.simErrors)) rec.failures.unshift({kind: 'crash', simErrors: true, title: `Simulation error recorded during "${stop.title}"`, detail: 'game.simulationErrors is not empty:\n\n' + rec.facts.simulationErrors.map((e) => '- ' + String(e).slice(0, 300)).join('\n')});
    const realConsole = rec.consoleErrors.filter((t) => /uncaught|TypeError|ReferenceError|RangeError|is not a function|Cannot read|undefined is not/i.test(t));
    if (realConsole.length) rec.failures.push({kind: 'crash', title: `Console errors during "${stop.title}"`, detail: 'Errors logged to the console:\n\n' + realConsole.slice(0, 10).map((e) => '- ' + e.slice(0, 300)).join('\n')});
    rec.status = rec.failures.length ? 'fail' : 'pass';
    rec.wallSeconds = Math.round((Date.now() - t0) / 1000);
    summary.stops.push(rec);
    console.error(`[tour]   ${rec.status.toUpperCase()} (${rec.wallSeconds}s)${rec.failures.map((f) => `\n           - [${f.kind}] ${f.title}`).join('')}${rec.assists.length ? `\n           assists: ${rec.assists.join(' | ')}` : ''}`);
    if (log.crashed) break;
    if ((Date.now() - tourStart) / 60000 > WALL_MIN + 20) { summary.notes.push('Overall wall budget exhausted; remaining stops skipped'); break; }
  }
  summary.ignoredConsoleErrors = log.ignored;

  // One bug per failure.
  const bugs = [];
  const assistsSoFar = [];
  for (const rec of summary.stops) {
    for (const f of rec.failures) {
      bugs.push({
        ...f, stop: rec.id, stopTitle: rec.title, seed: rec.seed ?? ctx.seed, commit: rec.commit, build, date: today, screenshot: f.screenshot ?? rec.screenshot,
        consoleErrors: rec.consoleErrors, pageErrors: rec.pageErrors, assists: [...assistsSoFar, ...rec.assists],
        facts: f.facts ?? rec.facts, slug: f.title,
        steps: [
          `Build main at ${rec.commit} (\`npm run build:dev\`) and open it in a fresh browser profile with world-sequence salt ${SEED} (\`node scripts/playtest/tour.mjs --build --seed ${SEED}\`).`,
          ...summary.stops.slice(0, summary.stops.indexOf(rec)).map((r) => `Tour stop \`${r.id}\` (${r.title}): ${r.status}.`),
          `Tour stop \`${rec.id}\`: ${STOPS.find((s) => s.id === rec.id)?.steps ?? rec.title}`,
        ],
      });
    }
    assistsSoFar.push(...rec.assists);
  }
  const written = opt('no-bugs', false) ? [] : writeBugFiles(bugs, {dir: bugsDir, date: today, repoRoot: root});
  summary.bugs = rankBugs(bugs).map((b, i) => ({kind: b.kind, title: b.title, stop: b.stop, file: written[i] ? relative(root, written[i]) : null}));
  for (const s of summary.stops) { if (s.screenshot) s.screenshot = relative(root, s.screenshot); }
  writeFileSync(join(outDir, 'summary.json'), JSON.stringify(summary, null, 1));
  console.log(JSON.stringify({commit: summary.commit, seed: summary.stops.find((s) => s.seed)?.seed, stops: summary.stops.map((s) => `${s.status} ${s.id}`), bugs: summary.bugs.map((b) => `[${b.kind}] ${b.title} -> ${b.file}`), summary: relative(root, join(outDir, 'summary.json'))}, null, 1));
  process.exitCode = summary.stops.some((s) => s.status === 'fail') ? 1 : 0;
} catch (e) {
  console.error('[tour] fatal:', e?.stack || e);
  process.exitCode = 2;
} finally {
  await browser?.close().catch(() => {});
  server?.child.kill();
}
