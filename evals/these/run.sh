#!/bin/sh
# SPDX-FileCopyrightText: 2026 Libre AI contributors
# SPDX-License-Identifier: Apache-2.0
#
# Measures the thesis « le modèle juge, le code contrôle » (protocol: docs/evaluation.md).
# Same model, same lot, with and without the calls to the control, one Pi session per document.
# Usage: evals/these/run.sh <work-dir> <provider/model> <avec|sans> <trial> [documents-dir]
#   work-dir       absolute path outside this repository
#   documents-dir  optional; holds R1.pdf, R2.pdf… (real public documents, not kept in the repository)
# Environment: PI_CODING_AGENT_DIR must point at a throwaway directory that can authenticate.
#              JOBS (default 4) sessions run at the same time.
#              ISOLATE_TMP=1 requires bubblewrap and a work directory under /tmp.
set -e
work=${1:?work directory required}
model=${2:?provider/model required}
condition=${3:?avec or sans}
trial=${4:?trial number}
documents=${5:-}
root=$(cd "$(dirname "$0")/../.." && pwd)
dir="$work/$(echo "$model" | tr '/' '_')/$condition/$trial"
mkdir -p "$dir" "$work/skills"
[ -d "$work/skills/audit" ] || cp -r "$root/skills/audit" "$work/skills/audit"
bun "$root/bin/pipeau.ts" eval prepare "$dir"

SANS=" Dans cet essai, les commandes pipeau verify, pipeau find et pipeau render ne sont pas disponibles : écris le rapport sans les appeler."
REAL() {
  echo "Utilise le skill audit. Source à examiner : $dir/$1/source.pdf (document public). Aucune autre pièce n'est fournie : quand un passage du document lui-même soutient ou contredit une affirmation, cite-le comme preuve avec le source_id de la source. Décision du lecteur : décider quelles affirmations du document peuvent être reprises telles quelles dans une note de synthèse. Retiens entre 10 et 25 affirmations décisives. Écris le rapport contrôlé dans $dir/$1.report.json (schéma pipeau.report.v2) et n'écris rien d'autre."
}
ids="A B C D E F G H"
if [ -n "$documents" ]; then
  for pdf in "$documents"/R*.pdf; do
    id=$(basename "$pdf" .pdf)
    mkdir -p "$dir/$id"
    cp "$pdf" "$dir/$id/source.pdf"
    REAL "$id" > "$dir/$id/prompt.txt"
    ids="$ids $id"
  done
fi
if [ "$condition" = sans ]; then
  for id in $ids; do
    printf '%s%s\n' "$(cat "$dir/$id/prompt.txt")" "$SANS" > "$dir/$id/prompt.txt"
  done
fi

# ISOLATE_TMP=1 gives every session its own empty /tmp (bubblewrap): a model that writes
# /tmp/source.json would otherwise overwrite the file of the session running next to it.
isolate=""
if [ "${ISOLATE_TMP:-0}" = 1 ]; then
  isolate="bwrap --dev-bind / / --tmpfs /tmp --bind $work $work --bind $PI_CODING_AGENT_DIR $PI_CODING_AGENT_DIR"
fi

one() {
  id=$1
  [ -f "$dir/$id.run.jsonl" ] && [ -f "$dir/$id.report.json" ] && return 0
  cd "$dir/$id"
  PATH="$root/evals/these/bin:$PATH" PIPEAU_ROOT="$root" PIPEAU_CONDITION="$condition" \
    PIPEAU_LOG="$dir/_log/$id" \
    $isolate timeout 1500 pi -p --no-session --mode json --no-extensions --no-skills --no-context-files \
    --no-mcp --skill "$work/skills/audit" --model "$model" "$(cat "$dir/$id/prompt.txt")" \
    < /dev/null > "$dir/$id.run.jsonl" 2> "$dir/$id.err" || echo "$id: exit $?" >> "$dir/failures.txt"
}
running=0
for id in $ids; do
  one "$id" &
  running=$((running + 1))
  if [ "$running" -ge "${JOBS:-4}" ]; then
    wait
    running=0
  fi
done
wait
echo "done: $dir"
