from __future__ import annotations

from typing import Any
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split

RISK_CLASSES = ["Low", "Moderate", "High", "Critical"]
FEATURE_NAMES = [
    "rainfall_mm",
    "water_level_m",
    "river_rise_rate_mh",
    "soil_moisture_pct",
    "historical_flood_index",
]


class FloodMLPredictor:
    """Scikit-learn flood risk predictor trained on clearly labeled synthetic hydrological data."""

    def __init__(self) -> None:
        self.model = RandomForestClassifier(
            n_estimators=120,
            max_depth=8,
            random_state=42,
        )
        self.accuracy: float = 0.0
        self.sample_count: int = 1500
        self.feature_importances: dict[str, float] = {}
        self.is_trained: bool = False
        self._train_synthetic_model()

    def _train_synthetic_model(self) -> None:
        rng = np.random.default_rng(42)
        n = self.sample_count

        rainfall = rng.uniform(0, 320, n)
        water_level = rng.uniform(1.0, 11.5, n)
        rise_rate = rng.uniform(-0.2, 1.5, n)
        soil_moisture = rng.uniform(25.0, 99.0, n)
        hist_index = rng.uniform(0.05, 0.95, n)

        # Synthetic hydrological composite severity index (0..100+) with realistic noise
        composite = (
            (rainfall / 3.0) * 0.42
            + (water_level * 8.5) * 0.38
            + (np.maximum(rise_rate, 0) * 28.0) * 0.10
            + (soil_moisture * 0.35) * 0.06
            + (hist_index * 30.0) * 0.04
            + rng.normal(0, 3.8, n)
        )

        # Map composite score into 4 discrete risk classes
        labels = np.zeros(n, dtype=int)
        labels[composite >= 26.0] = 1  # Moderate
        labels[composite >= 48.0] = 2  # High
        labels[composite >= 70.0] = 3  # Critical

        X = np.column_stack([rainfall, water_level, rise_rate, soil_moisture, hist_index])
        X_train, X_test, y_train, y_test = train_test_split(
            X, labels, test_size=0.2, random_state=42, stratify=labels
        )

        self.model.fit(X_train, y_train)
        preds = self.model.predict(X_test)
        self.accuracy = round(float(accuracy_score(y_test, preds)) * 100.0, 2)
        self.feature_importances = {
            name: round(float(imp) * 100.0, 2)
            for name, imp in zip(FEATURE_NAMES, self.model.feature_importances_)
        }
        self.is_trained = True

    def predict(
        self,
        rainfall_mm: float,
        water_level_m: float,
        river_rise_rate_mh: float = 0.25,
        soil_moisture_pct: float = 68.0,
        historical_flood_index: float = 0.5,
    ) -> dict[str, Any]:
        features = np.array(
            [
                [
                    float(rainfall_mm),
                    float(water_level_m),
                    float(river_rise_rate_mh),
                    float(soil_moisture_pct),
                    float(historical_flood_index),
                ]
            ]
        )
        proba = self.model.predict_proba(features)[0]
        class_idx = int(np.argmax(proba))
        risk_level = RISK_CLASSES[class_idx]
        confidence = round(float(proba[class_idx]) * 100.0, 1)

        # Weighted risk score 0..100
        weights = np.array([15.0, 45.0, 75.0, 96.0])
        risk_score = round(float(np.dot(proba, weights)), 1)

        factors: list[str] = []
        if rainfall_mm >= 180:
            factors.append(f"Extreme rainfall ({rainfall_mm:.1f} mm/24h)")
        elif rainfall_mm >= 90:
            factors.append(f"Elevated rainfall ({rainfall_mm:.1f} mm/24h)")
        if water_level_m >= 7.5:
            factors.append(f"River above danger mark ({water_level_m:.2f} m)")
        elif water_level_m >= 5.0:
            factors.append(f"River approaching warning threshold ({water_level_m:.2f} m)")
        if river_rise_rate_mh >= 0.45:
            factors.append(f"Rapid river surge (+{river_rise_rate_mh:.2f} m/h)")
        if soil_moisture_pct >= 80:
            factors.append(f"Saturated runoff soil ({soil_moisture_pct:.0f}%)")
        if not factors:
            factors.append("Rainfall and river gauge within normal seasonal envelope")

        return {
            "risk_level": risk_level,
            "risk_score": risk_score,
            "confidence": confidence,
            "probabilities": {
                cls: round(float(p) * 100.0, 1) for cls, p in zip(RISK_CLASSES, proba)
            },
            "contributing_factors": factors,
            "model_info": {
                "algorithm": "RandomForestClassifier (Scikit-learn)",
                "training_samples": self.sample_count,
                "validation_accuracy_pct": self.accuracy,
                "feature_importances_pct": self.feature_importances,
            },
            "data_label": "Synthetic Andhra Pradesh Monsoon Training Dataset (1,500 samples)",
        }


flood_predictor = FloodMLPredictor()
