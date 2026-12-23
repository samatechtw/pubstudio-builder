#!/usr/bin/env bash
set -euo pipefail
if [[ ${GITHUB_ACTIONS:-} == true && ${EXEC_ENV:-} == ci ]]; then
  cd apps/api-site-test
  exec vitest run "$@"
fi
if [[ ! -x ../tools/scripts/dev-server.sh ]]; then
  echo "Local API tests need the parent PubStudio test stack." >&2
  exit 1
fi
exec ../tools/scripts/dev-server.sh test site "$@"
