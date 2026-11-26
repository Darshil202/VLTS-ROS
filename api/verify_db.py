"""
Health check for the database. Exit code 0 = everything fine, 1 = problems found.
    python verify_db.py            (docker compose exec api python verify_db.py)
"""
import sys

from sqlalchemy import func, inspect, select, text

from vlts.core.roles import ALL_ROLES, ADMIN
from vlts.db.base import Base
from vlts.db.session import SessionLocal, engine
from vlts.models import Role, User
import vlts.models  # noqa: F401

REQUIRED_INDEXES = {  # schema section 10
    "gps_points": {("trip_id", "timestamp")},
    "trips": {("od_pair_id", "start_time")},
    "routes": {("od_pair_id",)},
}

problems: list[str] = []
warnings: list[str] = []


def check(ok: bool, good: str, bad: str, *, warn: bool = False) -> None:
    if ok:
        print(f"  OK    {good}")
    else:
        print(f"  {'WARN ' if warn else 'FAIL '} {bad}")
        (warnings if warn else problems).append(bad)


def main() -> int:
    insp = inspect(engine)
    print("Tables and columns")
    existing = set(insp.get_table_names())
    for name, table in Base.metadata.tables.items():
        if name not in existing:
            check(False, "", f"table '{name}' is missing - run init_db.py")
            continue
        have = {c["name"] for c in insp.get_columns(name)}
        missing = {c.name for c in table.columns} - have
        check(not missing, f"{name} ({len(have)} columns)", f"table '{name}' lacks columns {sorted(missing)} (old schema? use init_db.py --reset in development)")

    print("Indexes")
    for tname, wanted in REQUIRED_INDEXES.items():
        if tname not in existing:
            continue
        found = {tuple(i["column_names"]) for i in insp.get_indexes(tname)}
        for cols in wanted:
            check(cols in found, f"{tname}{cols}", f"index on {tname}{cols} is missing")
    emails = {tuple(i["column_names"]) for i in insp.get_indexes("users")} | \
             {tuple(c["column_names"]) for c in insp.get_unique_constraints("users")} if "users" in existing else set()
    check(("email",) in emails, "users(email) unique", "users.email has no unique index")

    if engine.dialect.name == "sqlite":
        print("SQLite settings")
        with engine.connect() as c:
            fk = c.execute(text("PRAGMA foreign_keys")).scalar()
            wal = c.execute(text("PRAGMA journal_mode")).scalar()
            check(fk == 1, "foreign_keys = ON", "foreign_keys is OFF")
            check(str(wal).lower() == "wal", "journal_mode = WAL", f"journal_mode is {wal}, expected wal")
            bad = c.execute(text("PRAGMA foreign_key_check")).fetchall()
            check(not bad, "no foreign-key violations in existing rows", f"{len(bad)} rows violate foreign keys")
            ic = c.execute(text("PRAGMA integrity_check")).scalar()
            check(ic == "ok", "integrity_check ok", f"integrity_check: {ic}")

    if {"roles", "users"} <= existing:
        print("Reference data")
        with SessionLocal() as db:
            names = set(db.scalars(select(Role.name)))
            check(set(ALL_ROLES) <= names, f"all {len(ALL_ROLES)} roles present",
                  f"roles missing: {sorted(set(ALL_ROLES) - names)} - run seed_data.py")
            admins = db.scalar(select(func.count()).select_from(User).join(Role, User.role_id == Role.id)
                               .where(Role.name == ADMIN, User.is_active.is_(True), User.is_deleted.is_(False)))
            check(admins >= 1, f"{admins} active admin(s)", "no active admin - set ADMIN_EMAIL/ADMIN_PASSWORD and run seed_data.py")
            for table in ("godowns", "trips", "gps_points"):
                if table in existing:
                    n = db.execute(text(f"SELECT COUNT(*) FROM {table}")).scalar()
                    print(f"  info  {table}: {n} rows")

    print()
    print(f"{len(problems)} problem(s), {len(warnings)} warning(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
