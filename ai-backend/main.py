"""
SENTINEL v6.4 — FastAPI Backend Core
Handles REST API, WebSocket, MQTT integration, and database operations.
"""

import asyncio
import json
import logging
import os
import time
from contextlib import asynccontextmanager
from typing import Any

import paho.mqtt.client as mqtt
from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import Column, Float, Integer, String, DateTime, ForeignKey, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

import ml_engine
import eta_engine
from websocket_manager import manager

# ─── Configuration ────────────────────────────────────────────────────
load_dotenv()
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(name)s] %(message)s")
logger = logging.getLogger("sentinel.main")

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql+asyncpg://sentinel:sentinel@localhost:5432/sentinel_db",
)
MQTT_HOST = os.getenv("MQTT_HOST", "localhost")
MQTT_PORT = int(os.getenv("MQTT_PORT", "1883"))

# ─── Database Setup ───────────────────────────────────────────────────
engine = create_async_engine(DATABASE_URL, echo=False)
async_session = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


class Shipment(Base):
    __tablename__ = "shipments"
    id = Column(String, primary_key=True)
    route = Column(String, nullable=False)
    origin = Column(String, nullable=False)
    destination = Column(String, nullable=False)
    lat = Column(Float, nullable=False, default=0.0)
    lng = Column(Float, nullable=False, default=0.0)
    status = Column(String, nullable=False, default="normal")
    created_at = Column(DateTime, server_default=text("NOW()"))


class SensorReading(Base):
    __tablename__ = "sensor_readings"
    id = Column(Integer, primary_key=True, autoincrement=True)
    shipment_id = Column(String, ForeignKey("shipments.id", ondelete="CASCADE"), nullable=False)
    temp_celsius = Column(Float, nullable=False)
    humidity = Column(Float, nullable=False)
    shock_g = Column(Float, nullable=False)
    risk_score = Column(Float, nullable=False, default=0.0)
    created_at = Column(DateTime, server_default=text("NOW()"))


class DisruptionEvent(Base):
    __tablename__ = "disruption_events"
    id = Column(Integer, primary_key=True, autoincrement=True)
    shipment_id = Column(String, nullable=False)
    risk_score = Column(Float, nullable=False)
    algo_tx_id = Column(String, nullable=True)
    created_at = Column(DateTime, server_default=text("NOW()"))


# ─── MQTT Client ──────────────────────────────────────────────────────
mqtt_client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
_event_loop: asyncio.AbstractEventLoop | None = None


def _on_mqtt_connect(client, userdata, flags, reason_code, properties):
    """Subscribe to sensor topics on successful connection."""
    logger.info(f"✅ MQTT connected (rc={reason_code})")
    client.subscribe("sentinel/shipment/+/sensors", qos=1)
    logger.info("📡 Subscribed to sentinel/shipment/+/sensors")


def _on_mqtt_message(client, userdata, msg):
    """
    Handle incoming MQTT sensor data.
    Runs in MQTT thread — schedules async work on the main event loop.
    """
    try:
        payload = json.loads(msg.payload.decode())
        shipment_id = payload.get("shipment_id", "unknown")

        # Run the async processing on the main event loop
        if _event_loop and _event_loop.is_running():
            asyncio.run_coroutine_threadsafe(
                _process_sensor_data(payload), _event_loop
            )
        else:
            logger.warning("Event loop not available for async processing")

    except json.JSONDecodeError:
        logger.error(f"Invalid JSON from MQTT: {msg.payload}")
    except Exception as e:
        logger.error(f"MQTT message handling error: {e}")


