#!/usr/bin/env bash
# Optional local runner, never alongside the existing scheduled automation.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
mode=${1:---once}
case "$mode" in --once|--continuous) ;; *) echo 'Usage: run_loop.sh [--once|--continuous]' >&2; exit 64;; esac
[[ $# -le 1 ]] || exit 64
[[ "${HEARTHWILD_LOCAL_RUNNER_EXCLUSIVE:-}" == 1 ]] || {
  echo 'Not starting: confirm the other scheduler/writers/builds have stopped in an isolated development checkout.' >&2; exit 75;
}
[[ -f TASKS.md && -f PROMPT.md ]] || { echo 'Missing task state.' >&2; exit 66; }
command -v codex >/dev/null || { echo 'Codex CLI unavailable.' >&2; exit 69; }
common=$(git rev-parse --git-common-dir)
common=$(cd "$common" && pwd -P)
lock="$common/hearthwild-run-loop.lock"
mkdir "$lock" 2>/dev/null || { echo 'Another local runner is active (or left an unverified lock).' >&2; exit 75; }
trap 'rmdir "$lock"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
[[ "$(git symbolic-ref --quiet --short HEAD)" == main ]] || { echo 'Require main; never switch branches automatically.' >&2; exit 75; }
probe=${HEARTHWILD_USAGE_PROBE:-}
if [[ "$mode" == --continuous && ( -z "$probe" || ! -x "$probe" ) ]]; then
  echo 'Continuous mode requires a trusted executable that prints remaining usage percent.' >&2; exit 75
fi
while :; do
  if [[ -f .codex_done ]]; then
    if grep -qE '^[-*] \[ \]' TASKS.md; then echo 'Invalid completion marker: open tasks remain.' >&2; exit 65; fi
    echo 'Existing completion marker retained.'; break
  fi
  grep -qE '^[-*] \[ \]' TASKS.md || { echo 'No unchecked item, but final verification marker is absent; investigate.' >&2; exit 75; }
  [[ -z "$(git status --porcelain --untracked-files=normal)" ]] || { echo 'Dirty checkout; reconcile without overwriting other work.' >&2; exit 75; }
  if [[ -n "$probe" ]]; then
    remaining=$("$probe") || { echo 'Usage cannot be verified.' >&2; exit 75; }
    [[ "$remaining" =~ ^[0-9]+([.][0-9]+)?$ ]] && awk -v n="$remaining" 'BEGIN{exit !(n>5 && n<=100)}' || {
      echo 'Usage invalid or reserve reached; stop safely.' >&2; exit 75;
    }
  else
    echo 'Usage not measurable: one bounded milestone only.'
  fi
  before=$(git rev-parse HEAD)
  # Do not bypass safeguards or recursively call this script from the prompt.
  codex exec --sandbox workspace-write "$(cat PROMPT.md)"
  if [[ -f .codex_done ]]; then
    if grep -qE '^[-*] \[ \]' TASKS.md; then echo 'Invalid completion marker: open tasks remain.' >&2; exit 65; fi
    break
  fi
  [[ "$mode" == --continuous ]] || break
  [[ "$(git rev-parse HEAD)" != "$before" ]] || { echo 'No new milestone commit; pause rather than retry indefinitely.' >&2; exit 75; }
  sleep 2
done
