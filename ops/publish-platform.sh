#!/usr/bin/env bash
# Publishes the platform's public mirror: github.com/korczis/prismatic-platform holds the history of
# the private repository's origin/main with every private path removed, every secret and every
# denylisted name replaced, and the owner's addresses mapped to the GitHub no-reply address. The
# private repository (GitLab origin), its checkouts and its worktrees are never written.
#
# Deterministic: the same input history and the same lists give the same commit ids, so a re-run
# after new commits on origin/main is a fast-forward of the public branch, never a rewrite.
#
# Inputs that never enter any repository (each under ~/.config/prismatic-site/):
#   nda-denylist.txt  names (with ~/.config/korczis-hub/nda-denylist.txt), replaced by REDACTED
#   secret-paths.txt  files whose content is a key or credential as a whole, removed from history
#   secrets.txt       literal secret values found by gitleaks, one per line, replaced by ***REMOVED***
#   mailmap           the owner's addresses -> the GitHub no-reply address
# The path list is not secret and lives here: PRIVATE_PATHS below.
#
# usage: ops/publish-platform.sh [--platform <checkout>] [--work <dir>] [--push]
#   without --push: build and scan the mirror in <work>/pub, print the verdict, push nothing
#   with --push: also push main to the public mirror, refusing unless every scan is clean
# exit 0 clean (and pushed), 1 a scan found something, 2 bad arguments or a missing input
set -euo pipefail

PLATFORM="${PRISMATIC_ROOT:-$HOME/dev/prismatic-platform}"
WORK="$HOME/dev/prismatic-public-work"
PUSH=0
while [ $# -gt 0 ]; do
  case "$1" in
    --platform) PLATFORM="$2"; shift 2 ;;
    --work) WORK="$2"; shift 2 ;;
    --push) PUSH=1; shift ;;
    -h|--help) sed -n '2,/^set -e/p' "$0" | sed 's/^# \{0,1\}//;/^set -e/d'; exit 0 ;;
    *) echo "publish-platform: unknown argument $1" >&2; exit 2 ;;
  esac
done

CONF="$HOME/.config/prismatic-site"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
FR="$(command -v git-filter-repo 2>/dev/null || true)"
[ -x "$FR" ] && "$FR" --version >/dev/null 2>&1 || FR="$(ls /opt/homebrew/Cellar/git-filter-repo/*/bin/git-filter-repo 2>/dev/null | tail -1)"
[ -x "$FR" ] || { echo "publish-platform: git-filter-repo is needed (brew install git-filter-repo)" >&2; exit 2; }
for f in "$CONF/nda-denylist.txt" "$CONF/secrets.txt" "$CONF/mailmap"; do
  [ -s "$f" ] || { echo "publish-platform: missing $f" >&2; exit 2; }
done

# Paths that never leave the private repository, at any point of history (filter-repo paths file).
# Every .claude/ tree is an allowlist: only the definitions (skills, agents, rules, commands, modules,
# settings.json) are public; session notes, reports, investigations, archives and todos of agents
# name the subjects they worked on, many of them in no denylist.
PRIVATE_PATHS=$(cat <<'EOF'
cases/
garden/
data/
obsidian/
priv/promo/
sites/promo/content/cases/
sites/promo/static/cases/
.claude/dd-cases/
regex:(^|/)dd[-_]cases/
docs/dd/CASE_INVENTORY.md
docs/dd/CASE_MIGRATION_REPORT.md
.emergency_backups/
regex:(^|/)\.claude/(?!(skills|agents|rules|commands|modules)/|settings\.json$)
apps/prismatic_dd/priv/data/
apps/prismatic_presales/data/
regex:(^|/)priv/content/(dd/)?cases/
sites/promo/content/dd/cases/
docs/reports/
docs/sales/
docs/personas/
docs/executive/
.zed/extensions/prismatic-mcp/target/
.envrc
.envrc.local
apps/prismatic_bifurcation/test/benchmarks/
apps/prismatic_bifurcation/benchmarks/
regex:^\.aiad[-.]backup
regex:(^|/)\.env(\.(?!example$|template$|[a-z]+\.example$|[a-z]+\.template$)[^/]*)?$
regex:(^|/)(id_rsa|id_ed25519|.*\.pem|.*\.p12|.*\.key)$
regex:(^|/)\.aiad/audit/
EOF
)

