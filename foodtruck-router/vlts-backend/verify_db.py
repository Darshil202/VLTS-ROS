
import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "vlts.db"

conn = sqlite3.connect(DB_PATH)

try:
    conn.execute("PRAGMA foreign_keys = ON")

    # Check database integrity
    integrity = conn.execute(
        "PRAGMA integrity_check"
    ).fetchone()[0]

    print("Database integrity:", integrity)

    # Check foreign key violations
    fk_errors = conn.execute(
        "PRAGMA foreign_key_check"
    ).fetchall()

    if fk_errors:
        print("Foreign key violations:", fk_errors)
    else:
        print("Foreign key check: Passed")

    # Count tables
    table_count = conn.execute("""
        SELECT COUNT(*)
        FROM sqlite_master
        WHERE type = 'table'
        AND name NOT LIKE 'sqlite_%'
    """).fetchone()[0]

    # Count explicitly created indexes
    index_count = conn.execute("""
        SELECT COUNT(*)
        FROM sqlite_master
        WHERE type = 'index'
        AND sql IS NOT NULL
    """).fetchone()[0]

    print("Total tables:", table_count)
    print("Total explicit indexes:", index_count)

    # Inspect users table columns
    print("\nUsers table structure:")

    columns = conn.execute(
        "PRAGMA table_info(users)"
    ).fetchall()

    for column in columns:
        print(column[1], "-", column[2])

finally:
    conn.close()
