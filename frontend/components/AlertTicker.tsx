"use client";

import React from "react";
import type { AlertItem } from "@/types/event";

interface AlertTickerProps {
  alerts: AlertItem[];
}

export default function AlertTicker({ alerts }: AlertTickerProps) {
  // Duplicate alerts for seamless infinite scroll
  const displayAlerts = alerts.length > 0 ? [...alerts, ...alerts] : [];

  return (
    <div className="ticker-area">
      <div className="ticker-label">
        <span style={{ fontSize: "14px" }}>⚡</span>
        LIVE
      </div>

      {displayAlerts.length > 0 ? (
        <div className="ticker-scroll">
          {displayAlerts.map((alert, i) => (
            <div className="ticker-item" key={`${alert.id}-${i}`}>
              <span className={`dot ${alert.severity}`} />
              <span style={{ color: "var(--text-primary)", fontWeight: 600, fontFamily: "var(--font-mono)" }}>
                {alert.shipment_id}
              </span>
              <span>{alert.message}</span>
              <span style={{ color: "var(--text-muted)", fontSize: "10px" }}>
                {new Date(alert.timestamp * 1000).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="ticker-scroll">
          <div className="ticker-item">
            <span className="dot info" />
            <span>All systems nominal — no active alerts</span>
          </div>
        </div>
      )}
    </div>
  );
}