async def _process_sensor_data(payload: dict[str, Any]):
    """Process sensor data: ML analysis → DB save → WebSocket broadcast."""
    shipment_id = payload.get("shipment_id", "unknown")
    temp = payload.get("temp_celsius", 0.0)
    humidity = payload.get("humidity", 0.0)
    shock = payload.get("shock_g", 0.0)
    lat = payload.get("lat", 0.0)
    lng = payload.get("lng", 0.0)

    # 1. ML Analysis
    result = ml_engine.analyze(shipment_id, temp, humidity, shock, lat, lng)
    risk_score = result["risk_score"]
    status = result["status"]

    # 2. Save to database
    try:
        async with async_session() as session:
            async with session.begin():
                # Save sensor reading
                reading = SensorReading(
                    shipment_id=shipment_id,
                    temp_celsius=temp,
                    humidity=humidity,
                    shock_g=shock,
                    risk_score=risk_score,
                )
                session.add(reading)

                # Update shipment status and position
                await session.execute(
                    text(
                        "UPDATE shipments SET status = :status, lat = :lat, lng = :lng "
                        "WHERE id = :id"
                    ),
                    {"status": status, "lat": lat, "lng": lng, "id": shipment_id},
                )

                # Create disruption event if critical
                if risk_score > 0.75:
                    event = DisruptionEvent(
                        shipment_id=shipment_id,
                        risk_score=risk_score,
                    )
                    session.add(event)
                    logger.warning(
                        f"🚨 CRITICAL: {shipment_id} risk={risk_score} temp={temp}°C"
                    )

    except Exception as e:
        logger.error(f"Database save error: {e}")

    # 3. Broadcast via WebSocket
    ws_payload = {
        "type": "sensor_update",
        "shipment_id": shipment_id,
        "risk_score": risk_score,
        "temp_celsius": temp,
        "lat": lat,
        "lng": lng,
        "status": status,
        "algo_tx_id": None,
        "timestamp": int(time.time()),
    }
    await manager.broadcast(ws_payload)


mqtt_client.on_connect = _on_mqtt_connect
mqtt_client.on_message = _on_mqtt_message


# ─── App Lifespan ─────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage startup/shutdown of MQTT and database."""
    global _event_loop
    _event_loop = asyncio.get_running_loop()

    # Start MQTT (threaded — non-blocking)
    try:
        mqtt_client.connect(MQTT_HOST, MQTT_PORT, keepalive=60)
        mqtt_client.loop_start()  # ← THREADED, not loop_forever()
        logger.info(f"🔌 MQTT connecting to {MQTT_HOST}:{MQTT_PORT}")
    except Exception as e:
        logger.warning(f"MQTT connection failed (broker may not be running): {e}")

    logger.info("🚀 SENTINEL v6.4 backend started")
    yield

    # Shutdown
    mqtt_client.loop_stop()
    mqtt_client.disconnect()
    await engine.dispose()
    logger.info("🛑 SENTINEL backend stopped")


# ─── FastAPI App ──────────────────────────────────────────────────────
app = FastAPI(
    title="SENTINEL v6.4 — Supply Chain Intelligence",
    version="6.4.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://frontend:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── REST Endpoints ──────────────────────────────────────────────────
@app.get("/api/health")
async def health():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "service": "SENTINEL v6.4",
        "timestamp": int(time.time()),
    }


@app.get("/api/shipments")
async def get_shipments():
    """Get all shipments with their current status."""
    async with async_session() as session:
        result = await session.execute(text("SELECT * FROM shipments ORDER BY id"))
        rows = result.mappings().all()
        return [dict(row) for row in rows]


@app.get("/api/disruption-events")
async def get_disruption_events():
    """Get all disruption events, newest first."""
    async with async_session() as session:
        result = await session.execute(
            text("SELECT * FROM disruption_events ORDER BY created_at DESC LIMIT 50")
        )
        rows = result.mappings().all()
        return [dict(row) for row in rows]


@app.get("/api/sensor-readings/{shipment_id}")
async def get_sensor_readings(shipment_id: str):
    """Get recent sensor readings for a specific shipment."""
    async with async_session() as session:
        result = await session.execute(
            text(
                "SELECT * FROM sensor_readings WHERE shipment_id = :sid "
                "ORDER BY created_at DESC LIMIT 50"
            ),
            {"sid": shipment_id},
        )
        rows = result.mappings().all()
        return [dict(row) for row in rows]


