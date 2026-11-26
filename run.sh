#!/usr/bin/env bash
# Launcher for macOS and Linux
set -e
cd "$(dirname "$0")"

echo ">> Starting VLTS-Route-Intelligence backend on macOS / Linux..."

# 1. Create virtual environment if missing
if [ ! -d ".venv" ]; then
  echo ">> Creating Python virtual environment..."
  python3 -m venv .venv
  source .venv/bin/activate
  pip install -r api/requirements.txt
else
  source .venv/bin/activate
fi

# 2. Ensure .env.local exists with secrets
bash scripts/ensure_env.sh

# 3. Load environment variables
export $(grep -v '^#' .env | xargs)
export $(grep -v '^#' .env.local | xargs)
export DATABASE_URL="sqlite:///./vlts.db"

# 4. Initialize database and seed if missing
if [ ! -f "api/vlts.db" ]; then
  echo ">> Initializing and seeding database..."
  (cd api && python init_db.py && python seed_data.py --demo)
fi

# 5. Start uvicorn
echo ">> API running at: http://127.0.0.1:8000"
echo ">> Swagger Docs:   http://127.0.0.1:8000/api/docs"
cd api
exec uvicorn main:app --host 127.0.0.1 --port 8000 --reload
