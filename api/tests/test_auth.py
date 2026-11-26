from tests.conftest import PW, auth, login


def test_protected_routes_need_a_token(client):
    for path in ("/api/v1/godowns", "/api/v1/trips", "/api/v1/users", "/api/v1/auth/me"):
        assert client.get(path).status_code == 401
    assert client.get("/api/v1/godowns", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_login_wrong_password_and_unknown_user_look_identical(client):
    a = client.post("/api/v1/auth/login", json={"email": "admin@vlts.demo", "password": "wrong-password"})
    b = client.post("/api/v1/auth/login", json={"email": "nobody@vlts.demo", "password": "wrong-password"})
    assert a.status_code == b.status_code == 401
    assert a.json() == b.json()


def test_login_returns_tokens_without_password_hash(client):
    body = login(client, "planner@vlts.demo")
    assert body["token_type"] == "bearer" and body["access_token"] and body["refresh_token"]
    assert body["user"]["role"] == "planner"
    assert "password_hash" not in body["user"] and "password" not in body["user"]


def test_swagger_form_login(client):
    r = client.post("/api/v1/auth/token", data={"username": "planner@vlts.demo", "password": PW})
    assert r.status_code == 200


def test_me_lists_permissions_per_role(client, H):
    admin = client.get("/api/v1/auth/me", headers=H["admin"]).json()
    tr = client.get("/api/v1/auth/me", headers=H["tr1"]).json()
    assert "users" in admin["permissions"] and "users" not in tr["permissions"]
    assert tr["permissions"]["trips"] == ["read"]


def test_refresh_rotates_and_reuse_kills_all_sessions(client):
    first = login(client, "monitor@vlts.demo")
    second = client.post("/api/v1/auth/refresh", json={"refresh_token": first["refresh_token"]})
    assert second.status_code == 200
    new = second.json()
    assert new["refresh_token"] != first["refresh_token"]
    # replaying the old token is treated as theft: everything is revoked
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": first["refresh_token"]}).status_code == 401
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": new["refresh_token"]}).status_code == 401


def test_logout_revokes_refresh_token(client):
    t = login(client, "monitor@vlts.demo")
    assert client.post("/api/v1/auth/logout", json={"refresh_token": t["refresh_token"]}).status_code == 204
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": t["refresh_token"]}).status_code == 401


def test_brute_force_lockout(client):
    for _ in range(5):
        assert client.post("/api/v1/auth/login", json={"email": "monitor@vlts.demo", "password": "nope-nope-nope"}).status_code == 401
    r = client.post("/api/v1/auth/login", json={"email": "monitor@vlts.demo", "password": PW})
    assert r.status_code == 429 and "Retry-After" in r.headers


def test_deactivated_user_is_locked_out_immediately(client, H):
    new = client.post("/api/v1/users", headers=H["admin"], json={
        "name": "Temp Planner", "email": "temp@vlts.demo", "password": "TempPassword#1", "role_id": 2}).json()
    h = auth(client, "temp@vlts.demo", "TempPassword#1")
    assert client.get("/api/v1/godowns", headers=h).status_code == 200
    assert client.patch(f"/api/v1/users/{new['id']}", headers=H["admin"], json={"is_active": False}).status_code == 200
    assert client.get("/api/v1/godowns", headers=h).status_code == 401  # same access token, now rejected
    assert client.post("/api/v1/auth/login", json={"email": "temp@vlts.demo", "password": "TempPassword#1"}).status_code == 401


def test_change_password(client, H):
    client.post("/api/v1/users", headers=H["admin"], json={
        "name": "Pw User", "email": "pw@vlts.demo", "password": "OldPassword#12", "role_id": 2})
    h = auth(client, "pw@vlts.demo", "OldPassword#12")
    assert client.post("/api/v1/auth/change-password", headers=h,
                       json={"current_password": "bad", "new_password": "NewPassword#12"}).status_code == 400
    assert client.post("/api/v1/auth/change-password", headers=h,
                       json={"current_password": "OldPassword#12", "new_password": "NewPassword#12"}).status_code == 200
    assert client.post("/api/v1/auth/login", json={"email": "pw@vlts.demo", "password": "OldPassword#12"}).status_code == 401
    assert client.post("/api/v1/auth/login", json={"email": "pw@vlts.demo", "password": "NewPassword#12"}).status_code == 200