@app.get("/api/eta/{shipment_id}")
async def get_eta(shipment_id: str):
    """Get ETA and reroute options for a shipment."""
    routes = {
        "SH-441": ("Mumbai", "Delhi"),
        "SH-442": ("Delhi", "Kolkata"),
        "SH-443": ("Chennai", "Bangalore"),
    }
    if shipment_id not in routes:
        return {"error": "Shipment not found"}

    origin, dest = routes[shipment_id]
    current_eta = eta_engine.estimate_eta(origin, dest)
    reroute_options = eta_engine.get_reroute_options(shipment_id)

    return {
        "shipment_id": shipment_id,
        "current_eta": current_eta,
        "reroute_options": reroute_options,
    }


@app.post("/api/simulate-anomaly")
async def simulate_anomaly():
    """Manually trigger an anomaly on SH-441 for demo purposes."""
    payload = {
        "shipment_id": "SH-441",
        "temp_celsius": 14.7,
        "humidity": 82.0,
        "shock_g": 2.1,
        "lat": 19.13,
        "lng": 72.91,
    }
    await _process_sensor_data(payload)
    return {
        "status": "anomaly_triggered",
        "shipment_id": "SH-441",
        "temp_celsius": 14.7,
        "message": "🚨 Anomaly injected on SH-441",
    }


@app.post("/api/actions/reroute")
async def action_reroute(payload: dict[str, Any] = {}):
    """Handle reroute approval from the action panel."""
    shipment_id = payload.get("shipment_id", "SH-441")
    action = payload.get("action", "approve_reroute")

    logger.info(f"🔄 Action received: {action} for {shipment_id}")

    # Get reroute info
    reroute_options = eta_engine.get_reroute_options(shipment_id)
    selected_route = reroute_options[0] if reroute_options else None

    # Update shipment status
    try:
        async with async_session() as session:
            async with session.begin():
                await session.execute(
                    text("UPDATE shipments SET status = :status WHERE id = :id"),
                    {"status": "rerouted", "id": shipment_id},
                )
    except Exception as e:
        logger.error(f"Failed to update shipment: {e}")

    # Broadcast action to dashboard
    await manager.broadcast({
        "type": "action_update",
        "shipment_id": shipment_id,
        "action": action,
        "reroute": selected_route,
        "timestamp": int(time.time()),
    })

    return {
        "status": "approved",
        "shipment_id": shipment_id,
        "action": action,
        "reroute": selected_route,
    }


@app.post("/api/actions/alert-driver")
async def action_alert_driver(payload: dict[str, Any] = {}):
    """Send alert to driver."""
    shipment_id = payload.get("shipment_id", "SH-441")
    logger.info(f"📱 Alert driver for {shipment_id}")

    await manager.broadcast({
        "type": "action_update",
        "shipment_id": shipment_id,
        "action": "alert_driver",
        "message": "Driver has been alerted",
        "timestamp": int(time.time()),
    })

    return {"status": "driver_alerted", "shipment_id": shipment_id}


@app.post("/api/actions/escalate")
async def action_escalate(payload: dict[str, Any] = {}):
    """Escalate to management (Tier 2)."""
    shipment_id = payload.get("shipment_id", "SH-441")
    logger.info(f"⬆️ Escalation for {shipment_id}")

    await manager.broadcast({
        "type": "action_update",
        "shipment_id": shipment_id,
        "action": "escalate",
        "message": "Escalated to management",
        "timestamp": int(time.time()),
    })

    return {"status": "escalated", "shipment_id": shipment_id}


# ─── WebSocket Endpoint ──────────────────────────────────────────────
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """Real-time WebSocket endpoint for dashboard updates."""
    await manager.connect(websocket)
    try:
        while True:
            # Keep connection alive, listen for client messages
            data = await websocket.receive_text()
            # Client can send ping/pong or commands
            if data == "ping":
                await manager.send_personal(websocket, {"type": "pong"})
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)


# ─── Run ──────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
