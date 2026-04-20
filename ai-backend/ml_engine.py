"""
SENTINEL v6.4 — ML Anomaly Detection Engine
Uses IsolationForest with per-shipment temp_history buffer.
"""

import collections
import logging
import time
from typing import Any

import httpx
import numpy as np
from sklearn.ensemble import IsolationForest

logger = logging.getLogger("sentinel.ml")

# ─── Per-Shipment Temperature History ─────────────────────────────────
# Sliding window of last 10 readings per shipment for trend analysis
temp_history: dict[str, collections.deque] = {}

# ─── IsolationForest Model ────────────────────────────────────────────
# Pre-trained on synthetic "normal" data
_normal_data = np.array(
    [
        [5.0 + np.random.normal(0, 0.5), 45 + np.random.normal(0, 5), 0.1 + np.random.normal(0, 0.05)]
        for _ in range(200)
    ]
)

model = IsolationForest(
    n_estimators=100,
    contamination=0.1,
    random_state=42,
)
model.fit(_normal_data)
logger.info("IsolationForest model trained on synthetic normal data")

# ─── n8n Webhook URL ──────────────────────────────────────────────────
N8N_WEBHOOK_URL = "http://n8n:5678/webhook/sentinel-alert"


def _get_history(shipment_id: str) -> collections.deque:
    """Get or create the temp_history deque for a shipment."""
    if shipment_id not in temp_history:
        temp_history[shipment_id] = collections.deque(maxlen=10)
    return temp_history[shipment_id]


def analyze(
    shipment_id: str,
    temp_celsius: float,
    humidity: float,
    shock_g: float,
    lat: float,
    lng: float,
) -> dict[str, Any]:
    """
    Analyze a sensor reading for anomalies.

    Returns:
        dict with risk_score, status, and temp_history
    """
    # Update temp history
    history = _get_history(shipment_id)
    history.append(temp_celsius)

    # Build feature vector
    features = np.array([[temp_celsius, humidity, shock_g]])

    # IsolationForest: score_samples returns negative scores
    # More negative = more anomalous
    raw_score = model.score_samples(features)[0]

    # Normalize to 0-1 range (higher = more risky)
    # Typical range: -0.6 (normal) to -0.2 (very anomalous)
    risk_score = max(0.0, min(1.0, 1.0 - (raw_score + 0.5) * 2))

    # Add trend penalty: if last 3 readings are all rising, increase risk
    if len(history) >= 3:
        recent = list(history)[-3:]
        if all(recent[i] < recent[i + 1] for i in range(len(recent) - 1)):
            trend_penalty = 0.1
            risk_score = min(1.0, risk_score + trend_penalty)

    # Determine status
    if risk_score > 0.75:
        status = "critical"
    elif risk_score > 0.5:
        status = "warning"
    else:
        status = "normal"

    result = {
        "shipment_id": shipment_id,
        "risk_score": round(risk_score, 3),
        "status": status,
        "temp_celsius": temp_celsius,
        "humidity": humidity,
        "shock_g": shock_g,
        "lat": lat,
        "lng": lng,
        "temp_history": list(history),
        "timestamp": int(time.time()),
    }

    # Fire webhook if critical
    if risk_score > 0.75:
        _fire_webhook(result)

    return result


def _fire_webhook(payload: dict[str, Any]):
    """POST alert to n8n webhook (non-blocking best-effort)."""
    try:
        with httpx.Client(timeout=5.0) as client:
            resp = client.post(N8N_WEBHOOK_URL, json=payload)
            logger.info(
                f"🔔 Webhook fired for {payload['shipment_id']} "
                f"(risk={payload['risk_score']}) → {resp.status_code}"
            )
    except Exception as e:
        logger.warning(f"Webhook failed (n8n may not be running): {e}")
