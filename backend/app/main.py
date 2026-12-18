from fastapi.middleware.cors import CORSMiddleware
from __future__ import annotations

import json
import os
import uuid
from contextlib import asynccontextmanager
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .database import (
    get_connection,
    init_db,
    queue_offline_change,
    reset_villages_to_preset,
    utc_now_iso,
)
from .ml_model import flood_predictor
from .nodes import _compute_rescue_priority, _safe_json_loads, run_collaborative_cycle
from .routing import evaluate_road_network, find_safe_route
from .schemas import (
    AffectedLocationCreateRequest,
    AffectedLocationUpdateRequest,
    FloodPredictionRequest,
    FloodPredictionResponse,
    NodeFailureRequest,
    NodeRecoverRequest,
    RouteRequest,
    SimulationUpdateRequest,
    SyncResponse,
    TrustAnomalyRequest,
    VillageCreateRequest,
    VillageEditRequest,
)

load_dotenv()


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    run_collaborative_cycle("startup_seed")
    yield


app = FastAPI(
    title="DisasterMesh AI API",
    description="Collaborative Offline-First Disaster Management Network API",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://disastermeshai.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
allowed_origins = [o.strip() for o in raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins if allowed_origins else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _fetch_all_state() -> dict[str, Any]:
    with get_connection() as conn:
        villages = [dict(r) for r in conn.execute("SELECT * FROM villages ORDER BY id").fetchall()]
        affected_locations = [
            dict(r)
            for r in conn.execute(
                """
                SELECT a.*, v.name AS village_name
                FROM affected_locations a
                LEFT JOIN villages v ON v.id = a.village_id
                ORDER BY a.created_at DESC
                """
            ).fetchall()
        ]
        shelters = [dict(r) for r in conn.execute("SELECT * FROM shelters ORDER BY id").fetchall()]
        nodes_raw = [dict(r) for r in conn.execute("SELECT * FROM virtual_nodes ORDER BY id").fetchall()]
        sim_row = dict(conn.execute("SELECT * FROM simulation_state WHERE id = 1").fetchone())
        messages = [
            dict(r)
            for r in conn.execute("SELECT * FROM node_messages ORDER BY id DESC LIMIT 35").fetchall()
        ]
        alerts = [
            dict(r)
            for r in conn.execute("SELECT * FROM alerts ORDER BY id DESC LIMIT 30").fetchall()
        ]
        pending_sync_rows = [
            dict(r)
            for r in conn.execute("SELECT * FROM sync_queue WHERE synced_at IS NULL ORDER BY id DESC").fetchall()
        ]

    nodes = []
    for n in nodes_raw:
        nodes.append(
            {
                "id": n["id"],
                "name": n["name"],
                "role": n["role"],
                "status": n["status"],
                "trust_score": n["trust_score"],
                "processing_logic": n["processing_logic"],
                "last_input": _safe_json_loads(n["last_input_json"], {}),
                "last_output": _safe_json_loads(n["last_output_json"], {}),
                "communication_history": _safe_json_loads(n["communication_history_json"], []),
                "failure_count": n["failure_count"],
                "updated_at": n["updated_at"],
            }
        )

    for m in messages:
        m["payload"] = _safe_json_loads(m.pop("payload_json", "{}"), {})
        m["accepted"] = bool(m["accepted"])

    for a in alerts:
        a["trust_verified"] = bool(a["trust_verified"])
        a["acknowledged"] = bool(a["acknowledged"])

    for s in pending_sync_rows:
        s["payload"] = _safe_json_loads(s.pop("payload_json", "{}"), {})

    sim_state = {
        "internet_connected": bool(sim_row["internet_connected"]),
        "scenario_name": sim_row["scenario_name"],
        "network_health_pct": sim_row["network_health_pct"],
        "previous_network_health_pct": sim_row["previous_network_health_pct"],
        "anomaly_node_id": sim_row["anomaly_node_id"],
        "anomaly_details": _safe_json_loads(sim_row["anomaly_details_json"], {}),
        "last_sync_at": sim_row["last_sync_at"],
        "pending_sync_count": len(pending_sync_rows),
        "updated_at": sim_row["updated_at"],
    }

    return {
        "villages": villages,
        "affected_locations": affected_locations,
        "shelters": shelters,
        "nodes": nodes,
        "simulation": sim_state,
        "messages": messages,
        "alerts": alerts,
        "pending_sync_items": pending_sync_rows,
    }


@app.get("/api/health")
def health_check() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "DisasterMesh AI Backend",
        "ml_model_ready": flood_predictor.is_trained,
        "ml_accuracy_pct": flood_predictor.accuracy,
    }


@app.get("/api/dashboard")
def get_dashboard() -> dict[str, Any]:
    state = _fetch_all_state()
    villages = state["villages"]
    affected_locations = state["affected_locations"]
    shelters = state["shelters"]
    nodes = state["nodes"]
    alerts = state["alerts"]

    active_nodes = sum(1 for n in nodes if n["status"] == "active")
    failed_nodes = sum(1 for n in nodes if n["status"] != "active")
    people_affected = sum(int(v["affected_people"]) for v in villages)
    available_shelters = sum(int(v["shelters_available"]) for v in villages)
    total_shelter_capacity = sum(int(v["shelter_capacity"]) for v in villages)
    active_alerts = sum(1 for a in alerts if not a["acknowledged"])

    risk_rank = {"Low": 1, "Moderate": 2, "High": 3, "Critical": 4}
    highest_risk = max(villages, key=lambda v: risk_rank.get(v["risk_level"], 0))["risk_level"] if villages else "Low"

    villages_by_id = {v["id"]: v for v in villages}
    loc_counts: dict[str, int] = {}
    for loc in affected_locations:
        loc_counts[loc["village_id"]] = loc_counts.get(loc["village_id"], 0) + 1

    rescue_priorities = sorted(
        [
            _compute_rescue_priority(v, shelters=shelters, location_count=loc_counts.get(v["id"], 0))
            for v in villages
        ],
        key=lambda x: x["priority_score"],
        reverse=True,
    )

    default_origin = villages[0]["id"] if villages else "village_a"
    default_dest = rescue_priorities[0]["recommended_shelter_id"] if rescue_priorities else (shelters[0]["id"] if shelters else "shelter_hub_1")
    default_route = find_safe_route(
        villages_by_id,
        origin_id=default_origin,
        destination_id=default_dest,
        algorithm="astar",
        affected_locations=affected_locations,
        shelters=shelters,
    )

    return {
        "kpis": {
            "total_villages_monitored": len(villages),
            "total_affected_locations": len(affected_locations),
            "current_disaster_risk": highest_risk,
            "active_virtual_nodes": active_nodes,
            "failed_nodes": failed_nodes,
            "people_affected": people_affected,
            "available_shelters": available_shelters,
            "total_shelter_capacity": total_shelter_capacity,
            "active_rescue_alerts": active_alerts,
            "internet_connected": state["simulation"]["internet_connected"],
            "pending_sync_count": state["simulation"]["pending_sync_count"],
            "network_health_pct": state["simulation"]["network_health_pct"],
        },
        "villages": villages,
        "affected_locations": affected_locations,
        "shelters": shelters,
        "nodes": nodes,
        "alerts": alerts,
        "messages": state["messages"],
        "rescue_priorities": rescue_priorities,
        "sample_safe_route": default_route,
        "simulation": state["simulation"],
        "ml_model_info": {
            "algorithm": "RandomForestClassifier (Scikit-learn)",
            "training_samples": flood_predictor.sample_count,
            "validation_accuracy_pct": flood_predictor.accuracy,
            "feature_importances_pct": flood_predictor.feature_importances,
            "data_label": "Synthetic Andhra Pradesh Monsoon Training Dataset (1,500 samples)",
        },
    }


# ---------------------------------------------------------------------------
# Village Management CRUD APIs
# ---------------------------------------------------------------------------

@app.get("/api/villages")
def list_villages() -> dict[str, Any]:
    state = _fetch_all_state()
    loc_counts: dict[str, int] = {}
    for loc in state["affected_locations"]:
        loc_counts[loc["village_id"]] = loc_counts.get(loc["village_id"], 0) + 1
    villages = [{**v, "affected_locations_count": loc_counts.get(v["id"], 0)} for v in state["villages"]]
    return {"villages": villages, "count": len(villages)}


@app.post("/api/villages", status_code=201)
def create_village(req: VillageCreateRequest) -> dict[str, Any]:
    now = utc_now_iso()
    village_id = f"village_{uuid.uuid4().hex[:8]}"
    vulnerable = req.vulnerable_population if req.vulnerable_population is not None else max(1, int(round(req.population * 0.16)))
    vulnerable = min(vulnerable, req.population)

    with get_connection() as conn:
        sim = dict(conn.execute("SELECT internet_connected FROM simulation_state WHERE id = 1").fetchone())
        internet_connected = bool(sim["internet_connected"])
        sync_status = "synced" if internet_connected else "pending_sync"

        conn.execute(
            """
            INSERT INTO villages (
                id, name, district, state, population, vulnerable_population,
                shelters_available, shelter_capacity, lat, lng,
                rainfall_mm, water_level_m, river_rise_rate_mh,
                soil_moisture_pct, historical_flood_index,
                risk_level, risk_score, confidence, affected_people, sync_status, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Low', 0.0, 0.0, 0, ?, ?)
            """,
            (
                village_id,
                req.name.strip(),
                req.district.strip(),
                req.state.strip(),
                req.population,
                vulnerable,
                req.shelters_available,
                req.shelter_capacity,
                req.lat,
                req.lng,
                req.rainfall_mm,
                req.water_level_m,
                req.river_rise_rate_mh,
                req.soil_moisture_pct,
                req.historical_flood_index,
                sync_status,
                now,
            ),
        )

        # Register a local relief shelter marker if village reports available shelters
        if req.shelters_available > 0:
            shelter_id = f"shelter_{village_id}"
            conn.execute(
                """
                INSERT INTO shelters (id, name, village_id, lat, lng, elevation_m, capacity, status, updated_at)
                VALUES (?, ?, ?, ?, ?, 45.0, ?, 'available', ?)
                """,
                (
                    shelter_id,
                    f"{req.name.strip()} Relief Shelter",
                    village_id,
                    round(req.lat + 0.008, 6),
                    round(req.lng + 0.008, 6),
                    req.shelter_capacity,
                    now,
                ),
            )

        if not internet_connected:
            queue_offline_change(
                conn,
                "CREATE_VILLAGE",
                village_id,
                {"village_id": village_id, "name": req.name.strip(), "district": req.district.strip(), "state": req.state.strip()},
                dedup_key=f"village:{village_id}",
                now=now,
            )

    run_collaborative_cycle("village_created")
    with get_connection() as conn:
        created = dict(conn.execute("SELECT * FROM villages WHERE id = ?", (village_id,)).fetchone())
    return {"message": f"Added village '{created['name']}' and updated AI mesh.", "village": created}


@app.put("/api/villages/{village_id}")
def update_village(village_id: str, req: VillageEditRequest) -> dict[str, Any]:
    now = utc_now_iso()
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM villages WHERE id = ?", (village_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"Village '{village_id}' not found.")
        existing = dict(row)

        sim = dict(conn.execute("SELECT internet_connected FROM simulation_state WHERE id = 1").fetchone())
        internet_connected = bool(sim["internet_connected"])
        sync_status = existing["sync_status"] if not internet_connected else "synced"
        if not internet_connected:
            sync_status = "pending_sync"

        new_pop = req.population if req.population is not None else existing["population"]
        new_vuln = req.vulnerable_population if req.vulnerable_population is not None else existing["vulnerable_population"]
        new_vuln = min(new_vuln, new_pop)

        updated_vals = {
            "name": req.name.strip() if req.name is not None else existing["name"],
            "district": req.district.strip() if req.district is not None else existing["district"],
            "state": req.state.strip() if req.state is not None else existing["state"],
            "lat": req.lat if req.lat is not None else existing["lat"],
            "lng": req.lng if req.lng is not None else existing["lng"],
            "population": new_pop,
            "vulnerable_population": new_vuln,
            "rainfall_mm": req.rainfall_mm if req.rainfall_mm is not None else existing["rainfall_mm"],
            "water_level_m": req.water_level_m if req.water_level_m is not None else existing["water_level_m"],
            "shelters_available": req.shelters_available if req.shelters_available is not None else existing["shelters_available"],
            "shelter_capacity": req.shelter_capacity if req.shelter_capacity is not None else existing["shelter_capacity"],
            "river_rise_rate_mh": req.river_rise_rate_mh if req.river_rise_rate_mh is not None else existing["river_rise_rate_mh"],
            "soil_moisture_pct": req.soil_moisture_pct if req.soil_moisture_pct is not None else existing["soil_moisture_pct"],
            "historical_flood_index": req.historical_flood_index if req.historical_flood_index is not None else existing["historical_flood_index"],
        }

        conn.execute(
            """
            UPDATE villages
            SET name = ?, district = ?, state = ?, lat = ?, lng = ?,
                population = ?, vulnerable_population = ?, rainfall_mm = ?, water_level_m = ?,
                shelters_available = ?, shelter_capacity = ?, river_rise_rate_mh = ?,
                soil_moisture_pct = ?, historical_flood_index = ?, sync_status = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                updated_vals["name"],
                updated_vals["district"],
                updated_vals["state"],
                updated_vals["lat"],
                updated_vals["lng"],
                updated_vals["population"],
                updated_vals["vulnerable_population"],
                updated_vals["rainfall_mm"],
                updated_vals["water_level_m"],
                updated_vals["shelters_available"],
                updated_vals["shelter_capacity"],
                updated_vals["river_rise_rate_mh"],
                updated_vals["soil_moisture_pct"],
                updated_vals["historical_flood_index"],
                sync_status,
                now,
                village_id,
            ),
        )

        # Keep village-linked shelter up to date if present
        local_shelter_id = f"shelter_{village_id}"
        if updated_vals["shelters_available"] > 0:
            s_row = conn.execute("SELECT id FROM shelters WHERE id = ?", (local_shelter_id,)).fetchone()
            if s_row:
                conn.execute(
                    "UPDATE shelters SET name = ?, capacity = ?, updated_at = ? WHERE id = ?",
                    (f"{updated_vals['name']} Relief Shelter", updated_vals["shelter_capacity"], now, local_shelter_id),
                )
        else:
            conn.execute("DELETE FROM shelters WHERE id = ?", (local_shelter_id,))

        if not internet_connected:
            queue_offline_change(
                conn,
                "UPDATE_VILLAGE",
                village_id,
                {"village_id": village_id, **updated_vals},
                dedup_key=f"village:{village_id}",
                now=now,
            )

    run_collaborative_cycle("village_updated")
    with get_connection() as conn:
        updated = dict(conn.execute("SELECT * FROM villages WHERE id = ?", (village_id,)).fetchone())
    return {"message": f"Updated village '{updated['name']}'.", "village": updated}


@app.delete("/api/villages/{village_id}")
def delete_village(village_id: str) -> dict[str, Any]:
    now = utc_now_iso()
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM villages WHERE id = ?", (village_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"Village '{village_id}' not found.")

        sim = dict(conn.execute("SELECT internet_connected FROM simulation_state WHERE id = 1").fetchone())
        internet_connected = bool(sim["internet_connected"])

        # Collect child affected locations so any pending queue items can also be cleaned/updated
        child_locs = [r["id"] for r in conn.execute("SELECT id FROM affected_locations WHERE village_id = ?", (village_id,)).fetchall()]
        conn.execute("DELETE FROM affected_locations WHERE village_id = ?", (village_id,))
        conn.execute("DELETE FROM shelters WHERE id = ?", (f"shelter_{village_id}",))
        conn.execute("DELETE FROM alerts WHERE village_id = ?", (village_id,))
        conn.execute("DELETE FROM villages WHERE id = ?", (village_id,))

        if not internet_connected:
            for lid in child_locs:
                conn.execute("DELETE FROM sync_queue WHERE dedup_key = ? AND synced_at IS NULL", (f"affected_location:{lid}",))
            queue_offline_change(
                conn,
                "DELETE_VILLAGE",
                village_id,
                {"village_id": village_id, "name": row["name"]},
                dedup_key=f"village:{village_id}",
                now=now,
            )

    run_collaborative_cycle("village_deleted")
    return {"success": True, "deleted_id": village_id, "message": f"Deleted village '{row['name']}'."}


# ---------------------------------------------------------------------------
# Affected Location Management CRUD APIs
# ---------------------------------------------------------------------------

@app.get("/api/affected-locations")
def list_affected_locations(village_id: str | None = Query(default=None)) -> dict[str, Any]:
    with get_connection() as conn:
        if village_id:
            rows = conn.execute(
                """
                SELECT a.*, v.name AS village_name
                FROM affected_locations a
                LEFT JOIN villages v ON v.id = a.village_id
                WHERE a.village_id = ?
                ORDER BY a.created_at DESC
                """,
                (village_id,),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT a.*, v.name AS village_name
                FROM affected_locations a
                LEFT JOIN villages v ON v.id = a.village_id
                ORDER BY a.created_at DESC
                """
            ).fetchall()
    locations = [dict(r) for r in rows]
    return {"affected_locations": locations, "count": len(locations)}


@app.post("/api/affected-locations", status_code=201)
def create_affected_location(req: AffectedLocationCreateRequest) -> dict[str, Any]:
    now = utc_now_iso()
    loc_id = f"loc_{uuid.uuid4().hex[:8]}"

    with get_connection() as conn:
        parent = conn.execute("SELECT id, name FROM villages WHERE id = ?", (req.village_id,)).fetchone()
        if not parent:
            raise HTTPException(status_code=404, detail=f"Parent village '{req.village_id}' not found.")

        sim = dict(conn.execute("SELECT internet_connected FROM simulation_state WHERE id = 1").fetchone())
        internet_connected = bool(sim["internet_connected"])
        sync_status = "synced" if internet_connected else "pending_sync"

        conn.execute(
            """
            INSERT INTO affected_locations (
                id, village_id, name, location_type, lat, lng,
                estimated_affected, vulnerable_population, flood_water_level_m,
                risk_level, description, sync_status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                loc_id,
                req.village_id,
                req.name.strip(),
                req.location_type.strip(),
                req.lat,
                req.lng,
                req.estimated_affected,
                req.vulnerable_population,
                req.flood_water_level_m,
                req.risk_level,
                req.description.strip(),
                sync_status,
                now,
                now,
            ),
        )

        if not internet_connected:
            queue_offline_change(
                conn,
                "CREATE_AFFECTED_LOCATION",
                req.village_id,
                {"location_id": loc_id, "name": req.name.strip(), "village_id": req.village_id},
                dedup_key=f"affected_location:{loc_id}",
                now=now,
            )

    run_collaborative_cycle("affected_location_created")
    with get_connection() as conn:
        created = dict(
            conn.execute(
                """
                SELECT a.*, v.name AS village_name
                FROM affected_locations a
                LEFT JOIN villages v ON v.id = a.village_id
                WHERE a.id = ?
                """,
                (loc_id,),
            ).fetchone()
        )
    return {"message": f"Added affected location '{created['name']}'.", "affected_location": created}


@app.put("/api/affected-locations/{location_id}")
def update_affected_location(location_id: str, req: AffectedLocationUpdateRequest) -> dict[str, Any]:
    now = utc_now_iso()
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM affected_locations WHERE id = ?", (location_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"Affected location '{location_id}' not found.")
        existing = dict(row)

        target_village_id = req.village_id if req.village_id is not None else existing["village_id"]
        parent = conn.execute("SELECT id FROM villages WHERE id = ?", (target_village_id,)).fetchone()
        if not parent:
            raise HTTPException(status_code=404, detail=f"Parent village '{target_village_id}' not found.")

        sim = dict(conn.execute("SELECT internet_connected FROM simulation_state WHERE id = 1").fetchone())
        internet_connected = bool(sim["internet_connected"])
        sync_status = "synced" if internet_connected else "pending_sync"

        updated_vals = {
            "village_id": target_village_id,
            "name": req.name.strip() if req.name is not None else existing["name"],
            "location_type": req.location_type.strip() if req.location_type is not None else existing["location_type"],
            "lat": req.lat if req.lat is not None else existing["lat"],
            "lng": req.lng if req.lng is not None else existing["lng"],
            "estimated_affected": req.estimated_affected if req.estimated_affected is not None else existing["estimated_affected"],
            "vulnerable_population": req.vulnerable_population if req.vulnerable_population is not None else existing["vulnerable_population"],
            "flood_water_level_m": req.flood_water_level_m if req.flood_water_level_m is not None else existing["flood_water_level_m"],
            "risk_level": req.risk_level if req.risk_level is not None else existing["risk_level"],
            "description": req.description.strip() if req.description is not None else existing["description"],
        }

        conn.execute(
            """
            UPDATE affected_locations
            SET village_id = ?, name = ?, location_type = ?, lat = ?, lng = ?,
                estimated_affected = ?, vulnerable_population = ?, flood_water_level_m = ?,
                risk_level = ?, description = ?, sync_status = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                updated_vals["village_id"],
                updated_vals["name"],
                updated_vals["location_type"],
                updated_vals["lat"],
                updated_vals["lng"],
                updated_vals["estimated_affected"],
                updated_vals["vulnerable_population"],
                updated_vals["flood_water_level_m"],
                updated_vals["risk_level"],
                updated_vals["description"],
                sync_status,
                now,
                location_id,
            ),
        )

        if not internet_connected:
            queue_offline_change(
                conn,
                "UPDATE_AFFECTED_LOCATION",
                updated_vals["village_id"],
                {"location_id": location_id, **updated_vals},
                dedup_key=f"affected_location:{location_id}",
                now=now,
            )

    run_collaborative_cycle("affected_location_updated")
    with get_connection() as conn:
        updated = dict(
            conn.execute(
                """
                SELECT a.*, v.name AS village_name
                FROM affected_locations a
                LEFT JOIN villages v ON v.id = a.village_id
                WHERE a.id = ?
                """,
                (location_id,),
            ).fetchone()
        )
    return {"message": f"Updated affected location '{updated['name']}'.", "affected_location": updated}


