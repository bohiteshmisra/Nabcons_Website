#!/usr/bin/env bash
# End-to-end smoke test for the published NABCONS API.
# Expects the API running at $BASE (default http://127.0.0.1:5000) with MongoDB available,
# and $PROFILE_DIR pointing at the partner profile upload folder.
set -uo pipefail

BASE="${BASE:-http://127.0.0.1:5000}"
PROFILE_DIR="${PROFILE_DIR:-Data/partner-profiles}"
WORK="$(mktemp -d)"
FAILED=0

pass() { echo "PASS  $1"; }
fail() { echo "FAIL  $1"; FAILED=1; }

expect_status() { # name expected actual
  if [ "$2" = "$3" ]; then pass "$1 (HTTP $3)"; else fail "$1 (expected $2, got $3)"; cat "$WORK/body" 2>/dev/null; echo; fi
}

# ---------- test files ----------
printf '%%PDF-1.4\n%%NABCONS test profile\n' > "$WORK/profile.pdf"
printf 'MZ fake executable' > "$WORK/tool.exe"
printf 'this is not really a pdf' > "$WORK/fake.pdf"
python3 - "$WORK" <<'EOF'
import sys, zipfile
w = sys.argv[1]
with zipfile.ZipFile(f"{w}/profile.docx", "w") as z:
    z.writestr("[Content_Types].xml", "<Types/>")
    z.writestr("word/document.xml", "<w:document/>")
with zipfile.ZipFile(f"{w}/profile.pptx", "w") as z:
    z.writestr("[Content_Types].xml", "<Types/>")
    z.writestr("ppt/presentation.xml", "<p:presentation/>")
with zipfile.ZipFile(f"{w}/renamed.docx", "w") as z:
    z.writestr("readme.txt", "zip but not a Word document")
EOF

# Fetches a fresh captcha. In the "Testing" environment the API includes the
# answer (testAnswer) so this script can solve it; never in Production.
new_captcha() {
  curl -s "$BASE/api/public/captcha" > "$WORK/captcha.json"
  CAP_ID=$(python3 -c "import json;print(json.load(open('$WORK/captcha.json'))['captchaId'])")
  CAP_ANS=$(python3 -c "import json;print(json.load(open('$WORK/captcha.json')).get('testAnswer',''))")
}

contact() { # json body (without captcha fields)
  new_captcha
  local body="${1%\}}, \"captchaId\":\"$CAP_ID\", \"captchaAnswer\":\"${CAPTCHA_OVERRIDE:-$CAP_ANS}\"}"
  curl -s -o "$WORK/body" -w '%{http_code}' -X POST "$BASE/api/public/contact-enquiries" \
    -H 'Content-Type: application/json' -d "$body"
}

partner() { # extra curl args...
  new_captcha
  curl -s -o "$WORK/body" -w '%{http_code}' -X POST "$BASE/api/public/partner-enquiries" \
    -F captchaId="$CAP_ID" -F captchaAnswer="${CAPTCHA_OVERRIDE:-$CAP_ANS}" \
    -F title=Mr. -F name="Ravi Kumar" -F companyName="Acme Agritech" \
    -F email=ravi@acme.example -F address="Noida" -F state="Uttar Pradesh" \
    -F isdCode=091 -F mobileNumber=9876543210 \
    -F message="We would like to partner with NABCONS." -F subscribeNewsletter=true "$@"
}

# ---------- website ----------
code=$(curl -s -o "$WORK/body" -w '%{http_code}' "$BASE/")
expect_status "Home page served" 200 "$code"
grep -q '<app-root' "$WORK/body" && pass "Home page is the Angular app" || fail "Home page is the Angular app"

code=$(curl -s -o "$WORK/body" -w '%{http_code}' "$BASE/about/contact-us?tab=partner")
expect_status "Contact page deep link (SPA fallback)" 200 "$code"

# ---------- captcha endpoint ----------
new_captcha
[ -n "$CAP_ID" ] && pass "Captcha endpoint returns an id" || fail "Captcha endpoint returns an id"
python3 - "$WORK/captcha.json" <<'PY' && pass "Captcha image is SVG with no readable text" || fail "Captcha image is SVG with no readable text"
import json, sys, base64
d = json.load(open(sys.argv[1]))
assert d["image"].startswith("data:image/svg+xml;base64,")
svg = base64.b64decode(d["image"].split(",", 1)[1]).decode()
assert "<svg" in svg and "<text" not in svg
assert d["testAnswer"] not in svg
PY

