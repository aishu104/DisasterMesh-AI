from __future__ import annotations

import math
from typing import Any
import networkx as nx

BASE_JUNCTIONS: dict[str, dict[str, Any]] = {
    "junc_godavari_low": {
        "id": "junc_godavari_low",
        "name": "Godavari Lowland Causeway",
        "type": "junction",
        "lat": 17.110,
        "lng": 81.690,
        "elevation_m": 9,
    },
    "junc_eluru_ridge": {
        "id": "junc_eluru_ridge",
        "name": "Eluru High-Ground Ridge",
        "type": "junction",
        "lat": 16.920,
        "lng": 81.280,
        "elevation_m": 46,
    },
    "junc_krishna_bridge": {
        "id": "junc_krishna_bridge",
        "name": "Krishna Floodplain Crossing",
        "type": "junction",
        "lat": 16.510,
        "lng": 80.605,
        "elevation_m": 11,
    },
    "junc_guntur_bypass": {
        "id": "junc_guntur_bypass",
        "name": "Guntur Elevated Bypass",
        "type": "junction",
        "lat": 16.340,
        "lng": 80.470,
        "elevation_m": 48,
    },
    "junc_markapur_pass": {
        "id": "junc_markapur_pass",
        "name": "Markapur Plateau Pass",
        "type": "junction",
        "lat": 15.740,
        "lng": 79.270,
        "elevation_m": 180,
    },
    "junc_ongole_corridor": {
        "id": "junc_ongole_corridor",
        "name": "Ongole Highland Corridor",
        "type": "junction",
        "lat": 15.880,
        "lng": 80.040,
        "elevation_m": 38,
    },
}

DEFAULT_SHELTERS_FALLBACK: list[dict[str, Any]] = [
    {
        "id": "shelter_hub_1",
        "name": "Rajahmundry Upland Relief Camp",
        "type": "shelter",
        "lat": 17.020,
        "lng": 81.810,
        "elevation_m": 52,
        "capacity": 1400,
    },
    {
        "id": "shelter_hub_2",
        "name": "Vijayawada Hilltop Shelter",
        "type": "shelter",
        "lat": 16.565,
        "lng": 80.690,
        "elevation_m": 64,
        "capacity": 1800,
    },
    {
        "id": "shelter_hub_3",
        "name": "Kurnool Safe Command Hub",
        "type": "shelter",
        "lat": 15.825,
        "lng": 78.050,
        "elevation_m": 270,
        "capacity": 2000,
    },
]