@app.delete("/api/affected-locations/{location_id}")
def delete_affected_location(location_id: str) -> dict[str, Any]:
    now = utc_now_iso()
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM affected_locations WHERE id = ?", (location_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"Affected location '{location_id}' not found.")

        sim = dict(conn.execute("SELECT internet_connected FROM simulation_state WHERE id = 1").fetchone())
        internet_connected = bool(sim["internet_connected"])

        conn.execute("DELETE FROM affected_locations WHERE id = ?", (location_id,))

        if not internet_connected:
            queue_offline_change(
                conn,
                "DELETE_AFFECTED_LOCATION",
                row["village_id"],
                {"location_id": location_id, "name": row["name"]},
                dedup_key=f"affected_location:{location_id}",
                now=now,
            )

    run_collaborative_cycle("affected_location_deleted")
    return {"success": True, "deleted_id": location_id, "message": f"Deleted affected location '{row['name']}'."}


@app.get("/api/map-data")
def get_map_data() -> dict[str, Any]:
    state = _fetch_all_state()
    villages_by_id = {v["id"]: v for v in state["villages"]}
    _, evaluated_edges, _ = evaluate_road_network(
        villages_by_id,
        affected_locations=state["affected_locations"],
        shelters=state["shelters"],
    )
    return {
        "villages": state["villages"],
        "affected_locations": state["affected_locations"],
        "shelters": state["shelters"],
        "roads": evaluated_edges,
        "internet_connected": state["simulation"]["internet_connected"],
    }


