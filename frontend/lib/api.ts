const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function fetchJSON<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });
  if (!res.ok) {
    throw new Error(`API error: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

export async function getHealth() {
  return fetchJSON<{ status: string; service: string; timestamp: number }>(
    "/api/health"
  );
}

export async function getShipments() {
  return fetchJSON<
    Array<{
      id: string;
      route: string;
      origin: string;
      destination: string;
      lat: number;
      lng: number;
      status: string;
      created_at: string;
    }>
  >("/api/shipments");
}

export async function getDisruptionEvents() {
  return fetchJSON<
    Array<{
      id: number;
      shipment_id: string;
      risk_score: number;
      algo_tx_id: string | null;
      created_at: string;
    }>
  >("/api/disruption-events");
}

export async function getSensorReadings(shipmentId: string) {
  return fetchJSON<
    Array<{
      id: number;
      shipment_id: string;
      temp_celsius: number;
      humidity: number;
      shock_g: number;
      risk_score: number;
      created_at: string;
    }>
  >(`/api/sensor-readings/${shipmentId}`);
}

export async function getETA(shipmentId: string) {
  return fetchJSON<{
    shipment_id: string;
    current_eta: {
      origin: string;
      destination: string;
      distance_km: number;
      speed_kmh: number;
      eta_hours: number;
    };
    reroute_options: Array<{
      route_name: string;
      delay_hours: number;
      new_eta_hours: number;
    }>;
  }>(`/api/eta/${shipmentId}`);
}

export async function simulateAnomaly() {
  return fetchJSON<{
    status: string;
    shipment_id: string;
    temp_celsius: number;
    message: string;
  }>("/api/simulate-anomaly", { method: "POST" });
}

export async function actionReroute(shipmentId: string) {
  return fetchJSON<{ status: string; shipment_id: string }>(
    "/api/actions/reroute",
    {
      method: "POST",
      body: JSON.stringify({
        shipment_id: shipmentId,
        action: "approve_reroute",
      }),
    }
  );
}

export async function actionAlertDriver(shipmentId: string) {
  return fetchJSON<{ status: string; shipment_id: string }>(
    "/api/actions/alert-driver",
    {
      method: "POST",
      body: JSON.stringify({ shipment_id: shipmentId }),
    }
  );
}

export async function actionEscalate(shipmentId: string) {
  return fetchJSON<{ status: string; shipment_id: string }>(
    "/api/actions/escalate",
    {
      method: "POST",
      body: JSON.stringify({ shipment_id: shipmentId }),
    }
  );
}
