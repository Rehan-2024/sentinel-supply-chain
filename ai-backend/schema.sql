-- SENTINEL v6.4 — Database Schema
-- Run this FIRST before starting the backend

CREATE TABLE IF NOT EXISTS shipments (
    id VARCHAR PRIMARY KEY,
    route VARCHAR NOT NULL,
    origin VARCHAR NOT NULL,
    destination VARCHAR NOT NULL,
    lat FLOAT NOT NULL DEFAULT 0.0,
    lng FLOAT NOT NULL DEFAULT 0.0,
    status VARCHAR NOT NULL DEFAULT 'normal',
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sensor_readings (
    id SERIAL PRIMARY KEY,
    shipment_id VARCHAR NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
    temp_celsius FLOAT NOT NULL,
    humidity FLOAT NOT NULL,
    shock_g FLOAT NOT NULL,
    risk_score FLOAT NOT NULL DEFAULT 0.0,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS disruption_events (
    id SERIAL PRIMARY KEY,
    shipment_id VARCHAR NOT NULL,
    risk_score FLOAT NOT NULL,
    algo_tx_id VARCHAR,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Seed initial shipments
INSERT INTO shipments (id, route, origin, destination, lat, lng, status)
VALUES
    ('SH-441', 'Mumbai-Delhi', 'Mumbai', 'Delhi', 19.076, 72.8777, 'normal'),
    ('SH-442', 'Delhi-Kolkata', 'Delhi', 'Kolkata', 28.6139, 77.209, 'normal'),
    ('SH-443', 'Chennai-Bangalore', 'Chennai', 'Bangalore', 13.0827, 80.2707, 'normal')
ON CONFLICT (id) DO NOTHING;
