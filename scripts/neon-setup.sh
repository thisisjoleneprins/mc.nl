#!/usr/bin/env bash
# Maison Coiffure: connect the site to Neon Postgres and prove it works.
#
#   cd ~/Mc.nl && bash scripts/neon-setup.sh
#
# Runs on your Mac (Neon and Vercel need your browser sign-in). Everything it
# prints is also written to neon-setup.log with passwords/connection strings
# masked, so it can be checked afterwards. Nothing is pushed to GitHub.
#
#  1. Neon CLI, sign-in, npm install, `neon init`, `neon deploy` (DATABASE_URL -> .env.local)
#  2. Schema migration, `npm run build`
#  3. Start the site on the PRODUCTION branch: it seeds itself into Neon;
#     read-only smoke test; restart; smoke again (data must persist)
#  4. On a THROWAWAY Neon branch: full Studio + site acceptance suites and a
#     write -> restart -> read persistence check; the branch is then deleted
#  5. (asks first) Vercel env vars: DATABASE_URL + STUDIO_SETUP_CODE

set -o pipefail   # (no -u: macOS ships bash 3.2)
cd "$(dirname "$0")/.."
ROOT="$PWD"
LOG="$ROOT/neon-setup.log"
: > "$LOG"

ORG=org-calm-fire-42134329
PROJECT=mute-fire-85376091
FAILED=()

redact() { sed -E 's#(postgres(ql)?://)[^[:space:]"'"'"']+#\1***#g; s#(napi_|npg_)[A-Za-z0-9_]+#\1***#g'; }
say() { printf '\n=== %s ===\n' "$*" | tee -a "$LOG"; }
run() {
  printf '\n$ %s\n' "$*" | redact | tee -a "$LOG"
  "$@" 2>&1 | redact | tee -a "$LOG"
  local rc=${PIPESTATUS[0]}
  printf '[exit %s]\n' "$rc" | tee -a "$LOG"
  return "$rc"
}
step() { local name="$1"; shift; run "$@" || FAILED+=("$name"); }

PIDS=()
start_site() { # port, then env assignments
  local port="$1"; shift
  env "$@" npx astro dev --port "$port" > "$ROOT/.site-$port.log" 2>&1 &
  PIDS+=($!)
  for _ in $(seq 1 90); do
    curl -s -o /dev/null "http://localhost:$port/" && { echo "site up on :$port" | tee -a "$LOG"; return 0; }
    sleep 1
  done
  echo "site on :$port did not start; its log:" | tee -a "$LOG"
  redact < "$ROOT/.site-$port.log" | tail -40 | tee -a "$LOG"
  return 1
}
stop_sites() {
  for p in "${PIDS[@]:-}"; do [ -n "$p" ] && { pkill -P "$p" 2>/dev/null; kill "$p" 2>/dev/null; }; done
  PIDS=(); sleep 2
}
trap stop_sites EXIT

say "Environment"
run node --version
run npm --version
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
if [ "$NODE_MAJOR" -lt 22 ]; then echo "Node 22+ is required (you have $(node --version))." | tee -a "$LOG"; exit 1; fi

say "1. Neon CLI"
if npm i -g neon@latest >> "$LOG" 2>&1 && command -v neon > /dev/null; then NEON=(neon); else NEON=(npx -y neon@latest); fi
run "${NEON[@]}" --version
if ! "${NEON[@]}" me > /dev/null 2>&1; then
  echo "Signing in to Neon: finish it in the browser window that opens." | tee -a "$LOG"
  "${NEON[@]}" login || { echo "Neon sign-in failed. Run: neon login   then run this script again." | tee -a "$LOG"; exit 1; }
fi
run "${NEON[@]}" me
# Dependencies first: neon.ts imports @neon/config, so `neon deploy` needs node_modules.
step "npm install" npm install --no-audit --no-fund
# --no-agent-setup: the Claude plugin is already installed; trying Codex/VS Code timed out.
step "neon init" "${NEON[@]}" init -y --no-agent-setup --org-id "$ORG" --project-id "$PROJECT" --branch production --services postgres
step "neon deploy" "${NEON[@]}" deploy
if ! grep -qs '^DATABASE_URL=' .env.local .env; then
  step "neon env pull" "${NEON[@]}" env pull
fi
grep -qs '^DATABASE_URL=' .env.local .env || { echo "No DATABASE_URL in .env.local/.env after deploy; stopping." | tee -a "$LOG"; exit 1; }
echo "DATABASE_URL present in: $(grep -ls '^DATABASE_URL=' .env.local .env | tr '\n' ' ')" | tee -a "$LOG"

say "2. Migrate, build"
step "db:migrate" npm run db:migrate
step "build" npm run build

