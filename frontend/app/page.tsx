"use client";

import React, { useState, useCallback, useEffect } from "react";
import dynamic from "next/dynamic";
import type { Shipment } from "@/types/shipment";
import type { WSMessage, AlertItem } from "@/types/event";
import { useSentinelWebSocket } from "@/hooks/useWebSocket";
import { getShipments, simulateAnomaly } from "@/lib/api";
import AlertTicker from "@/components/AlertTicker";
import Sidebar from "@/components/Sidebar";
import ActionPanel from "@/components/ActionPanel";
import RiskChart from "@/components/RiskChart";

// Dynamic import for Mapbox (needs window)
const ShipmentMap = dynamic(() => import("@/components/ShipmentMap"), {
  ssr: false,
  loading: () => (
    <div className="map-area glass-panel" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div className="spinner" />
    </div>
  ),
});

// Default shipment states before any data arrives
const DEFAULT_SHIPMENTS: Shipment[] = [
  {
    id: "SH-441",
    route: "Mumbai-Delhi",
    origin: "Mumbai",
    destination: "Delhi",
    lat: 19.076,
    lng: 72.8777,
    temp_celsius: 5.0,
    humidity: 45,
    shock_g: 0.1,
    risk_score: 0,
    status: "normal",
    timestamp: Date.now() / 1000,
    temp_history: [],
  },
  {
    id: "SH-442",
    route: "Delhi-Kolkata",
    origin: "Delhi",
    destination: "Kolkata",
    lat: 28.6139,
    lng: 77.209,
    temp_celsius: 5.0,
    humidity: 45,
    shock_g: 0.1,
    risk_score: 0,
    status: "normal",
    timestamp: Date.now() / 1000,
    temp_history: [],
  },
  {
    id: "SH-443",
    route: "Chennai-Bangalore",
    origin: "Chennai",
    destination: "Bangalore",
    lat: 13.0827,
    lng: 80.2707,
    temp_celsius: 5.0,
    humidity: 45,
    shock_g: 0.1,
    risk_score: 0,
    status: "normal",
    timestamp: Date.now() / 1000,
    temp_history: [],
  },
];

export default function Dashboard() {
  const [shipments, setShipments] = useState<Shipment[]>(DEFAULT_SHIPMENTS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);

  // Fetch initial shipments from API
  useEffect(() => {
    getShipments()
      .then((data) => {
        if (data.length > 0) {
          setShipments((prev) =>
            prev.map((s) => {
              const apiShip = data.find((d) => d.id === s.id);
              return apiShip
                ? { ...s, ...apiShip, status: apiShip.status as Shipment["status"] }
                : s;
            })
          );
        }
      })
      .catch(() => {
        /* API may not be running yet — use defaults */
      });
  }, []);

  // Handle WebSocket messages
  const handleMessage = useCallback((msg: WSMessage) => {
    if (msg.type === "sensor_update") {
      setShipments((prev) =>
        prev.map((s) =>
          s.id === msg.shipment_id
            ? {
                ...s,
                lat: msg.lat,
                lng: msg.lng,
                temp_celsius: msg.temp_celsius,
                risk_score: msg.risk_score,
                status: msg.status as Shipment["status"],
                algo_tx_id: msg.algo_tx_id,
                timestamp: msg.timestamp,
              }
            : s
        )
      );

      // Generate alert for warning/critical
      if (msg.status === "critical" || msg.status === "warning") {
        const newAlert: AlertItem = {
          id: `${msg.shipment_id}-${msg.timestamp}`,
          shipment_id: msg.shipment_id,
          message:
            msg.status === "critical"
              ? `🚨 CRITICAL — Temp ${msg.temp_celsius.toFixed(1)}°C, Risk ${(msg.risk_score * 100).toFixed(0)}%`
              : `⚠️ Warning — Risk rising to ${(msg.risk_score * 100).toFixed(0)}%`,
          severity: msg.status === "critical" ? "critical" : "warning",
          timestamp: msg.timestamp,
        };
        setAlerts((prev) => [newAlert, ...prev].slice(0, 20));
      }
    }

    if (msg.type === "action_update") {
      const newAlert: AlertItem = {
        id: `action-${msg.timestamp}`,
        shipment_id: msg.shipment_id,
        message: `✅ Action: ${msg.action} — ${msg.message || "executed"}`,
        severity: "info",
        timestamp: msg.timestamp,
      };
      setAlerts((prev) => [newAlert, ...prev].slice(0, 20));
    }
  }, []);

  const { isConnected } = useSentinelWebSocket(handleMessage);

  const handleSimulate = async () => {
    try {
      const result = await simulateAnomaly();
      // Add immediate alert
      const alert: AlertItem = {
        id: `sim-${Date.now()}`,
        shipment_id: result.shipment_id,
        message: `🚨 ANOMALY INJECTED — ${result.temp_celsius}°C on ${result.shipment_id}`,
        severity: "critical",
        timestamp: Date.now() / 1000,
      };
      setAlerts((prev) => [alert, ...prev].slice(0, 20));
    } catch {
      // Backend may not be running
      const alert: AlertItem = {
        id: `sim-${Date.now()}`,
        shipment_id: "SH-441",
        message: "🚨 DEMO: Anomaly simulated (backend offline — UI demo mode)",
        severity: "critical",
        timestamp: Date.now() / 1000,
      };
      setAlerts((prev) => [alert, ...prev].slice(0, 20));

      // Simulate locally
      setShipments((prev) =>
        prev.map((s) =>
          s.id === "SH-441"
            ? { ...s, temp_celsius: 14.7, risk_score: 0.89, status: "critical" as const, temp_history: [5.1, 5.3, 6.2, 8.4, 10.1, 12.3, 13.8, 14.2, 14.5, 14.7] }
            : s
        )
      );
    }
  };

  const selectedShipment = shipments.find((s) => s.id === selectedId) || null;

  return (
    <div className="dashboard">
      <AlertTicker alerts={alerts} />
      <Sidebar
        shipments={shipments}
        selectedId={selectedId}
        onSelect={setSelectedId}
        isConnected={isConnected}
        onSimulate={handleSimulate}
      />
      <ShipmentMap
        shipments={shipments}
        selectedId={selectedId}
        onSelect={setSelectedId}
      />
      <ActionPanel selectedShipment={selectedShipment} />
      <RiskChart shipments={shipments} selectedId={selectedId} />
    </div>
  );
}
