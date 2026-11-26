#!/bin/sh
# 1) make sure secrets exist  2) create tables  3) seed roles/admin/godowns (+ demo data in development)  4) start the API
set -e
DATA_DIR="${DATA_DIR:-/data}"
mkdir -p "$DATA_DIR"

# `npm run setup` normally puts these in .env.local. If you started with plain `docker compose up`
# they are missing, so create them once and keep them in the data volume (survives restarts).
gen() { python -c "import secrets; print(secrets.token_hex($1))"; }
if [ -z "$JWT_SECRET_KEY" ]; then
  [ -s "$DATA_DIR/.jwt_secret" ] || { gen 32 > "$DATA_DIR/.jwt_secret"; chmod 600 "$DATA_DIR/.jwt_secret"; echo ">> Generated JWT_SECRET_KEY (stored in the data volume)"; }
  export JWT_SECRET_KEY="$(cat "$DATA_DIR/.jwt_secret")"
fi
export ADMIN_EMAIL="${ADMIN_EMAIL:-admin@vlts.in}"
if [ -z "$ADMIN_PASSWORD" ]; then
  [ -s "$DATA_DIR/.admin_password" ] || { gen 10 > "$DATA_DIR/.admin_password"; chmod 600 "$DATA_DIR/.admin_password"; }
  export ADMIN_PASSWORD="$(cat "$DATA_DIR/.admin_password")"
  echo ">> First admin login:  $ADMIN_EMAIL  /  $ADMIN_PASSWORD   (generated; change it after first login)"
fi

python init_db.py
if [ "${SEED_DEMO_DATA:-false}" = "true" ]; then python seed_data.py --demo; else python seed_data.py; fi
python verify_db.py || echo "!! verify_db.py reported problems (see above) - API will still start"
exec uvicorn main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips="*"
