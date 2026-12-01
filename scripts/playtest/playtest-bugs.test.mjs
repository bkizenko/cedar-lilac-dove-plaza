import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {rankBugs, slugify, nextBugIndex, writeBugFiles, bugMarkdown} from './bugs.mjs';

test('bugs rank crash > data loss > blocked flow > wrong visual, keeping tour order within a kind', () => {
  const r = rankBugs([{kind: 'wrong-visual', title: 'a'}, {kind: 'blocked-flow', title: 'b'}, {kind: 'crash', title: 'c'}, {kind: 'blocked-flow', title: 'd'}, {kind: 'data-loss', title: 'e'}]);
  assert.deepEqual(r.map((b) => b.title), ['c', 'e', 'b', 'd', 'a']);
});

test('slugs are short, lower-case and filesystem safe', () => {
  assert.equal(slugify('Save/reload: 3 building(s) missing after reload'), 'save-reload-3-building-s-missing-after-reload');
  assert.ok(slugify('x'.repeat(200)).length <= 48);
  assert.equal(slugify('!!!'), 'failure');
});

test('bug files are numbered in severity order after any existing files for the same day', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pt-bugs-'));
  writeFileSync(join(dir, '2026-11-30-4-older.md'), '');
  writeFileSync(join(dir, '2026-11-29-9-other-day.md'), '');
  assert.equal(nextBugIndex(dir, '2026-11-30'), 5);
  const files = writeBugFiles([
    {kind: 'wrong-visual', title: 'Fog at start', stop: 'new-world', stopTitle: 'New world', seed: 1, commit: 'abc', steps: ['boot']},
    {kind: 'crash', title: 'Page threw', stop: 'years', stopTitle: 'Years', seed: 1, commit: 'abc', steps: ['run'], consoleErrors: ['TypeError: x']},
  ], {dir, date: '2026-11-30', repoRoot: dir});
  assert.deepEqual(files.map((f) => f.slice(dir.length + 1)), ['2026-11-30-5-page-threw.md', '2026-11-30-6-fog-at-start.md']);
  const text = readFileSync(files[0], 'utf8');
  assert.match(text, /Severity: \*\*Crash\*\*/);
  assert.match(text, /TypeError: x/);
  assert.equal(readdirSync(dir).length, 4);
});

test('bug markdown carries steps, seed, commit, screenshot and assists', () => {
  const md = bugMarkdown({kind: 'blocked-flow', title: 'T', stop: 's', stopTitle: 'S', seed: 42, commit: 'c0ffee', screenshot: '/r/artifacts/x.jpg', steps: ['one', 'two'], assists: ['gave seeds']}, {repoRoot: '/r'});
  for (const want of ['Seed: `42`', 'Commit: `c0ffee`', '`artifacts/x.jpg`', '1. one', '2. two', '- gave seeds', 'Blocked flow']) assert.ok(md.includes(want), want);
});
