# SENTINEL v6.4 — Full Implementation Plan

## Overview

Build a **production-grade AI-powered supply chain monitoring system** with:
- Real-time IoT sensor ingestion via MQTT
- ML anomaly detection (IsolationForest + temp_history buffer)
- ETA impact engine with reroute calculations
- WebSocket-powered command center dashboard
- Human-in-the-loop action panel (2-tier decision system)
- Docker Compose orchestration (Postgres, Mosquitto, n8n, FastAPI, Next.js)

## Architecture

```mermaid
graph TD
    A["IoT Simulator"] -->|MQTT| B["Mosquitto Broker"]
    B --> C["FastAPI Backend"]
    C --> D["ML Engine<br/>IsolationForest + temp_history"]
    D --> E["ETA Impact Engine"]
    E --> F["Decision Engine<br/>Tier 1 / Tier 2"]
    F -->|Webhook| G["n8n"]
    G --> H["WhatsApp + PDF + Algorand"]
    C -->|WebSocket| I["Next.js Dashboard"]
    I --> J["Action Panel<br/>Human-in-loop"]
    J -->|POST /api/actions| C
```

## Target Repository Structure

```text
d:\supply-chain\
├── ai-backend/
│   ├── main.py              ← FastAPI core + routes + MQTT integration
│   ├── ml_engine.py          ← IsolationForest anomaly detection
│   ├── eta_engine.py          ← ETA + delay calculations
│   ├── simulator.py           ← IoT sensor simulator (3 shipments)
│   ├── websocket_manager.py   ← WebSocket broadcast manager
│   ├── schema.sql             ← PostgreSQL DDL (created FIRST)
│   ├── requirements.txt       ← Python dependencies
│   └── Dockerfile             ← Backend container
├── frontend/
│   ├── app/
│   │   ├── layout.tsx         ← Root layout + fonts + metadata
│   │   ├── page.tsx           ← Main dashboard page
│   │   └── globals.css        ← Global styles + animations
│   ├── components/
│   │   ├── AlertTicker.tsx    ← Scrolling live alert bar
│   │   ├── ActionPanel.tsx    ← 2-tier action system
│   │   ├── ShipmentMap.tsx    ← Mapbox map + pulsing markers
│   │   ├── Sidebar.tsx        ← Shipment list sidebar
│   │   ├── RiskChart.tsx      ← Recharts risk visualization
│   │   └── StatusBadge.tsx    ← Status indicator badges
│   ├── hooks/
│   │   └── useWebSocket.ts   ← WebSocket connection hook
│   ├── lib/
│   │   └── api.ts             ← REST API client
│   ├── types/
│   │   ├── shipment.ts        ← Shipment interface
│   │   └── event.ts           ← Event interface
│   ├── package.json
│   ├── next.config.js
│   ├── tsconfig.json
│   └── Dockerfile
├── n8n-workflows/
│   └── sentinel_alert_workflow.json
├── mosquitto/
│   └── mosquitto.conf
├── docker-compose.yml
├── .env
└── README.md
```

---

## Proposed Changes

### Phase 1 — Database Schema & Backend Core

#### [NEW] [schema.sql](file:///d:/supply-chain/ai-backend/schema.sql)
- `shipments` table (id, route, origin, destination, lat, lng, status, created_at)
- `sensor_readings` table (id, shipment_id FK, temp, humidity, shock, risk_score, created_at)
- `disruption_events` table (id, shipment_id, risk_score, algo_tx_id, created_at)
- Uses parameterized queries throughout — **no SQL injection risk**

#### [NEW] [requirements.txt](file:///d:/supply-chain/ai-backend/requirements.txt)
- fastapi, uvicorn, sqlalchemy[asyncio], asyncpg, paho-mqtt
- scikit-learn, numpy, httpx, websockets, python-dotenv

#### [NEW] [main.py](file:///d:/supply-chain/ai-backend/main.py)
- **FastAPI app** with lifespan context manager
- **Async SQLAlchemy** with asyncpg driver — models match schema exactly
- **MQTT subscriber** using `paho-mqtt` with `client.loop_start()` (threaded, non-blocking)
  - Topic: `sentinel/shipment/+/sensors`
  - On message: decode JSON → ML engine → save to DB → broadcast via WebSocket
- **REST endpoints:**
  - `GET /api/health` — health check
  - `GET /api/shipments` — list all shipments with latest readings
  - `GET /api/disruption-events` — list disruption events
  - `POST /api/simulate-anomaly` — trigger test anomaly on SH-441
  - `POST /api/actions/reroute` — approve reroute action
