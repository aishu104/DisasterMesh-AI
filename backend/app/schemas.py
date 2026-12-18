from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field


RiskLevel = Literal["Low", "Moderate", "High", "Critical"]
PriorityLevel = Literal["Low", "Medium", "High", "Critical"]
NodeStatus = Literal["active", "failed", "degraded"]


class FloodPredictionRequest(BaseModel):
    village_id: str | None = Field(default=None, description="Optional village ID context")
    rainfall_mm: float = Field(..., ge=0, le=600, description="24h rainfall in millimeters")
    water_level_m: float = Field(..., ge=0, le=20, description="River water level in meters")
    river_rise_rate_mh: float = Field(default=0.25, ge=-2.0, le=5.0, description="River rise rate in m/hour")
    soil_moisture_pct: float = Field(default=68.0, ge=0, le=100, description="Soil saturation percentage")
    historical_flood_index: float = Field(default=0.5, ge=0, le=1.0, description="Historical vulnerability index 0..1")


class FloodPredictionResponse(BaseModel):
    village_id: str | None = None
    risk_level: RiskLevel
    risk_score: float = Field(..., ge=0, le=100)
    confidence: float = Field(..., ge=0, le=100)
    probabilities: dict[str, float]
    contributing_factors: list[str]
    model_info: dict[str, Any]
    data_label: str = "Synthetic Andhra Pradesh Monsoon Training Dataset (1,500 samples)"


class VillageCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    district: str = Field(..., min_length=2, max_length=100)
    state: str = Field(default="Andhra Pradesh", min_length=2, max_length=100)
    lat: float = Field(..., ge=-90, le=90)
    lng: float = Field(..., ge=-180, le=180)
    population: int = Field(..., ge=1, le=5_000_000)
    rainfall_mm: float = Field(..., ge=0, le=600)
    water_level_m: float = Field(..., ge=0, le=25)
    shelters_available: int = Field(..., ge=0, le=500)
    shelter_capacity: int = Field(..., ge=0, le=5_000_000)
    vulnerable_population: int | None = Field(default=None, ge=0, le=5_000_000)
    river_rise_rate_mh: float = Field(default=0.3, ge=-2.0, le=5.0)
    soil_moisture_pct: float = Field(default=72.0, ge=0, le=100)
    historical_flood_index: float = Field(default=0.5, ge=0, le=1.0)


class VillageEditRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    district: str | None = Field(default=None, min_length=2, max_length=100)
    state: str | None = Field(default=None, min_length=2, max_length=100)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    population: int | None = Field(default=None, ge=1, le=5_000_000)
    rainfall_mm: float | None = Field(default=None, ge=0, le=600)
    water_level_m: float | None = Field(default=None, ge=0, le=25)
    shelters_available: int | None = Field(default=None, ge=0, le=500)
    shelter_capacity: int | None = Field(default=None, ge=0, le=5_000_000)
    vulnerable_population: int | None = Field(default=None, ge=0, le=5_000_000)
    river_rise_rate_mh: float | None = Field(default=None, ge=-2.0, le=5.0)
    soil_moisture_pct: float | None = Field(default=None, ge=0, le=100)
    historical_flood_index: float | None = Field(default=None, ge=0, le=1.0)


class AffectedLocationCreateRequest(BaseModel):
    village_id: str = Field(..., min_length=1)
    name: str = Field(..., min_length=2, max_length=140)
    location_type: str = Field(..., min_length=2, max_length=80)
    lat: float = Field(..., ge=-90, le=90)
    lng: float = Field(..., ge=-180, le=180)
    estimated_affected: int = Field(..., ge=0, le=5_000_000)
    vulnerable_population: int = Field(..., ge=0, le=5_000_000)
    flood_water_level_m: float = Field(..., ge=0, le=25)
    risk_level: RiskLevel = "Moderate"
    description: str = Field(default="", max_length=500)


class AffectedLocationUpdateRequest(BaseModel):
    village_id: str | None = Field(default=None, min_length=1)
    name: str | None = Field(default=None, min_length=2, max_length=140)
    location_type: str | None = Field(default=None, min_length=2, max_length=80)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    estimated_affected: int | None = Field(default=None, ge=0, le=5_000_000)
    vulnerable_population: int | None = Field(default=None, ge=0, le=5_000_000)
    flood_water_level_m: float | None = Field(default=None, ge=0, le=25)
    risk_level: RiskLevel | None = None
    description: str | None = Field(default=None, max_length=500)


class NodeFailureRequest(BaseModel):
    node_id: str = Field(..., description="ID of the virtual AI node to fail")
    reason: str = Field(default="Simulated power/link outage", max_length=200)


class NodeRecoverRequest(BaseModel):
    node_id: str = Field(..., description="ID of the virtual AI node to recover")


class VillageUpdateItem(BaseModel):
    village_id: str
    rainfall_mm: float | None = Field(default=None, ge=0, le=600)
    water_level_m: float | None = Field(default=None, ge=0, le=25)
    soil_moisture_pct: float | None = Field(default=None, ge=0, le=100)
    shelters_available: int | None = Field(default=None, ge=0, le=500)


class SimulationUpdateRequest(BaseModel):
    internet_connected: bool | None = None
    preset: Literal["andhra_default", "extreme_cyclone", "normal_monsoon"] | None = None
    villages: list[VillageUpdateItem] | None = None
    anomaly_node_id: str | None = Field(
        default=None,
        description="Optional node ID to inject a suspicious/conflicting sensor reading for trust testing",
    )
    clear_anomaly: bool = False


class TrustAnomalyRequest(BaseModel):
    node_id: str = Field(..., description="Target node to test with conflicting synthetic telemetry")
    injected_rainfall_mm: float | None = Field(default=None, ge=0, le=600)
    injected_water_level_m: float | None = Field(default=None, ge=0, le=25)


class RouteRequest(BaseModel):
    origin_id: str = "village_a"
    destination_id: str = "shelter_hub_1"
    algorithm: Literal["dijkstra", "astar"] = "astar"


class SyncResponse(BaseModel):
    success: bool
    synced_count: int
    remaining_pending: int
    internet_connected: bool
    message: str
    synced_at: str | None = None