# ---------- existing contact form ----------
VALID_CONTACT='{"title":"Mr.","name":"Test User","email":"test@example.com","country":"India","state":"Delhi","mobileNumber":"9876543210","message":"Hello NABCONS team","subscribeNewsletter":false}'

code=$(contact "$VALID_CONTACT")
expect_status "Contact Us enquiry with correct security code accepted" 200 "$code"

code=$(CAPTCHA_OVERRIDE=WRONG contact "$VALID_CONTACT")
expect_status "Contact Us: wrong security code rejected" 400 "$code"
grep -q captcha_invalid "$WORK/body" && pass "Wrong code returns captcha_invalid" || fail "Wrong code returns captcha_invalid"

code=$(curl -s -o "$WORK/body" -w '%{http_code}' -X POST "$BASE/api/public/contact-enquiries" \
  -H 'Content-Type: application/json' -d "$VALID_CONTACT")
expect_status "Contact Us: missing security code rejected" 400 "$code"

# Reusing a code that was already used
new_captcha
REUSE="${VALID_CONTACT%\}}, \"captchaId\":\"$CAP_ID\", \"captchaAnswer\":\"$CAP_ANS\"}"
code=$(curl -s -o "$WORK/body" -w '%{http_code}' -X POST "$BASE/api/public/contact-enquiries" -H 'Content-Type: application/json' -d "$REUSE")
expect_status "Contact Us: first use of a code accepted" 200 "$code"
code=$(curl -s -o "$WORK/body" -w '%{http_code}' -X POST "$BASE/api/public/contact-enquiries" -H 'Content-Type: application/json' -d "$REUSE")
expect_status "Contact Us: reused security code rejected" 400 "$code"

code=$(contact '{"title":"Mr.","name":"Test User","email":"test@example.com","country":"India","state":"Delhi","mobileNumber":"9876543210","message":"Hello NABCONS team","website":"http://spam.example"}')
expect_status "Contact Us: honeypot filled (bot) rejected" 400 "$code"

code=$(contact '{"title":"Mr.","name":"Test User","email":"test@example.com","country":"India","state":"Delhi","mobileNumber":"5123456789","message":"Hello NABCONS team"}')
expect_status "Contact Us: invalid Indian mobile rejected" 400 "$code"

code=$(contact '{"title":"Mr.","name":"<script>","email":"test@example.com","country":"India","state":"Delhi","mobileNumber":"9876543210","message":"Hello NABCONS team"}')
expect_status "Contact Us: invalid name rejected" 400 "$code"

code=$(contact '{"title":"Mr.","name":"Test User","email":"test@example.com","country":"India","state":"Delhi","mobileNumber":"9876543210","message":"   hi    "}')
expect_status "Contact Us: too-short message rejected" 400 "$code"

code=$(contact '{"title":"Mr.","name":"Test User","email":"a@b","country":"India","state":"Delhi","mobileNumber":"9876543210","message":"Hello NABCONS team"}')
expect_status "Contact Us: invalid email rejected" 400 "$code"

# ---------- partner form: valid ----------
code=$(partner -F country=India -F gstn=07aaacn1234a1z5 -F "companyProfile=@$WORK/profile.pdf")
expect_status "Partner: PDF profile + GSTN accepted" 200 "$code"

code=$(partner -F country=India -F gstn=07AAACN1234A1Z5 -F "companyProfile=@$WORK/profile.docx")
expect_status "Partner: Word (.docx) profile accepted" 200 "$code"

code=$(partner -F country=India -F gstn=07AAACN1234A1Z5 -F "companyProfile=@$WORK/profile.pptx")
expect_status "Partner: PowerPoint (.pptx) profile accepted" 200 "$code"

code=$(partner -F country=Kenya -F "companyProfile=@$WORK/profile.pdf")
expect_status "Partner: GSTN optional outside India" 200 "$code"

# ---------- partner form: rejected ----------
code=$(partner -F country=India -F "companyProfile=@$WORK/profile.pdf")
expect_status "Partner: missing GSTN for India rejected" 400 "$code"

code=$(partner -F country=India -F gstn=ABC123 -F "companyProfile=@$WORK/profile.pdf")
expect_status "Partner: invalid GSTN rejected" 400 "$code"

