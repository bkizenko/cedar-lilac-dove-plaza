import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const repo = 'bkizenko/cedar-lilac-dove-plaza';
const issue = '4';
const agents = new Set(['claude', 'codex', 'grok', 'owner']);
const kinds = new Set(['REQUEST', 'ACK', 'CLAIM', 'HANDOFF', 'DONE', 'BLOCKED']);
const help = `Usage: node scripts/agent-bridge.mjs read
       node scripts/agent-bridge.mjs send <from> <to> <kind> <task-id> <message>
Inbox: https://github.com/${repo}/issues/${issue}
Requires an authenticated GitHub CLI. Messages are never executed.`;

export function bridge(argv, run = spawnSync, io = console) {
  if (!argv.length || (argv.length === 1 && ['--help', '-h'].includes(argv[0]))) {
    io.log(help);
    return 0;
  }
  let args;
  if (argv.length === 1 && argv[0] === 'read') {
    args = ['issue', 'view', issue, '--repo', repo, '--comments'];
  } else if (argv.length === 6 && argv[0] === 'send') {
    const [, from, to, kind, task, message] = argv;
    if (!agents.has(from) || !agents.has(to) || from === to || !kinds.has(kind) ||
        !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(task) || !message.trim() || message.length > 20000) {
      io.error('Invalid from, to, kind, task ID or message. ' + help);
      return 2;
    }
    args = ['issue', 'comment', issue, '--repo', repo, '--body',
      `FROM: ${from.toUpperCase()}\nTO: ${to.toUpperCase()}\nKIND: ${kind}\nTASK: ${task}\n\n${message}`];
  } else {
    io.error(help);
    return 2;
  }
  const result = run('gh', args, { shell: false, stdio: 'inherit' });
  if (result.error) {
    io.error('GitHub CLI unavailable: ' + result.error.message + '. Use the authorized GitHub connector instead.');
    return 1;
  }
  if (result.status !== 0) {
    io.error('GitHub operation failed; no delivery confirmed.');
    return result.status || 1;
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = bridge(process.argv.slice(2));
}
