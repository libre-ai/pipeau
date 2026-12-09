#!/bin/sh
# SPDX-FileCopyrightText: 2026 Libre AI contributors
# SPDX-License-Identifier: Apache-2.0
#
# Runs the audit skill on every piece of lot A with Claude Code, one session per piece.
# Lessons from the first run (2026-12-09):
#  - run from a work directory OUTSIDE the plugin: files inside a plugin directory are
#    protected and the agent cannot write its report there;
#  - allow the plugin's MCP tools (mcp__plugin_pipeau_pipeau) next to Bash;
#  - run in the foreground with stdin closed: a detached `claude -p` returns nothing.
# Usage: evals/run-harness.sh <work-dir>   (absolute path, outside this repository)
set -e
work=${1:?work directory required}
root=$(cd "$(dirname "$0")/.." && pwd)
bun "$root/bin/pipeau.ts" eval prepare "$work"
cd "$work"
for p in A B C D E F G H; do
  claude -p "$(cat "$work/$p/prompt.txt")" --plugin-dir "$root" --add-dir "$root" \
    --allowedTools "Bash" "PowerShell" "Read" "Write" "Skill" "mcp__plugin_pipeau_pipeau" \
    --permission-mode acceptEdits --max-budget-usd 3 --output-format json \
    < /dev/null > "$p.run.json" 2> "$p.err"
done
bun "$root/bin/pipeau.ts" eval score "$work" -o "$work/score.json"
