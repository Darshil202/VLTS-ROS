setup:
	bash scripts/setup.sh

env:
	bash scripts/ensure_env.sh

up: env
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f api

test:
	docker compose exec api pytest -q

verify-db:
	docker compose exec api python verify_db.py

seed:
	docker compose exec api python seed_data.py --demo

reset-db:
	docker compose exec api python init_db.py --reset
	docker compose exec api python seed_data.py --demo

backup-db:
	docker compose exec api python -c "import sqlite3; s=sqlite3.connect('/data/vlts.db'); d=sqlite3.connect('/data/backup.db'); s.backup(d); d.close()"
	docker compose cp api:/data/backup.db ./backup.db

shell:
	docker compose exec api sh

.PHONY: setup env up down logs test verify-db seed reset-db shell backup-db
