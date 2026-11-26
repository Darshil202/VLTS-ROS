"""
Seed the database.   python seed_data.py            -> roles + first admin (from env) + godowns from godowns.json
                     python seed_data.py --demo     -> also demo users (one per role) and clearly-labelled SYNTHETIC trips

Safe to run many times (everything is "create if missing"). Demo data is for development only.
"""
import argparse
import json
import os
from datetime import timedelta
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from vlts.core import roles as R
from vlts.core.security import hash_password
from vlts.db.session import SessionLocal
from vlts.db.types import utcnow
from vlts.models import (
    GpsPoint, Godown, OdPair, Recommendation, Role, Route, Transporter, Trip, TripAnalysis, User, Vehicle,
)

DEMO_PASSWORD = os.getenv("DEMO_PASSWORD", "Demo@12345!")

# type/district for the godowns in godowns.json (edit to match reality)
GODOWN_DEFAULTS = {
    "ahd": {"type": "FCI", "district": "Ahmedabad"},
    "vad": {"type": "FCI", "district": "Vadodara"},
    "sur": {"type": "GSCSCL", "district": "Surat"},
    "raj": {"type": "GSCSCL", "district": "Rajkot"},
    "gan": {"type": "FCI", "district": "Gandhinagar"},
}


def seed_roles(db: Session) -> dict[str, Role]:
    existing = {r.name: r for r in db.scalars(select(Role))}
    for name, desc in R.ROLE_DESCRIPTIONS.items():
        if name not in existing:
            existing[name] = Role(name=name, description=desc)
            db.add(existing[name])
    db.commit()
    return existing


def _ensure_user(db: Session, roles: dict, *, name, email, password, role, godown_id=None, transporter_id=None) -> User:
    user = db.scalar(select(User).where(User.email == email.lower()))
    if user:
        return user
    user = User(name=name, email=email.lower(), password_hash=hash_password(password), role_id=roles[role].id,
                godown_id=godown_id, transporter_id=transporter_id)
    db.add(user)
    db.commit()
    return user


def bootstrap_admin(db: Session, roles: dict) -> None:
    email, password = os.getenv("ADMIN_EMAIL"), os.getenv("ADMIN_PASSWORD")
    if not email or not password:
        print("  ! ADMIN_EMAIL / ADMIN_PASSWORD not set - no admin created (you will not be able to log in)")
        return
    if len(password) < 10:
        raise SystemExit("ADMIN_PASSWORD must be at least 10 characters")
    created = db.scalar(select(User).where(User.email == email.lower())) is None
    _ensure_user(db, roles, name=os.getenv("ADMIN_NAME", "Administrator"), email=email, password=password, role=R.ADMIN)
    print(f"  admin {email}: {'created' if created else 'already exists'}")


def seed_godowns(db: Session) -> dict[str, Godown]:
    path = Path(__file__).parent / "godowns.json"
    out = {}
    for g in json.loads(path.read_text()):
        row = db.scalar(select(Godown).where(Godown.code == g["id"]))
        if row is None:
            d = GODOWN_DEFAULTS.get(g["id"], {"type": "FCI"})
            row = Godown(code=g["id"], name=g["name"], type=d["type"], district=d.get("district"), state="Gujarat",
                         latitude=g["lat"], longitude=g["lon"], geofence_radius_m=500)
            db.add(row)
        out[g["id"]] = row
    db.commit()
    return out