mkdir -p "$WORK"
cd "$WORK"
rm -rf pub
git init -q -b scratch pub
git -C pub fetch -q --no-tags "$PLATFORM" refs/remotes/origin/main:refs/heads/main
SOURCE=$(git -C pub rev-parse --short main)

{ printf '%s\n' "$PRIVATE_PATHS"; cat "$CONF/secret-paths.txt" 2>/dev/null || true; } > paths.txt
# Replacements: every secret value literally, every denylisted name as a whole word, any case.
{
  # Every secret value literally, as one alternation (longest first): one pass per blob.
  python3 -c '
import re, sys
values = sorted({l.rstrip("\n") for l in open(sys.argv[1], encoding="utf-8") if l.strip()}, key=len, reverse=True)
print("regex:(?:" + "|".join(re.escape(v) for v in values) + ")==>***REMOVED***")
' "$CONF/secrets.txt"
  cat "$CONF/nda-denylist.txt" "$HOME/.config/korczis-hub/nda-denylist.txt" 2>/dev/null \
    | sed 's/#.*//;s/^[[:space:]]*//;s/[[:space:]]*$//' | awk 'length($0) >= 2' \
    | python3 -c '
import re, sys, unicodedata
# Each letter matches itself and its accented forms, so a name written without diacritics in the
# list is redacted wherever history spells it with them (and the other way round), as the scan
# that judges the result is blind to diacritics too.
ACCENTS = {"a": "áäà", "c": "č", "d": "ď", "e": "éěëè", "i": "íï", "l": "ĺľ", "n": "ňñ", "o": "óôöò",
           "r": "řŕ", "s": "š", "t": "ť", "u": "úůüù", "y": "ý", "z": "ž"}
def letter(ch):
    base = "".join(c for c in unicodedata.normalize("NFD", ch.lower()) if unicodedata.category(c) != "Mn")
    if base in ACCENTS:
        forms = [base] + list(ACCENTS[base]) + [a.upper() for a in ACCENTS[base]]
        return "(?:" + "|".join(re.escape(f) for f in forms) + ")"
    return re.escape(ch)
names = set()
for line in sys.stdin:
    name = line.strip()
    if name:
        names.add(name)
# One alternation, longest first, one pass over every blob (one regex per name took hours).
# Identifier-safe: REDACTED keeps an Elixir atom, a module name or a string valid.
# Words of one name are joined by whatever separates them: a space, a hyphen in a URL slug, an
# underscore or a dot in an identifier.
def pattern(n):
    return "[\\s_.-]+".join("".join(letter(c) for c in w) for w in n.split())
alt = "|".join(pattern(n) for n in sorted(names, key=len, reverse=True))
print("regex:(?i)(?<![A-Za-z0-9])(?:" + alt + ")(?![A-Za-z0-9])==>REDACTED")
'
} > replace.txt
chmod 600 replace.txt

# Two passes. The first drops the private paths and the large blobs, which needs no look into any
# blob; the second redacts what is left. One pass ran the redaction over every blob of history,
# gigabytes of benchmark data the path filter then threw away, and took hours.
"$FR" --source pub --target pub --force --refs main \
  --invert-paths --paths-from-file paths.txt \
  --strip-blobs-bigger-than 2M \
  --mailmap "$CONF/mailmap" >filter.log 2>&1
git -C pub reflog expire --expire=now --all
git -C pub gc -q --prune=now
"$FR" --source pub --target pub --force --refs main \
  --replace-text replace.txt \
  --replace-message replace.txt >>filter.log 2>&1
# filter-repo composes its own commit map across the two passes (it records that it already
# ran), so pub/.git/filter-repo/commit-map maps the original commits to the public ones, which
# ops/check-mirror.mjs reads.
rm -f replace.txt
git -C pub reflog expire --expire=now --all
git -C pub gc -q --prune=now --aggressive
PUBLIC=$(git -C pub rev-parse --short main)