# ---------------------------------------------------------------------------
# Existing AI Prediction, Nodes, Routes, Rescue, Trust, Alerts, Simulation, Sync
# ---------------------------------------------------------------------------

@app.post("/api/predict-flood", response_model=FloodPredictionResponse)
def predict_flood(req: FloodPredictionRequest) -> FloodPredictionResponse:
    result = flood_predictor.predict(
        rainfall_mm=req.rainfall_mm,
        water_level_m=req.water_level_m,
        river_rise_rate_mh=req.river_rise_rate_mh,
        soil_moisture_pct=req.soil_moisture_pct,
        historical_flood_index=req.historical_flood_index,
    )
    return FloodPredictionResponse(village_id=req.village_id, **result)


@app.get("/api/nodes")
def get_nodes() -> dict[str, Any]:
    state = _fetch_all_state()
    return {
        "nodes": state["nodes"],
        "messages": state["messages"],
        "network_health_pct": state["simulation"]["network_health_pct"],
        "previous_network_health_pct": state["simulation"]["previous_network_health_pct"],
    }


@app.post("/api/nodes/simulate-failure")
def simulate_node_failure(req: NodeFailureRequest) -> dict[str, Any]:
    now = utc_now_iso()
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM virtual_nodes WHERE id = ?", (req.node_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"Node '{req.node_id}' not found.")
        if row["status"] == "failed":
            raise HTTPException(status_code=400, detail=f"Node '{row['name']}' is already in failed state.")

        conn.execute(
            """
            UPDATE virtual_nodes
            SET status = 'failed', failure_count = failure_count + 1, updated_at = ?
            WHERE id = ?
            """,
            (now, req.node_id),
        )
        conn.execute(
            """
            INSERT INTO node_messages (from_node, to_node, message_type, summary, payload_json, accepted, reason, timestamp)
            VALUES (?, 'all_nodes', 'NODE_FAILURE', ?, ?, 1, ?, ?)
            """,
            (
                req.node_id,
                f"{row['name']} failed ({req.reason}). Remaining mesh nodes activating self-healing failover.",
                json.dumps({"reason": req.reason}),
                req.reason,
                now,
            ),
        )

    cycle_res = run_collaborative_cycle("node_failure_failover")
    state = _fetch_all_state()
    return {
        "message": f"Simulated failure on {row['name']}. Self-healing routing engaged.",
        "cycle": cycle_res,
        "nodes": state["nodes"],
        "simulation": state["simulation"],
    }


