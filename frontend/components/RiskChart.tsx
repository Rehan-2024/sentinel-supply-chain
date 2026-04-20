"use client";

import React from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import type { Shipment } from "@/types/shipment";

interface RiskChartProps {
  shipments: Shipment[];
  selectedId: string | null;
}

export default function RiskChart({ shipments, selectedId }: RiskChartProps) {
  // Temperature history chart for selected shipment
  const selectedShip = shipments.find((s) => s.id === selectedId);
  const tempData = (selectedShip?.temp_history || []).map((temp, i) => ({
    index: i + 1,
    temp: Number(temp.toFixed(1)),
  }));

  // Risk overview for all shipments
  const riskData = shipments.map((s) => ({
    name: s.id,
    risk: Number(((s.risk_score ?? 0) * 100).toFixed(0)),
    status: s.status,
  }));

  const riskColor = (status: string) => {
    switch (status) {
      case "critical": return "#ef4444";
      case "warning": return "#f59e0b";
      case "normal": return "#10b981";
      default: return "#6b7280";
    }
  };

  return (
    <div className="charts-area">
      {/* Temperature History */}
      <div className="chart-panel glass-panel">
        <h3>
          🌡️ Temperature History{" "}
          {selectedShip && (
            <span style={{ color: "var(--accent-indigo)", fontFamily: "var(--font-mono)" }}>
              — {selectedShip.id}
            </span>
          )}
        </h3>
        <div className="chart-wrapper">
          {tempData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={tempData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="tempGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis
                  dataKey="index"
                  tick={{ fill: "#64748b", fontSize: 10 }}
                  axisLine={{ stroke: "rgba(255,255,255,0.06)" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 10 }}
                  axisLine={{ stroke: "rgba(255,255,255,0.06)" }}
                  tickLine={false}
                  domain={["dataMin - 2", "dataMax + 2"]}
                />
                <Tooltip
                  contentStyle={{
                    background: "rgba(17, 24, 39, 0.95)",
                    border: "1px solid rgba(99, 102, 241, 0.2)",
                    borderRadius: 8,
                    fontSize: 12,
                    color: "#f1f5f9",
                  }}
                  formatter={(value) => [`${value}°C`, "Temperature"]}
                />
                <Area
                  type="monotone"
                  dataKey="temp"
                  stroke="#6366f1"
                  strokeWidth={2}
                  fill="url(#tempGradient)"
                  dot={{ r: 3, fill: "#6366f1", strokeWidth: 0 }}
                  activeDot={{ r: 5, stroke: "#6366f1", strokeWidth: 2, fill: "#0a0e1a" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--text-muted)", fontSize: 13 }}>
              Select a shipment to view temperature history
            </div>
          )}
        </div>
      </div>

      {/* Risk Overview */}
      <div className="chart-panel glass-panel">
        <h3>⚠️ Risk Overview — All Shipments</h3>
        <div className="chart-wrapper">
          {riskData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#64748b", fontSize: 10, fontFamily: "JetBrains Mono" }}
                  axisLine={{ stroke: "rgba(255,255,255,0.06)" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 10 }}
                  axisLine={{ stroke: "rgba(255,255,255,0.06)" }}
                  tickLine={false}
                  domain={[0, 100]}
                  unit="%"
                />
                <Tooltip
                  contentStyle={{
                    background: "rgba(17, 24, 39, 0.95)",
                    border: "1px solid rgba(99, 102, 241, 0.2)",
                    borderRadius: 8,
                    fontSize: 12,
                    color: "#f1f5f9",
                  }}
                  formatter={(value) => [`${value}%`, "Risk Score"]}
                />
                <Bar dataKey="risk" radius={[4, 4, 0, 0]} maxBarSize={40}>
                  {riskData.map((entry, index) => (
                    <Cell key={index} fill={riskColor(entry.status)} fillOpacity={0.8} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--text-muted)", fontSize: 13 }}>
              Waiting for shipment data...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
