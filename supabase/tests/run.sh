#!/usr/bin/env bash
# Database rule tests: boots a throwaway Postgres, applies every migration, loads test data,
# then runs each supabase/tests/*.test.sh. Exits non-zero if any check fails.
# Usage: supabase/tests/run.sh   (PG_BIN=/path/to/postgres/bin to pick a Postgres install)
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
B="${PG_BIN:-$(pg_config --bindir 2>/dev/null || echo /opt/homebrew/opt/postgresql@17/bin)}"
export LC_ALL=C
D="$(mktemp -d "${TMPDIR:-/tmp}/bhtest.XXXX")"; PORT="${PG_TEST_PORT:-54399}"
export PGHOST="$D" PGUSER=postgres PGPORT="$PORT" PGOPTIONS="-c client_min_messages=warning"
trap '"$B/pg_ctl" -D "$D/data" -m immediate stop >/dev/null 2>&1; rm -rf "$D"' EXIT
"$B/initdb" -D "$D/data" -U postgres -A trust --locale=C -E UTF8 >/dev/null || exit 1
"$B/pg_ctl" -D "$D/data" -o "-k $D -c listen_addresses='' -p $PORT" -l "$D/log" -w start >/dev/null || { cat "$D/log"; exit 1; }
"$B/createdb" t || exit 1

load() { "$B/psql" -d t -Xq -v ON_ERROR_STOP=1 -f "$1" >/dev/null 2>"$D/err" || { echo "FAILED loading $1"; cat "$D/err"; exit 1; }; }
load "$HERE/stub.sql"
load "$HERE/base_schema.sql"   # 001–011 combined
for m in "$ROOT"/supabase/migrations/01[2-9]*.sql "$ROOT"/supabase/migrations/0[2-9]*.sql; do load "$m"; done
# Every migration must be safe to run twice
for m in "$ROOT"/supabase/migrations/01[89]*.sql "$ROOT"/supabase/migrations/02*.sql; do load "$m"; done
load "$HERE/fixtures.sql"

export PSQL="$B/psql"
PASS=0; FAIL=0
for t in "$HERE"/*.test.sh; do
  echo "== $(basename "$t" .test.sh)"
  # shellcheck disable=SC1090
  source "$HERE/lib.sh"; source "$t"
done
echo; echo "passed $PASS, failed $FAIL"
[ "$FAIL" -eq 0 ]
