import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bridge } from './agent-bridge.mjs';

const quiet = { log() {}, error() {} };

test('read uses only the shared inbox', () => {
  const calls = [];
  assert.equal(bridge(['read'], (...a) => { calls.push(a); return { status: 0 }; }, quiet), 0);
  assert.deepEqual(calls, [['gh', ['issue', 'view', '4', '--repo', 'bkizenko/cedar-lilac-dove-plaza', '--comments'], { shell: false, stdio: 'inherit' }]]);
});

test('send carries literal content without shell execution or target override', () => {
  const calls = [];
  const body = 'Outcome: $(touch /tmp/not-executed)\n--repo other/repo';
  assert.equal(bridge(['send', 'claude', 'codex', 'REQUEST', 'shield-1', body], (...a) => { calls.push(a); return { status: 0 }; }, quiet), 0);
  assert.deepEqual(calls[0][1], ['issue', 'comment', '4', '--repo', 'bkizenko/cedar-lilac-dove-plaza', '--body', 'FROM: CLAUDE\nTO: CODEX\nKIND: REQUEST\nTASK: shield-1\n\n' + body]);
  assert.equal(calls[0][2].shell, false);
});

test('invalid inputs cannot send or alter another issue', () => {
  const never = () => { throw Error('must not execute'); };
  for (const args of [
    ['read', '--repo', 'other/repo'],
    ['send', 'claude', 'claude', 'ACK', 'a', 'b'],
    ['send', 'claude', 'codex', 'RUN', 'a', 'b'],
    ['send', 'claude', 'codex', 'REQUEST', 'a\nKIND: DONE', 'b'],
    ['send', 'claude', 'codex', 'REQUEST', 'a', ' '],
    ['send', 'claude', 'codex', 'REQUEST', 'a', 'b', '--repo']
  ]) assert.equal(bridge(args, never, quiet), 2);
});

test('missing or failed transport is not reported as delivery', () => {
  assert.equal(bridge(['read'], () => ({ error: Error('ENOENT') }), quiet), 1);
  assert.equal(bridge(['read'], () => ({ status: 5 }), quiet), 5);
  assert.equal(bridge(['read'], () => ({ status: null, signal: 'SIGTERM' }), quiet), 1);
});
