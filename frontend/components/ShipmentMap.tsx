"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Shipment } from "@/types/shipment";

interface ShipmentMapProps {
  shipments: Shipment[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const STATUS_COLORS: Record<string, string> = {
  normal: "#10b981",
  warning: "#f59e0b",
  critical: "#ef4444",
  signal_lost_estimating: "#6b7280",
  rerouted: "#6366f1",
};

function createMarkerIcon(status: string) {
  const color = STATUS_COLORS[status] || STATUS_COLORS.normal;
  const isCritical = status === "critical";

  const pulseRing = isCritical
    ? `<div style="position:absolute;top:50%;left:50%;width:100%;height:100%;transform:translate(-50%,-50%);border-radius:50%;background:${color};animation:leaflet-pulse 2s ease-out infinite;"></div>
       <div style="position:absolute;top:50%;left:50%;width:100%;height:100%;transform:translate(-50%,-50%);border-radius:50%;background:${color};animation:leaflet-pulse 2s ease-out 0.6s infinite;"></div>`
    : "";

  return L.divIcon({
    className: "custom-marker-wrapper",
    html: `
      <div style="position:relative;width:18px;height:18px;">
        ${pulseRing}
        <div style="
          position:relative;
          z-index:2;
          width:18px;
          height:18px;
          border-radius:50%;
          background:${color};
          border:2px solid rgba(255,255,255,0.85);
          box-shadow:0 0 8px ${color}88;
          cursor:pointer;
        "></div>
      </div>
    `,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

export default function ShipmentMap({ shipments, selectedId, onSelect }: ShipmentMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  // Initialize map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [20.5937, 78.9629], // Center of India
      zoom: 5,
      zoomControl: false,
      attributionControl: false,
    });

    // Dark tile layer — free, no API key
    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
      {
        subdomains: "abcd",
        maxZoom: 19,
      }
    ).addTo(map);

    // Zoom control bottom-right
    L.control.zoom({ position: "bottomright" }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  // Update markers when shipments change
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;
    const existingIds = new Set(markersRef.current.keys());

    shipments.forEach((ship) => {
      const existing = markersRef.current.get(ship.id);

      if (existing) {
        existing.setLatLng([ship.lat, ship.lng]);
        existing.setIcon(createMarkerIcon(ship.status));
        existingIds.delete(ship.id);
      } else {
        const marker = L.marker([ship.lat, ship.lng], {
          icon: createMarkerIcon(ship.status),
        })
          .addTo(map)
          .bindTooltip(
            `<div style="font-family:'JetBrains Mono',monospace;font-weight:700;font-size:12px;">${ship.id}</div>
             <div style="font-size:11px;color:#94a3b8;">${ship.origin} → ${ship.destination}</div>`,
            {
              direction: "top",
              offset: [0, -12],
              className: "sentinel-tooltip",
            }
          )
          .on("click", () => onSelect(ship.id));

        markersRef.current.set(ship.id, marker);
      }
    });

    // Remove stale markers
    existingIds.forEach((id) => {
      const m = markersRef.current.get(id);
      if (m) {
        m.remove();
        markersRef.current.delete(id);
      }
    });
  }, [shipments, onSelect]);

  // Fly to selected shipment
  useEffect(() => {
    if (!mapRef.current || !selectedId) return;
    const ship = shipments.find((s) => s.id === selectedId);
    if (ship) {
      mapRef.current.flyTo([ship.lat, ship.lng], 7, { duration: 1.2 });
    }
  }, [selectedId, shipments]);

  return (
    <div className="map-area glass-panel">
      {/* Legend */}
      <div className="map-overlay">
        {Object.entries({ Normal: "#10b981", Warning: "#f59e0b", Critical: "#ef4444", Lost: "#6b7280" }).map(
          ([label, color]) => (
            <div className="map-overlay-chip" key={label}>
              <span className="chip-dot" style={{ background: color }} />
              {label}
            </div>
          )
        )}
      </div>

      <div
        ref={mapContainerRef}
        className="map-container"
        style={{ width: "100%", height: "100%" }}
      />

      {/* Inject pulse animation */}
      <style jsx global>{`
        .custom-marker-wrapper {
          background: transparent !important;
          border: none !important;
        }
        @keyframes leaflet-pulse {
          0% { transform: translate(-50%, -50%) scale(1); opacity: 0.6; }
          100% { transform: translate(-50%, -50%) scale(3.5); opacity: 0; }
        }
        .sentinel-tooltip {
          background: rgba(10, 14, 26, 0.92) !important;
          border: 1px solid rgba(99, 102, 241, 0.25) !important;
          border-radius: 8px !important;
          padding: 8px 12px !important;
          box-shadow: 0 4px 16px rgba(0,0,0,0.5) !important;
          color: #f1f5f9 !important;
        }
        .sentinel-tooltip::before {
          border-top-color: rgba(10, 14, 26, 0.92) !important;
        }
        .leaflet-container {
          background: #0a0e1a !important;
        }
      `}</style>
    </div>
  );
}
