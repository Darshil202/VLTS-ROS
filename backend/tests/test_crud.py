from datetime import datetime, timezone


def test_pagination_sorting_filtering_search(client, H):
    r = client.get("/api/v1/godowns?page_size=2&sort=-code", headers=H["admin"]).json()
    assert r["page_size"] == 2 and len(r["items"]) == 2 and r["pages"] >= 2
    codes = [g["code"] for g in r["items"]]
    assert codes == sorted(codes, reverse=True)
    assert client.get("/api/v1/godowns?type=GSCSCL", headers=H["admin"]).json()["total"] >= 2
    assert client.get("/api/v1/godowns?q=rajkot", headers=H["admin"]).json()["total"] == 1
    assert client.get("/api/v1/godowns?sort=password_hash", headers=H["admin"]).status_code == 422
    assert client.get("/api/v1/godowns?page_size=9999", headers=H["admin"]).status_code == 422


def test_validation_errors(client, H):
    base = {"code": "bad", "name": "Bad", "type": "FCI", "latitude": 22, "longitude": 72}
    assert client.post("/api/v1/godowns", headers=H["admin"], json={**base, "type": "WRONG"}).status_code == 422
    assert client.post("/api/v1/godowns", headers=H["admin"], json={**base, "latitude": 123}).status_code == 422
    assert client.post("/api/v1/godowns", headers=H["admin"], json={**base, "opening_time": "25:99"}).status_code == 422
    assert client.post("/api/v1/godowns", headers=H["admin"], json={**base, "pincode": "12"}).status_code == 422


def test_duplicate_is_409_and_soft_delete_restore(client, H):
    body = {"code": "dup1", "name": "Dup", "type": "FCI", "latitude": 22, "longitude": 72,
            "geofence_geojson": {"type": "Polygon", "coordinates": [[[72, 22], [72.1, 22], [72.1, 22.1], [72, 22]]]}}
    g = client.post("/api/v1/godowns", headers=H["admin"], json=body)
    assert g.status_code == 201 and g.json()["geofence_geojson"]["type"] == "Polygon"   # JSON comes back as an object
    assert client.post("/api/v1/godowns", headers=H["admin"], json=body).status_code == 409
    gid = g.json()["id"]
    assert client.delete(f"/api/v1/godowns/{gid}", headers=H["admin"]).status_code == 204
    assert client.get(f"/api/v1/godowns/{gid}", headers=H["admin"]).status_code == 404
    assert client.get(f"/api/v1/godowns/{gid}?include_deleted=true", headers=H["admin"]).status_code == 200
    assert client.get(f"/api/v1/godowns/{gid}?include_deleted=true", headers=H["planner"]).status_code == 404
    assert client.post(f"/api/v1/godowns/{gid}/restore", headers=H["admin"]).json()["is_deleted"] is False


def test_patch_only_changes_sent_fields_and_rejects_null_on_required(client, H):
    g = client.post("/api/v1/godowns", headers=H["admin"],
                    json={"code": "pt1", "name": "Patch Me", "type": "FCI", "latitude": 22, "longitude": 72, "notes": "keep"}).json()
    r = client.patch(f"/api/v1/godowns/{g['id']}", headers=H["admin"], json={"name": "Patched"}).json()
    assert r["name"] == "Patched" and r["notes"] == "keep"
    assert client.patch(f"/api/v1/godowns/{g['id']}", headers=H["admin"], json={"name": None}).status_code == 422


def test_od_pair_rules(client, H):
    gs = {g["code"]: g["id"] for g in client.get("/api/v1/godowns?page_size=100", headers=H["admin"]).json()["items"]}
    same = client.post("/api/v1/od-pairs", headers=H["planner"],
                       json={"origin_godown_id": gs["ahd"], "destination_godown_id": gs["ahd"]})
    assert same.status_code == 422
    wrong_way = client.post("/api/v1/od-pairs", headers=H["planner"],
                            json={"origin_godown_id": gs["sur"], "destination_godown_id": gs["ahd"]})
    assert wrong_way.status_code == 422   # destination must be GSCSCL, origin FCI
    dup = client.post("/api/v1/od-pairs", headers=H["planner"],
                      json={"origin_godown_id": gs["ahd"], "destination_godown_id": gs["sur"]})
    assert dup.status_code == 409


