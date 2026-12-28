#!/usr/bin/env bash
# Fails when src/data/fault-library.json is not exactly what the kit exports.
# Usage: check-fault-library.sh <clone of gpu-node-triage-kit>
# The clone is moved to the commit named in the file, so use a throwaway one.
set -euo pipefail

file="$(cd "$(dirname "$0")/.." && pwd)/src/data/fault-library.json"
kit="$1"
fresh="$(mktemp)"
trap 'rm -f "$fresh"' EXIT

commit="$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))["kit_commit"])' "$file")"
if [[ ! "$commit" =~ ^[0-9a-f]{40}$ ]]; then
  echo "FAIL  kit_commit is not a full commit id: $commit"
  exit 1
fi
# Checked before any kit code runs.
if ! git -C "$kit" merge-base --is-ancestor "$commit" origin/main; then
  echo "FAIL  kit commit $commit is not on the kit's main branch"
  exit 1
fi

git -C "$kit" checkout --quiet --detach "$commit"
(cd "$kit" && PYTHONPATH=src python3 -m gpu_triage.faultlib export --out "$fresh")

if ! diff -u "$fresh" "$file"; then
  echo "FAIL  fault-library.json was edited by hand. Export it from the kit again."
  exit 1
fi
echo "PASS  fault-library.json is the kit's export at ${commit:0:7}"
