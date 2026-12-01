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