def seed_demo(db: Session, roles: dict, godowns: dict) -> None:
    ahd, vad, sur, raj = (godowns[k] for k in ("ahd", "vad", "sur", "raj"))
    pairs = {}
    for o, d in ((ahd, sur), (ahd, raj), (vad, sur), (vad, raj)):
        p = db.scalar(select(OdPair).where(OdPair.origin_godown_id == o.id, OdPair.destination_godown_id == d.id))
        if p is None:
            p = OdPair(origin_godown_id=o.id, destination_godown_id=d.id)
            db.add(p)
        pairs[(o.code, d.code)] = p
    t1 = db.scalar(select(Transporter).where(Transporter.name == "Demo Transport Co"))
    t2 = db.scalar(select(Transporter).where(Transporter.name == "Sample Logistics"))
    t1 = t1 or Transporter(name="Demo Transport Co", contact_email="ops@demo-transport.test")
    t2 = t2 or Transporter(name="Sample Logistics")
    db.add_all([t1, t2])
    db.commit()

    users = [
        ("Demo Admin", "admin@vlts.demo", R.ADMIN, {}),
        ("Demo Planner", "planner@vlts.demo", R.PLANNER, {}),
        ("Demo Monitor", "monitor@vlts.demo", R.MONITORING_OFFICER, {}),
        ("Ahmedabad Godown Manager", "manager.ahd@vlts.demo", R.GODOWN_MANAGER, {"godown_id": ahd.id}),
        ("Vadodara FCI Officer", "fci.vad@vlts.demo", R.FCI_PERSONNEL, {"godown_id": vad.id}),
        ("Demo Transport Co User", "transporter1@vlts.demo", R.TRANSPORTER, {"transporter_id": t1.id}),
        ("Sample Logistics User", "transporter2@vlts.demo", R.TRANSPORTER, {"transporter_id": t2.id}),
    ]
    for name, email, role, scope in users:
        _ensure_user(db, roles, name=name, email=email, password=DEMO_PASSWORD, role=role, **scope)

    veh = {}
    for reg, tr in (("GJ01AB1234", t1), ("GJ01CD5678", t1), ("GJ05XY9999", t2)):
        v = db.scalar(select(Vehicle).where(Vehicle.registration_no == reg))
        if v is None:
            v = Vehicle(registration_no=reg, transporter_id=tr.id, vehicle_type="10-wheeler", capacity_tonnes=16, axles=3)
            db.add(v)
        veh[reg] = v
    db.commit()

    if db.scalar(select(Trip.id).limit(1)) is not None:
        return  # trips already seeded
    now = utcnow()
    specs = [("GJ01AB1234", ahd, sur), ("GJ01CD5678", ahd, raj), ("GJ05XY9999", vad, sur)]
    trips = []
    for i, (reg, o, d) in enumerate(specs):
        t = Trip(vehicle_id=veh[reg].id, origin_godown_id=o.id, destination_godown_id=d.id,
                 od_pair_id=pairs[(o.code, d.code)].id, start_time=now - timedelta(days=i + 1, hours=6),
                 end_time=now - timedelta(days=i + 1), status="completed", commodity="rice", load_tonnes=15,
                 data_source="synthetic")  # honest labelling: this is demo data
        db.add(t)
        trips.append(t)
    db.commit()
    t = trips[0]
    for k in range(5):
        db.add(GpsPoint(trip_id=t.id, timestamp=t.start_time + timedelta(minutes=30 * k),
                        lat=ahd.latitude + (sur.latitude - ahd.latitude) * k / 4,
                        lon=ahd.longitude + (sur.longitude - ahd.longitude) * k / 4, speed=48 + k, is_stopped=False))
    route = Route(od_pair_id=t.od_pair_id, name="Demo recommended route", type="recommended", distance_km=265,
                  is_preferred=True,
                  geometry_geojson={"type": "LineString", "coordinates": [[ahd.longitude, ahd.latitude], [sur.longitude, sur.latitude]]})
    db.add(route)
    db.commit()
    rec = Recommendation(od_pair_id=t.od_pair_id, vehicle_type="10-wheeler", recommended_route_id=route.id,
                         predicted_distance_km=265, predicted_duration_min=330, explanation_text="Demo data")
    db.add(rec)
    db.commit()
    db.add(TripAnalysis(trip_id=t.id, recommendation_id=rec.id, actual_distance_km=281, recommended_distance_km=265,
                        extra_km=16, deviation_pct=6.0, efficiency=0.94))
    db.commit()


def seed_all(db: Session, demo: bool = False) -> None:
    roles = seed_roles(db)
    print(f"  roles: {', '.join(roles)}")
    bootstrap_admin(db, roles)
    godowns = seed_godowns(db)
    print(f"  godowns: {', '.join(godowns)}")
    if demo:
        seed_demo(db, roles, godowns)
        print(f"  demo users + synthetic trips ready (password for all demo users: {DEMO_PASSWORD})")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--demo", action="store_true", help="also create demo users and synthetic trips (development only)")
    args = ap.parse_args()
    from vlts.core.config import settings
    if args.demo and settings.environment == "production":
        raise SystemExit("Refusing to seed demo data when ENVIRONMENT=production")
    print("Seeding...")
    with SessionLocal() as session:
        seed_all(session, demo=args.demo)
    print("Done.")