@app.post("/api/nodes/recover")
def recover_node(req: NodeRecoverRequest) -> dict[str, Any]:
    now = utc_now_iso()
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM virtual_nodes WHERE id = ?", (req.node_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"Node '{req.node_id}' not found.")
        if row["status"] == "active":
            return {"message": f"{row['name']} is already active.", "nodes": _fetch_all_state()["nodes"]}

        conn.execute(
            "UPDATE virtual_nodes SET status = 'active', updated_at = ? WHERE id = ?",
            (now, req.node_id),
        )
        conn.execute(
            """
            INSERT INTO node_messages (from_node, to_node, message_type, summary, payload_json, accepted, reason, timestamp)
            VALUES (?, 'all_nodes', 'NODE_RECOVERED', ?, '{}', 1, 'Self-healing restoration complete', ?)
            """,
            (req.node_id, f"{row['name']} restarted and rejoined mesh consensus.", now),
        )

    cycle_res = run_collaborative_cycle("node_recovery")
    state = _fetch_all_state()
    return {
        "message": f"{row['name']} recovered and synchronized with the mesh.",
        "cycle": cycle_res,
        "nodes": state["nodes"],
        "simulation": state["simulation"],
    }


@app.get("/api/network/status")
def get_network_status() -> dict[str, Any]:
    state = _fetch_all_state()
    nodes = state["nodes"]
    active = [n["id"] for n in nodes if n["status"] == "active"]
    failed = [n["id"] for n in nodes if n["status"] != "active"]
    return {
        "internet_connected": state["simulation"]["internet_connected"],
        "mode": "Online (Cloud Sync Active)" if state["simulation"]["internet_connected"] else "Offline Mesh Mode (Local Processing + SQLite Queue)",
        "network_health_pct": state["simulation"]["network_health_pct"],
        "previous_network_health_pct": state["simulation"]["previous_network_health_pct"],
        "active_nodes": active,
        "failed_nodes": failed,
        "pending_sync_count": state["simulation"]["pending_sync_count"],
        "last_sync_at": state["simulation"]["last_sync_at"],
        "self_healing_active": len(failed) > 0 and len(active) >= 2,
    }