- **WebSocket endpoint:** `/ws`
- CORS enabled for `http://localhost:3000`

---

### Phase 2 — ML Engine & ETA

#### [NEW] [ml_engine.py](file:///d:/supply-chain/ai-backend/ml_engine.py)
- `IsolationForest` model (contamination=0.1)
- `temp_history` per shipment: `collections.deque(maxlen=10)`
- `analyze(shipment_id, temp, humidity, shock, lat, lng)` → returns `risk_score`
- When `risk_score > 0.75`: POST to `http://n8n:5678/webhook/sentinel-alert` with full payload (shipment_id, risk_score, temp_celsius, lat, lng, temp_history, timestamp)

#### [NEW] [eta_engine.py](file:///d:/supply-chain/ai-backend/eta_engine.py)
- Predefined route distances (Mumbai→Delhi, Mumbai→Chennai, Delhi→Kolkata, etc.)
- Truck speed constant: 55 km/h
- `estimate_eta(origin, destination)` → hours
- `calculate_delay(old_route, new_route)` → delay_hours, new_eta
- `get_reroute_options(shipment_id)` → list of alternatives with ETA impact

---

### Phase 3 — Simulator & WebSocket

#### [NEW] [simulator.py](file:///d:/supply-chain/ai-backend/simulator.py)
- 3 shipments: SH-441, SH-442, SH-443
- Publishes every 2 seconds to `sentinel/shipment/{id}/sensors`
- Normal: `random.gauss(5, 0.5)` for temp
- After 30s: SH-441 anomaly (14.7°C spike)
- After 60s: SH-442 signal lost (stops publishing)
- Console output: ✅ normal, 🚨 anomaly, 📡 signal lost

#### [NEW] [websocket_manager.py](file:///d:/supply-chain/ai-backend/websocket_manager.py)
- `ConnectionManager` class with connect/disconnect/broadcast
- Broadcasts JSON matching contract:
  ```json
  {
    "type": "sensor_update",
    "shipment_id": "SH-441",
    "risk_score": 0.89,
    "temp_celsius": 14.7,
    "lat": 19.13,
    "lng": 72.91,
    "status": "critical",
    "algo_tx_id": null,
    "timestamp": 1234567890
  }
  ```

---

### Phase 4 — Docker & Infrastructure

#### [NEW] [docker-compose.yml](file:///d:/supply-chain/docker-compose.yml)
- **postgres** (16-alpine) — healthcheck, init script via volume mount
- **mosquitto** (eclipse-mosquitto) — custom config, ports 1883/9001
- **ai-backend** — build from `./ai-backend`, depends on postgres + mosquitto
- **n8n** (n8nio/n8n) — connected to postgres, port 5678
- **frontend** — build from `./frontend`, port 3000

#### [NEW] [mosquitto.conf](file:///d:/supply-chain/mosquitto/mosquitto.conf)
- Allow anonymous connections
- Listener on port 1883

#### [NEW] [.env](file:///d:/supply-chain/.env)
- DATABASE_URL, MQTT_HOST, NEXT_PUBLIC_WS_URL, NEXT_PUBLIC_API_URL, NEXT_PUBLIC_MAPBOX_TOKEN (placeholder)

#### [NEW] [Dockerfile (backend)](file:///d:/supply-chain/ai-backend/Dockerfile)
- Python 3.11-slim, install requirements, run uvicorn

#### [NEW] [Dockerfile (frontend)](file:///d:/supply-chain/frontend/Dockerfile)
- Node 20-alpine, install deps, build, start

---

### Phase 5 — Next.js Dashboard

#### [NEW] [package.json](file:///d:/supply-chain/frontend/package.json)
- next, react, react-dom, react-map-gl, mapbox-gl, recharts, react-use-websocket