# Scans of the rewritten history: secrets (gitleaks), names (blobs, messages, identities), paths.
fail=0
gitleaks git --no-banner --redact --report-format json --report-path gitleaks-after.json --log-opts=main pub >gitleaks-after.log 2>&1 || true
leaks=$(node -e 'console.log(JSON.parse(require("fs").readFileSync("gitleaks-after.json")).length)')
node "$HERE/ops/nda-scan.mjs" pub main nda-after.json >nda-after.log
names=$(node -e 'const r=JSON.parse(require("fs").readFileSync("nda-after.json"));console.log(r.files.length+r.msgHits.length+r.identHits.length)')
paths=$(git -C pub log main --name-only --format= | grep -cE '^(cases|garden|data|obsidian)/|(^|/)\.envrc$' || true)
echo "publish-platform: origin/main $SOURCE -> public $PUBLIC; gitleaks $leaks, names $names, private paths $paths"
[ "$names" = 0 ] && [ "$paths" = 0 ] || fail=1
# gitleaks: every finding is a failure, except a curl Authorization header whose value is a
# placeholder ($TOKEN, <key>, YOUR_..., ***REMOVED***), which documentation is full of.
node -e '
const fs = require("fs"), { execFileSync } = require("child_process");
const r = JSON.parse(fs.readFileSync("gitleaks-after.json"));
const cache = new Map();
const PLACEHOLDER = /[$<{]|your|xxx|\.\.\.|REMOVED|REDACTED|example|placeholder|changeme|test|demo|dummy|fake|sample|TOKEN|KEY/i;
const real = r.filter((f) => {
  if (f.RuleID !== "curl-auth-header") return true;
  const key = `${f.Commit}:${f.File}`;
  if (!cache.has(key)) { try { cache.set(key, execFileSync("git", ["-C", "pub", "show", key], { encoding: "utf8", maxBuffer: 1 << 28 })); } catch { cache.set(key, ""); } }
  const line = cache.get(key).split("\n")[f.StartLine - 1] || "";
  const m = line.match(/(?:Bearer|Token|Basic|X-Api-Key:|api[-_]?key[:=])\s*([^\s"\x27\\]+)/i);
  const v = m ? m[1] : "";
  return !(!v || v.length < 16 || PLACEHOLDER.test(v));
});
console.log(`publish-platform: gitleaks ${r.length} finding(s), ${real.length} not a documented placeholder`);
for (const f of real.slice(0, 20)) console.error(`✗ ${f.RuleID} ${f.File}:${f.StartLine} ${f.Commit.slice(0, 10)}`);
process.exit(real.length ? 1 : 0);' || fail=1
[ "$fail" = 0 ] || { echo "publish-platform: NOT CLEAN, nothing pushed" >&2; exit 1; }

if [ "$PUSH" = 1 ]; then
  # In fast-forward steps of 200 first-parent commits from what the mirror already has, each tried
  # three times over HTTPS: one push of the whole history (360k objects) was cut off by the server,
  # and a long ssh push died idle. The push is proven by the remote ref, never by an exit status.
  REMOTE=https://github.com/korczis/prismatic-platform.git
  push() { git -C pub -c credential.helper= -c credential.helper='!gh auth git-credential' -c http.postBuffer=524288000 push --force "$REMOTE" "${1}:refs/heads/main"; }
  have=$(git ls-remote "$REMOTE" refs/heads/main | cut -f1)
  if [ -n "$have" ] && git -C pub merge-base --is-ancestor "$have" main 2>/dev/null; then range="$have..main"; else range=main; fi
  { git -C pub rev-list --reverse --first-parent "$range" | awk 'NR%200==0'; git -C pub rev-parse main; } > steps.txt
  while read -r step; do
    ok=0
    for try in 1 2 3; do push "$step" && { ok=1; break; }; sleep 10; done
    [ "$ok" = 1 ] || { echo "publish-platform: push of ${step} failed three times" >&2; exit 1; }
  done < steps.txt
  [ "$(git ls-remote "$REMOTE" refs/heads/main | cut -f1)" = "$(git -C pub rev-parse main)" ] \
    || { echo "publish-platform: the mirror's main is not $PUBLIC after the push" >&2; exit 1; }
  echo "publish-platform: pushed $PUBLIC to github.com/korczis/prismatic-platform"
fi
