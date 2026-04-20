"use client";

import React from "react";

interface StatusBadgeProps {
  status: string;
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const labels: Record<string, string> = {
    normal: "Normal",
    warning: "Warning",
    critical: "Critical",
    signal_lost_estimating: "Signal Lost",
    rerouted: "Rerouted",
  };

  return (
    <span className={`status-badge ${status}`}>
      <span className="badge-dot" />
      {labels[status] || status}
    </span>
  );
}
