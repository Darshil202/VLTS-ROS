"""
Create the database: tables, indexes, constraints and the SQLite settings from schema section 10.
    python init_db.py            create anything that is missing (safe to repeat)
    python init_db.py --reset    DROP EVERYTHING first (development only)
Roles are created by seed_data.py, which the docker entrypoint runs right after this.
"""
import argparse
from pathlib import Path

from sqlalchemy import make_url

from vlts.core.config import settings
from vlts.db.base import Base
from vlts.db.session import engine
import vlts.models  # noqa: F401  (registers all tables)


def init_db(reset: bool = False) -> None:
    url = make_url(settings.database_url)
    if url.get_backend_name() == "sqlite" and url.database and url.database != ":memory:":
        Path(url.database).parent.mkdir(parents=True, exist_ok=True)
    if reset:
        if settings.environment == "production":
            raise SystemExit("Refusing to --reset when ENVIRONMENT=production")
        Base.metadata.drop_all(engine)
        print("Dropped all tables")
    Base.metadata.create_all(engine)
    print(f"Database ready: {len(Base.metadata.tables)} tables at {url.render_as_string(hide_password=True)}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--reset", action="store_true", help="drop all tables first (development only)")
    init_db(ap.parse_args().reset)
