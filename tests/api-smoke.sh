#!/usr/bin/env bash
# Smoke test for the published NABCONS website + API.
# Expects the app running at $BASE (default http://127.0.0.1:5000) with MongoDB available.
set -uo pipefail

BASE="${BASE:-http://127.0.0.1:5000}"
WORK="$(mktemp -d)"
FAILED=0

pass() { echo "PASS  $1"; }
fail() { echo "FAIL  $1"; FAILED=1; }

status() { curl -s -o "$WORK/body" -w '%{http_code}' "$@"; }

expect() { # name expected actual
  if [ "$2" = "$3" ]; then pass "$1 (HTTP $3)"; else fail "$1 (expected $2, got $3)"; head -c 400 "$WORK/body"; echo; fi
}

# ---------- website ----------
code=$(status "$BASE/")
expect "Home page served" 200 "$code"
grep -q '<app-root' "$WORK/body" && pass "Home page is the Angular app" || fail "Home page is the Angular app"

for route in /about/overview /about/contact-us /events/image-gallery /events/international-publication /domains/banking-finance /admin/login; do
  code=$(status "$BASE$route")
  expect "Page $route (SPA fallback)" 200 "$code"
done

code=$(status "$BASE/videos/nabcons-hero-optimized.mp4" -r 0-1023)
[ "$code" = "206" ] || [ "$code" = "200" ] && pass "Hero video served (HTTP $code)" || fail "Hero video served (HTTP $code)"

# ---------- media from Data/uploads ----------
media=$(find "${MEDIA_DIR:-Data/uploads/media}" -maxdepth 1 -type f \( -name '*.png' -o -name '*.jpg' -o -name '*.pdf' \) | head -1)
if [ -n "$media" ]; then
  code=$(status "$BASE/uploads/media/$(basename "$media")")
  expect "CMS media file served from Data/uploads" 200 "$code"
fi

# ---------- public API (reads MongoDB) ----------
for ep in /api/public/content/News /api/public/content/Testimonial /api/public/content/Client \
          /api/public/gallery /api/public/annual-reports /api/public/international-publications \
          /api/public/projects/state-counts; do
  code=$(status "$BASE$ep")
  expect "Public API $ep" 200 "$code"
done

# ---------- contact form (writes MongoDB) ----------
code=$(status -X POST "$BASE/api/public/contact-enquiries" -H 'Content-Type: application/json' \
  -d '{"title":"Mr.","name":"Test User","email":"test@example.com","country":"India","state":"Delhi","mobileNumber":"9876543210","message":"Hello NABCONS team","subscribeNewsletter":false}')
expect "Contact enquiry saved" 200 "$code"

code=$(status -X POST "$BASE/api/public/contact-enquiries" -H 'Content-Type: application/json' \
  -d '{"title":"Mr.","name":"Test User","email":"not-an-email","country":"India","state":"Delhi","mobileNumber":"12","message":"Hi"}')
expect "Invalid contact enquiry rejected" 400 "$code"

# ---------- admin endpoints require login ----------
for ep in /api/admin/dashboard/stats /api/international-publications /api/annual-reports /api/gallery/sections /api/health/mongodb; do
  code=$(status "$BASE$ep")
  expect "Admin API $ep requires login" 401 "$code"
done

rm -rf "$WORK"
echo
if [ "$FAILED" -ne 0 ]; then echo "Smoke test FAILED"; exit 1; fi
echo "Smoke test passed"
