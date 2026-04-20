"""
SENTINEL v6.4 — WebSocket Connection Manager
Handles real-time broadcast to all connected dashboard clients.
"""

import json
import logging
from typing import Any
from fastapi import WebSocket

logger = logging.getLogger("sentinel.websocket")


class ConnectionManager:
    """Manages WebSocket connections and broadcasts sensor updates."""

    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        """Accept and register a new WebSocket connection."""
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(
            f"Client connected. Total connections: {len(self.active_connections)}"
        )

    def disconnect(self, websocket: WebSocket):
        """Remove a WebSocket connection from the active list."""
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        logger.info(
            f"Client disconnected. Total connections: {len(self.active_connections)}"
        )

    async def broadcast(self, data: dict[str, Any]):
        """
        Broadcast a message to all connected clients.

        Expected payload contract:
        {
            "type": "sensor_update",
            "shipment_id": "SH-441",
            "risk_score": 0.89,
            "temp_celsius": 14.7,
            "lat": 19.13,
            "lng": 72.91,
            "status": "critical",
            "algo_tx_id": null,
            "timestamp": 1234567890
        }
        """
        message = json.dumps(data)
        disconnected = []

        for connection in self.active_connections:
            try:
                await connection.send_text(message)
            except Exception:
                disconnected.append(connection)

        # Clean up broken connections
        for conn in disconnected:
            self.disconnect(conn)

    async def send_personal(self, websocket: WebSocket, data: dict[str, Any]):
        """Send a message to a specific client."""
        try:
            await websocket.send_text(json.dumps(data))
        except Exception:
            self.disconnect(websocket)


# Singleton instance
manager = ConnectionManager()
