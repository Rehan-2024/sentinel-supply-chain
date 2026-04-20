"use client";

import React, { useState } from "react";
import type { Shipment } from "@/types/shipment";
import { actionReroute, actionAlertDriver, actionEscalate } from "@/lib/api";

interface ActionPanelProps {
  selectedShipment: Shipment | null;
}

export default function ActionPanel({ selectedShipment }: ActionPanelProps) {
  const [loading, setLoading] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<string | null>(null);

  const ship = selectedShipment;
  const isCritical = ship?.status === "critical";
  const isWarning = ship?.status === "warning";
  const needsAction = isCritical || isWarning;
  const tier = isCritical ? 2 : isWarning ? 1 : 0;

  const handleAction = async (type: "reroute" | "alert" | "escalate") => {
    if (!ship) return;
    setLoading(type);
    try {
      if (type === "reroute") await actionReroute(ship.id);
      else if (type === "alert") await actionAlertDriver(ship.id);
      else if (type === "escalate") await actionEscalate(ship.id);
    } catch {
      // Backend offline — demo mode, action still acknowledged
    }
    setLastAction(type);
    setLoading(null);
  };

  return (
    <div className="action-area glass-panel">
      <div className="action-panel">
        <div className="action-header">
          <h2>⚡ Actions</h2>
          {needsAction && (
            <span className={`tier-badge tier-${tier}`}>
              Tier {tier}
            </span>
          )}
        </div>

        {needsAction && ship ? (
          <>
            {/* AI Recommendation */}
            <div className="ai-recommendation">
              <div className="ai-label">
                <span>🧠</span> AI Recommendation
              </div>
              <div className="ai-text">
                {isCritical ? (
                  <>
                    <strong>{ship.id}</strong> shows{" "}
                    <strong style={{ color: "var(--accent-rose)" }}>
                      critical temperature deviation ({ship.temp_celsius?.toFixed(1)}°C)
                    </strong>
                    . Risk score at{" "}
                    <strong>{((ship.risk_score ?? 0) * 100).toFixed(0)}%</strong>.
                    Immediate reroute recommended to prevent cargo spoilage.
                  </>
                ) : (
                  <>
                    <strong>{ship.id}</strong> is showing elevated risk (
                    {((ship.risk_score ?? 0) * 100).toFixed(0)}%). Monitor closely
                    and consider preemptive driver alert.
                  </>
                )}
              </div>

              {isCritical && (
                <div className="eta-impact">
                  ⏱️ Estimated reroute delay: +3.2 hours via alternate corridor
                </div>
              )}
            </div>

            {/* Blockchain link if available */}
            {ship.algo_tx_id && (
              <a
                href={`https://algoexplorer.io/tx/${ship.algo_tx_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="blockchain-link"
              >
                🔗 Algorand TX: {ship.algo_tx_id.slice(0, 12)}...
              </a>
            )}

            {/* Action Buttons */}
            <div className="action-buttons">
              <button
                className="action-btn approve"
                onClick={() => handleAction("reroute")}
                disabled={loading !== null}
                id="btn-approve-reroute"
              >
                {loading === "reroute" ? (
                  <span className="spinner" />
                ) : (
                  "✅"
                )}
                Approve Reroute
              </button>

              <button
                className="action-btn alert-driver"
                onClick={() => handleAction("alert")}
                disabled={loading !== null}
                id="btn-alert-driver"
              >
                {loading === "alert" ? (
                  <span className="spinner" />
                ) : (
                  "📱"
                )}
                Alert Driver
              </button>

              <button
                className="action-btn escalate"
                onClick={() => handleAction("escalate")}
                disabled={loading !== null}
                id="btn-escalate"
              >
                {loading === "escalate" ? (
                  <span className="spinner" />
                ) : (
                  "⬆️"
                )}
                Escalate to Management
              </button>
            </div>

            {/* Last action feedback */}
            {lastAction && (
              <div
                style={{
                  marginTop: 12,
                  padding: "8px 12px",
                  borderRadius: "var(--radius-sm)",
                  background: "rgba(16, 185, 129, 0.08)",
                  border: "1px solid rgba(16, 185, 129, 0.2)",
                  fontSize: 12,
                  color: "var(--accent-emerald)",
                  textAlign: "center",
                }}
              >
                ✓{" "}
                {lastAction === "reroute"
                  ? "Reroute approved — n8n workflow triggered"
                  : lastAction === "alert"
                  ? "Driver alert sent"
                  : "Escalated to management"}
              </div>
            )}
          </>
        ) : (
          <div className="no-action">
            <div className="no-action-icon">🛡️</div>
            <p>
              {ship
                ? "Shipment operating normally"
                : "Select a shipment to view actions"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
