"use client";

import React, { useState } from "react";
import type { Shipment } from "@/types/shipment";
import StatusBadge from "./StatusBadge";

interface SidebarProps {
  shipments: Shipment[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  isConnected: boolean;
  onSimulate: () => void;
}

export default function Sidebar({
  shipments,
  selectedId,
  onSelect,
  isConnected,
  onSimulate,
}: SidebarProps) {
  const [simulating, setSimulating] = useState(false);

  const handleSimulate = async () => {
    setSimulating(true);
    await onSimulate();
    setTimeout(() => setSimulating(false), 1500);
  };

  return (
    <div className="sidebar glass-panel">
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <h1>⬡ SENTINEL</h1>
          <span className="version">v6.4</span>
        </div>

        <div className="ws-status">
          <span className={`dot ${isConnected ? "connected" : "disconnected"}`} />
          {isConnected ? "Live connected" : "Reconnecting..."}
        </div>

        <button
          className="simulate-btn"
          onClick={handleSimulate}
          disabled={simulating}
          id="btn-simulate-anomaly"
        >
          {simulating ? (
            <>
              <span className="spinner" style={{ display: "inline-block", width: 14, height: 14 }} /> Injecting...
            </>
          ) : (
            "🚨 Simulate Anomaly"
          )}
        </button>
      </div>

      <div className="shipment-list">
        {shipments.map((ship) => (
          <div
            key={ship.id}
            className={`shipment-card ${selectedId === ship.id ? "selected" : ""} ${
              ship.status === "critical" ? "critical-card" : ""
            }`}
            onClick={() => onSelect(ship.id)}
            id={`shipment-card-${ship.id}`}
          >
            <div className="shipment-card-header">
              <span className="shipment-card-id">{ship.id}</span>
              <StatusBadge status={ship.status} />
            </div>
            <div className="shipment-card-route">
              {ship.origin} → {ship.destination}
            </div>
            <div className="shipment-card-stats">
              <span>🌡️ {ship.temp_celsius?.toFixed(1) ?? "--"}°C</span>
              <span>⚠️ {((ship.risk_score ?? 0) * 100).toFixed(0)}%</span>
              <span>📍 {ship.lat?.toFixed(2)}, {ship.lng?.toFixed(2)}</span>
            </div>
          </div>
        ))}

        {shipments.length === 0 && (
          <div style={{ textAlign: "center", color: "var(--text-muted)", padding: "40px 0" }}>
            <p style={{ fontSize: 32, marginBottom: 8 }}>📦</p>
            <p style={{ fontSize: 13 }}>Waiting for shipment data...</p>
          </div>
        )}
      </div>
    </div>
  );
}
