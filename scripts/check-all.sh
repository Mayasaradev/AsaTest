#!/usr/bin/env bash
# ════════════════════════════════════════════════════════════════
# AsaTest — Comprehensive Readiness Check
# ════════════════════════════════════════════════════════════════
#
# Verifies:
#   1. Repository structure (required files exist)
#   2. Config validity (JSON, YAML, TOML syntax)
#   3. Version consistency (package.json ↔ tauri.conf.json ↔ Cargo.toml)
#   4. Git hygiene (no secrets tracked, node_modules/target ignored)
#   5. Rust — format (cargo fmt)
#   6. Rust — clippy (rust-core + asatest, warnings as errors)
#   7. Rust — tests (rust-core)
#   8. Frontend — install (npm install)
#   9. Frontend — generate licenses
#  10. Rust — clippy (asatest, needs licenses.json)
#  11. Rust — check (asatest binary)
#  12. Frontend — typecheck (tsc --noEmit)
#  13. Frontend — production build (vite build)
#
# Requires: node, npm, cargo, python3, git, bash
# Designed for GitHub Actions ubuntu-latest or local dev environment
#
# Exit 0 = all checks passed (READY)
# Exit 1 = one or more checks failed (list at end)
#
# ════════════════════════════════════════════════════════════════

set -uo pipefail

# ────────────────────────────────────────────────────────────────
# Tool availability (hard exit if missing — cannot proceed)
for tool in node npm cargo python3 git; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "❌ Required tool not found: $tool" >&2
    exit 1
  fi
done

if [ ! -f package.json ]; then
  echo "❌ package.json not found — run this script from repository root" >&2
  exit 1
fi

# ────────────────────────────────────────────────────────────────
# Reporting helpers
FAILED=0
FAIL_ITEMS=()
TMPDIR_LOG=$(mktemp -d)
trap 'rm -rf "$TMPDIR_LOG"' EXIT

pass()    { printf '  \033[32m✅\033[0m %s\n' "$1"; }
fail()    { printf '  \033[31m❌\033[0m %s\n' "$1"; FAILED=$((FAILED+1)); FAIL_ITEMS+=("$1"); }
info()    { printf '  \033[36mℹ\033[0m  %s\n' "$1"; }
section() { printf '\n\033[1m═══ %s ═══\033[0m\n' "$1"; }

check_file() { if [ -f "$1" ]; then pass "file: $1"; else fail "missing: $1"; fi; }
check_dir()  { if [ -d "$1" ]; then pass "dir: $1";  else fail "missing dir: $1"; fi; }

# ────────────────────────────────────────────────────────────────
section "1. Repository structure"

check_file package.json
check_file Cargo.toml
check_file rust-core/Cargo.toml
check_file src-tauri/Cargo.toml
check_file src-tauri/tauri.conf.json
check_file src-tauri/icons/icon.svg
check_file LICENSE
check_file .gitignore
check_file vite.config.ts
check_file tsconfig.json
check_file index.html
check_dir rust-core/src
check_dir src-tauri/src
check_dir src
check_dir .github/workflows

# ────────────────────────────────────────────────────────────────
section "2. Config validity"

# JSON files
for jf in package.json src-tauri/tauri.conf.json; do
  if [ -f "$jf" ]; then
    if node -e "JSON.parse(require('fs').readFileSync('$jf','utf8'))" 2>/dev/null; then
      pass "valid JSON: $jf"
    else
      fail "invalid JSON: $jf"
    fi
  fi
done

# YAML workflows
for wf in .github/workflows/*.yml; do
  [ -f "$wf" ] || continue
  if python3 -c "import yaml; yaml.safe_load(open('$wf'))" 2>/dev/null; then
    pass "valid YAML: $wf"
  else
    fail "invalid YAML: $wf"
  fi
done

# TOML files (best-effort — tomllib available Python 3.11+)
if python3 -c "import tomllib" 2>/dev/null; then
  for tf in Cargo.toml rust-core/Cargo.toml src-tauri/Cargo.toml; do
    if [ -f "$tf" ]; then
      if python3 -c "import tomllib; tomllib.load(open('$tf','rb'))" 2>/dev/null; then
        pass "valid TOML: $tf"
      else
        fail "invalid TOML: $tf"
      fi
    fi
  done
else
  info "python3 tomllib not available — skipping TOML validation (cargo will catch errors)"
fi

# ────────────────────────────────────────────────────────────────
section "3. Version consistency"

PKG_VER=$(node -p "require('./package.json').version" 2>/dev/null || echo "")
TAURI_VER=$(node -p "require('./src-tauri/tauri.conf.json').version" 2>/dev/null || echo "")
WORKSPACE_VER=$(awk '
  /^\[workspace\.package\]/{f=1; next}
  /^\[/{f=0}
  f && /^version/{gsub(/[^"]*"|".*/,""); print; exit}
' Cargo.toml 2>/dev/null || echo "")

info "package.json    : ${PKG_VER:-<missing>}"
info "tauri.conf.json : ${TAURI_VER:-<missing>}"
info "Cargo workspace : ${WORKSPACE_VER:-<missing>}"