ROAD_SEGMENTS: list[dict[str, Any]] = [
    # Village A region
    {
        "id": "road_a1",
        "u": "village_a",
        "v": "junc_godavari_low",
        "road_name": "Polavaram Riverbank Road",
        "distance_km": 17.5,
        "village_ref": "village_a",
        "caution_water_m": 5.5,
        "flood_water_m": 6.8,
    },
    {
        "id": "road_a2",
        "u": "junc_godavari_low",
        "v": "shelter_hub_1",
        "road_name": "Dowleswaram Lowland Link",
        "distance_km": 16.0,
        "village_ref": "village_a",
        "caution_water_m": 5.8,
        "flood_water_m": 7.0,
    },
    {
        "id": "road_a3",
        "u": "village_a",
        "v": "junc_eluru_ridge",
        "road_name": "Papikonda Ridge Highway",
        "distance_km": 52.0,
        "village_ref": "village_a",
        "caution_water_m": 9.2,
        "flood_water_m": 10.8,
    },
    {
        "id": "road_a4",
        "u": "junc_eluru_ridge",
        "v": "shelter_hub_1",
        "road_name": "NH-16 Elevated Spur",
        "distance_km": 57.5,
        "village_ref": "village_a",
        "caution_water_m": 9.5,
        "flood_water_m": 11.2,
    },
    # Inter-region A <-> B
    {
        "id": "road_ab1",
        "u": "junc_eluru_ridge",
        "v": "shelter_hub_2",
        "road_name": "Eluru-Vijayawada Arterial",
        "distance_km": 74.0,
        "village_ref": "village_b",
        "caution_water_m": 7.8,
        "flood_water_m": 9.4,
    },
    # Village B region
    {
        "id": "road_b1",
        "u": "village_b",
        "v": "junc_krishna_bridge",
        "road_name": "Amaravati Riverfront Causeway",
        "distance_km": 10.5,
        "village_ref": "village_b",
        "caution_water_m": 5.2,
        "flood_water_m": 6.4,
    },
    {
        "id": "road_b2",
        "u": "junc_krishna_bridge",
        "v": "shelter_hub_2",
        "road_name": "Krishna East Embankment Road",
        "distance_km": 11.8,
        "village_ref": "village_b",
        "caution_water_m": 5.6,
        "flood_water_m": 6.9,
    },
    {
        "id": "road_b3",
        "u": "village_b",
        "v": "junc_guntur_bypass",
        "road_name": "Mangalagiri Upland Bypass",
        "distance_km": 21.0,
        "village_ref": "village_b",
        "caution_water_m": 8.4,
        "flood_water_m": 10.0,
    },
    {
        "id": "road_b4",
        "u": "junc_guntur_bypass",
        "v": "shelter_hub_2",
        "road_name": "NH-16 Flyover Corridor",
        "distance_km": 34.0,
        "village_ref": "village_b",
        "caution_water_m": 8.8,
        "flood_water_m": 10.5,
    },
    # Inter-region B <-> C
    {
        "id": "road_bc1",
        "u": "junc_guntur_bypass",
        "v": "junc_ongole_corridor",
        "road_name": "Guntur-Ongole Highway",
        "distance_km": 68.0,
        "village_ref": "village_b",
        "caution_water_m": 8.5,
        "flood_water_m": 10.2,
    },
    {
        "id": "road_bc2",
        "u": "junc_ongole_corridor",
        "v": "junc_markapur_pass",
        "road_name": "Eastern Ghats Link Road",
        "distance_km": 84.0,
        "village_ref": "village_c",
        "caution_water_m": 7.5,
        "flood_water_m": 9.2,
    },
    # Village C region
    {
        "id": "road_c1",
        "u": "village_c",
        "v": "junc_markapur_pass",
        "road_name": "Nandyal-Markapur Valley Road",
        "distance_km": 89.0,
        "village_ref": "village_c",
        "caution_water_m": 6.2,
        "flood_water_m": 7.8,
    },
    {
        "id": "road_c2",
        "u": "village_c",
        "v": "shelter_hub_3",
        "road_name": "Nandyal-Kurnool NH-40 Safe Route",
        "distance_km": 60.5,
        "village_ref": "village_c",
        "caution_water_m": 7.8,
        "flood_water_m": 9.5,
    },
    {
        "id": "road_c3",
        "u": "junc_markapur_pass",
        "v": "shelter_hub_3",
        "road_name": "Nallamala Ridge Diversion",
        "distance_km": 131.0,
        "village_ref": "village_c",
        "caution_water_m": 8.8,
        "flood_water_m": 10.5,
    },
]


