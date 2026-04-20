export interface SensorEvent {
  type: "sensor_update";
  shipment_id: string;
  risk_score: number;
  temp_celsius: number;
  lat: number;
  lng: number;
  status: "normal" | "warning" | "critical" | "signal_lost_estimating";
  algo_tx_id?: string | null;
  timestamp: number;
}

export interface ActionEvent {
  type: "action_update";
  shipment_id: string;
  action: string;
  message?: string;
  reroute?: {
    route_name: string;
    delay_hours: number;
    new_eta_hours: number;
  } | null;
  timestamp: number;
}

export interface DisruptionEvent {
  id: number;
  shipment_id: string;
  risk_score: number;
  algo_tx_id?: string;
  created_at: string;
}

export interface AlertItem {
  id: string;
  shipment_id: string;
  message: string;
  severity: "warning" | "critical" | "info";
  timestamp: number;
}

export type WSMessage = SensorEvent | ActionEvent;
