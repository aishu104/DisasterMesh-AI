from __future__ import annotations

import json
from typing import Any

from .database import get_connection, utc_now_iso
from .ml_model import flood_predictor
from .routing import find_nearest_shelter, find_safe_route


def _safe_json_loads(raw: str | None, fallback: Any) -> Any:
    if not raw:
        return fallback
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return fallback


def _compute_rescue_priority(
    village: dict[str, Any],
    shelters: list[dict[str, Any]] | None = None,
    location_count: int = 0,
) -> dict[str, Any]:
    risk_level = village["risk_level"]
    risk_weight = {"Low": 15, "Moderate": 42, "High": 75, "Critical": 98}.get(risk_level, 20)

    population = int(village["population"])
    vulnerable = int(village["vulnerable_population"])
    affected = int(village["affected_people"])
    shelter_cap = int(village["shelter_capacity"])
    shelters_avail = int(village["shelters_available"])

    affected_ratio = min(affected / max(population, 1), 1.0)
    vulnerable_ratio = min(vulnerable / max(population, 1), 1.0)
    shelter_deficit = max(0, affected - shelter_cap)
    shelter_pressure = 1.0 if shelters_avail == 0 else min(affected / max(shelter_cap, 1), 1.5) / 1.5

    priority_score = round(
        risk_weight * 0.45
        + affected_ratio * 100 * 0.25
        + vulnerable_ratio * 100 * 0.15
        + shelter_pressure * 100 * 0.15,
        1,
    )

    if priority_score >= 72 or risk_level == "Critical":
        priority_level = "Critical"
    elif priority_score >= 52 or risk_level == "High":
        priority_level = "High"
    elif priority_score >= 30 or risk_level == "Moderate":
        priority_level = "Medium"
    else:
        priority_level = "Low"

    nearest_shelter = find_nearest_shelter(float(village["lat"]), float(village["lng"]), shelters)

    return {
        "village_id": village["id"],
        "village_name": village["name"],
        "district": f"{village['district']}, {village.get('state', 'Andhra Pradesh')}",
        "priority_level": priority_level,
        "priority_score": priority_score,
        "risk_level": risk_level,
        "affected_people": affected,
        "vulnerable_population": vulnerable,
        "affected_locations_count": location_count,
        "shelters_available": shelters_avail,
        "shelter_capacity": shelter_cap,
        "shelter_deficit": shelter_deficit,
        "recommended_shelter_id": nearest_shelter["id"],
        "rationale": (
            f"{affected:,} estimated affected ({vulnerable:,} vulnerable across {location_count} mapped zone(s)); "
            f"risk {risk_level}; {shelters_avail} active local shelter(s) "
            f"with {shelter_cap:,} capacity."
        ),
    }


