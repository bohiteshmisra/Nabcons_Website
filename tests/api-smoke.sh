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

partner() { # extra curl args...
  curl -s -o "$WORK/body" -w '%{http_code}' -X POST "$BASE/api/public/partner-enquiries" \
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

# ---------- existing contact form ----------
code=$(curl -s -o "$WORK/body" -w '%{http_code}' -X POST "$BASE/api/public/contact-enquiries" \
  -H 'Content-Type: application/json' \
  -d '{"title":"Mr.","name":"Test User","email":"test@example.com","country":"India","state":"Delhi","mobileNumber":"9876543210","message":"Hello NABCONS","subscribeNewsletter":false}')
expect_status "Contact Us enquiry accepted" 200 "$code"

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

rm -rf "$WORK"
echo
if [ "$FAILED" -ne 0 ]; then echo "API smoke test FAILED"; exit 1; fi
echo "API smoke test passed"
