// Bug-file writer for the play-test tour (scripts/playtest/tour.mjs).
// Pure helpers (rank, slug, markdown) are unit-tested in playtest-bugs.test.mjs.
import {existsSync, mkdirSync, readdirSync, writeFileSync} from 'node:fs';
import {join, relative} from 'node:path';

/** Severity order used for ranking and numbering: lower index = worse. */
export const BUG_KINDS = ['crash', 'data-loss', 'blocked-flow', 'wrong-visual'];
export const KIND_LABEL = {
  'crash': 'Crash',
  'data-loss': 'Data loss',
  'blocked-flow': 'Blocked flow',
  'wrong-visual': 'Wrong visual',
};

export function kindRank(kind) {
  const i = BUG_KINDS.indexOf(kind);
  return i < 0 ? BUG_KINDS.length : i;
}

/** Stable order: severity first, then tour order. */
export function rankBugs(bugs) {
  return bugs
    .map((b, i) => ({b, i}))
    .sort((x, y) => kindRank(x.b.kind) - kindRank(y.b.kind) || x.i - y.i)
    .map(({b}) => b);
}

export function slugify(text, max = 48) {
  const s = String(text || 'failure')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (s.slice(0, max).replace(/-+$/g, '') || 'failure');
}

/** Next free index for `<date>-<n>-*.md` so reruns on the same day never overwrite older bug files. */
export function nextBugIndex(dir, date) {
  if (!existsSync(dir)) return 1;
  let max = 0;
  const re = new RegExp(`^${date}-(\\d+)-`);
  for (const f of readdirSync(dir)) {
    const m = re.exec(f);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}

const fence = (lines) => (lines && lines.length ? '```\n' + lines.join('\n').slice(0, 6000) + '\n```' : '_none_');

export function bugMarkdown(bug, {repoRoot = process.cwd()} = {}) {
  const shot = bug.screenshot ? relative(repoRoot, bug.screenshot) : null;
  return [
    `# ${bug.title}`,
    '',
    `- Severity: **${KIND_LABEL[bug.kind] ?? bug.kind}** (rank: crash > data loss > blocked flow > wrong visual)`,
    `- Tour stop: \`${bug.stop}\` (${bug.stopTitle})`,
    `- Seed: \`${bug.seed}\``,
    `- Commit: \`${bug.commit}\``,
    `- Build: ${bug.build}`,
    `- Found by: \`node scripts/playtest/tour.mjs\` (headless Chromium, software GL), ${bug.date}`,
    shot ? `- Screenshot: \`${shot}\`` : '- Screenshot: _not captured_',
    '',
    '## What failed',
    '',
    bug.detail || bug.title,
    '',
    '## Steps',
    '',
    ...(bug.steps || []).map((s, i) => `${i + 1}. ${s}`),
    '',
    ...(bug.assists?.length
      ? ['## Harness assists before this point', '', 'The tour changed state to get past an earlier gate; keep this in mind when reproducing.', '', ...bug.assists.map((a) => `- ${a}`), '']
      : []),
    '## Console errors (this stop)',
    '',
    fence(bug.consoleErrors),
    '',
    '## Page errors (this stop)',
    '',
    fence(bug.pageErrors),
    '',
    ...(bug.facts ? ['## Observed state', '', '```json', JSON.stringify(bug.facts, null, 1).slice(0, 4000), '```', ''] : []),
  ].join('\n');
}

/** Writes one file per bug, numbered in severity order. Returns the written paths in that order. */
export function writeBugFiles(bugs, {dir, date, repoRoot}) {
  if (!bugs.length) return [];
  mkdirSync(dir, {recursive: true});
  let n = nextBugIndex(dir, date);
  const out = [];
  for (const bug of rankBugs(bugs)) {
    const file = join(dir, `${date}-${n++}-${slugify(bug.slug || bug.title)}.md`);
    writeFileSync(file, bugMarkdown(bug, {repoRoot}));
    out.push(file);
  }
  return out;
}

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

/**
 * The one report per run: claude/bugs/TOUR-REPORT.md. PASS/FAIL per stop, ranked bug list with steps,
 * every console and page error (including environment noise, listed separately), assists, evidence.
 */
export function tourReportMarkdown(summary, {repoRoot = process.cwd()} = {}) {
  const rel = (p) => (p ? relative(repoRoot, p).split('\\').join('/') : null);
  const stops = summary.stops || [];
  const pass = stops.filter((s) => s.status === 'pass').length;
  const bugs = rankBugs(stops.flatMap((s) => s.failures.map((f) => ({...f, stop: s.id, stopTitle: s.title, screenshot: f.screenshot ?? s.screenshot, steps: s.steps}))));
  const counts = BUG_KINDS.map((k) => `${KIND_LABEL[k]} ${bugs.filter((b) => b.kind === k).length}`).join(', ');
  const out = [
    '# Play-test tour report (Tier 1, headless Chromium)',
    '',
    `- Date: ${summary.date}  ·  wall time: ${Math.round((summary.wallSeconds || 0) / 60)} min`,
    `- Commit: \`${summary.commit}\``,
    `- Build: ${summary.build}`,
    `- Browser: ${summary.browser || 'unknown'} (software GL, one page, 1280x800)`,
    `- World: seed \`${summary.seed ?? 'n/a'}\`, generation ${summary.worldgen ?? 'n/a'} (world-sequence salt ${summary.seedSalt})`,
    `- Result: **${pass}/${stops.length} stops pass**. Bugs: ${counts}.`,
    `- Re-run: \`npm run playtest\` (or \`node scripts/playtest/tour.mjs --build --seed ${summary.seedSalt}\`)`,
    '',
    'Known problems are recorded, never fatal: when the tour has to change game state to get past a gate it says so under "Assists", and later stops should be read with that in mind.',
    '',
    '## Stops',
    '',
    '| # | Stop | Result | Wall s | Notes |',
    '|---|---|---|---|---|',
    ...stops.map((s, i) => `| ${i + 1} | ${cell(s.title)} | ${s.status === 'pass' ? 'PASS' : s.status === 'not-run' ? 'NOT RUN' : '**FAIL**'} | ${s.wallSeconds} | ${cell([...s.failures.map((f) => `[${f.kind}] ${f.title}`), ...(s.assists.length ? [`${s.assists.length} assist(s)`] : [])].join('; ') || s.notes[0] || '')} |`),
    '',
    '## Bugs, ranked (crash > data loss > blocked flow > wrong visual)',
    '',
  ];
  if (!bugs.length) out.push('_none_', '');
  bugs.forEach((b, i) => {
    out.push(`### ${i + 1}. [${KIND_LABEL[b.kind] ?? b.kind}] ${b.title}`, '', `- Stop: \`${b.stop}\` (${b.stopTitle})${b.screenshot ? `  ·  evidence: \`${rel(b.screenshot)}\`` : ''}`, `- How the tour gets there: ${b.steps || b.stopTitle}`, '', String(b.detail || b.title).slice(0, 2500), '');
  });
  out.push('## Console and page errors', '');
  let any = false;
  for (const s of stops) {
    if (!s.consoleErrors.length && !s.pageErrors.length) continue;
    any = true;
    out.push(`**${s.title}**`, '', '```', ...s.pageErrors.map((e) => 'PAGE ' + e.split('\n')[0].slice(0, 400)), ...s.consoleErrors.map((e) => 'CONSOLE ' + e.slice(0, 400)), '```', '');
  }
  if (!any) out.push('_none from the game_', '');
  if (summary.ignoredConsole?.length) out.push(`Environment noise (sandbox has no internet; not bugs): ${summary.ignoredConsole.length} message(s)`, '', '```', ...summary.ignoredConsole.slice(0, 20).map((e) => e.slice(0, 300)), '```', '');
  out.push('## Assists and notes per stop', '');
  for (const s of stops) {
    if (!s.assists.length && !s.notes.length) continue;
    out.push(`**${s.title}**`, '', ...s.assists.map((a) => `- ASSIST: ${a}`), ...s.notes.map((n) => `- ${String(n).slice(0, 600)}`), '');
  }
  const shots = stops.map((s) => s.screenshot).filter(Boolean);
  out.push('## Evidence', '', ...(shots.length ? shots.map((p) => `- \`${rel(p)}\``) : ['_no screenshots_']), '', ...(summary.notes?.length ? ['## Run notes', '', ...summary.notes.map((n) => `- ${n}`), ''] : []));
  return out.join('\n');
}
