#!/usr/bin/env node
// Hearthwild play-test tour, Tier 1: headless Chromium (software GL) against a built game.
//
// One command (from the repo root):  npm run playtest
//   = nice -n 10 node scripts/playtest/tour.mjs --build
// Other targets:
//   node scripts/playtest/tour.mjs --build-dir /tmp/build  # serve an existing copy of .vercel/output
//   node scripts/playtest/tour.mjs --url http://127.0.0.1:8080/   # a running vite dev server or play server
// Options: --seed N (world-sequence salt, default 12345) --years N (default 2) --only id,id
//          --wall-minutes N (budget for the long run, default 15) --evidence DIR --report FILE
//          --bug-files (also write one claude/bugs/<date>-<n>-<slug>.md per failure) --strict (exit 1 on crash/data loss)
//
// --build runs `npm run build:dev` under `flock /tmp/hw.lock` (skipped when HW_LOCK_HELD=1 says the
// caller already holds it; do NOT wrap the whole tour in flock yourself without that variable, or the
// nested flock waits forever). One Chromium, one page, software GL.
//
// Output: claude/bugs/TOUR-REPORT.md (PASS/FAIL per stop, ranked bugs with steps, every console and page
// error), claude/bugs/evidence/*.png (at most 12 small screenshots) and claude/bugs/evidence/summary.json.
// Known problems never stop the run: a failing stop is recorded and the tour moves on. When the tour has
// to change state to get past a gate (exploration, seeds, finishing a site) it records an "assist".
import {spawn, execFileSync} from 'node:child_process';
import {cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {dirname, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {PAGE_HELPERS} from './page-helpers.mjs';
import {STOPS} from './stops.mjs';
import {rankBugs, tourReportMarkdown, writeBugFiles} from './bugs.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const opt = (name, dflt) => { const i = argv.indexOf('--' + name); return i < 0 ? dflt : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const today = new Date().toISOString().slice(0, 10);
const git = (...a) => { try { return execFileSync('git', ['-C', root, ...a], {encoding: 'utf8'}).trim(); } catch { return 'unknown'; } };
const commit = git('rev-parse', '--short=10', 'HEAD');
const dirty = git('status', '--porcelain', '--untracked-files=no', '--', 'src') ? '+dirty' : '';
const SEED = Number(opt('seed', 12345)) | 0;
const YEARS = Number(opt('years', 2));
const WALL_MIN = Number(opt('wall-minutes', 15));
const only = opt('only', null);
const bugsDir = resolve(root, opt('bugs', 'claude/bugs'));
const outDir = resolve(root, opt('evidence', 'claude/bugs/evidence'));
const reportFile = resolve(root, opt('report', join(bugsDir, 'TOUR-REPORT.md')));
const MAX_SHOTS = 12, SHOT_WIDTH = 480;
mkdirSync(outDir, {recursive: true});
// Each run replaces the previous run's evidence, so the repo never accumulates screenshots.
for (const f of readdirSync(outDir)) if (/\.(png|jpg)$/.test(f) || f === 'summary.json') rmSync(join(outDir, f));
const wallStart = Date.now();

/** Environment noise in a sandbox without internet: recorded, never a bug. */
const IGNORED_CONSOLE = [/ERR_TUNNEL_CONNECTION_FAILED/, /ERR_NAME_NOT_RESOLVED/, /ERR_INTERNET_DISCONNECTED/, /fonts\.googleapis/, /grok\.com\/grok-app-builder/, /ERR_PROXY/];
const ignored = (t) => IGNORED_CONSOLE.some((r) => r.test(t));

async function freePort() {
  return await new Promise((res, rej) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });
}

async function buildCopy() {
  const out = join(root, '.vercel/output');
  const wasClean = !git('status', '--porcelain', '--', '.vercel/output');
  let locked = false;
  if (process.env.HW_LOCK_HELD !== '1') { try { execFileSync('flock', ['--version'], {stdio: 'ignore'}); locked = true; } catch { /* no flock on this OS (macOS): build unlocked */ } }
  console.error(`[tour] npm run build:dev${locked ? ' (waiting for /tmp/hw.lock)' : ''} …`);
  if (locked) execFileSync('flock', ['/tmp/hw.lock', 'npm', 'run', 'build:dev'], {cwd: root, stdio: ['ignore', 'ignore', 'inherit']});
  else execFileSync('npm', ['run', 'build:dev'], {cwd: root, stdio: ['ignore', 'ignore', 'inherit']});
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
const summary = {date: today, commit: commit + dirty, seedSalt: SEED, years: YEARS, stops: [], bugs: [], notes: [], ignoredConsole: []};
let shotCount = 0;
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
  summary.browser = 'Chromium ' + browser.version();
  const context = await browser.newContext({viewport: {width: 1280, height: 800}});
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const log = {console: [], page: [], ignored: 0, crashed: false};
  page.on('console', (m) => { if (m.type() !== 'error') return; const t = m.text(); if (ignored(t)) { log.ignored++; summary.ignoredConsole.push(t); } else log.console.push(t); });
  page.on('pageerror', (e) => log.page.push(String(e?.stack || e?.message || e).slice(0, 1500)));
  page.on('crash', () => { log.crashed = true; log.page.push('Renderer process crashed'); });
  // Fixed world seed: the first fresh world in a profile uses the allocator salt (worldSeeds.ts seedAt(0,salt) === salt).
  await page.addInitScript((salt) => {
    try { if (!localStorage.getItem('hearthwild.world-sequence.v1')) localStorage.setItem('hearthwild.world-sequence.v1', JSON.stringify({version: 1, salt: salt >>> 0, next: 0})); localStorage.setItem('hearthwild:graphics-quality', 'low'); } catch { /* storage blocked */ }
    // Loading-screen recorder: every change of the .hw-loading overlay (stage or gone), with page time.
    window.__ptLoad = {events: []};
    const look = () => { const el = document.querySelector('.hw-loading'), st = el ? (el.getAttribute('data-stage') || 'start') : null, L = window.__ptLoad, last = L.events[L.events.length - 1]; if ((last ? last.stage : null) !== st) L.events.push({t: Math.round(performance.now()), stage: st, label: el?.querySelector('.hw-loading-stage')?.textContent || null}); };
    new MutationObserver(look).observe(document, {subtree: true, childList: true, attributes: true, attributeFilter: ['data-stage']});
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
    /** Small PNG evidence (SHOT_WIDTH px wide, downscaled in the page), at most MAX_SHOTS per run. */
    async shot(name) {
      if (shotCount >= MAX_SHOTS) { summary.notes.push(`screenshot budget (${MAX_SHOTS}) used up; skipped ${name}`); return null; }
      const file = join(outDir, name + '.png');
      const buf = await page.screenshot({type: 'jpeg', quality: 85, timeout: 30000}).catch(() => null);
      if (!buf) return null;
      const png = await page.evaluate(async ([d, w]) => { const img = new Image(); img.src = 'data:image/jpeg;base64,' + d; await img.decode(); const c = document.createElement('canvas'); c.width = w; c.height = Math.round(img.height * w / img.width); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/png').split(',')[1]; }, [buf.toString('base64'), SHOT_WIDTH]).catch(() => null);
      if (!png) return null;
      writeFileSync(file, Buffer.from(png, 'base64')); shotCount++;
      return file;
    },
    loadEvents: (since = 0) => page.evaluate((t) => (window.__ptLoad?.events || []).filter((e) => e.t >= t), since),
    now: () => page.evaluate(() => Math.round(performance.now())),
    /** Software GL renders ~1 frame/s here: wait for real frames (camera, projection and HUD refresh on frames). */
    async frames(n = 2, timeout = 20000) { const f0 = await page.evaluate(() => window.__engine.view.renderer.info.render.frame); await page.waitForFunction(([f, k]) => window.__engine.view.renderer.info.render.frame >= f + k, [f0, n], {timeout}).catch(() => {}); },
    /** HUD click that tolerates a 1 fps page: Playwright's "stable" check needs two animation frames, so skip it (outcomes are verified separately). */
    async press(locator) { await locator.click({force: true, timeout: 30000, noWaitAfter: true}); await ctx.frames(2); },
    async focusHome(dist = 55) { await page.evaluate((d) => { const h = window.__pt.home(); window.__pt.focus(h.x, h.z, d); }, dist); await ctx.frames(3); },
  };

  const stops = only ? STOPS.filter((s) => String(only).split(',').includes(s.id)) : STOPS;
  const tourStart = Date.now();
  for (const [i, stop] of stops.entries()) {
    const rec = {id: stop.id, title: stop.title, steps: stop.steps, status: 'pass', failures: [], assists: [], notes: [], consoleErrors: [], pageErrors: [], screenshot: null, seed: null, commit: ctx.commit, wallSeconds: 0};
    ctx.current = rec;
    const c0 = log.console.length, p0 = log.page.length, t0 = Date.now();
    console.error(`[tour] ${i + 1}/${stops.length} ${stop.id} …`);
    let peopleBefore = null;
    try {
      if (log.crashed) throw new Error('page crashed earlier in the tour');
      // A dead village would turn every later stop into a false failure: start a fresh world, say so, carry on.
      if (i > 0 && stop.needsVillage !== false) {
        const f = await ctx.facts().catch(() => null);
        if (f && (!f.people || f.ended)) {
          await ctx.ev(() => window.__engine.configureNewWorld({}));
          await page.waitForFunction((s) => window.__engine.game.state.seed !== s && window.__engine.game.started && window.__pt.people().length > 0, f.seed, {timeout: 120000}).catch(() => {});
          await page.keyboard.press('Escape').catch(() => {});
          await page.evaluate(PAGE_HELPERS);
          await ctx.ev(() => { window.__engine.game.setAutoWork(true); window.__ptWatch = undefined; });
          ctx.hallId = null; ctx.farmIds = [];
          const nf = await ctx.facts();
          ctx.assist(`The village from earlier stops was gone (${f.people} people, ended ${JSON.stringify(f.ended)}); the tour started a fresh world (seed ${nf.seed}, generation ${nf.worldgen}, ${nf.people} people, Auto work on) so this stop tests its own flow`);
          summary.notes.push(`Fresh world started before "${stop.title}" because the village was dead`);
        }
      }
      peopleBefore = (await ctx.facts().catch(() => null))?.people ?? null;
      await stop.run(ctx);
    } catch (e) {
      if (page.isClosed() || !browser.isConnected() || /Target page, context or browser has been closed/.test(String(e?.message))) {
        // The browser went away (environment restart, OOM kill): the remaining stops did not run; that is not a game bug.
        rec.status = 'not-run'; rec.notes.push('Browser closed under the tour: ' + String(e?.message || e).slice(0, 300));
        summary.stops.push(rec); summary.notes.push(`Browser closed during "${stop.title}" (${String(e?.message || e).slice(0, 160)}); this and the remaining stops did not run`);
        console.error(`[tour]   NOT RUN: browser closed`);
        break;
      }
      await page.keyboard.press('Escape').catch(() => {});
      rec.failures.push({kind: log.crashed ? 'crash' : 'blocked-flow', title: `${stop.title}: the tour step threw`, detail: 'The harness could not complete this stop: ' + String(e?.message || e).slice(0, 1200)});
    }
    try { rec.facts = await ctx.facts(); rec.seed = rec.facts.seed; ctx.seed = rec.seed; summary.seed = rec.seed; summary.worldgen = rec.facts.worldgen; } catch { /* page gone */ }
    const failedSoFar = rec.failures.length || log.page.length > p0;
    rec.screenshot = rec.screenshotOverride ?? (stop.shot === false && !failedSoFar ? null : await ctx.shot(String(i + 1).padStart(2, '0') + '-' + stop.id));
    rec.deaths = await page.evaluate(() => (window.__ptWatch?.deaths || []).splice(0)).catch(() => []);
    const died = rec.deaths.filter((d) => d.outcome === 'died');
    if (rec.deaths.length) ctx.note(`${died.length} villager(s) died, ${rec.deaths.length - died.length} left or vanished during this stop`);
    const massDeath = peopleBefore > 0 && rec.facts && (rec.facts.people === 0 || died.length >= Math.max(2, peopleBefore / 2));
    const diedOut = rec.failures.find((f) => /died out/.test(f.title));
    if (diedOut && rec.deaths.length) diedOut.detail += '\n\nDeaths seen by the tour:\n\n' + rec.deaths.slice(0, 15).map((d) => `- ${d.when} (t=${d.at}): #${d.id} ${d.type} ${d.outcome}; last seen hp ${d.hp}/${d.maxHp}, hunger ${d.hunger}, order ${d.order}, reason "${d.reason ?? ''}"; village food ${d.food}`).join('\n');
    if (massDeath && !diedOut) {
      const avg = (k) => { const v = died.map((d) => d[k]).filter((x) => typeof x === 'number'); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 100) / 100 : 'n/a'; };
      rec.failures.unshift({kind: 'blocked-flow', title: rec.facts.people === 0 ? `The whole village (${peopleBefore} people) died during "${stop.title}"` : `${died.length} of ${peopleBefore} villagers died during "${stop.title}"`, detail: `${peopleBefore} people at the start of the stop, ${rec.facts.people} at the end (ended: ${JSON.stringify(rec.facts.ended)}). Stores at the end: food ${rec.facts.food}, wood ${rec.facts.wood}, stone ${rec.facts.stone}; buildings ${rec.facts.buildings}. Last-known vitals of the dead (averages): hunger ${avg('hunger')}, coldSeconds ${avg('coldSeconds')}, thirstSeconds ${avg('thirstSeconds')}, sick ${died.filter((d) => d.sick).length}/${died.length}. Deaths:\n\n` + rec.deaths.slice(0, 15).map((d) => `- ${d.when} (t=${d.at}): #${d.id} ${d.type} ${d.outcome}; last seen hp ${d.hp}/${d.maxHp}, hunger ${d.hunger}, cold ${d.coldSeconds}s, thirst ${d.thirstSeconds}s, sick ${d.sick}, order ${d.order}, reason "${d.reason ?? ''}"; village food ${d.food}, wood ${d.wood}`).join('\n')});
    }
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
    if ((Date.now() - tourStart) / 60000 > WALL_MIN + 50 && i < stops.length - 2) { summary.notes.push('Overall wall budget exhausted; remaining stops skipped'); break; }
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
  const written = opt('bug-files', false) === true ? writeBugFiles(bugs, {dir: bugsDir, date: today, repoRoot: root}) : [];
  summary.bugs = rankBugs(bugs).map((b, i) => ({kind: b.kind, title: b.title, stop: b.stop, file: written[i] ? relative(root, written[i]) : null}));
  summary.wallSeconds = Math.round((Date.now() - wallStart) / 1000);
  writeFileSync(reportFile, tourReportMarkdown(summary, {repoRoot: root}));
  for (const s of summary.stops) { if (s.screenshot) s.screenshot = relative(root, s.screenshot); for (const f of s.failures) if (f.screenshot) f.screenshot = relative(root, f.screenshot); }
  writeFileSync(join(outDir, 'summary.json'), JSON.stringify(summary, null, 1));
  console.log(JSON.stringify({commit: summary.commit, seed: summary.seed, worldgen: summary.worldgen, stops: summary.stops.map((s) => `${s.status} ${s.id}`), bugs: summary.bugs.map((b) => `[${b.kind}] ${b.title}`), report: relative(root, reportFile)}, null, 1));
  // Known problems are findings, not harness failures: exit 0 unless --strict and the run found a crash or data loss.
  process.exitCode = opt('strict', false) === true && summary.bugs.some((b) => b.kind === 'crash' || b.kind === 'data-loss') ? 1 : 0;
} catch (e) {
  console.error('[tour] fatal:', e?.stack || e);
  // Still leave a report, so a run that cannot even start (no Chromium, no build) says why.
  try { summary.wallSeconds = Math.round((Date.now() - wallStart) / 1000); summary.notes.push('FATAL, the tour stopped: ' + String(e?.stack || e).slice(0, 1500)); writeFileSync(reportFile, tourReportMarkdown(summary, {repoRoot: root})); } catch { /* nothing more to do */ }
  process.exitCode = 2;
} finally {
  await browser?.close().catch(() => {});
  server?.child.kill();
}
