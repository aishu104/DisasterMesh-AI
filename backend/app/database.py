from __future__ import annotations

import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = BASE_DIR / "disastermesh.db"


def get_db_path() -> str:
    return os.getenv("DATABASE_PATH", str(DEFAULT_DB_PATH))


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(get_db_path(), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


DEFAULT_VILLAGES: list[dict[str, Any]] = [
    {
        "id": "village_a",
        "name": "Village A - Polavaram West",
        "district": "East Godavari",
        "state": "Andhra Pradesh",
        "population": 4200,
        "vulnerable_population": 890,
        "shelters_available": 2,
        "shelter_capacity": 1100,
        "lat": 17.248,
        "lng": 81.642,
        "rainfall_mm": 198.0,
        "water_level_m": 8.2,
        "river_rise_rate_mh": 0.65,
        "soil_moisture_pct": 91.0,
        "historical_flood_index": 0.85,
    },
    {
        "id": "village_b",
        "name": "Village B - Amaravati East",
        "district": "Guntur",
        "state": "Andhra Pradesh",
        "population": 3650,
        "vulnerable_population": 540,
        "shelters_available": 3,
        "shelter_capacity": 1450,
        "lat": 16.515,
        "lng": 80.518,
        "rainfall_mm": 112.0,
        "water_level_m": 5.9,
        "river_rise_rate_mh": 0.28,
        "soil_moisture_pct": 74.0,
        "historical_flood_index": 0.55,
    },
    {
        "id": "village_c",
        "name": "Village C - Nandyal South",
        "district": "Nandyal",
        "state": "Andhra Pradesh",
        "population": 2900,
        "vulnerable_population": 310,
        "shelters_available": 4,
        "shelter_capacity": 1600,
        "lat": 15.478,
        "lng": 78.483,
        "rainfall_mm": 34.0,
        "water_level_m": 2.7,
        "river_rise_rate_mh": 0.04,
        "soil_moisture_pct": 46.0,
        "historical_flood_index": 0.20,
    },
]

DEFAULT_SHELTERS: list[dict[str, Any]] = [
    {
        "id": "shelter_hub_1",
        "name": "Rajahmundry Upland Relief Camp",
        "village_id": "village_a",
        "lat": 17.020,
        "lng": 81.810,
        "elevation_m": 52.0,
        "capacity": 1400,
        "status": "available",
    },
    {
        "id": "shelter_hub_2",
        "name": "Vijayawada Hilltop Shelter",
        "village_id": "village_b",
        "lat": 16.565,
        "lng": 80.690,
        "elevation_m": 64.0,
        "capacity": 1800,
        "status": "available",
    },
    {
        "id": "shelter_hub_3",
        "name": "Kurnool Safe Command Hub",
        "village_id": "village_c",
        "lat": 15.825,
        "lng": 78.050,
        "elevation_m": 270.0,
        "capacity": 2000,
        "status": "available",
    },
]

DEFAULT_AFFECTED_LOCATIONS: list[dict[str, Any]] = [
    {
        "id": "loc_polavaram_colony",
        "village_id": "village_a",
        "name": "Polavaram Riverside Colony (Sample)",
        "location_type": "Riverside Settlement",
        "lat": 17.256,
        "lng": 81.635,
        "estimated_affected": 920,
        "vulnerable_population": 260,
        "flood_water_level_m": 8.4,
        "risk_level": "Critical",
        "description": "Low-lying riverside cluster experiencing rapid Godavari backwater rise (synthetic demo data).",
    },
    {
        "id": "loc_polavaram_school",
        "village_id": "village_a",
        "name": "Polavaram ZP High School (Sample)",
        "location_type": "School",
        "lat": 17.239,
        "lng": 81.651,
        "estimated_affected": 410,
        "vulnerable_population": 180,
        "flood_water_level_m": 6.7,
        "risk_level": "High",
        "description": "Approach road inundated; temporary staging point for evacuation buses (synthetic demo data).",
    },
    {
        "id": "loc_amaravati_bridge",
        "village_id": "village_b",
        "name": "Amaravati West Causeway Bridge (Sample)",
        "location_type": "Bridge",
        "lat": 16.512,
        "lng": 80.542,
        "estimated_affected": 310,
        "vulnerable_population": 85,
        "flood_water_level_m": 5.9,
        "risk_level": "Moderate",
        "description": "Water touching bridge deck; heavy vehicle transit restricted (synthetic demo data).",
    },
    {
        "id": "loc_nandyal_farms",
        "village_id": "village_c",
        "name": "Nandyal South Paddy Belt (Sample)",
        "location_type": "Agricultural Land",
        "lat": 15.469,
        "lng": 78.494,
        "estimated_affected": 45,
        "vulnerable_population": 12,
        "flood_water_level_m": 2.4,
        "risk_level": "Low",
        "description": "Minor surface runoff in irrigation canals; normal drainage (synthetic demo data).",
    },
]

DEFAULT_NODES: list[dict[str, Any]] = [
    {
        "id": "rainfall_node",
        "name": "Rainfall Analysis Node",
        "role": "Analyzes rainfall intensity, 24h anomalies, and cloudburst risk across all registered villages.",
        "processing_logic": (
            "Compares 24h precipitation (mm) and soil moisture against regional monsoon baselines "
            "(65mm normal). Flags Heavy (>120mm) and Extreme (>180mm) bursts dynamically."
        ),
        "trust_score": 94.0,
    },
    {
        "id": "water_node",
        "name": "Water-Level Analysis Node",
        "role": "Monitors river gauge levels, rise velocity, and embankment overflow risk.",
        "processing_logic": (
            "Evaluates river level against 5.5m watch and 7.5m danger thresholds plus hourly rise "
            "rate (m/h) to detect imminent bank overflow."
        ),
        "trust_score": 92.0,
    },
    {
        "id": "flood_node",
        "name": "Flood Prediction Node",
        "role": "Fuses rainfall + water-level telemetry with Scikit-learn Random Forest ML prediction.",
        "processing_logic": (
            "Runs trained RandomForestClassifier on rainfall, water level, rise rate, soil saturation, "
            "and flood history across every village. Falls back to degraded heuristic if an upstream node fails."
        ),
        "trust_score": 95.0,
    },
    {
        "id": "rescue_node",
        "name": "Safety and Rescue Node",
        "role": "Computes safe evacuation paths (Dijkstra/A*) and prioritizes village & impact rescue queues.",
        "processing_logic": (
            "Scores rescue urgency using affected count (including mapped impact zones), risk tier, "
            "vulnerable citizens, and shelter deficit; computes NetworkX graph routes avoiding flooded roads."
        ),
        "trust_score": 93.0,
    },
    {
        "id": "trust_node",
        "name": "Trust Verification and Decision Node",
        "role": "Cross-validates node outputs, penalizes anomalous reports, and emits final alerts.",
        "processing_logic": (
            "Checks hydrological consistency between rainfall, river level, and ML output. "
            "Reduces trust score on contradictory spikes and logs accept/reject rationale."
        ),
        "trust_score": 97.0,
    },
]


def _ensure_column(cur: sqlite3.Cursor, table: str, column: str, definition: str) -> None:
    cols = {row[1] for row in cur.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in cols:
        cur.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def queue_offline_change(
    conn: sqlite3.Connection,
    event_type: str,
    village_id: str | None,
    payload: dict[str, Any],
    dedup_key: str,
    now: str,
) -> None:
    """Insert or update an unsynced offline change so reconnection syncs without duplicates."""
    existing = conn.execute(
        "SELECT id FROM sync_queue WHERE dedup_key = ? AND synced_at IS NULL",
        (dedup_key,),
    ).fetchone()
    if existing:
        conn.execute(
            """
            UPDATE sync_queue
            SET event_type = ?, village_id = ?, payload_json = ?, created_at = ?
            WHERE id = ?
            """,
            (event_type, village_id, json.dumps(payload), now, existing["id"]),
        )
    else:
        conn.execute(
            """
            INSERT INTO sync_queue (event_type, village_id, payload_json, dedup_key, created_at, synced_at)
            VALUES (?, ?, ?, ?, ?, NULL)
            """,
            (event_type, village_id, json.dumps(payload), dedup_key, now),
        )


def init_db() -> None:
    with get_connection() as conn:
        cur = conn.cursor()
        cur.executescript(
            """
            CREATE TABLE IF NOT EXISTS villages (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                district TEXT NOT NULL,
                state TEXT NOT NULL DEFAULT 'Andhra Pradesh',
                population INTEGER NOT NULL,
                vulnerable_population INTEGER NOT NULL,
                shelters_available INTEGER NOT NULL,
                shelter_capacity INTEGER NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                rainfall_mm REAL NOT NULL,
                water_level_m REAL NOT NULL,
                river_rise_rate_mh REAL NOT NULL,
                soil_moisture_pct REAL NOT NULL,
                historical_flood_index REAL NOT NULL,
                risk_level TEXT NOT NULL DEFAULT 'Low',
                risk_score REAL NOT NULL DEFAULT 0.0,
                confidence REAL NOT NULL DEFAULT 0.0,
                affected_people INTEGER NOT NULL DEFAULT 0,
                sync_status TEXT NOT NULL DEFAULT 'synced',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS affected_locations (
                id TEXT PRIMARY KEY,
                village_id TEXT NOT NULL,
                name TEXT NOT NULL,
                location_type TEXT NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                estimated_affected INTEGER NOT NULL DEFAULT 0,
                vulnerable_population INTEGER NOT NULL DEFAULT 0,
                flood_water_level_m REAL NOT NULL DEFAULT 0.0,
                risk_level TEXT NOT NULL DEFAULT 'Low',
                description TEXT NOT NULL DEFAULT '',
                sync_status TEXT NOT NULL DEFAULT 'synced',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (village_id) REFERENCES villages(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS shelters (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                village_id TEXT,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                elevation_m REAL NOT NULL DEFAULT 50.0,
                capacity INTEGER NOT NULL DEFAULT 1000,
                status TEXT NOT NULL DEFAULT 'available',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS virtual_nodes (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                role TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'active',
                trust_score REAL NOT NULL DEFAULT 95.0,
                last_input_json TEXT NOT NULL DEFAULT '{}',
                last_output_json TEXT NOT NULL DEFAULT '{}',
                processing_logic TEXT NOT NULL,
                communication_history_json TEXT NOT NULL DEFAULT '[]',
                failure_count INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS node_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                from_node TEXT NOT NULL,
                to_node TEXT NOT NULL,
                message_type TEXT NOT NULL,
                summary TEXT NOT NULL,
                payload_json TEXT NOT NULL DEFAULT '{}',
                accepted INTEGER NOT NULL DEFAULT 1,
                reason TEXT NOT NULL DEFAULT '',
                timestamp TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                village_id TEXT NOT NULL,
                village_name TEXT NOT NULL,
                severity TEXT NOT NULL,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                trust_verified INTEGER NOT NULL DEFAULT 1,
                trust_score REAL NOT NULL DEFAULT 95.0,
                sync_status TEXT NOT NULL DEFAULT 'synced',
                acknowledged INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS simulation_state (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                internet_connected INTEGER NOT NULL DEFAULT 1,
                scenario_name TEXT NOT NULL DEFAULT 'Andhra Pradesh Flood Scenario',
                network_health_pct REAL NOT NULL DEFAULT 100.0,
                previous_network_health_pct REAL NOT NULL DEFAULT 100.0,
                anomaly_node_id TEXT,
                anomaly_details_json TEXT NOT NULL DEFAULT '{}',
                last_sync_at TEXT,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sync_queue (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_type TEXT NOT NULL,
                village_id TEXT,
                payload_json TEXT NOT NULL,
                dedup_key TEXT,
                created_at TEXT NOT NULL,
                synced_at TEXT
            );
            """
        )

        # Safe forward migrations for existing disastermesh.db files
        _ensure_column(cur, "villages", "state", "TEXT NOT NULL DEFAULT 'Andhra Pradesh'")
        _ensure_column(cur, "villages", "sync_status", "TEXT NOT NULL DEFAULT 'synced'")
        _ensure_column(cur, "sync_queue", "dedup_key", "TEXT")

        now = utc_now_iso()
        existing_villages = cur.execute("SELECT COUNT(*) FROM villages").fetchone()[0]
        if existing_villages == 0:
            for v in DEFAULT_VILLAGES:
                cur.execute(
                    """
                    INSERT INTO villages (
                        id, name, district, state, population, vulnerable_population,
                        shelters_available, shelter_capacity, lat, lng,
                        rainfall_mm, water_level_m, river_rise_rate_mh,
                        soil_moisture_pct, historical_flood_index,
                        risk_level, risk_score, confidence, affected_people, sync_status, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Low', 0.0, 0.0, 0, 'synced', ?)
                    """,
                    (
                        v["id"],
                        v["name"],
                        v["district"],
                        v["state"],
                        v["population"],
                        v["vulnerable_population"],
                        v["shelters_available"],
                        v["shelter_capacity"],
                        v["lat"],
                        v["lng"],
                        v["rainfall_mm"],
                        v["water_level_m"],
                        v["river_rise_rate_mh"],
                        v["soil_moisture_pct"],
                        v["historical_flood_index"],
                        now,
                    ),
                )

            for loc in DEFAULT_AFFECTED_LOCATIONS:
                cur.execute(
                    """
                    INSERT INTO affected_locations (
                        id, village_id, name, location_type, lat, lng,
                        estimated_affected, vulnerable_population, flood_water_level_m,
                        risk_level, description, sync_status, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced', ?, ?)
                    """,
                    (
                        loc["id"],
                        loc["village_id"],
                        loc["name"],
                        loc["location_type"],
                        loc["lat"],
                        loc["lng"],
                        loc["estimated_affected"],
                        loc["vulnerable_population"],
                        loc["flood_water_level_m"],
                        loc["risk_level"],
                        loc["description"],
                        now,
                        now,
                    ),
                )

        existing_shelters = cur.execute("SELECT COUNT(*) FROM shelters").fetchone()[0]
        if existing_shelters == 0:
            for s in DEFAULT_SHELTERS:
                cur.execute(
                    """
                    INSERT INTO shelters (id, name, village_id, lat, lng, elevation_m, capacity, status, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        s["id"],
                        s["name"],
                        s["village_id"],
                        s["lat"],
                        s["lng"],
                        s["elevation_m"],
                        s["capacity"],
                        s["status"],
                        now,
                    ),
                )

        existing_nodes = cur.execute("SELECT COUNT(*) FROM virtual_nodes").fetchone()[0]
        if existing_nodes == 0:
            for n in DEFAULT_NODES:
                cur.execute(
                    """
                    INSERT INTO virtual_nodes (
                        id, name, role, status, trust_score,
                        last_input_json, last_output_json, processing_logic,
                        communication_history_json, failure_count, updated_at
                    ) VALUES (?, ?, ?, 'active', ?, '{}', '{}', ?, '[]', 0, ?)
                    """,
                    (n["id"], n["name"], n["role"], n["trust_score"], n["processing_logic"], now),
                )

        existing_sim = cur.execute("SELECT COUNT(*) FROM simulation_state").fetchone()[0]
        if existing_sim == 0:
            cur.execute(
                """
                INSERT INTO simulation_state (
                    id, internet_connected, scenario_name, network_health_pct,
                    previous_network_health_pct, anomaly_node_id, anomaly_details_json,
                    last_sync_at, updated_at
                ) VALUES (1, 1, 'Andhra Pradesh Flood Scenario', 100.0, 100.0, NULL, '{}', ?, ?)
                """,
                (now, now),
            )


def reset_villages_to_preset(preset: str) -> None:
    presets: dict[str, dict[str, dict[str, float]]] = {
        "andhra_default": {
            "village_a": {
                "rainfall_mm": 198.0,
                "water_level_m": 8.2,
                "river_rise_rate_mh": 0.65,
                "soil_moisture_pct": 91.0,
            },
            "village_b": {
                "rainfall_mm": 112.0,
                "water_level_m": 5.9,
                "river_rise_rate_mh": 0.28,
                "soil_moisture_pct": 74.0,
            },
            "village_c": {
                "rainfall_mm": 34.0,
                "water_level_m": 2.7,
                "river_rise_rate_mh": 0.04,
                "soil_moisture_pct": 46.0,
            },
        },
        "extreme_cyclone": {
            "village_a": {
                "rainfall_mm": 285.0,
                "water_level_m": 10.4,
                "river_rise_rate_mh": 1.15,
                "soil_moisture_pct": 97.0,
            },
            "village_b": {
                "rainfall_mm": 215.0,
                "water_level_m": 8.6,
                "river_rise_rate_mh": 0.72,
                "soil_moisture_pct": 90.0,
            },
            "village_c": {
                "rainfall_mm": 135.0,
                "water_level_m": 6.1,
                "river_rise_rate_mh": 0.35,
                "soil_moisture_pct": 78.0,
            },
        },
        "normal_monsoon": {
            "village_a": {
                "rainfall_mm": 52.0,
                "water_level_m": 3.4,
                "river_rise_rate_mh": 0.08,
                "soil_moisture_pct": 58.0,
            },
            "village_b": {
                "rainfall_mm": 40.0,
                "water_level_m": 3.0,
                "river_rise_rate_mh": 0.05,
                "soil_moisture_pct": 52.0,
            },
            "village_c": {
                "rainfall_mm": 22.0,
                "water_level_m": 2.1,
                "river_rise_rate_mh": 0.02,
                "soil_moisture_pct": 40.0,
            },
        },
    }
    chosen = presets.get(preset, presets["andhra_default"])
    now = utc_now_iso()
    with get_connection() as conn:
        for vid, vals in chosen.items():
            conn.execute(
                """
                UPDATE villages
                SET rainfall_mm = ?, water_level_m = ?, river_rise_rate_mh = ?,
                    soil_moisture_pct = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    vals["rainfall_mm"],
                    vals["water_level_m"],
                    vals["river_rise_rate_mh"],
                    vals["soil_moisture_pct"],
                    now,
                    vid,
                ),
            )
        scenario_label = {
            "andhra_default": "Andhra Pradesh Flood Scenario",
            "extreme_cyclone": "Bay of Bengal Severe Cyclone Surge",
            "normal_monsoon": "Normal Monsoon Baseline",
        }.get(preset, "Andhra Pradesh Flood Scenario")
        conn.execute(
            "UPDATE simulation_state SET scenario_name = ?, anomaly_node_id = NULL, anomaly_details_json = '{}', updated_at = ? WHERE id = 1",
            (scenario_label, now),
        )
