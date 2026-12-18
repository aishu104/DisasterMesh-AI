from fastapi.testclient import TestClient
from app.main import app


def test_health_and_dashboard():
    with TestClient(app) as client:
        r_health = client.get("/api/health")
        assert r_health.status_code == 200
        assert r_health.json()["ml_model_ready"] is True

        r_dash = client.get("/api/dashboard")
        assert r_dash.status_code == 200
        data = r_dash.json()
        assert data["kpis"]["total_villages_monitored"] >= 3
        assert len(data["nodes"]) == 5
        risks = {v["id"]: v["risk_level"] for v in data["villages"]}
        assert risks["village_a"] in ("High", "Critical")
        assert risks["village_b"] == "Moderate"
        assert risks["village_c"] == "Low"


def test_predict_and_routes_and_self_healing_and_offline_sync():
    with TestClient(app) as client:
        # 1. ML Prediction
        r_pred = client.post(
            "/api/predict-flood",
            json={"rainfall_mm": 220, "water_level_m": 8.8, "river_rise_rate_mh": 0.8, "soil_moisture_pct": 92},
        )
        assert r_pred.status_code == 200
        assert r_pred.json()["risk_level"] in ("High", "Critical")

        # 2. Safe Route Finder (A* and Dijkstra)
        r_route = client.get("/api/routes?origin_id=village_a&destination_id=shelter_hub_1&algorithm=astar")
        assert r_route.status_code == 200
        assert len(r_route.json()["path_node_ids"]) >= 2

        # 3. Node failure & recovery
        r_fail = client.post("/api/nodes/simulate-failure", json={"node_id": "rainfall_node", "reason": "Pytest failure"})
        assert r_fail.status_code == 200
        r_net = client.get("/api/network/status")
        assert "rainfall_node" in r_net.json()["failed_nodes"]

        r_rec = client.post("/api/nodes/recover", json={"node_id": "rainfall_node"})
        assert r_rec.status_code == 200
        r_net2 = client.get("/api/network/status")
        assert "rainfall_node" in r_net2.json()["active_nodes"]

        # 4. Offline mode + local queue + sync
        client.post("/api/simulation/update", json={"internet_connected": False})
        client.post(
            "/api/simulation/update",
            json={"villages": [{"village_id": "village_b", "rainfall_mm": 150, "water_level_m": 6.8}]},
        )
        r_sync_blocked = client.post("/api/sync")
        assert r_sync_blocked.status_code == 200
        assert r_sync_blocked.json()["success"] is False

        client.post("/api/simulation/update", json={"internet_connected": True})
        r_sync_ok = client.post("/api/sync")
        assert r_sync_ok.status_code == 200
        assert r_sync_ok.json()["success"] is True

        # Reset back to default Andhra scenario
        client.post("/api/simulation/update", json={"preset": "andhra_default", "internet_connected": True})


