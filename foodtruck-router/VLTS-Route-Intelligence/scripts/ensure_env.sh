#!/usr/bin/env bash
# Creates .env.local with a random JWT secret and a random first-admin password (only what is missing).
set -euo pipefail
cd "$(dirname "$0")/.."
f=.env.local
touch "$f" && chmod 600 "$f"
gen() { openssl rand -hex "$1" 2>/dev/null || python3 -c "import secrets; print(secrets.token_hex($1))"; }
if ! grep -q '^JWT_SECRET_KEY=' "$f"; then
  echo "JWT_SECRET_KEY=$(gen 32)" >> "$f"
  echo ">> Generated JWT_SECRET_KEY in .env.local"
fi
if ! grep -q '^ADMIN_PASSWORD=' "$f"; then
  pw="$(gen 10)"
  echo "ADMIN_PASSWORD=$pw" >> "$f"
  echo ">> First admin login:  $(grep '^ADMIN_EMAIL=' .env | cut -d= -f2)  /  $pw   (also stored in .env.local - change it after first login)"
fi