#### [NEW] TypeScript Interfaces
- [shipment.ts](file:///d:/supply-chain/frontend/types/shipment.ts) — `Shipment` interface with status union type: `"normal" | "warning" | "critical" | "signal_lost_estimating"`
- [event.ts](file:///d:/supply-chain/frontend/types/event.ts) — `Event` interface

#### [NEW] [layout.tsx](file:///d:/supply-chain/frontend/app/layout.tsx)
- Root layout with Inter font, dark theme, SEO metadata

#### [NEW] [globals.css](file:///d:/supply-chain/frontend/app/globals.css)
- Dark theme design system (CSS custom properties)
- Glassmorphism panels
- Pulse keyframes for critical markers
- Scroll animation for alert ticker
- Responsive grid layout

#### [NEW] [page.tsx](file:///d:/supply-chain/frontend/app/page.tsx)
- Main dashboard: 4-zone layout (ticker top, sidebar left, map right, charts bottom)
- WebSocket connection with auto-reconnect
- State management for shipments, events, selected shipment

#### [NEW] Dashboard Components
- [ShipmentMap.tsx](file:///d:/supply-chain/frontend/components/ShipmentMap.tsx) — Mapbox GL map with color-coded markers (green/orange/red/grey), pulsing animation on critical status
- [AlertTicker.tsx](file:///d:/supply-chain/frontend/components/AlertTicker.tsx) — CSS-animated horizontal scrolling alert bar showing live disruption events
- [ActionPanel.tsx](file:///d:/supply-chain/frontend/components/ActionPanel.tsx) — AI recommendation display with 3 action buttons (Approve Reroute, Alert Driver, Escalate), triggers `POST /api/actions/reroute`
- [Sidebar.tsx](file:///d:/supply-chain/frontend/components/Sidebar.tsx) — Shipment list with status indicators, click to select/focus on map
- [RiskChart.tsx](file:///d:/supply-chain/frontend/components/RiskChart.tsx) — Recharts area chart showing risk_score over time per shipment
- [StatusBadge.tsx](file:///d:/supply-chain/frontend/components/StatusBadge.tsx) — Color-coded status pill component

#### [NEW] Hooks & Utilities
- [useWebSocket.ts](file:///d:/supply-chain/frontend/hooks/useWebSocket.ts) — Custom hook wrapping react-use-websocket with typed message parsing
- [api.ts](file:///d:/supply-chain/frontend/lib/api.ts) — Fetch wrappers for REST endpoints

---

### Phase 6 — n8n & Documentation

#### [NEW] [sentinel_alert_workflow.json](file:///d:/supply-chain/n8n-workflows/sentinel_alert_workflow.json)
- Webhook trigger node → WhatsApp notification + PDF generation + Algorand blockchain record
- Placeholder workflow structure for import into n8n

#### [NEW] [README.md](file:///d:/supply-chain/README.md)
- Architecture overview, setup instructions, demo flow, tech stack

---

## Key Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| MQTT threading | `loop_start()` not `loop_forever()` | Non-blocking, compatible with FastAPI's async event loop |
| DB driver | asyncpg (not psycopg2) | Native async for FastAPI, no thread pool overhead |
| Temp history | `deque(maxlen=10)` per shipment | Sliding window for trend detection, memory-bounded |
| Map library | react-map-gl (wrapper for mapbox-gl) | React-native integration, supports custom markers |
| Charts | Recharts | Lightweight, composable, great for real-time data |
| WebSocket | react-use-websocket | Auto-reconnect, heartbeat, React hooks pattern |
| CSS approach | Vanilla CSS with custom properties | Maximum control for glassmorphism + animations |
| Dark theme | Full dark mode | Command center aesthetic, reduced eye strain |

---

## User Review Required

> [!IMPORTANT]
> **Mapbox Token**: You'll need a Mapbox access token for the map. I'll add a placeholder in `.env` — you'll need to replace it with your actual token from [mapbox.com](https://mapbox.com).

> [!IMPORTANT]
> **n8n Workflow**: The JSON export is a structural template. The WhatsApp, PDF, and Algorand nodes will need to be configured manually in the n8n UI with your credentials.

> [!NOTE]
> **No Mapbox token fallback**: If you don't have a Mapbox token yet, I'll add a fallback that shows an OpenStreetMap tile layer instead. Let me know your preference.

---

## Verification Plan

### Automated Tests
1. **Backend health**: `curl http://localhost:8000/api/health`
2. **Database init**: Verify tables exist via `GET /api/shipments`
3. **MQTT flow**: Run simulator → verify sensor_readings appear in DB
4. **WebSocket**: Connect to `ws://localhost:8000/ws` → verify broadcasts
5. **Frontend build**: `npm run build` succeeds with no TypeScript errors

### Manual Verification
1. **Full demo flow**: Click "Simulate Anomaly" → marker pulses red → ticker scrolls → action panel appears → click approve → verify webhook fires
2. **Docker Compose**: `docker-compose up --build` starts all 5 services
3. **Browser test**: Open `http://localhost:3000` → verify dashboard renders with map, sidebar, charts
