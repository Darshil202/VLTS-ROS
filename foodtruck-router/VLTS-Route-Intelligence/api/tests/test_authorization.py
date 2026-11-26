"""Role matrix + row-level scoping."""


def ids(resp):
    assert resp.status_code == 200, resp.text
    return {i["id"] for i in resp.json()["items"]}


def test_only_admin_manages_users_and_reads_audit_log(client, H):
    for who in ("planner", "monitor", "manager_ahd", "fci_vad", "tr1"):
        assert client.get("/api/v1/users", headers=H[who]).status_code == 403
        assert client.get("/api/v1/audit-logs", headers=H[who]).status_code == 403
        assert client.post("/api/v1/users", headers=H[who], json={}).status_code == 403
    assert client.get("/api/v1/users", headers=H["admin"]).status_code == 200
    assert client.get("/api/v1/audit-logs", headers=H["admin"]).status_code == 200


def test_godown_scope(client, H):
    all_ids = ids(client.get("/api/v1/godowns", headers=H["planner"]))
    assert len(all_ids) >= 4
    mine = client.get("/api/v1/godowns", headers=H["manager_ahd"]).json()["items"]
    assert [g["code"] for g in mine] == ["ahd"]
    vad = client.get("/api/v1/godowns", headers=H["fci_vad"]).json()["items"]
    assert [g["code"] for g in vad] == ["vad"]
    other = next(i for i in all_ids if i != mine[0]["id"])
    assert client.get(f"/api/v1/godowns/{other}", headers=H["manager_ahd"]).status_code == 404  # looks like "missing"


def test_godown_writes_are_admin_only(client, H):
    body = {"code": "tst", "name": "Test Godown", "type": "FCI", "latitude": 22.0, "longitude": 72.0}
    for who in ("planner", "monitor", "manager_ahd", "fci_vad", "tr1"):
        assert client.post("/api/v1/godowns", headers=H[who], json=body).status_code == 403
    r = client.post("/api/v1/godowns", headers=H["admin"], json=body)
    assert r.status_code == 201
    assert client.delete(f"/api/v1/godowns/{r.json()['id']}", headers=H["admin"]).status_code == 204


def test_trip_scope_per_role(client, H):
    all_trips = client.get("/api/v1/trips", headers=H["admin"]).json()["items"]
    assert len(all_trips) >= 3
    assert ids(client.get("/api/v1/trips", headers=H["planner"])) == {t["id"] for t in all_trips}

    ahd = client.get("/api/v1/godowns", headers=H["manager_ahd"]).json()["items"][0]["id"]
    expect = {t["id"] for t in all_trips if ahd in (t["origin_godown_id"], t["destination_godown_id"])}
    got = ids(client.get("/api/v1/trips", headers=H["manager_ahd"]))
    assert got == expect and 0 < len(got) < len(all_trips)

    veh1 = {v["id"] for v in client.get("/api/v1/vehicles", headers=H["tr1"]).json()["items"]}
    t1 = ids(client.get("/api/v1/trips", headers=H["tr1"]))
    t2 = ids(client.get("/api/v1/trips", headers=H["tr2"]))
    assert t1 and t2 and not (t1 & t2)
    assert t1 == {t["id"] for t in all_trips if t["vehicle_id"] in veh1}


def test_transporter_cannot_see_other_transporters_data(client, H):
    t2_trip = next(iter(ids(client.get("/api/v1/trips", headers=H["tr2"]))))
    assert client.get(f"/api/v1/trips/{t2_trip}", headers=H["tr1"]).status_code == 404
    assert client.get(f"/api/v1/trips/{t2_trip}/track", headers=H["tr1"]).status_code == 404
    assert client.get(f"/api/v1/gps-points?trip_id={t2_trip}", headers=H["tr1"]).json()["total"] == 0
    assert len(client.get("/api/v1/transporters", headers=H["tr1"]).json()["items"]) == 1
    assert client.get("/api/v1/routes", headers=H["tr1"]).status_code == 403