def test_trip_creation_derives_od_pair_and_requires_data_source(client, H):
    gs = {g["code"]: g["id"] for g in client.get("/api/v1/godowns?page_size=100", headers=H["admin"]).json()["items"]}
    veh = client.get("/api/v1/vehicles", headers=H["admin"]).json()["items"][0]["id"]
    body = {"vehicle_id": veh, "origin_godown_id": gs["vad"], "destination_godown_id": gs["raj"],
            "start_time": "2026-11-20T08:00:00Z", "end_time": "2026-11-20T14:00:00Z", "commodity": "Rice"}
    assert client.post("/api/v1/trips", headers=H["admin"], json=body).status_code == 422  # no data_source
    r = client.post("/api/v1/trips", headers=H["admin"], json={**body, "data_source": "synthetic"})
    assert r.status_code == 201, r.text
    assert r.json()["od_pair_id"] and r.json()["commodity"] == "rice"
    assert r.json()["start_time"] == "2026-11-20T08:00:00Z"  # ISO 8601 UTC with Z
    bad_time = {**body, "data_source": "real", "end_time": "2026-11-19T00:00:00Z"}
    assert client.post("/api/v1/trips", headers=H["admin"], json=bad_time).status_code == 422
    no_pair = {**body, "data_source": "real", "origin_godown_id": gs["ahd"], "destination_godown_id": gs["ahd"]}
    assert client.post("/api/v1/trips", headers=H["admin"], json=no_pair).status_code == 422


def test_gps_ingest_and_track(client, H):
    trip = client.get("/api/v1/trips", headers=H["admin"]).json()["items"][1]
    pts = [{"timestamp": f"2026-11-20T08:0{i}:00Z", "lat": 22.3 + i / 100, "lon": 72.5, "speed": 40 + i,
            "is_outlier": i == 3} for i in range(5)]
    r = client.post("/api/v1/gps-points/bulk", headers=H["admin"], json={"trip_id": trip["id"], "points": pts})
    assert r.status_code == 201 and r.json()["inserted"] == 5
    track = client.get(f"/api/v1/trips/{trip['id']}/track", headers=H["admin"]).json()
    assert track["count"] == 4 and track["points"][0]["t"] < track["points"][-1]["t"]       # outlier hidden
    assert client.get(f"/api/v1/trips/{trip['id']}/track?include_outliers=true", headers=H["admin"]).json()["count"] == 5
    assert client.post("/api/v1/gps-points/bulk", headers=H["planner"], json={"trip_id": trip["id"], "points": pts}).status_code == 403
    first = client.get(f"/api/v1/gps-points?trip_id={trip['id']}", headers=H["admin"]).json()["items"][0]
    assert client.patch(f"/api/v1/gps-points/{first['id']}", headers=H["admin"], json={"lat": 1}).status_code == 405  # raw data is immutable
    assert client.post("/api/v1/gps-points", headers=H["admin"],
                       json={"trip_id": trip["id"], "timestamp": "2026-11-20T09:00:00Z", "lat": 95, "lon": 72}).status_code == 422


def test_time_range_filter(client, H):
    n_all = client.get("/api/v1/trips", headers=H["admin"]).json()["total"]
    future = client.get("/api/v1/trips?start_time_from=2099-01-01T00:00:00Z", headers=H["admin"]).json()["total"]
    assert future == 0 and n_all > 0


def test_roles_and_audit_log_have_no_create_or_delete(client, H):
    assert client.post("/api/v1/roles", headers=H["admin"], json={"name": "x"}).status_code == 405
    assert client.delete("/api/v1/roles/1", headers=H["admin"]).status_code == 405
    assert client.delete("/api/v1/audit-logs/1", headers=H["admin"]).status_code == 405
    assert client.patch("/api/v1/roles/1", headers=H["admin"], json={"description": "edited"}).status_code == 200


def test_health_and_enums(client, H):
    assert client.get("/api/health").json() == {"status": "ok"}
    assert "FCI" in client.get("/api/v1/meta/enums", headers=H["tr1"]).json()["godowns.type"]


def test_legacy_endpoints_still_work(client):
    g = client.get("/api/godowns").json()
    assert {"id", "name", "lat", "lon"} <= set(g[0])
