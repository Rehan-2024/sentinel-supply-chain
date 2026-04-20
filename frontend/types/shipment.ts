export interface Shipment {
  id: string;
  route: string;
  origin: string;
  destination: string;
  lat: number;
  lng: number;
  temp_celsius: number;
  humidity: number;
  shock_g: number;
  risk_score: number;
  status: "normal" | "warning" | "critical" | "signal_lost_estimating" | "rerouted";
  algo_tx_id?: string | null;
  timestamp: number;
  temp_history?: number[];
}

export interface ShipmentFromAPI {
  id: string;
  route: string;
  origin: string;
  destination: string;
  lat: number;
  lng: number;
  status: string;
  created_at: string;
}

export interface RerouteOption {
  route_name: string;
  original_route: string;
  new_route: string;
  original_distance_km: number;
  new_distance_km: number;
  original_eta_hours: number;
  new_eta_hours: number;
  delay_hours: number;
}

export interface ETAResponse {
  shipment_id: string;
  current_eta: {
    origin: string;
    destination: string;
    distance_km: number;
    speed_kmh: number;
    eta_hours: number;
  };
  reroute_options: RerouteOption[];
}