@app.get("/api/routes")
def get_safe_routes(
    origin_id: str = Query(default="village_a"),
    destination_id: str = Query(default="shelter_hub_1"),
    algorithm: str = Query(default="astar", pattern="^(astar|dijkstra)$"),
) -> dict[str, Any]:
    state = _fetch_all_state()
    villages_by_id = {v["id"]: v for v in state["villages"]}
    return find_safe_route(
        villages_by_id,
        origin_id=origin_id,
        destination_id=destination_id,
        algorithm=algorithm,
        affected_locations=state["affected_locations"],
        shelters=state["shelters"],
    )


@app.post("/api/routes")
def post_safe_routes(req: RouteRequest) -> dict[str, Any]:
    state = _fetch_all_state()
    villages_by_id = {v["id"]: v for v in state["villages"]}
    return find_safe_route(
        villages_by_id,
        origin_id=req.origin_id,
        destination_id=req.destination_id,
        algorithm=req.algorithm,
        affected_locations=state["affected_locations"],
        shelters=state["shelters"],
    )


@app.get("/api/rescue-priority")
def get_rescue_priority() -> dict[str, Any]:
    state = _fetch_all_state()
    loc_counts: dict[str, int] = {}
    for loc in state["affected_locations"]:
        loc_counts[loc["village_id"]] = loc_counts.get(loc["village_id"], 0) + 1
    priorities = sorted(
        [
            _compute_rescue_priority(v, shelters=state["shelters"], location_count=loc_counts.get(v["id"], 0))
            for v in state["villages"]
        ],
        key=lambda x: x["priority_score"],
        reverse=True,
    )
    return {"priorities": priorities, "total_affected": sum(p["affected_people"] for p in priorities)}


