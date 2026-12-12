#!/usr/bin/env bash
# Explicit exits: Bash errexit does not reliably propagate a failed first
# command of an && list inside a case branch.
set -euo pipefail
require_equal() {
  if [[ "$1" != "$2" ]]; then
    printf 'Required %s: expected %s, got %s\n' "$3" "$2" "$1" >&2
    exit 1
  fi
}
case "$MERGE_CHECK" in success|skipped) ;; *) exit 1;; esac
case "$REUSED" in
  true)
    require_equal "$MERGE_CHECK" success merge-check
    require_equal "$PLAN" skipped plan
    require_equal "$API_TESTS" skipped api-tests
    require_equal "$DATABASE_BUILD" skipped database-build
    require_equal "$WEB_BUILD" skipped web-build
    exit 0;;
  ''|false) ;;
  *) exit 1;;
esac
require_equal "$PLAN" success plan
case "$API_REQUIRED" in
  true)
    require_equal "$API_TESTS" success api-tests
    require_equal "$DATABASE_BUILD" success database-build;;
  false)
    require_equal "$API_TESTS" skipped api-tests
    require_equal "$DATABASE_BUILD" skipped database-build;;
  *) exit 1;;
esac
case "$WEB_REQUIRED" in
  true) require_equal "$WEB_BUILD" success web-build;;
  false) require_equal "$WEB_BUILD" skipped web-build;;
  *) exit 1;;
esac
