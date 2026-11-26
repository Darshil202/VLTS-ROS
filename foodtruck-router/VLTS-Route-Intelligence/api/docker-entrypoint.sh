#!/bin/sh
# 1) create tables  2) seed roles/admin/godowns (+ demo data in development)  3) start the API
set -e
python init_db.py
if [ "${SEED_DEMO_DATA:-false}" = "true" ]; then python seed_data.py --demo; else python seed_data.py; fi
python verify_db.py || echo "!! verify_db.py reported problems (see above) - API will still start"
exec uvicorn main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips="*"