@app.get("/api/trust-scores")
def get_trust_scores() -> dict[str, Any]:
    state = _fetch_all_state()
    trust_node = next((n for n in state["nodes"] if n["id"] == "trust_node"), None)
    evaluations = trust_node["last_output"].get("evaluations", []) if trust_node else []
    return {
        "nodes": [
            {
                "id": n["id"],
                "name": n["name"],
                "status": n["status"],
                "trust_score": n["trust_score"],
                "failure_count": n["failure_count"],
            }
            for n in state["nodes"]
        ],
        "evaluations": evaluations,
        "anomaly_active": state["simulation"]["anomaly_node_id"],
    }


@app.post("/api/trust-scores/inject-conflict")
def inject_trust_conflict(req: TrustAnomalyRequest) -> dict[str, Any]:
    if req.node_id not in ("rainfall_node", "water_node"):
        raise HTTPException(
            status_code=400,
            detail="Conflict injection test is supported on 'rainfall_node' or 'water_node'.",
        )
    now = utc_now_iso()
    details = {
        "injected_rainfall_mm": req.injected_rainfall_mm if req.injected_rainfall_mm is not None else 290.0,
        "injected_water_level_m": req.injected_water_level_m if req.injected_water_level_m is not None else 10.6,
    }
    with get_connection() as conn:
        conn.execute(
            """
            UPDATE simulation_state
            SET anomaly_node_id = ?, anomaly_details_json = ?, updated_at = ?
            WHERE id = 1
            """,
            (req.node_id, json.dumps(details), now),
        )
    run_collaborative_cycle("trust_anomaly_test")
    return get_trust_scores()


