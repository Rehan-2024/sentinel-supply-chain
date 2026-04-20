"""
SENTINEL v6.4 — ETA Impact Engine
Calculates estimated arrival times and reroute delay impacts.
"""

import logging
from typing import Any

logger = logging.getLogger("sentinel.eta")

# ─── Constants ────────────────────────────────────────────────────────
TRUCK_SPEED_KMH = 55.0

# ─── Predefined Route Distances (km) ─────────────────────────────────
ROUTE_DISTANCES: dict[str, dict[str, float]] = {
    "Mumbai": {
        "Delhi": 1400,
        "Kolkata": 2050,
        "Chennai": 1330,
        "Bangalore": 980,
        "Hyderabad": 710,
        "Pune": 150,
        "Ahmedabad": 524,
    },
    "Delhi": {
        "Mumbai": 1400,
        "Kolkata": 1530,
        "Chennai": 2180,
        "Bangalore": 2150,
        "Hyderabad": 1550,
        "Pune": 1420,
        "Ahmedabad": 940,
    },
    "Kolkata": {
        "Mumbai": 2050,
        "Delhi": 1530,
        "Chennai": 1660,
        "Bangalore": 1870,
        "Hyderabad": 1490,
    },
    "Chennai": {
        "Mumbai": 1330,
        "Delhi": 2180,
        "Kolkata": 1660,
        "Bangalore": 350,
        "Hyderabad": 630,
    },
    "Bangalore": {
        "Mumbai": 980,
        "Delhi": 2150,
        "Kolkata": 1870,
        "Chennai": 350,
        "Hyderabad": 570,
    },
    "Hyderabad": {
        "Mumbai": 710,
        "Delhi": 1550,
        "Kolkata": 1490,
        "Chennai": 630,
        "Bangalore": 570,
    },
}

# ─── Reroute Alternatives ────────────────────────────────────────────
REROUTE_OPTIONS: dict[str, list[dict[str, str]]] = {
    "SH-441": [
        {"route": "Mumbai-Ahmedabad-Delhi", "origin": "Mumbai", "waypoint": "Ahmedabad", "destination": "Delhi"},
        {"route": "Mumbai-Pune-Hyderabad-Delhi", "origin": "Mumbai", "waypoint": "Hyderabad", "destination": "Delhi"},
    ],
    "SH-442": [
        {"route": "Delhi-Hyderabad-Kolkata", "origin": "Delhi", "waypoint": "Hyderabad", "destination": "Kolkata"},
    ],
    "SH-443": [
        {"route": "Chennai-Hyderabad-Bangalore", "origin": "Chennai", "waypoint": "Hyderabad", "destination": "Bangalore"},
    ],
}


def _get_distance(origin: str, destination: str) -> float:
    """Get distance between two cities in km."""
    if origin in ROUTE_DISTANCES and destination in ROUTE_DISTANCES[origin]:
        return ROUTE_DISTANCES[origin][destination]
    if destination in ROUTE_DISTANCES and origin in ROUTE_DISTANCES[destination]:
        return ROUTE_DISTANCES[destination][origin]
    logger.warning(f"No distance data for {origin} → {destination}, using default")
    return 1500.0  # Default fallback


def estimate_eta(origin: str, destination: str) -> dict[str, Any]:
    """
    Estimate time of arrival for a route.

    Returns:
        dict with distance_km, speed_kmh, eta_hours
    """
    distance = _get_distance(origin, destination)
    eta_hours = round(distance / TRUCK_SPEED_KMH, 2)

    return {
        "origin": origin,
        "destination": destination,
        "distance_km": distance,
        "speed_kmh": TRUCK_SPEED_KMH,
        "eta_hours": eta_hours,
    }


def calculate_delay(
    old_origin: str,
    old_destination: str,
    new_origin: str,
    new_waypoint: str,
    new_destination: str,
) -> dict[str, Any]:
    """
    Calculate delay impact when rerouting through a waypoint.

    Returns:
        dict with original_eta, new_eta, delay_hours
    """
    original_distance = _get_distance(old_origin, old_destination)
    new_distance = (
        _get_distance(new_origin, new_waypoint)
        + _get_distance(new_waypoint, new_destination)
    )

    original_eta = round(original_distance / TRUCK_SPEED_KMH, 2)
    new_eta = round(new_distance / TRUCK_SPEED_KMH, 2)
    delay_hours = round(new_eta - original_eta, 2)

    return {
        "original_route": f"{old_origin}-{old_destination}",
        "new_route": f"{new_origin}-{new_waypoint}-{new_destination}",
        "original_distance_km": original_distance,
        "new_distance_km": new_distance,
        "original_eta_hours": original_eta,
        "new_eta_hours": new_eta,
        "delay_hours": delay_hours,
    }


def get_reroute_options(shipment_id: str) -> list[dict[str, Any]]:
    """
    Get reroute alternatives with ETA impact for a shipment.

    Returns:
        List of reroute options with delay calculations
    """
    options = REROUTE_OPTIONS.get(shipment_id, [])
    results = []

    # Determine original route from shipment ID
    original_routes = {
        "SH-441": ("Mumbai", "Delhi"),
        "SH-442": ("Delhi", "Kolkata"),
        "SH-443": ("Chennai", "Bangalore"),
    }

    if shipment_id not in original_routes:
        return []

    orig_origin, orig_dest = original_routes[shipment_id]

    for opt in options:
        delay_info = calculate_delay(
            orig_origin, orig_dest,
            opt["origin"], opt["waypoint"], opt["destination"],
        )
        delay_info["route_name"] = opt["route"]
        results.append(delay_info)

    return results
