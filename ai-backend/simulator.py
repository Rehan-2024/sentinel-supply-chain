"""
SENTINEL v6.4 — IoT Sensor Simulator
Simulates 3 shipments with realistic sensor data + anomaly injection.
"""

import json
import random
import time
import sys

import paho.mqtt.client as mqtt

# ─── Configuration ────────────────────────────────────────────────────
MQTT_HOST = "localhost"
MQTT_PORT = 1883

# ─── Shipment Definitions ────────────────────────────────────────────
SHIPMENTS = {
    "SH-441": {
        "route": "Mumbai-Delhi",
        "origin": "Mumbai",
        "destination": "Delhi",
        "start_lat": 19.076,
        "start_lng": 72.8777,
        "end_lat": 28.6139,
        "end_lng": 77.209,
    },
    "SH-442": {
        "route": "Delhi-Kolkata",
        "origin": "Delhi",
        "destination": "Kolkata",
        "start_lat": 28.6139,
        "start_lng": 77.209,
        "end_lat": 22.5726,
        "end_lng": 88.3639,
    },
    "SH-443": {
        "route": "Chennai-Bangalore",
        "origin": "Chennai",
        "destination": "Bangalore",
        "start_lat": 13.0827,
        "start_lng": 80.2707,
        "end_lat": 12.9716,
        "end_lng": 77.5946,
    },
}


def _interpolate_position(shipment: dict, progress: float) -> tuple[float, float]:
    """Linearly interpolate GPS position along route."""
    lat = shipment["start_lat"] + (shipment["end_lat"] - shipment["start_lat"]) * progress
    lng = shipment["start_lng"] + (shipment["end_lng"] - shipment["start_lng"]) * progress
    return round(lat, 4), round(lng, 4)


def main():
    """Run the IoT simulator."""
    print("=" * 60)
    print("  SENTINEL v6.4 — IoT Sensor Simulator")
    print("=" * 60)

    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)

    try:
        client.connect(MQTT_HOST, MQTT_PORT)
        client.loop_start()
        print(f"\n✅ Connected to MQTT broker at {MQTT_HOST}:{MQTT_PORT}\n")
    except Exception as e:
        print(f"\n❌ Failed to connect to MQTT broker: {e}")
        print("   Make sure Mosquitto is running on port 1883")
        sys.exit(1)

    start_time = time.time()
    iteration = 0
    sh442_stopped = False

    try:
        while True:
            elapsed = time.time() - start_time
            iteration += 1
            progress = min(1.0, elapsed / 300)  # Full route in 5 min

            print(f"\n--- Iteration {iteration} | Elapsed: {elapsed:.0f}s ---")

            for ship_id, ship_info in SHIPMENTS.items():
                # ── SH-442: Signal Lost after 60s ──
                if ship_id == "SH-442" and elapsed > 60:
                    if not sh442_stopped:
                        print(f"  📡 {ship_id}: SIGNAL LOST — stopped transmitting")
                        sh442_stopped = True
                    else:
                        print(f"  📡 {ship_id}: signal lost (no data)")
                    continue

                # ── SH-441: Anomaly after 30s ──
                if ship_id == "SH-441" and elapsed > 30:
                    temp = 14.7 + random.gauss(0, 0.3)
                    humidity = 82.0 + random.gauss(0, 2)
                    shock = 2.1 + random.gauss(0, 0.2)
                    status_icon = "🚨"
                    status_label = "ANOMALY"
                else:
                    # ── Normal readings ──
                    temp = random.gauss(5, 0.5)
                    humidity = random.gauss(45, 5)
                    shock = abs(random.gauss(0.1, 0.05))
                    status_icon = "✅"
                    status_label = "normal"

                lat, lng = _interpolate_position(ship_info, progress)

                payload = {
                    "shipment_id": ship_id,
                    "temp_celsius": round(temp, 2),
                    "humidity": round(humidity, 2),
                    "shock_g": round(shock, 3),
                    "lat": lat,
                    "lng": lng,
                    "timestamp": int(time.time()),
                }

                topic = f"sentinel/shipment/{ship_id}/sensors"
                client.publish(topic, json.dumps(payload), qos=1)

                print(
                    f"  {status_icon} {ship_id}: {status_label} "
                    f"temp={payload['temp_celsius']}°C "
                    f"humidity={payload['humidity']}% "
                    f"shock={payload['shock_g']}g "
                    f"@ ({lat}, {lng})"
                )

            time.sleep(2)

    except KeyboardInterrupt:
        print("\n\n🛑 Simulator stopped by user")
    finally:
        client.loop_stop()
        client.disconnect()
        print("Disconnected from MQTT broker")


if __name__ == "__main__":
    main()