def test_trips_are_read_only_for_everyone_but_admin(client, H):
    trip = client.get("/api/v1/trips", headers=H["admin"]).json()["items"][0]
    for who in ("planner", "monitor", "manager_ahd", "fci_vad", "tr1"):
        assert client.patch(f"/api/v1/trips/{trip['id']}", headers=H[who], json={"status": "cancelled"}).status_code in (403, 404)
        assert client.delete(f"/api/v1/trips/{trip['id']}", headers=H[who]).status_code in (403, 404)


def test_monitoring_officer_and_planner_areas(client, H):
    assert client.get("/api/v1/trip-analysis", headers=H["monitor"]).status_code == 200
    assert client.get("/api/v1/route-stats", headers=H["monitor"]).status_code == 403
    assert client.get("/api/v1/model-runs", headers=H["monitor"]).status_code == 403
    assert client.get("/api/v1/model-runs", headers=H["planner"]).status_code == 200
    assert client.post("/api/v1/model-runs", headers=H["planner"], json={"version": "v9"}).status_code == 403
    assert client.get("/api/v1/trip-analysis", headers=H["fci_vad"]).status_code == 403


def test_deviation_tagging_is_the_only_edit_officials_get(client, H):
    a = client.get("/api/v1/trip-analysis", headers=H["monitor"]).json()["items"][0]
    assert client.patch(f"/api/v1/trip-analysis/{a['id']}", headers=H["monitor"], json={"efficiency": 1}).status_code == 403
    r = client.patch(f"/api/v1/trip-analysis/{a['id']}/deviation-reason", headers=H["monitor"],
                     json={"deviation_reason": "Road closed near toll"})
    assert r.status_code == 200 and r.json()["deviation_reason"] == "Road closed near toll"
    assert client.patch(f"/api/v1/trip-analysis/{a['id']}/deviation-reason", headers=H["tr1"],
                        json={"deviation_reason": "x"}).status_code == 403


def test_recommendation_requested_by_cannot_be_forged(client, H):
    pair = client.get("/api/v1/od-pairs", headers=H["planner"]).json()["items"][0]
    me = client.get("/api/v1/auth/me", headers=H["planner"]).json()["user"]
    r = client.post("/api/v1/recommendations", headers=H["planner"],
                    json={"od_pair_id": pair["id"], "requested_by": 1, "vehicle_type": "10-wheeler"})
    assert r.status_code == 201 and r.json()["requested_by"] == me["id"]


def test_user_scope_rules_are_enforced(client, H):
    bad = {"name": "X", "email": "x1@vlts.demo", "password": "LongPassword#1"}
    # godown manager role is id 4; needs a godown
    assert client.post("/api/v1/users", headers=H["admin"], json={**bad, "role_id": 4}).status_code == 422
    # a planner must not carry a scope
    assert client.post("/api/v1/users", headers=H["admin"], json={**bad, "role_id": 2, "godown_id": 1}).status_code == 422


def test_admin_cannot_lock_everyone_out(client, H):
    me = client.get("/api/v1/auth/me", headers=H["admin"]).json()["user"]
    assert client.delete(f"/api/v1/users/{me['id']}", headers=H["admin"]).status_code == 409
    assert client.patch(f"/api/v1/users/{me['id']}", headers=H["admin"], json={"is_active": False}).status_code == 409


def test_audit_log_records_actions(client, H):
    client.post("/api/v1/model-runs", headers=H["admin"], json={"version": "audit-test"})
    log = client.get("/api/v1/audit-logs?action=trigger_retraining", headers=H["admin"]).json()
    assert log["total"] >= 1 and log["items"][0]["entity"] == "model_runs"
    assert client.get("/api/v1/audit-logs?action=login", headers=H["admin"]).json()["total"] >= 1