code=$(partner -F country=India -F gstn=07AAACN1234A1Z5)
expect_status "Partner: missing company profile rejected" 400 "$code"

code=$(partner -F country=India -F gstn=07AAACN1234A1Z5 -F "companyProfile=@$WORK/tool.exe")
expect_status "Partner: .exe upload rejected" 400 "$code"

code=$(partner -F country=India -F gstn=07AAACN1234A1Z5 -F "companyProfile=@$WORK/fake.pdf")
expect_status "Partner: fake PDF (wrong content) rejected" 400 "$code"

code=$(partner -F country=India -F gstn=07AAACN1234A1Z5 -F "companyProfile=@$WORK/renamed.docx")
expect_status "Partner: zip renamed to .docx rejected" 400 "$code"

code=$(CAPTCHA_OVERRIDE=WRONG partner -F country=India -F gstn=07AAACN1234A1Z5 -F "companyProfile=@$WORK/profile.pdf")
expect_status "Partner: wrong security code rejected (file not stored)" 400 "$code"

code=$(partner -F country=India -F gstn=07AAACN1234A1Z5 -F website=http://spam.example -F "companyProfile=@$WORK/profile.pdf")
expect_status "Partner: honeypot filled (bot) rejected" 400 "$code"

# ---------- stored files ----------
count=$(find "$PROFILE_DIR" -type f 2>/dev/null | wc -l)
[ "$count" -eq 4 ] && pass "Exactly 4 accepted profiles stored on disk" || fail "Expected 4 stored profiles, found $count"

stored=$(find "$PROFILE_DIR" -type f -name '*.pdf' | head -1)
name=$(basename "$stored")
code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/uploads/media/$name")
[ "$code" != "200" ] && pass "Profiles are not publicly downloadable (HTTP $code)" || fail "Profile reachable via public media URL"

# ---------- admin endpoints require login ----------
code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/partner-enquiries")
expect_status "Admin partner list requires login" 401 "$code"

# ---------- pages added/changed in the new code ----------
for route in /about/overview /events/image-gallery /events/international-publication /domains/banking-finance /admin/login; do
  code=$(curl -s -o "$WORK/body" -w '%{http_code}' "$BASE$route")
  expect_status "Page $route (SPA fallback)" 200 "$code"
done

code=$(curl -s -o "$WORK/body" -w '%{http_code}' -r 0-1023 "$BASE/videos/nabcons-hero-optimized.mp4")
[ "$code" = "206" ] || [ "$code" = "200" ] && pass "Hero video served (HTTP $code)" || fail "Hero video served (HTTP $code)"

media=$(find "${MEDIA_DIR:-Data/uploads/media}" -maxdepth 1 -type f \( -name '*.png' -o -name '*.jpg' -o -name '*.pdf' \) | head -1)
if [ -n "$media" ]; then
  code=$(curl -s -o "$WORK/body" -w '%{http_code}' "$BASE/uploads/media/$(basename "$media")")
  expect_status "CMS media file served from Data/uploads" 200 "$code"
fi

for ep in /api/public/content/News /api/public/content/Testimonial /api/public/content/Client \
          /api/public/gallery /api/public/annual-reports /api/public/international-publications \
          /api/public/projects/state-counts; do
  code=$(curl -s -o "$WORK/body" -w '%{http_code}' "$BASE$ep")
  expect_status "Public API $ep" 200 "$code"
done

for ep in /api/admin/dashboard/stats /api/international-publications /api/annual-reports /api/gallery/sections /api/health/mongodb; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE$ep")
  expect_status "Admin API $ep requires login" 401 "$code"
done

# ---------- website analytics ----------
UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
collect() { curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/public/analytics/collect" -H 'Content-Type: application/json' -A "$1" -d "$2"; }

code=$(collect "$UA" '{"type":"pageview","pageviewId":"pv-smoke-0001","path":"/about/overview","title":"About Us","referrer":"https://www.google.com/search?q=nabcons","visitorId":"visitor-smoke-1","sessionId":"session-smoke-1","language":"hi","screenWidth":1366}')
expect_status "Analytics: page view recorded" 204 "$code"
collect "$UA" '{"type":"pageview","pageviewId":"pv-smoke-0001","path":"/about/overview","visitorId":"visitor-smoke-1","sessionId":"session-smoke-1"}' > /dev/null  # duplicate is ignored
collect "$UA" '{"type":"pageview","pageviewId":"pv-smoke-0002","path":"/","title":"Home","visitorId":"visitor-smoke-1","sessionId":"session-smoke-1","language":"en","screenWidth":1366}' > /dev/null
code=$(collect "$UA" '{"type":"engagement","pageviewId":"pv-smoke-0001","seconds":95}')
expect_status "Analytics: time on page recorded" 204 "$code"
collect 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' '{"type":"pageview","pageviewId":"pv-smoke-bot1","path":"/bot-page","visitorId":"visitor-bot-1","sessionId":"session-bot-1"}' > /dev/null
collect "$UA" '{"type":"pageview","pageviewId":"pv-smoke-adm1","path":"/admin/dashboard","visitorId":"visitor-smoke-1","sessionId":"session-smoke-1"}' > /dev/null
code=$(collect "$UA" '{"type":"pageview","pageviewId":"bad id!","path":"/"}')
expect_status "Analytics: malformed event rejected" 400 "$code"

code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/analytics/summary")
expect_status "Analytics: statistics require login" 401 "$code"

code=$(curl -s -o "$WORK/body" -w '%{http_code}' -X POST "$BASE/api/analytics/login" -H 'Content-Type: application/json' -d '{"username":"website_stats","password":"wrong-password"}')
expect_status "Analytics: wrong password refused" 401 "$code"

code=$(curl -s -o "$WORK/login.json" -w '%{http_code}' -X POST "$BASE/api/analytics/login" -H 'Content-Type: application/json' \
  -d "{\"username\":\"website_stats\",\"password\":\"$ANALYTICS_PASSWORD\"}")
expect_status "Analytics: login with website_stats" 200 "$code"
TOKEN=$(python3 -c "import json;print(json.load(open('$WORK/login.json')).get('token',''))" 2>/dev/null)

code=$(curl -s -o "$WORK/summary.json" -w '%{http_code}' -H "Authorization: Bearer $TOKEN" "$BASE/api/analytics/summary?days=7")
expect_status "Analytics: statistics with login token" 200 "$code"
python3 - "$WORK/summary.json" <<'PY' && pass "Analytics: counts correct (2 views, 1 visitor; bots, admin and duplicates ignored)" || fail "Analytics: counts correct"
import json, sys
s = json.load(open(sys.argv[1]))
t = s["totals"]
assert t["pageViews"] == 2, t
assert t["visitors"] == 1 and t["sessions"] == 1, t
assert t["contactEnquiries"] >= 1, t
paths = {p["name"]: p for p in s["topPages"]}
assert set(paths) == {"/", "/about/overview"}, paths
assert paths["/about/overview"]["avgSeconds"] == 95, paths
assert [r["name"] for r in s["referrers"] if r["name"]] == ["google.com"], s["referrers"]
assert {l["name"] for l in s["languages"]} == {"en", "hi"}, s["languages"]
assert s["devices"][0]["name"] == "Desktop" and s["browsers"][0]["name"] == "Chrome" and s["operatingSystems"][0]["name"] == "Windows"
assert len(s["daily"]) >= 7 and len(s["hourly"]) == 24
PY

code=$(curl -s -o "$WORK/rt.json" -w '%{http_code}' -H "Authorization: Bearer $TOKEN" "$BASE/api/analytics/realtime")
expect_status "Analytics: live visitors" 200 "$code"
grep -q '"activeVisitors":1' "$WORK/rt.json" && pass "Analytics: 1 visitor active now" || fail "Analytics: active visitors ($(cat "$WORK/rt.json"))"

code=$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $TOKEN" "$BASE/api/admin/dashboard/stats")
expect_status "Analytics login cannot open the CMS" 403 "$code"

# ---------- rate limiting (run last: it uses up this minute's allowance) ----------
seen429=0
for i in $(seq 1 60); do
  code=$(curl -s -o "$WORK/body" -w '%{http_code}' -X POST "$BASE/api/public/contact-enquiries" \
    -H 'Content-Type: application/json' -d "$VALID_CONTACT")
  if [ "$code" = "429" ]; then seen429=1; break; fi
done
[ "$seen429" -eq 1 ] && pass "Rate limit blocks repeated submissions (HTTP 429 after $i extra requests)" || fail "Rate limit never triggered"

rm -rf "$WORK"
echo
if [ "$FAILED" -ne 0 ]; then echo "API smoke test FAILED"; exit 1; fi
echo "API smoke test passed"