@app.get("/api/alerts")
def get_alerts() -> dict[str, Any]:
    state = _fetch_all_state()
    return {
        "alerts": state["alerts"],
        "internet_connected": state["simulation"]["internet_connected"],
        "pending_sync_count": state["simulation"]["pending_sync_count"],
    }


@app.post("/api/alerts/{alert_id}/acknowledge")
def acknowledge_alert(alert_id: int) -> dict[str, Any]:
    with get_connection() as conn:
        row = conn.execute("SELECT id FROM alerts WHERE id = ?", (alert_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Alert not found.")
        conn.execute("UPDATE alerts SET acknowledged = 1 WHERE id = ?", (alert_id,))
    return {"success": True, "alert_id": alert_id}


@app.post("/api/simulation/update")
def update_simulation(req: SimulationUpdateRequest) -> dict[str, Any]:
    now = utc_now_iso()

    if req.preset:
        reset_villages_to_preset(req.preset)

    with get_connection() as conn:
        sim_row = dict(conn.execute("SELECT * FROM simulation_state WHERE id = 1").fetchone())
        internet_val = sim_row["internet_connected"]

        if req.internet_connected is not None:
            internet_val = 1 if req.internet_connected else 0
            conn.execute(
                "UPDATE simulation_state SET internet_connected = ?, updated_at = ? WHERE id = 1",
                (internet_val, now),
            )

        if req.clear_anomaly:
            conn.execute(
                "UPDATE simulation_state SET anomaly_node_id = NULL, anomaly_details_json = '{}', updated_at = ? WHERE id = 1",
                (now,),
            )
        elif req.anomaly_node_id:
            conn.execute(
                "UPDATE simulation_state SET anomaly_node_id = ?, updated_at = ? WHERE id = 1",
                (req.anomaly_node_id, now),
            )

        if req.villages:
            for item in req.villages:
                existing = conn.execute("SELECT * FROM villages WHERE id = ?", (item.village_id,)).fetchone()
                if not existing:
                    raise HTTPException(status_code=404, detail=f"Village '{item.village_id}' not found.")
                new_rain = item.rainfall_mm if item.rainfall_mm is not None else existing["rainfall_mm"]
                new_water = item.water_level_m if item.water_level_m is not None else existing["water_level_m"]
                new_soil = item.soil_moisture_pct if item.soil_moisture_pct is not None else existing["soil_moisture_pct"]
                new_shelters = (
                    item.shelters_available
                    if item.shelters_available is not None
                    else existing["shelters_available"]
                )
                sync_status = "synced" if bool(internet_val) else "pending_sync"
                conn.execute(
                    """
                    UPDATE villages
                    SET rainfall_mm = ?, water_level_m = ?, soil_moisture_pct = ?,
                        shelters_available = ?, sync_status = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (new_rain, new_water, new_soil, new_shelters, sync_status, now, item.village_id),
                )
                if not bool(internet_val):
                    queue_offline_change(
                        conn,
                        "VILLAGE_TELEMETRY_UPDATE",
                        item.village_id,
                        {"rainfall_mm": new_rain, "water_level_m": new_water},
                        dedup_key=f"telemetry:{item.village_id}",
                        now=now,
                    )

    run_collaborative_cycle("simulation_update")
    return get_dashboard()


@app.post("/api/sync", response_model=SyncResponse)
def sync_offline_data() -> SyncResponse:
    now = utc_now_iso()
    with get_connection() as conn:
        sim = dict(conn.execute("SELECT * FROM simulation_state WHERE id = 1").fetchone())
        internet_connected = bool(sim["internet_connected"])
        pending_count = conn.execute(
            "SELECT COUNT(*) FROM sync_queue WHERE synced_at IS NULL"
        ).fetchone()[0]

        if not internet_connected:
            return SyncResponse(
                success=False,
                synced_count=0,
                remaining_pending=pending_count,
                internet_connected=False,
                message="Cannot sync while Internet Disconnected mode is active. Data remains safely queued in local SQLite.",
                synced_at=sim["last_sync_at"],
            )

        conn.execute("UPDATE sync_queue SET synced_at = ? WHERE synced_at IS NULL", (now,))
        conn.execute("UPDATE alerts SET sync_status = 'synced' WHERE sync_status != 'synced'")
        conn.execute("UPDATE villages SET sync_status = 'synced' WHERE sync_status != 'synced'")
        conn.execute("UPDATE affected_locations SET sync_status = 'synced' WHERE sync_status != 'synced'")
        conn.execute(
            "UPDATE simulation_state SET last_sync_at = ?, updated_at = ? WHERE id = 1",
            (now, now),
        )

    return SyncResponse(
        success=True,
        synced_count=pending_count,
        remaining_pending=0,
        internet_connected=True,
        message=f"Synchronized {pending_count} locally queued record(s) without duplicates.",
        synced_at=now,
    )