if [ -n "$PKG_VER" ] && [ "$PKG_VER" = "$TAURI_VER" ] && [ "$PKG_VER" = "$WORKSPACE_VER" ]; then
  pass "versions match: $PKG_VER"
else
  fail "version mismatch — fix with: node scripts/sync-version.mjs <version>"
fi

# ────────────────────────────────────────────────────────────────
section "4. Git hygiene"

if [ -d .git ]; then
  if git ls-files --error-unmatch .env >/dev/null 2>&1; then
    fail ".env is tracked in git (should be ignored)"
  else
    pass ".env not tracked"
  fi

  if git ls-files 2>/dev/null | grep -qE '^node_modules/'; then
    fail "node_modules tracked in git"
  else
    pass "node_modules not tracked"
  fi

  if git ls-files 2>/dev/null | grep -qE '^target/|^src-tauri/target/'; then
    fail "target/ tracked in git"
  else
    pass "target/ not tracked"
  fi
else
  info "not a git repository — skipping git hygiene checks"
fi

# ────────────────────────────────────────────────────────────────
section "5. Rust — format"

if cargo fmt --all -- --check >"$TMPDIR_LOG/fmt.log" 2>&1; then
  pass "cargo fmt"
else
  fail "cargo fmt (run: cargo fmt --all)"
  head -30 "$TMPDIR_LOG/fmt.log" || true
fi

# ────────────────────────────────────────────────────────────────
section "6. Rust — clippy (rust-core)"

if cargo clippy -p rust-core --all-targets -- -D warnings >"$TMPDIR_LOG/clippy-core.log" 2>&1; then
  pass "clippy rust-core"
else
  fail "clippy rust-core"
  tail -40 "$TMPDIR_LOG/clippy-core.log" || true
fi

# ────────────────────────────────────────────────────────────────
section "7. Rust — tests (rust-core)"

if cargo test -p rust-core --all-targets >"$TMPDIR_LOG/test-core.log" 2>&1; then
  pass "tests rust-core"
  grep -E 'test result:' "$TMPDIR_LOG/test-core.log" | tail -3 | while read -r line; do
    info "$line"
  done || true
else
  fail "tests rust-core"
  tail -40 "$TMPDIR_LOG/test-core.log" || true
fi

# ────────────────────────────────────────────────────────────────
section "8. Frontend — install"

if npm install --no-audit --no-fund --legacy-peer-deps --loglevel=error >"$TMPDIR_LOG/npm-install.log" 2>&1; then
  pass "npm install"
else
  fail "npm install"
  tail -30 "$TMPDIR_LOG/npm-install.log" || true
fi

# ────────────────────────────────────────────────────────────────
section "9. Generate licenses.json"

if node scripts/gen-licenses.mjs >"$TMPDIR_LOG/gen-licenses.log" 2>&1; then
  pass "gen-licenses.mjs"
  tail -1 "$TMPDIR_LOG/gen-licenses.log" | while read -r line; do info "$line"; done || true
else
  fail "gen-licenses.mjs"
  tail -20 "$TMPDIR_LOG/gen-licenses.log" || true
fi

if [ -f src-tauri/licenses.json ]; then
  if node -e "JSON.parse(require('fs').readFileSync('src-tauri/licenses.json','utf8'))" 2>/dev/null; then
    pass "licenses.json valid"
  else
    fail "licenses.json invalid JSON"
  fi
else
  fail "licenses.json not generated"
fi

# ────────────────────────────────────────────────────────────────
section "10. Rust — clippy (asatest)"

if cargo clippy -p asatest --all-targets -- -D warnings >"$TMPDIR_LOG/clippy-app.log" 2>&1; then
  pass "clippy asatest"
else
  fail "clippy asatest"
  tail -40 "$TMPDIR_LOG/clippy-app.log" || true
fi

# ────────────────────────────────────────────────────────────────
section "11. Rust — check (asatest binary)"

if cargo check -p asatest --all-targets >"$TMPDIR_LOG/check-app.log" 2>&1; then
  pass "check asatest"
else
  fail "check asatest"
  tail -40 "$TMPDIR_LOG/check-app.log" || true
fi

# ────────────────────────────────────────────────────────────────
section "12. Frontend — typecheck"

if npm run typecheck >"$TMPDIR_LOG/typecheck.log" 2>&1; then
  pass "typecheck"
else
  fail "typecheck"
  tail -40 "$TMPDIR_LOG/typecheck.log" || true
fi

# ────────────────────────────────────────────────────────────────
section "13. Frontend — production build"

if npm run build >"$TMPDIR_LOG/build.log" 2>&1; then
  pass "vite build"
else
  fail "vite build"
  tail -30 "$TMPDIR_LOG/build.log" || true
fi

# ────────────────────────────────────────────────────────────────
echo ""
echo "════════════════════════════════════════════════════════════════"
if [ $FAILED -eq 0 ]; then
  echo "  ✅ READY — all 13 check sections passed"
  echo "════════════════════════════════════════════════════════════════"
  exit 0
else
  echo "  ❌ NOT READY — $FAILED check(s) failed:"
  for item in "${FAIL_ITEMS[@]}"; do
    echo "     - $item"
  done
  echo "════════════════════════════════════════════════════════════════"
  exit 1
fi