def run_collaborative_cycle(trigger_source: str = "simulation_cycle") -> dict[str, Any]:
    """
    Executes the decentralized 5-node collaboration pipeline dynamically across all registered villages
    and their mapped affected locations.
    """
    now = utc_now_iso()

    with get_connection() as conn:
        villages_rows = conn.execute("SELECT * FROM villages ORDER BY id").fetchall()
        locations_rows = conn.execute("SELECT * FROM affected_locations ORDER BY created_at DESC").fetchall()
        shelters_rows = conn.execute("SELECT * FROM shelters ORDER BY id").fetchall()
        nodes_rows = conn.execute("SELECT * FROM virtual_nodes").fetchall()
        sim_row = conn.execute("SELECT * FROM simulation_state WHERE id = 1").fetchone()

        villages = [dict(r) for r in villages_rows]
        affected_locations = [dict(r) for r in locations_rows]
        shelters = [dict(r) for r in shelters_rows]
        nodes = {r["id"]: dict(r) for r in nodes_rows}
        sim_state = dict(sim_row)

        if not villages:
            return {"timestamp": now, "trigger": trigger_source, "alerts_generated": 0, "network_health_pct": 100.0}

        locs_by_village: dict[str, list[dict[str, Any]]] = {v["id"]: [] for v in villages}
        for loc in affected_locations:
            if loc["village_id"] in locs_by_village:
                locs_by_village[loc["village_id"]].append(loc)

        internet_connected = bool(sim_state["internet_connected"])
        anomaly_node_id = sim_state.get("anomaly_node_id")
        anomaly_details = _safe_json_loads(sim_state.get("anomaly_details_json"), {})
        anomaly_target_vid = min(villages, key=lambda item: float(item["rainfall_mm"]))["id"]

        messages: list[dict[str, Any]] = []

        def emit_msg(
            from_node: str,
            to_node: str,
            msg_type: str,
            summary: str,
            payload: dict[str, Any],
            accepted: bool = True,
            reason: str = "",
        ) -> None:
            msg = {
                "from_node": from_node,
                "to_node": to_node,
                "message_type": msg_type,
                "summary": summary,
                "payload": payload,
                "accepted": accepted,
                "reason": reason,
                "timestamp": now,
            }
            messages.append(msg)
            conn.execute(
                """
                INSERT INTO node_messages (from_node, to_node, message_type, summary, payload_json, accepted, reason, timestamp)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (from_node, to_node, msg_type, summary, json.dumps(payload), int(accepted), reason, now),
            )

        # --- NODE 1: Rainfall Analysis Node ---
        rainfall_node = nodes["rainfall_node"]
        rainfall_active = rainfall_node["status"] == "active"
        rainfall_reports: dict[str, dict[str, Any]] = {}

        for v in villages:
            actual_rain = float(v["rainfall_mm"])
            reported_rain = actual_rain
            if anomaly_node_id == "rainfall_node" and v["id"] == anomaly_target_vid:
                reported_rain = float(anomaly_details.get("injected_rainfall_mm", 295.0))

            baseline = 65.0
            anomaly_ratio = round(reported_rain / baseline, 2)
            if reported_rain >= 180:
                pattern = "Extreme Cloudburst Anomaly"
                r_risk = "Critical"
            elif reported_rain >= 120:
                pattern = "Heavy Monsoon Surge"
                r_risk = "High"
            elif reported_rain >= 65:
                pattern = "Moderate Persistent Rain"
                r_risk = "Moderate"
            else:
                pattern = "Normal Seasonal Precipitation"
                r_risk = "Low"

            rainfall_reports[v["id"]] = {
                "village_id": v["id"],
                "village_name": v["name"],
                "rainfall_mm": reported_rain,
                "actual_rainfall_mm": actual_rain,
                "anomaly_ratio": anomaly_ratio,
                "pattern": pattern,
                "rainfall_risk": r_risk,
                "soil_moisture_pct": float(v["soil_moisture_pct"]),
            }

        top_rain_v = max(villages, key=lambda item: rainfall_reports[item["id"]]["rainfall_mm"])
        if rainfall_active:
            emit_msg(
                "rainfall_node",
                "flood_node",
                "RAINFALL_TELEMETRY",
                f"Detected {rainfall_reports[top_rain_v['id']]['pattern']} in {top_rain_v['name']} ({rainfall_reports[top_rain_v['id']]['rainfall_mm']} mm).",
                {"village_count": len(villages), "peak_village": top_rain_v["id"]},
            )
            emit_msg(
                "rainfall_node",
                "trust_node",
                "RAINFALL_AUDIT",
                f"Submitted {len(villages)}-village precipitation digest for cross-node validation.",
                {"village_count": len(villages)},
            )
        else:
            emit_msg(
                "flood_node",
                "trust_node",
                "NODE_OFFLINE_NOTICE",
                "Rainfall Analysis Node unreachable; Flood Node activating soil/cached rainfall fallback.",
                {"failed_node": "rainfall_node"},
                accepted=True,
                reason="Self-healing failover engaged",
            )

        # --- NODE 2: Water-Level Analysis Node ---
        water_node = nodes["water_node"]
        water_active = water_node["status"] == "active"
        water_reports: dict[str, dict[str, Any]] = {}

        for v in villages:
            v_locs = locs_by_village.get(v["id"], [])
            loc_peak_water = max((float(l["flood_water_level_m"]) for l in v_locs), default=0.0)
            actual_water = max(float(v["water_level_m"]), loc_peak_water) if v_locs else float(v["water_level_m"])
            reported_water = float(v["water_level_m"])
            if anomaly_node_id == "water_node" and v["id"] == anomaly_target_vid:
                reported_water = float(anomaly_details.get("injected_water_level_m", 10.8))

            rise_rate = float(v["river_rise_rate_mh"])
            if reported_water >= 7.5:
                w_status = "Danger Overflow Imminent"
                w_risk = "Critical"
            elif reported_water >= 5.5:
                w_status = "Rising Above Warning Mark"
                w_risk = "Moderate" if reported_water < 6.5 else "High"
            else:
                w_status = "Normal Channel Flow"
                w_risk = "Low"

            water_reports[v["id"]] = {
                "village_id": v["id"],
                "village_name": v["name"],
                "water_level_m": reported_water,
                "actual_water_level_m": actual_water,
                "loc_peak_water_m": loc_peak_water,
                "river_rise_rate_mh": rise_rate,
                "overflow_status": w_status,
                "water_risk": w_risk,
            }

        top_water_v = max(villages, key=lambda item: water_reports[item["id"]]["water_level_m"])
        if water_active:
            emit_msg(
                "water_node",
                "flood_node",
                "WATER_LEVEL_TELEMETRY",
                f"Peak river gauge in {top_water_v['name']} at {water_reports[top_water_v['id']]['water_level_m']}m ({water_reports[top_water_v['id']]['overflow_status']}).",
                {"village_count": len(villages), "peak_village": top_water_v["id"]},
            )
            emit_msg(
                "water_node",
                "trust_node",
                "WATER_AUDIT",
                f"Submitted river gauge levels across {len(villages)} village(s) for verification.",
                {"village_count": len(villages)},
            )
        else:
            emit_msg(
                "flood_node",
                "trust_node",
                "NODE_OFFLINE_NOTICE",
                "Water-Level Analysis Node offline; Flood Node estimating gauge via rainfall runoff proxy.",
                {"failed_node": "water_node"},
                accepted=True,
                reason="Self-healing failover engaged",
            )

        # --- NODE 5 PRE-CHECK (Trust Verification on upstream reports) ---
        trust_node = nodes["trust_node"]
        trust_active = trust_node["status"] == "active"
        trust_evaluations: list[dict[str, Any]] = []

        node_trust_updates: dict[str, float] = {
            nid: float(nodes[nid]["trust_score"]) for nid in nodes
        }

        for v in villages:
            vid = v["id"]
            r_rep = rainfall_reports[vid]
            w_rep = water_reports[vid]

            rain_val = r_rep["rainfall_mm"]
            water_val = w_rep["water_level_m"]
            soil_val = float(v["soil_moisture_pct"])

            rain_suspicious = rainfall_active and rain_val >= 200 and water_val <= 3.5 and soil_val <= 55
            water_suspicious = water_active and water_val >= 9.0 and rain_val <= 50 and soil_val <= 55

            if rain_suspicious:
                node_trust_updates["rainfall_node"] = max(25.0, round(node_trust_updates["rainfall_node"] - 28.0, 1))
                reason = (
                    f"REJECTED Rainfall Node report for {v['name']}: claims {rain_val:.1f}mm cloudburst "
                    f"while river gauge ({water_val:.1f}m) and soil saturation ({soil_val:.0f}%) remain low. "
                    f"Sanitized to fallback reading ({r_rep['actual_rainfall_mm']:.1f}mm)."
                )
                trust_evaluations.append(
                    {
                        "node_id": "rainfall_node",
                        "village_id": vid,
                        "accepted": False,
                        "trust_score": node_trust_updates["rainfall_node"],
                        "reason": reason,
                    }
                )
                if trust_active:
                    emit_msg("trust_node", "flood_node", "REPORT_REJECTED", reason, {"village_id": vid}, accepted=False, reason=reason)
                rainfall_reports[vid]["rainfall_mm"] = float(v["rainfall_mm"])
            elif water_suspicious:
                node_trust_updates["water_node"] = max(25.0, round(node_trust_updates["water_node"] - 28.0, 1))
                reason = (
                    f"REJECTED Water-Level Node report for {v['name']}: claims {water_val:.1f}m flood surge "
                    f"with only {rain_val:.1f}mm rainfall and {soil_val:.0f}% soil saturation. "
                    f"Sanitized to corroborated reading ({float(v['water_level_m']):.1f}m)."
                )
                trust_evaluations.append(
                    {
                        "node_id": "water_node",
                        "village_id": vid,
                        "accepted": False,
                        "trust_score": node_trust_updates["water_node"],
                        "reason": reason,
                    }
                )
                if trust_active:
                    emit_msg("trust_node", "flood_node", "REPORT_REJECTED", reason, {"village_id": vid}, accepted=False, reason=reason)
                water_reports[vid]["water_level_m"] = float(v["water_level_m"])
            else:
                reason = (
                    f"ACCEPTED corroborated report for {v['name']}: rainfall ({rain_val:.1f}mm) "
                    f"and river level ({water_val:.1f}m) are hydrologically consistent."
                )
                trust_evaluations.append(
                    {
                        "node_id": "rainfall_node" if rainfall_active else "water_node",
                        "village_id": vid,
                        "accepted": True,
                        "trust_score": node_trust_updates["rainfall_node"],
                        "reason": reason,
                    }
                )

        if not anomaly_node_id:
            for nid in node_trust_updates:
                if nodes[nid]["status"] == "active" and node_trust_updates[nid] < 95.0:
                    node_trust_updates[nid] = min(96.0, round(node_trust_updates[nid] + 4.5, 1))

        # --- NODE 3: Flood Prediction Node (ML + Self-Healing Failover) ---
        flood_node = nodes["flood_node"]
        flood_active = flood_node["status"] == "active"
        flood_predictions: dict[str, dict[str, Any]] = {}

        for v in villages:
            vid = v["id"]
            v_locs = locs_by_village.get(vid, [])
            used_rain = rainfall_reports[vid]["rainfall_mm"] if rainfall_active else float(v["soil_moisture_pct"]) * 1.4
            used_water = water_reports[vid]["water_level_m"] if water_active else max(2.2, (used_rain / 32.0) + 1.5)

            if flood_active:
                ml_res = flood_predictor.predict(
                    rainfall_mm=used_rain,
                    water_level_m=used_water,
                    river_rise_rate_mh=float(v["river_rise_rate_mh"]),
                    soil_moisture_pct=float(v["soil_moisture_pct"]),
                    historical_flood_index=float(v["historical_flood_index"]),
                )
                conf = ml_res["confidence"]
                if not rainfall_active or not water_active:
                    conf = round(max(52.0, conf - 14.0), 1)
                ml_res["confidence"] = conf
                ml_res["degraded_inputs"] = (not rainfall_active) or (not water_active)
            else:
                heuristic_score = min(98.0, round((used_rain / 2.8) + (used_water * 6.2), 1))
                if heuristic_score >= 70:
                    r_lvl = "Critical"
                elif heuristic_score >= 48:
                    r_lvl = "High"
                elif heuristic_score >= 26:
                    r_lvl = "Moderate"
                else:
                    r_lvl = "Low"
                ml_res = {
                    "risk_level": r_lvl,
                    "risk_score": heuristic_score,
                    "confidence": 64.0,
                    "probabilities": {r_lvl: 64.0},
                    "contributing_factors": ["Emergency consensus fallback (Flood Prediction Node failed)"],
                    "degraded_inputs": True,
                }

            pop = int(v["population"])
            affected_factor = {"Low": 0.02, "Moderate": 0.14, "High": 0.36, "Critical": 0.62}[ml_res["risk_level"]]
            ml_affected = int(round(pop * affected_factor))
            loc_affected_sum = sum(int(l["estimated_affected"]) for l in v_locs)
            loc_vuln_sum = sum(int(l["vulnerable_population"]) for l in v_locs)

            # Incorporate mapped affected locations when present without exceeding village population
            affected_people = min(pop, max(ml_affected, loc_affected_sum)) if v_locs else ml_affected
            effective_vulnerable = max(int(v["vulnerable_population"]), loc_vuln_sum)

            v["risk_level"] = ml_res["risk_level"]
            v["risk_score"] = ml_res["risk_score"]
            v["confidence"] = ml_res["confidence"]
            v["affected_people"] = affected_people
            v["vulnerable_population"] = min(pop, effective_vulnerable)
            flood_predictions[vid] = ml_res

            conn.execute(
                """
                UPDATE villages
                SET risk_level = ?, risk_score = ?, confidence = ?, affected_people = ?, updated_at = ?
                WHERE id = ?
                """,
                (v["risk_level"], v["risk_score"], v["confidence"], affected_people, now, vid),
            )

        if flood_active:
            summary_pairs = ", ".join(
                f"{v['name'].split(' - ')[0]}={flood_predictions[v['id']]['risk_level']}"
                for v in villages[:5]
            )
            if len(villages) > 5:
                summary_pairs += f" (+{len(villages) - 5} more)"
            emit_msg(
                "flood_node",
                "rescue_node",
                "FLOOD_RISK_FORECAST",
                f"Predicted {summary_pairs}.",
                {
                    "predictions": {
                        k: {"risk_level": p["risk_level"], "confidence": p["confidence"]}
                        for k, p in flood_predictions.items()
                    }
                },
            )

        # --- NODE 4: Safety & Rescue Node ---
        rescue_node = nodes["rescue_node"]
        rescue_active = rescue_node["status"] == "active"
        villages_by_id = {v["id"]: v for v in villages}
        rescue_priorities = sorted(
            [
                _compute_rescue_priority(v, shelters=shelters, location_count=len(locs_by_village.get(v["id"], [])))
                for v in villages
            ],
            key=lambda x: x["priority_score"],
            reverse=True,
        )

        route_summaries: dict[str, dict[str, Any]] = {}
        for prio in rescue_priorities:
            vid = prio["village_id"]
            route_summaries[vid] = find_safe_route(
                villages_by_id,
                origin_id=vid,
                destination_id=prio["recommended_shelter_id"],
                algorithm="astar",
                affected_locations=affected_locations,
                shelters=shelters,
            )

        if rescue_active and rescue_priorities:
            top_target = rescue_priorities[0]
            top_route = route_summaries[top_target["village_id"]]
            emit_msg(
                "rescue_node",
                "trust_node",
                "RESCUE_AND_ROUTE_PLAN",
                f"Top rescue priority: {top_target['village_name']} ({top_target['priority_level']}); computed A* paths for {len(villages)} village(s) & {len(affected_locations)} impact zone(s).",
                {"top_priority": top_target["village_id"], "flooded_roads": top_route["flooded_count"]},
            )

        # --- NODE 5: Final Decision & Alert Generation ---
        sync_status = "synced" if internet_connected else "pending_sync"
        generated_alerts: list[dict[str, Any]] = []

        conn.execute("DELETE FROM alerts WHERE acknowledged = 0")

        for v in villages:
            vid = v["id"]
            lvl = v["risk_level"]
            if lvl in ("Moderate", "High", "Critical"):
                route_info = route_summaries[vid]
                prio = next(p for p in rescue_priorities if p["village_id"] == vid)
                title = f"{lvl} Flood Alert — {v['name']}"
                road_label = route_info["path_segments"][-1]["road_name"] if route_info["path_segments"] else "nearest shelter"
                msg = (
                    f"ML Risk: {lvl} ({v['confidence']}% confidence). Rain {v['rainfall_mm']:.0f}mm, "
                    f"River {v['water_level_m']:.1f}m. Priority: {prio['priority_level']}. "
                    f"Safe route via {road_label} "
                    f"({route_info['total_distance_km']} km, risk {route_info['route_risk_level']})."
                )
                avg_trust = round(sum(node_trust_updates.values()) / len(node_trust_updates), 1)
                conn.execute(
                    """
                    INSERT INTO alerts (village_id, village_name, severity, title, message, trust_verified, trust_score, sync_status, acknowledged, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
                    """,
                    (vid, v["name"], lvl, title, msg, int(trust_active), avg_trust, sync_status, now),
                )
                generated_alerts.append({"village_id": vid, "severity": lvl, "title": title, "sync_status": sync_status})

        if trust_active:
            emit_msg(
                "trust_node",
                "all_nodes",
                "FINAL_CONSENSUS_DECISION",
                f"Verified consensus across {sum(1 for n in nodes.values() if n['status'] == 'active')}/5 nodes for {len(villages)} village(s). Emitted {len(generated_alerts)} alert(s) [{sync_status}].",
                {"alerts_count": len(generated_alerts), "sync_status": sync_status},
            )

        node_io_map = {
            "rainfall_node": (
                {"villages": [{"id": v["id"], "name": v["name"], "rainfall_mm": v["rainfall_mm"]} for v in villages]},
                {"reports": rainfall_reports},
            ),
            "water_node": (
                {"villages": [{"id": v["id"], "name": v["name"], "water_level_m": v["water_level_m"], "rise_rate": v["river_rise_rate_mh"]} for v in villages]},
                {"reports": water_reports},
            ),
            "flood_node": (
                {"upstream_rainfall_active": rainfall_active, "upstream_water_active": water_active, "villages_count": len(villages)},
                {"predictions": {k: {"risk_level": p["risk_level"], "risk_score": p["risk_score"], "confidence": p["confidence"]} for k, p in flood_predictions.items()}},
            ),
            "rescue_node": (
                {"villages_affected": {v["id"]: v["affected_people"] for v in villages}, "mapped_locations": len(affected_locations)},
                {"priorities": [{"village": p["village_id"], "priority": p["priority_level"], "score": p["priority_score"]} for p in rescue_priorities]},
            ),
            "trust_node": (
                {"evaluations_count": len(trust_evaluations), "anomaly_target": anomaly_node_id},
                {"evaluations": trust_evaluations, "alerts_emitted": len(generated_alerts)},
            ),
        }

        for nid, node_obj in nodes.items():
            hist = _safe_json_loads(node_obj["communication_history_json"], [])
            relevant_msgs = [
                {
                    "direction": "OUT" if m["from_node"] == nid else "IN",
                    "peer": m["to_node"] if m["from_node"] == nid else m["from_node"],
                    "type": m["message_type"],
                    "summary": m["summary"],
                    "accepted": m["accepted"],
                    "timestamp": m["timestamp"],
                }
                for m in messages
                if m["from_node"] == nid or m["to_node"] in (nid, "all_nodes")
            ]
            updated_hist = (relevant_msgs + hist)[:15]
            inp, outp = node_io_map[nid]
            conn.execute(
                """
                UPDATE virtual_nodes
                SET trust_score = ?, last_input_json = ?, last_output_json = ?,
                    communication_history_json = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    node_trust_updates[nid],
                    json.dumps(inp if node_obj["status"] == "active" else {"error": "Node Offline"}),
                    json.dumps(outp if node_obj["status"] == "active" else {"status": "failed", "failover": "Peer nodes compensating"}),
                    json.dumps(updated_hist),
                    now,
                    nid,
                ),
            )

        active_count = sum(1 for n in nodes.values() if n["status"] == "active")
        avg_trust = sum(node_trust_updates.values()) / max(len(node_trust_updates), 1)
        new_health = round((active_count / 5.0) * 75.0 + (avg_trust / 100.0) * 25.0, 1)
        prev_health = float(sim_state["network_health_pct"])
        conn.execute(
            """
            UPDATE simulation_state
            SET previous_network_health_pct = ?, network_health_pct = ?, updated_at = ?
            WHERE id = 1
            """,
            (prev_health, new_health, now),
        )

        conn.execute(
            "DELETE FROM node_messages WHERE id NOT IN (SELECT id FROM node_messages ORDER BY id DESC LIMIT 120)"
        )

    return {
        "timestamp": now,
        "trigger": trigger_source,
        "alerts_generated": len(generated_alerts),
        "network_health_pct": new_health,
    }