def haversine_coords_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    rlat1, rlon1 = math.radians(lat1), math.radians(lng1)
    rlat2, rlon2 = math.radians(lat2), math.radians(lng2)
    dlat = rlat2 - rlat1
    dlon = rlon2 - rlon1
    h = math.sin(dlat / 2) ** 2 + math.cos(rlat1) * math.cos(rlat2) * math.sin(dlon / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def find_nearest_shelter(
    lat: float,
    lng: float,
    shelters: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    pool = shelters if shelters else DEFAULT_SHELTERS_FALLBACK
    return min(pool, key=lambda s: haversine_coords_km(lat, lng, float(s["lat"]), float(s["lng"])))


def evaluate_road_network(
    villages_by_id: dict[str, dict[str, Any]],
    affected_locations: list[dict[str, Any]] | None = None,
    shelters: list[dict[str, Any]] | None = None,
) -> tuple[nx.Graph, list[dict[str, Any]], dict[str, dict[str, Any]]]:
    """Build weighted NetworkX graph dynamically from villages, affected locations, and shelters."""
    G = nx.Graph()
    node_map: dict[str, dict[str, Any]] = {}

    for jid, meta in BASE_JUNCTIONS.items():
        node_map[jid] = dict(meta)
        G.add_node(jid, **meta)

    shelter_list = shelters if shelters else DEFAULT_SHELTERS_FALLBACK
    for s in shelter_list:
        s_node = {
            "id": s["id"],
            "name": s["name"],
            "type": "shelter",
            "lat": float(s["lat"]),
            "lng": float(s["lng"]),
            "elevation_m": float(s.get("elevation_m", 55.0)),
            "capacity": int(s.get("capacity", 1000)),
            "village_id": s.get("village_id"),
        }
        node_map[s_node["id"]] = s_node
        G.add_node(s_node["id"], **s_node)

    for vid, v in villages_by_id.items():
        v_node = {
            "id": vid,
            "name": v["name"],
            "type": "village",
            "lat": float(v["lat"]),
            "lng": float(v["lng"]),
            "elevation_m": 25.0,
            "risk_level": v.get("risk_level", "Low"),
            "rainfall_mm": float(v.get("rainfall_mm", 0.0)),
            "water_level_m": float(v.get("water_level_m", 0.0)),
            "affected_people": int(v.get("affected_people", 0)),
        }
        node_map[vid] = v_node
        G.add_node(vid, **v_node)

    loc_list = affected_locations or []
    for loc in loc_list:
        l_node = {
            "id": loc["id"],
            "name": loc["name"],
            "type": "affected_location",
            "location_type": loc.get("location_type", "Area"),
            "village_id": loc["village_id"],
            "lat": float(loc["lat"]),
            "lng": float(loc["lng"]),
            "elevation_m": 15.0,
            "risk_level": loc.get("risk_level", "Moderate"),
            "flood_water_level_m": float(loc.get("flood_water_level_m", 0.0)),
            "estimated_affected": int(loc.get("estimated_affected", 0)),
        }
        node_map[loc["id"]] = l_node
        G.add_node(loc["id"], **l_node)

    # Track high-risk affected locations so nearby roads reflect hazard penalties
    high_risk_locs = [
        l for l in loc_list if l.get("risk_level") in ("High", "Critical") or float(l.get("flood_water_level_m", 0)) >= 6.5
    ]

    evaluated_edges: list[dict[str, Any]] = []

    def add_evaluated_edge(
        edge_id: str,
        u: str,
        v: str,
        road_name: str,
        distance_km: float,
        water: float,
        rain: float,
        caution_water_m: float,
        flood_water_m: float,
    ) -> None:
        if u not in node_map or v not in node_map:
            return
        mid_lat = (node_map[u]["lat"] + node_map[v]["lat"]) / 2.0
        mid_lng = (node_map[u]["lng"] + node_map[v]["lng"]) / 2.0

        nearby_critical = any(
            haversine_coords_km(mid_lat, mid_lng, float(loc["lat"]), float(loc["lng"])) <= 14.0
            and (loc.get("risk_level") == "Critical" or float(loc.get("flood_water_level_m", 0)) >= 7.8)
            for loc in high_risk_locs
        )
        nearby_high = any(
            haversine_coords_km(mid_lat, mid_lng, float(loc["lat"]), float(loc["lng"])) <= 14.0
            for loc in high_risk_locs
        )

        if water >= flood_water_m or (nearby_critical and flood_water_m <= 7.5):
            status = "flooded"
            risk_penalty = 10000.0
            road_risk = "Critical"
        elif water >= caution_water_m or rain >= 165.0 or nearby_high:
            status = "caution"
            risk_penalty = round(distance_km * 0.75, 2)
            road_risk = "Moderate"
        else:
            status = "safe"
            risk_penalty = 0.0
            road_risk = "Low"

        weight = round(distance_km + risk_penalty, 2)
        edge_info = {
            "id": edge_id,
            "u": u,
            "v": v,
            "road_name": road_name,
            "distance_km": round(distance_km, 1),
            "status": status,
            "road_risk": road_risk,
            "effective_weight": weight,
            "ref_water_level_m": round(water, 2),
            "coordinates": [
                [node_map[u]["lat"], node_map[u]["lng"]],
                [node_map[v]["lat"], node_map[v]["lng"]],
            ],
        }
        evaluated_edges.append(edge_info)
        G.add_edge(u, v, **edge_info)

    # 1. Base arterial road segments
    for seg in ROAD_SEGMENTS:
        if seg["u"] not in node_map or seg["v"] not in node_map:
            continue
        v_data = villages_by_id.get(seg["village_ref"])
        if not v_data and villages_by_id:
            # Fallback to first available village if reference village was deleted
            u_node = node_map[seg["u"]]
            v_data = min(
                villages_by_id.values(),
                key=lambda item: haversine_coords_km(u_node["lat"], u_node["lng"], float(item["lat"]), float(item["lng"])),
            )
        water = float(v_data.get("water_level_m", 3.0)) if v_data else 3.0
        rain = float(v_data.get("rainfall_mm", 40.0)) if v_data else 40.0
        add_evaluated_edge(
            seg["id"],
            seg["u"],
            seg["v"],
            seg["road_name"],
            seg["distance_km"],
            water,
            rain,
            seg["caution_water_m"],
            seg["flood_water_m"],
        )

    # 2. Connect any dynamic / user-added villages to the 2 nearest road hubs (junctions/shelters)
    backbone_ids = [nid for nid, m in node_map.items() if m["type"] in ("junction", "shelter")]
    for vid, v in villages_by_id.items():
        if G.degree(vid) > 0:
            continue
        v_lat, v_lng = float(v["lat"]), float(v["lng"])
        water = float(v.get("water_level_m", 3.0))
        rain = float(v.get("rainfall_mm", 40.0))

        nearest = sorted(
            backbone_ids,
            key=lambda bid: haversine_coords_km(v_lat, v_lng, node_map[bid]["lat"], node_map[bid]["lng"]),
        )[:2]
        for idx, target_id in enumerate(nearest):
            dist = max(2.0, haversine_coords_km(v_lat, v_lng, node_map[target_id]["lat"], node_map[target_id]["lng"]))
            # Primary lowland access vs elevated secondary bypass
            caution_th = 5.5 if idx == 0 else 8.8
            flood_th = 7.4 if idx == 0 else 11.0
            road_label = (
                f"{v['name']} Primary Access Road"
                if idx == 0
                else f"{v['name']} Upland Bypass Link"
            )
            add_evaluated_edge(
                f"dyn_v_{vid}_{idx}",
                vid,
                target_id,
                road_label,
                dist,
                water,
                rain,
                caution_th,
                flood_th,
            )

    # 3. Connect affected locations to parent village and nearest safe junction/shelter
    for loc in loc_list:
        lid = loc["id"]
        l_lat, l_lng = float(loc["lat"]), float(loc["lng"])
        loc_water = float(loc.get("flood_water_level_m", 3.0))
        parent_vid = loc.get("village_id")
        parent_v = villages_by_id.get(parent_vid or "")
        rain = float(parent_v.get("rainfall_mm", 40.0)) if parent_v else 40.0

        # Direct link to parent village
        if parent_vid and parent_vid in node_map:
            dist_p = max(0.8, haversine_coords_km(l_lat, l_lng, node_map[parent_vid]["lat"], node_map[parent_vid]["lng"]))
            add_evaluated_edge(
                f"loc_edge_p_{lid}",
                lid,
                parent_vid,
                f"{loc['name']} Local Connector",
                dist_p,
                loc_water,
                rain,
                caution_water_m=5.8,
                flood_water_m=8.8,
            )

        # Emergency egress link to nearest junction or shelter
        if backbone_ids:
            nearest_hub = min(
                backbone_ids,
                key=lambda bid: haversine_coords_km(l_lat, l_lng, node_map[bid]["lat"], node_map[bid]["lng"]),
            )
            dist_h = max(1.2, haversine_coords_km(l_lat, l_lng, node_map[nearest_hub]["lat"], node_map[nearest_hub]["lng"]))
            add_evaluated_edge(
                f"loc_edge_h_{lid}",
                lid,
                nearest_hub,
                f"{loc['name']} Emergency Corridor",
                dist_h,
                loc_water,
                rain,
                caution_water_m=7.0,
                flood_water_m=10.5,
            )

    return G, evaluated_edges, node_map


def find_safe_route(
    villages_by_id: dict[str, dict[str, Any]],
    origin_id: str = "village_a",
    destination_id: str = "shelter_hub_1",
    algorithm: str = "astar",
    affected_locations: list[dict[str, Any]] | None = None,
    shelters: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    full_graph, evaluated_edges, node_map = evaluate_road_network(
        villages_by_id,
        affected_locations=affected_locations,
        shelters=shelters,
    )

    if origin_id not in node_map:
        origin_id = next(iter(villages_by_id.keys()), next(iter(node_map.keys())))
    if destination_id not in node_map:
        shelter_ids = [nid for nid, m in node_map.items() if m["type"] == "shelter"]
        destination_id = shelter_ids[0] if shelter_ids else next(iter(node_map.keys()))

    def heuristic(n1: str, n2: str) -> float:
        a = node_map[n1]
        b = node_map[n2]
        return haversine_coords_km(a["lat"], a["lng"], b["lat"], b["lng"])

    # Build a safe-only subgraph excluding flooded roads first
    safe_graph = nx.Graph()
    for n_id, attrs in full_graph.nodes(data=True):
        safe_graph.add_node(n_id, **attrs)
    for u, v, attrs in full_graph.edges(data=True):
        if attrs["status"] != "flooded":
            safe_graph.add_edge(u, v, **attrs)

    def run_algo(g: nx.Graph, weight_key: str) -> list[str]:
        if algorithm == "dijkstra":
            return nx.dijkstra_path(g, origin_id, destination_id, weight=weight_key)
        return nx.astar_path(g, origin_id, destination_id, heuristic=heuristic, weight=weight_key)

    used_fallback = False
    try:
        path = run_algo(safe_graph, "effective_weight")
    except nx.NetworkXNoPath:
        used_fallback = True
        try:
            path = run_algo(full_graph, "effective_weight")
        except nx.NetworkXNoPath:
            path = [origin_id]

    try:
        baseline_path = nx.dijkstra_path(full_graph, origin_id, destination_id, weight="distance_km")
    except nx.NetworkXNoPath:
        baseline_path = path

    path_segments: list[dict[str, Any]] = []
    total_distance_km = 0.0
    caution_count = 0
    flooded_on_path = 0

    for idx in range(len(path) - 1):
        u, v = path[idx], path[idx + 1]
        edge_data = full_graph[u][v]
        total_distance_km += edge_data["distance_km"]
        if edge_data["status"] == "caution":
            caution_count += 1
        elif edge_data["status"] == "flooded":
            flooded_on_path += 1
        path_segments.append(
            {
                "from": node_map[u]["name"],
                "to": node_map[v]["name"],
                "road_name": edge_data["road_name"],
                "distance_km": edge_data["distance_km"],
                "status": edge_data["status"],
                "coordinates": [
                    [node_map[u]["lat"], node_map[u]["lng"]],
                    [node_map[v]["lat"], node_map[v]["lng"]],
                ],
            }
        )

    if flooded_on_path > 0 or used_fallback:
        route_risk = "Critical"
    elif caution_count > 0:
        route_risk = "Moderate"
    else:
        route_risk = "Low"

    flooded_roads = [e for e in evaluated_edges if e["status"] == "flooded"]
    caution_roads = [e for e in evaluated_edges if e["status"] == "caution"]
    detour_active = path != baseline_path

    avg_speed = 24.0 if caution_count > 0 else 38.0
    eta_minutes = round((total_distance_km / avg_speed) * 60.0) if total_distance_km > 0 else 0

    return {
        "origin": node_map[origin_id],
        "destination": node_map[destination_id],
        "algorithm_used": "A* (A-Star Heuristic)" if algorithm == "astar" else "Dijkstra Shortest Safe Path",
        "path_node_ids": path,
        "path_coordinates": [[node_map[n]["lat"], node_map[n]["lng"]] for n in path],
        "path_segments": path_segments,
        "baseline_path_ids": baseline_path,
        "detour_active": detour_active,
        "total_distance_km": round(total_distance_km, 1),
        "estimated_time_min": eta_minutes,
        "route_risk_level": route_risk,
        "flooded_roads_avoided": [r["road_name"] for r in flooded_roads],
        "flooded_count": len(flooded_roads),
        "caution_count": len(caution_roads),
        "all_nodes": list(node_map.values()),
        "all_edges": evaluated_edges,
    }
