# check NAME ROLE USER_ID EMAIL SQL EXPECTED
# Runs SQL as ROLE (anon / authenticated / postgres) signed in as USER_ID, inside a transaction
# that is rolled back, so checks never affect each other. Passes when the last line of output
# contains EXPECTED (an error message counts as output). Inside SQL, `reset role;` switches to
# the system to look at the result (for example another user's notifications).
check() {
  local name="$1" role="$2" uid="$3" email="$4" sql="$5" want="$6" out
  out=$("$PSQL" -d t -XqAt -v VERBOSITY=terse 2>&1 <<SQL | grep -v '^$' | tail -1
BEGIN;
SET LOCAL ROLE $role;
SELECT set_config('request.jwt.claims', '{"sub":"$uid","email":"$email"}', true) \g /dev/null
$sql
ROLLBACK;
SQL
)
  if [[ "$out" == *"$want"* ]]; then
    PASS=$((PASS + 1)); printf '  ok   %s\n' "$name"
  else
    FAIL=$((FAIL + 1)); printf '  FAIL %s\n       expected: %s\n       got:      %s\n' "$name" "$want" "${out:-<no rows>}"
  fi
}

# Test accounts (see fixtures.sql)
A=00000000-0000-0000-0000-00000000000a   # exhibitor with bookings
X=00000000-0000-0000-0000-00000000000b   # another exhibitor, no bookings
C=00000000-0000-0000-0000-00000000000c   # organizer (owner of Org)
E=00000000-0000-0000-0000-0000000000ad   # platform admin
N=00000000-0000-0000-0000-0000000000ee   # new organizer without an organization
as_exhibitor() { check "$1" authenticated "$A" exhibitor@t.test "$2" "$3"; }
as_other()     { check "$1" authenticated "$X" other@t.test "$2" "$3"; }
as_organizer() { check "$1" authenticated "$C" owner@t.test "$2" "$3"; }
as_admin()     { check "$1" authenticated "$E" admin@t.test "$2" "$3"; }
as_visitor()   { check "$1" anon "" "" "$2" "$3"; }
as_system()    { check "$1" postgres "" "" "$2" "$3"; }