def test_village_and_affected_location_management_and_offline_sync():
    with TestClient(app) as client:
        # Clean start check
        v_list_before = client.get("/api/villages").json()["villages"]
        base_count = len(v_list_before)

        # 1. Add a new village (high rainfall & water level -> AI nodes should classify High/Critical)
        r_create_v = client.post(
            "/api/villages",
            json={
                "name": "Kakinada Coastal Ward (Sample)",
                "district": "Kakinada",
                "state": "Andhra Pradesh",
                "lat": 16.989,
                "lng": 82.247,
                "population": 5500,
                "rainfall_mm": 230.0,
                "water_level_m": 8.9,
                "shelters_available": 2,
                "shelter_capacity": 1200,
            },
        )
        assert r_create_v.status_code == 201
        new_village = r_create_v.json()["village"]
        vid = new_village["id"]
        assert new_village["risk_level"] in ("High", "Critical")

        # Verify dashboard & rescue priorities updated dynamically
        dash = client.get("/api/dashboard").json()
        assert dash["kpis"]["total_villages_monitored"] == base_count + 1
        assert any(p["village_id"] == vid for p in dash["rescue_priorities"])

        # 2. Add multiple affected locations inside the new village
        r_loc1 = client.post(
            "/api/affected-locations",
            json={
                "village_id": vid,
                "name": "Kakinada Harbour Road (Sample)",
                "location_type": "Road",
                "lat": 16.981,
                "lng": 82.255,
                "estimated_affected": 1400,
                "vulnerable_population": 350,
                "flood_water_level_m": 7.9,
                "risk_level": "Critical",
                "description": "Coastal surge blocking harbour access road (sample).",
            },
        )
        assert r_loc1.status_code == 201
        loc1_id = r_loc1.json()["affected_location"]["id"]

        r_loc2 = client.post(
            "/api/affected-locations",
            json={
                "village_id": vid,
                "name": "Kakinada District Hospital (Sample)",
                "location_type": "Hospital",
                "lat": 16.994,
                "lng": 82.241,
                "estimated_affected": 600,
                "vulnerable_population": 290,
                "flood_water_level_m": 5.4,
                "risk_level": "High",
                "description": "Ground-floor ward sandbagged (sample).",
            },
        )
        assert r_loc2.status_code == 201
        loc2_id = r_loc2.json()["affected_location"]["id"]

        # 3. Verify map-data & safe route from affected location to shelter
        map_data = client.get("/api/map-data").json()
        assert any(v["id"] == vid for v in map_data["villages"])
        assert any(l["id"] == loc1_id for l in map_data["affected_locations"])
        assert any(s["id"] == f"shelter_{vid}" for s in map_data["shelters"])

        r_loc_route = client.get(f"/api/routes?origin_id={loc1_id}&destination_id=shelter_{vid}&algorithm=astar")
        assert r_loc_route.status_code == 200
        assert len(r_loc_route.json()["path_node_ids"]) >= 2

        # 4. Edit village and affected location
        r_edit_v = client.put(f"/api/villages/{vid}", json={"rainfall_mm": 145.0, "water_level_m": 6.2})
        assert r_edit_v.status_code == 200
        r_edit_l = client.put(f"/api/affected-locations/{loc2_id}", json={"risk_level": "Moderate", "estimated_affected": 420})
        assert r_edit_l.status_code == 200
        assert r_edit_l.json()["affected_location"]["risk_level"] == "Moderate"

        # 5. Offline add + edit (verify deduplicated sync queue) + reconnect & sync
        client.post("/api/simulation/update", json={"internet_connected": False})
        r_off_v = client.post(
            "/api/villages",
            json={
                "name": "Offline Edge Hamlet (Sample)",
                "district": "Eluru",
                "state": "Andhra Pradesh",
                "lat": 16.71,
                "lng": 81.10,
                "population": 1200,
                "rainfall_mm": 160.0,
                "water_level_m": 6.8,
                "shelters_available": 1,
                "shelter_capacity": 500,
            },
        )
        assert r_off_v.status_code == 201
        off_vid = r_off_v.json()["village"]["id"]
        assert r_off_v.json()["village"]["sync_status"] == "pending_sync"

        # Edit same offline village twice -> dedup_key should avoid duplicate sync rows
        client.put(f"/api/villages/{off_vid}", json={"rainfall_mm": 170.0})
        client.put(f"/api/villages/{off_vid}", json={"rainfall_mm": 175.0})
        dash_off = client.get("/api/dashboard").json()
        pending_before = dash_off["kpis"]["pending_sync_count"]
        assert pending_before == 1

        # Reconnect & sync
        client.post("/api/simulation/update", json={"internet_connected": True})
        r_sync = client.post("/api/sync").json()
        assert r_sync["success"] is True
        assert r_sync["synced_count"] == 1
        assert r_sync["remaining_pending"] == 0

        # 6. Delete affected location and test villages (clean up)
        assert client.delete(f"/api/affected-locations/{loc1_id}").status_code == 200
        assert client.delete(f"/api/villages/{vid}").status_code == 200
        assert client.delete(f"/api/villages/{off_vid}").status_code == 200

        # Verify cascading delete removed loc2 as well
        remaining_locs = client.get(f"/api/affected-locations?village_id={vid}").json()["affected_locations"]
        assert len(remaining_locs) == 0
