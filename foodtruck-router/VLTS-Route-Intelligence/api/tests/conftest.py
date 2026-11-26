import os
import tempfile

# must be set before the app is imported
_tmp = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/test.db"
os.environ["JWT_SECRET_KEY"] = "t" * 48
os.environ["ENVIRONMENT"] = "development"
os.environ["ADMIN_EMAIL"] = "root@vlts.test"
os.environ["ADMIN_PASSWORD"] = "RootPassword#1"
os.environ["DEMO_PASSWORD"] = "Demo@12345!"
os.environ["LOGIN_MAX_FAILURES"] = "5"

import pytest
from fastapi.testclient import TestClient

from vlts.db.base import Base
from vlts.db.session import SessionLocal, engine
import vlts.models  # noqa: F401
from main import app
from seed_data import seed_all
from vlts.services import ratelimit

PW = "Demo@12345!"


@pytest.fixture(scope="session")
def client():
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed_all(db, demo=True)
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def _reset_limiter():
    ratelimit.reset_all()


def login(client, email, password=PW):
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


def auth(client, email, password=PW):
    return {"Authorization": f"Bearer {login(client, email, password)['access_token']}"}


@pytest.fixture(scope="session")
def H(client):
    """Headers for every demo role."""
    return {
        "admin": auth(client, "admin@vlts.demo"),
        "planner": auth(client, "planner@vlts.demo"),
        "monitor": auth(client, "monitor@vlts.demo"),
        "manager_ahd": auth(client, "manager.ahd@vlts.demo"),
        "fci_vad": auth(client, "fci.vad@vlts.demo"),
        "tr1": auth(client, "transporter1@vlts.demo"),
        "tr2": auth(client, "transporter2@vlts.demo"),
    }