say "3. Site on the production branch (seeds Neon on first start)"
if start_site 4321; then
  step "smoke #1" npm run -s db:smoke -- http://localhost:4321
  SEED1=$(grep -h 'content revision + seed time' "$LOG" | tail -1 | sed -E 's/.*seeded_at=([^]]+).*/\1/')
  stop_sites
  say "3b. Restart: content must still be there and NOT be re-seeded"
  if start_site 4321; then
    step "smoke #2 (after restart)" npm run -s db:smoke -- http://localhost:4321
    SEED2=$(grep -h 'content revision + seed time' "$LOG" | tail -1 | sed -E 's/.*seeded_at=([^]]+).*/\1/')
    if [ -n "$SEED1" ] && [ "$SEED1" = "$SEED2" ]; then
      echo "PASS  production data persisted across restart (seeded_at $SEED1 unchanged)" | tee -a "$LOG"
    else
      echo "FAIL  seeded_at changed across restart ($SEED1 -> $SEED2)" | tee -a "$LOG"; FAILED+=("persistence")
    fi
  else FAILED+=("restart"); fi
  stop_sites
else FAILED+=("start site"); fi

say "4. Full acceptance suites on a throwaway Neon branch"
BR="verify-$(date +%Y%m%d-%H%M%S)"
if run "${NEON[@]}" branches create --name "$BR" --no-secrets; then
  rm -f .env.verify
  step "pull branch env" "${NEON[@]}" env pull --branch "$BR" --file .env.verify -e DATABASE_URL
  BURL=$(grep -h '^DATABASE_URL=' .env.verify | head -1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/')
  rm -f .env.verify
  if [ -n "$BURL" ]; then
    step "reset branch" node scripts/db/reset-branch.mjs "$BURL"
    run npx playwright install chromium > /dev/null 2>&1
    if start_site 4610 "DATABASE_URL=$BURL" "STUDIO_SETUP_CODE="; then
      step "studio-verify (47 checks)" node studio-verify.mjs http://localhost:4610
      step "verify (public site)" node verify.mjs http://localhost:4610
      step "persist-check write" node scripts/db/persist-check.mjs write http://localhost:4610
      stop_sites
      if start_site 4610 "DATABASE_URL=$BURL" "STUDIO_SETUP_CODE="; then
        step "persist-check read (after restart)" node scripts/db/persist-check.mjs read http://localhost:4610
      else FAILED+=("branch restart"); fi
      stop_sites
    else FAILED+=("start site on branch"); fi
  else
    echo "Could not read the branch connection string." | tee -a "$LOG"; FAILED+=("branch env")
  fi
  step "delete throwaway branch" "${NEON[@]}" branches delete "$BR"
else FAILED+=("create branch"); fi

say "5. Vercel environment variables (optional)"
SETUP_CODE=""
read -r -p "Add DATABASE_URL and STUDIO_SETUP_CODE to your Vercel project now? [y/N] " ANSWER < /dev/tty || ANSWER=n
if [[ "$ANSWER" =~ ^[Yy] ]]; then
  VERCEL=(npx -y vercel@latest)
  "${VERCEL[@]}" whoami > /dev/null 2>&1 || "${VERCEL[@]}" login
  [ -d .vercel ] || "${VERCEL[@]}" link
  PROD_URL=$(grep -h '^DATABASE_URL=' .env.local .env 2>/dev/null | head -1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/')
  # Preview deployments (staging) get their own long-lived Neon branch, so
  # testing on staging never changes the live site's content.
  if ! "${NEON[@]}" branches list -o json 2>/dev/null | grep -q '"name": *"preview"'; then
    step "create preview branch" "${NEON[@]}" branches create --name preview --no-secrets
  fi
  rm -f .env.preview
  step "pull preview env" "${NEON[@]}" env pull --branch preview --file .env.preview -e DATABASE_URL
  PREV_URL=$(grep -h '^DATABASE_URL=' .env.preview 2>/dev/null | head -1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/')
  rm -f .env.preview
  SETUP_CODE=$(node -e 'console.log(require("crypto").randomBytes(9).toString("base64url"))')
  setvar() { # name env value
    "${VERCEL[@]}" env rm "$1" "$2" -y > /dev/null 2>&1
    printf '%s' "$3" | "${VERCEL[@]}" env add "$1" "$2" 2>&1 | redact | tee -a "$LOG"
    [ "${PIPESTATUS[1]}" -eq 0 ] && echo "set $1 for $2" | tee -a "$LOG" || FAILED+=("vercel $1 $2")
  }
  [ -n "$PROD_URL" ] && setvar DATABASE_URL production "$PROD_URL"
  [ -n "$PREV_URL" ] && setvar DATABASE_URL preview "$PREV_URL"
  setvar STUDIO_SETUP_CODE production "$SETUP_CODE"
  setvar STUDIO_SETUP_CODE preview "$SETUP_CODE"
else
  echo "Skipped. Add DATABASE_URL (and STUDIO_SETUP_CODE) in Vercel > Settings > Environment Variables before deploying." | tee -a "$LOG"
fi

say "Summary"
if [ ${#FAILED[@]} -eq 0 ]; then echo "ALL STEPS PASSED" | tee -a "$LOG"; else echo "FAILED: ${FAILED[*]}" | tee -a "$LOG"; fi
echo "Log: $LOG" | tee -a "$LOG"
rm -f "$ROOT"/.site-*.log
if [ -n "$SETUP_CODE" ]; then
  # Shown on screen only, never written to the log.
  printf '\nStudio setup code (needed once, to create the owner account on the live site):\n\n    %s\n\nKeep it somewhere safe.\n' "$SETUP_CODE" > /dev/tty
fi
