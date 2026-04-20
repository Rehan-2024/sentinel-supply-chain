# SENTINEL v6.4 — Project Report
## AI-Powered Supply Chain Command Center

---

## 1. Problem Statement

Global supply chains face critical challenges:
- **Temperature-sensitive cargo** (pharmaceuticals, food) suffers spoilage due to undetected cold-chain breaches
- **Delayed anomaly detection** — manual monitoring cannot react in real-time to sensor deviations
- **No predictive intelligence** — traditional systems are reactive, not proactive
- **Lack of audit trail** — no immutable record of disruption events for compliance
- **Fragmented workflows** — alerts, rerouting, and driver communication happen in silos

**SENTINEL solves this** by combining IoT sensors, ML anomaly detection, predictive ETA, automated workflows, blockchain audit, and a real-time command center dashboard with human-in-the-loop decision making.

---

## 2. Proposed Solution

SENTINEL is an end-to-end AI-powered supply chain monitoring platform that:

1. **Ingests real-time IoT sensor data** (temperature, humidity, shock) via MQTT
2. **Detects anomalies using ML** (IsolationForest with sliding-window temperature history)
3. **Predicts ETA impact** when rerouting is needed
4. **Automates alert workflows** via n8n (WhatsApp, PDF reports, blockchain records)
5. **Provides a command center dashboard** with live map, charts, and action panel
6. **Enables human-in-the-loop decisions** through a 2-tier action system

---

## 3. System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        SENTINEL v6.4                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────┐    MQTT     ┌──────────────┐                     │
│  │   IoT    │────────────>│  Mosquitto   │                     │
│  │Simulator │  pub/sub    │   Broker     │                     │
│  └──────────┘             └──────┬───────┘                     │
│                                  │                              │
│                                  ▼                              │
│                        ┌─────────────────┐                     │
│                        │  FastAPI Backend │                     │
│                        │   (Port 8000)   │                     │
│                        └───┬───┬───┬─────┘                     │
│                            │   │   │                            │
│              ┌─────────────┘   │   └──────────────┐            │
│              ▼                 ▼                   ▼            │
│     ┌────────────┐   ┌────────────┐      ┌──────────────┐     │
│     │ ML Engine  │   │ ETA Engine │      │  PostgreSQL  │     │
│     │(Isolation  │   │(Route calc)│      │   Database   │     │
│     │ Forest)    │   └────────────┘      └──────────────┘     │
│     └─────┬──────┘                                             │
│           │ risk > 0.75                                        │
│           ▼                                                     │
│     ┌──────────┐    ┌──────────┐    ┌──────────────────┐      │
│     │ Webhook  │───>│   n8n    │───>│ WhatsApp + PDF   │      │
│     │  POST    │    │ Workflow │    │ + Algorand Chain  │      │
│     └──────────┘    └──────────┘    └──────────────────┘      │
│           │                                                     │
│           ▼                                                     │
│     ┌──────────────┐         ┌─────────────────────────┐      │
│     │  WebSocket   │────────>│  Next.js Dashboard      │      │
│     │  Broadcast   │  live   │  (Port 3000)            │      │
│     └──────────────┘         │  ┌─────┬─────┬────────┐ │      │
│                              │  │Tick │ Map │Actions │ │      │
│                              │  │er   │     │Panel   │ │      │
│                              │  ├─────┴─────┴────────┤ │      │
│                              │  │    Charts           │ │      │
│                              │  └────────────────────┘ │      │
│                              └─────────────────────────┘      │
└─────────────────────────────────────────────────────────────────┘
```

---

## 4. Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **IoT Simulation** | Python + paho-mqtt | Simulates 3 shipments with sensor data |
| **Message Broker** | Eclipse Mosquitto | MQTT pub/sub for sensor data transport |
| **Backend API** | FastAPI (Python) | REST + WebSocket endpoints |
| **Database** | PostgreSQL 16 | Persistent storage for shipments, readings, events |
| **ORM** | SQLAlchemy 2.0 (async) + asyncpg | Non-blocking database operations |
| **ML Engine** | scikit-learn IsolationForest | Unsupervised anomaly detection |
| **Automation** | n8n | Webhook-triggered workflows |
| **Blockchain** | Algorand (via n8n) | Immutable disruption audit trail |
| **Frontend** | Next.js 16 + TypeScript | Server-rendered React dashboard |
| **Map** | Leaflet + CARTO Dark Tiles | Real-time shipment tracking (no API key needed) |
| **Charts** | Recharts | Temperature history + risk visualization |
| **Real-time** | WebSocket (native) | Live sensor updates to dashboard |
| **Containerization** | Docker Compose | 5-service orchestration |

---

## 5. Data Flow & Sequence Diagram

```
Simulator          Mosquitto        FastAPI          ML Engine       WebSocket       Dashboard
   │                   │                │                │               │               │
   │──publish──────────>│                │                │               │               │
   │  (sensor JSON)    │                │                │               │               │
   │                   │──on_message────>│                │               │               │
   │                   │                │──analyze()─────>│               │               │
   │                   │                │                │               │               │
   │                   │                │<──risk_score────│               │               │
   │                   │                │                │               │               │
   │                   │                │──save to DB────>│(PostgreSQL)   │               │
   │                   │                │                │               │               │
   │                   │                │──broadcast()───────────────────>│               │
   │                   │                │                │               │──onMessage()──>│
   │                   │                │                │               │               │
   │                   │                │  [if risk>0.75]│               │               │
   │                   │                │──POST webhook──>│(n8n)          │               │
   │                   │                │                │──WhatsApp────>│               │
   │                   │                │                │──Algorand────>│               │
   │                   │                │                │               │               │
   │                   │                │<───────────────POST /actions───│<──click btn───│
   │                   │                │──broadcast()───────────────────>│──update UI───>│
```

---

## 6. Database Schema (ERD)

```
┌──────────────────────┐       ┌──────────────────────────┐
│     shipments        │       │    sensor_readings       │
├──────────────────────┤       ├──────────────────────────┤
│ id        VARCHAR PK │<──┐   │ id          SERIAL PK    │
│ route     VARCHAR    │   │   │ shipment_id VARCHAR FK───┘
│ origin    VARCHAR    │   │   │ temp_celsius FLOAT       │
│ destination VARCHAR  │   │   │ humidity    FLOAT        │
│ lat       FLOAT      │   │   │ shock_g     FLOAT        │
│ lng       FLOAT      │   │   │ risk_score  FLOAT        │
│ status    VARCHAR    │   │   │ created_at  TIMESTAMP    │
│ created_at TIMESTAMP │   │   └──────────────────────────┘
└──────────────────────┘   │
                           │   ┌──────────────────────────┐
                           │   │  disruption_events       │
                           │   ├──────────────────────────┤
                           │   │ id          SERIAL PK    │
                           └───│ shipment_id VARCHAR      │
                               │ risk_score  FLOAT        │
                               │ algo_tx_id  VARCHAR      │
                               │ created_at  TIMESTAMP    │
                               └──────────────────────────┘
```

---

## 7. ML Model — IsolationForest

### 7.1 Why IsolationForest?

IsolationForest is ideal for supply chain anomaly detection because:
- **Unsupervised** — no labeled anomaly data needed
- **Fast inference** — O(n log n), suitable for real-time streaming
- **Handles multivariate data** — considers temp + humidity + shock together
- **Low false-positive rate** — contamination parameter controls sensitivity

### 7.2 How It Works

IsolationForest isolates anomalies by randomly selecting a feature and a split value. Anomalies are **easier to isolate** (require fewer splits) because they are rare and different.

```
                    Root
                   /    \
              split_1    split_2
              /    \      /    \
          Normal  split  Normal  ANOMALY ← isolated quickly
                  /   \
              Normal  Normal
```

**Key insight**: Anomalous points have shorter average path lengths in the tree.

### 7.3 Training Data

The model is pre-trained on 200 synthetic "normal" readings:
```python
normal_data = [
    [temp=5.0±0.5, humidity=45±5, shock=0.1±0.05]
    for _ in range(200)
]
model = IsolationForest(n_estimators=100, contamination=0.1)
model.fit(normal_data)
```

### 7.4 Feature Vector

Each reading produces a 3-dimensional feature vector:

| Feature | Normal Range | Anomaly Example |
|---------|-------------|-----------------|
| temp_celsius | 4.0–6.0°C | 14.7°C |
| humidity | 35–55% | 82% |
| shock_g | 0.0–0.2g | 2.1g |

### 7.5 Risk Score Calculation

```python
raw_score = model.score_samples(features)[0]  # range: -0.6 to -0.2
risk_score = max(0, min(1, 1.0 - (raw_score + 0.5) * 2))  # normalize to 0-1
```

### 7.6 Trend Penalty

A sliding window of the last 10 temperature readings per shipment detects rising trends:

```python
temp_history[shipment_id] = collections.deque(maxlen=10)

# If last 3 readings are monotonically increasing:
if all(recent[i] < recent[i+1] for i in range(2)):
    risk_score += 0.1  # trend penalty
```

### 7.7 Decision Thresholds

| Risk Score | Status | Action |
|-----------|--------|--------|
| 0.00–0.50 | `normal` | No action |
| 0.50–0.75 | `warning` | Tier 1 — monitor + optional driver alert |
| 0.75–1.00 | `critical` | Tier 2 — webhook fired, reroute recommended |

---

## 8. ETA Impact Engine

### 8.1 Route Database

Predefined distances between major Indian cities (km):

| Route | Distance |
|-------|----------|
| Mumbai → Delhi | 1400 km |
| Delhi → Kolkata | 1530 km |
| Chennai → Bangalore | 350 km |
| Mumbai → Ahmedabad | 524 km |
| Delhi → Hyderabad | 1550 km |

### 8.2 ETA Calculation

```python
TRUCK_SPEED = 55 km/h
eta_hours = distance_km / TRUCK_SPEED
```

### 8.3 Reroute Delay Impact

When rerouting through a waypoint:
```
Original: Mumbai → Delhi (1400 km) = 25.5 hours
Reroute:  Mumbai → Ahmedabad → Delhi (524 + 940 = 1464 km) = 26.6 hours
Delay:    +1.2 hours
```

---

## 9. MQTT Integration

### 9.1 Topic Structure
```
sentinel/shipment/{shipment_id}/sensors
```

### 9.2 Message Payload
```json
{
    "shipment_id": "SH-441",
    "temp_celsius": 14.7,
    "humidity": 82.0,
    "shock_g": 2.1,
    "lat": 19.13,
    "lng": 72.91,
    "timestamp": 1713624000
}
```

### 9.3 Threading Fix

**Critical**: Uses `client.loop_start()` (spawns background thread) instead of `loop_forever()` which would block FastAPI's async event loop.

```python
mqtt_client.connect(MQTT_HOST, MQTT_PORT)
mqtt_client.loop_start()  # ← threaded, non-blocking

# Bridge MQTT thread → async event loop:
asyncio.run_coroutine_threadsafe(process_data(payload), event_loop)
```

---

## 10. WebSocket Contract

### 10.1 Endpoint
```
ws://localhost:8000/ws
```

### 10.2 Sensor Update Message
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
    "timestamp": 1713624000
}
```

### 10.3 Action Update Message
```json
{
    "type": "action_update",
    "shipment_id": "SH-441",
    "action": "approve_reroute",
    "message": "Reroute approved",
    "timestamp": 1713624060
}
```

---

## 11. REST API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/health` | Health check |
| GET | `/api/shipments` | List all shipments |
| GET | `/api/disruption-events` | List disruption events |
| GET | `/api/sensor-readings/{id}` | Sensor history for shipment |
| GET | `/api/eta/{id}` | ETA + reroute options |
| POST | `/api/simulate-anomaly` | Inject test anomaly on SH-441 |
| POST | `/api/actions/reroute` | Approve reroute |
| POST | `/api/actions/alert-driver` | Send driver alert |
| POST | `/api/actions/escalate` | Escalate to management |
| WS | `/ws` | Real-time sensor updates |

---

## 12. Features Implemented

### 12.1 Real-Time IoT Monitoring
- 3 shipments publish sensor data every 2 seconds via MQTT
- Data includes temperature, humidity, shock, and GPS coordinates
- Positions interpolate along actual routes (Mumbai→Delhi, etc.)

### 12.2 ML Anomaly Detection
- IsolationForest trained on synthetic normal data
- Per-shipment sliding window (deque maxlen=10) for trend detection
- Risk scores normalized to 0–1 range with trend penalty
- Automatic status classification: normal → warning → critical

### 12.3 Predictive ETA Engine
- Pre-computed route distances for Indian city pairs
- Real-time ETA calculation at 55 km/h truck speed
- Reroute alternatives with delay impact analysis
- Used in Action Panel to show "+3.2 hours via alternate corridor"

### 12.4 Automated Workflow (n8n)
- Webhook trigger at risk > 0.75
- Formats alert message with all sensor context
- Chains to WhatsApp notification + Algorand blockchain record
- Fully configurable visual workflow editor

### 12.5 Command Center Dashboard
- **5-zone grid layout**: ticker, sidebar, map, action panel, charts
- **Dark glassmorphism** design with CSS custom properties
- **Responsive** grid adapts to tablet screens
- **Demo mode** — works fully even without backend running

### 12.6 Live Map with Pulsing Markers
- Leaflet + CARTO dark tiles (free, no API key)
- Color-coded markers: green (normal), orange (warning), red (critical), grey (lost)
- CSS pulse animation on critical markers (2 expanding rings)
- Fly-to animation when selecting a shipment
- Interactive tooltips showing shipment details

### 12.7 Alert Ticker
- CSS infinite scroll animation (30s loop)
- Severity-coded dots (red for critical, orange for warning, cyan for info)
- Duplicated content for seamless looping
- Shows shipment ID, message, and timestamp

### 12.8 Action Panel (2-Tier System)
- **Tier 1** (warning): Monitor + optional driver alert
- **Tier 2** (critical): Immediate reroute recommended
- AI recommendation text with risk context
- ETA impact display for reroute decisions
- 3 action buttons: Approve Reroute, Alert Driver, Escalate
- Blockchain link display when algo_tx_id is available
- Success feedback after action execution

### 12.9 Risk Visualization
- **Temperature History** — Recharts area chart with gradient fill showing last 10 readings
- **Risk Overview** — Bar chart comparing all shipments' risk scores
- Dark-themed tooltips matching dashboard aesthetic

### 12.10 Blockchain Audit Trail
- Disruption events recorded to Algorand via n8n
- Transaction ID stored in disruption_events table
- Clickable link in Action Panel to view on AlgoExplorer

---

## 13. IoT Simulator Behavior

| Time | SH-441 | SH-442 | SH-443 |
|------|--------|--------|--------|
| 0–30s | ✅ Normal (5°C) | ✅ Normal (5°C) | ✅ Normal (5°C) |
| 30–60s | 🚨 Anomaly (14.7°C) | ✅ Normal (5°C) | ✅ Normal (5°C) |
| 60s+ | 🚨 Anomaly (14.7°C) | 📡 Signal Lost | ✅ Normal (5°C) |

---

## 14. Docker Services

| Service | Image | Port | Depends On |
|---------|-------|------|------------|
| postgres | postgres:16-alpine | 5432 | — |
| mosquitto | eclipse-mosquitto:2 | 1883, 9001 | — |
| ai-backend | Custom (Python 3.11) | 8000 | postgres, mosquitto |
| n8n | n8nio/n8n:latest | 5678 | postgres |
| frontend | Custom (Node 20) | 3000 | ai-backend |

---

## 15. File Structure Reference

```
sentinel-supply-chain/
├── ai-backend/
│   ├── main.py              # FastAPI + MQTT + REST + WebSocket
│   ├── ml_engine.py          # IsolationForest + temp_history
│   ├── eta_engine.py          # Route distances + delay calc
│   ├── simulator.py           # 3-shipment IoT simulator
│   ├── websocket_manager.py   # Broadcast manager
│   ├── schema.sql             # PostgreSQL DDL + seed data
│   ├── requirements.txt       # Python dependencies
│   └── Dockerfile
├── frontend/
│   ├── app/
│   │   ├── layout.tsx         # Root layout + SEO
│   │   ├── page.tsx           # Main dashboard (state mgmt)
│   │   └── globals.css        # Design system (500+ lines)
│   ├── components/
│   │   ├── ShipmentMap.tsx    # Leaflet map + pulsing markers
│   │   ├── AlertTicker.tsx    # CSS scroll animation
│   │   ├── ActionPanel.tsx    # 2-tier action system
│   │   ├── Sidebar.tsx        # Shipment list + controls
│   │   ├── RiskChart.tsx      # Recharts visualizations
│   │   └── StatusBadge.tsx    # Status pill component
│   ├── hooks/useWebSocket.ts  # Auto-reconnect WS hook
│   ├── lib/api.ts             # REST client
│   ├── types/shipment.ts      # TypeScript interfaces
│   ├── types/event.ts         # Event interfaces
│   └── Dockerfile
├── n8n-workflows/
│   └── sentinel_alert_workflow.json
├── mosquitto/mosquitto.conf
├── docker-compose.yml
├── .env
└── README.md
```

---

## 16. Demo Flow

```
Step 1: Open http://localhost:3000
        → Dashboard loads with 3 green markers on India map

Step 2: Click "🚨 Simulate Anomaly"
        → SH-441 temp jumps to 14.7°C
        → Risk score calculated at 89%
        → Status changes to CRITICAL

Step 3: Map marker turns RED and PULSES
        → CSS animation: 2 expanding rings every 2 seconds

Step 4: Alert ticker scrolls critical alert
        → "SH-441 🚨 CRITICAL — Temp 14.7°C, Risk 89%"

Step 5: Click SH-441 card in sidebar
        → Map flies to Mumbai region
        → Action panel shows AI recommendation
        → Temperature chart shows spike

Step 6: Click "Approve Reroute"
        → POST /api/actions/reroute fires
        → n8n webhook triggers WhatsApp + blockchain
        → Success feedback: "Reroute approved — n8n workflow triggered"

Step 7: Blockchain link appears in Action Panel
        → "🔗 Algorand TX: abc123def456..."
```

---

## 17. Key Design Decisions

| Decision | Choice | Why |
|----------|--------|-----|
| MQTT threading | `loop_start()` | Non-blocking, compatible with async FastAPI |
| ML model | IsolationForest | Unsupervised, fast, low false-positive rate |
| Temp buffer | `deque(maxlen=10)` | Memory-bounded sliding window for trends |
| Map library | Leaflet + CARTO | Free, no API key, dark theme tiles |
| CSS approach | Vanilla CSS variables | Full control for glassmorphism + animations |
| WebSocket | Native browser API | No extra dependencies, auto-reconnect |
| Demo mode | Graceful offline fallback | Dashboard works without backend for demos |

---

## 18. Full Database Schema & Description

### 18.1 SQL DDL (schema.sql)

```sql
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
```

### 18.2 Table: `shipments`

Stores all tracked shipments and their current real-time state.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | VARCHAR | PRIMARY KEY | Unique shipment identifier (e.g., `SH-441`) |
| `route` | VARCHAR | NOT NULL | Named route (e.g., `Mumbai-Delhi`) |
| `origin` | VARCHAR | NOT NULL | Starting city |
| `destination` | VARCHAR | NOT NULL | Destination city |
| `lat` | FLOAT | NOT NULL, DEFAULT 0.0 | Current GPS latitude (updated on each sensor reading) |
| `lng` | FLOAT | NOT NULL, DEFAULT 0.0 | Current GPS longitude (updated on each sensor reading) |
| `status` | VARCHAR | NOT NULL, DEFAULT 'normal' | Current status: `normal`, `warning`, `critical`, `signal_lost_estimating`, `rerouted` |
| `created_at` | TIMESTAMP | DEFAULT NOW() | Record creation timestamp |

**Seed Data:**
| id | route | origin | destination | lat | lng |
|----|-------|--------|-------------|-----|-----|
| SH-441 | Mumbai-Delhi | Mumbai | Delhi | 19.076 | 72.8777 |
| SH-442 | Delhi-Kolkata | Delhi | Kolkata | 28.6139 | 77.209 |
| SH-443 | Chennai-Bangalore | Chennai | Bangalore | 13.0827 | 80.2707 |

### 18.3 Table: `sensor_readings`

Stores every IoT sensor reading received. One row per reading per shipment.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | SERIAL | PRIMARY KEY | Auto-incrementing row ID |
| `shipment_id` | VARCHAR | FK → shipments(id), ON DELETE CASCADE | Links reading to its shipment |
| `temp_celsius` | FLOAT | NOT NULL | Temperature in Celsius (normal: ~5°C, anomaly: ~14.7°C) |
| `humidity` | FLOAT | NOT NULL | Relative humidity % (normal: ~45%, anomaly: ~82%) |
| `shock_g` | FLOAT | NOT NULL | Vibration/shock in g-force (normal: ~0.1g, anomaly: ~2.1g) |
| `risk_score` | FLOAT | NOT NULL, DEFAULT 0.0 | ML-computed risk score (0.0 to 1.0) |
| `created_at` | TIMESTAMP | DEFAULT NOW() | When the reading was recorded |

**Relationships:** Many-to-one with `shipments`. Cascade delete ensures orphan cleanup.

### 18.4 Table: `disruption_events`

Created only when `risk_score > 0.75`. Serves as the disruption audit log.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | SERIAL | PRIMARY KEY | Auto-incrementing event ID |
| `shipment_id` | VARCHAR | NOT NULL | Which shipment had the disruption |
| `risk_score` | FLOAT | NOT NULL | The risk score that triggered this event |
| `algo_tx_id` | VARCHAR | NULLABLE | Algorand blockchain transaction ID (populated by n8n after recording) |
| `created_at` | TIMESTAMP | DEFAULT NOW() | When the disruption was detected |

**Usage:** Queried by `GET /api/disruption-events` and displayed in the dashboard. The `algo_tx_id` field links to an immutable blockchain record for compliance auditing.

---

## 19. Complete Backend Architecture

### 19.1 File: `main.py` — FastAPI Core

**Purpose:** Central application file handling HTTP routes, WebSocket, MQTT, and database operations.

#### SQLAlchemy ORM Models

```python
class Shipment(Base):
    __tablename__ = "shipments"
    id          = Column(String, primary_key=True)
    route       = Column(String, nullable=False)
    origin      = Column(String, nullable=False)
    destination = Column(String, nullable=False)
    lat         = Column(Float, default=0.0)
    lng         = Column(Float, default=0.0)
    status      = Column(String, default="normal")
    created_at  = Column(DateTime, server_default=text("NOW()"))

class SensorReading(Base):
    __tablename__ = "sensor_readings"
    id           = Column(Integer, primary_key=True, autoincrement=True)
    shipment_id  = Column(String, ForeignKey("shipments.id", ondelete="CASCADE"))
    temp_celsius = Column(Float, nullable=False)
    humidity     = Column(Float, nullable=False)
    shock_g      = Column(Float, nullable=False)
    risk_score   = Column(Float, default=0.0)
    created_at   = Column(DateTime, server_default=text("NOW()"))

class DisruptionEvent(Base):
    __tablename__ = "disruption_events"
    id           = Column(Integer, primary_key=True, autoincrement=True)
    shipment_id  = Column(String, nullable=False)
    risk_score   = Column(Float, nullable=False)
    algo_tx_id   = Column(String, nullable=True)
    created_at   = Column(DateTime, server_default=text("NOW()"))
```

#### MQTT Integration

| Function | Description |
|----------|-------------|
| `_on_mqtt_connect()` | Subscribes to `sentinel/shipment/+/sensors` on broker connection |
| `_on_mqtt_message()` | Decodes JSON, bridges to async via `run_coroutine_threadsafe()` |
| `_process_sensor_data()` | Calls ML engine → saves to DB → updates shipment → broadcasts WS |

#### Lifespan Manager

```python
@asynccontextmanager
async def lifespan(app):
    # Startup: connect MQTT with loop_start()
    mqtt_client.connect(MQTT_HOST, MQTT_PORT)
    mqtt_client.loop_start()  # threaded, non-blocking
    yield
    # Shutdown: stop MQTT, dispose DB engine
    mqtt_client.loop_stop()
    await engine.dispose()
```

#### REST Endpoints

| Endpoint | Method | Function | Returns |
|----------|--------|----------|---------|
| `/api/health` | GET | `health()` | `{status, service, timestamp}` |
| `/api/shipments` | GET | `get_shipments()` | Array of shipment rows |
| `/api/disruption-events` | GET | `get_disruption_events()` | Last 50 events, newest first |
| `/api/sensor-readings/{id}` | GET | `get_sensor_readings()` | Last 50 readings for shipment |
| `/api/eta/{id}` | GET | `get_eta()` | Current ETA + reroute options |
| `/api/simulate-anomaly` | POST | `simulate_anomaly()` | Injects 14.7°C on SH-441 |
| `/api/actions/reroute` | POST | `action_reroute()` | Approves reroute, broadcasts update |
| `/api/actions/alert-driver` | POST | `action_alert_driver()` | Sends driver alert |
| `/api/actions/escalate` | POST | `action_escalate()` | Escalates to management |

#### WebSocket Endpoint

```python
@app.websocket("/ws")
async def websocket_endpoint(websocket):
    await manager.connect(websocket)
    while True:
        data = await websocket.receive_text()
        if data == "ping":
            await manager.send_personal(websocket, {"type": "pong"})
```

### 19.2 File: `ml_engine.py` — Anomaly Detection

| Component | Description |
|-----------|-------------|
| `temp_history` | `dict[str, deque]` — per-shipment sliding window (maxlen=10) |
| `model` | `IsolationForest(n_estimators=100, contamination=0.1)` |
| `_normal_data` | 200 synthetic samples: temp=5±0.5, humidity=45±5, shock=0.1±0.05 |
| `analyze()` | Main function — takes 6 params, returns risk_score + status |
| `_fire_webhook()` | POSTs to n8n when risk > 0.75 |

**`analyze()` flow:**
1. Append temp to `temp_history[shipment_id]`
2. Build feature vector `[temp, humidity, shock]`
3. Call `model.score_samples()` → normalize to 0–1
4. Apply trend penalty if last 3 readings are rising
5. Classify status: normal/warning/critical
6. If critical → fire webhook
7. Return result dict

### 19.3 File: `eta_engine.py` — ETA Calculations

| Function | Params | Returns |
|----------|--------|---------|
| `_get_distance(origin, dest)` | Two city names | Distance in km |
| `estimate_eta(origin, dest)` | Two city names | `{distance_km, speed_kmh, eta_hours}` |
| `calculate_delay(old_o, old_d, new_o, new_wp, new_d)` | Original + reroute cities | `{original_eta, new_eta, delay_hours}` |
| `get_reroute_options(shipment_id)` | Shipment ID | List of alternatives with delay calcs |

### 19.4 File: `websocket_manager.py` — Broadcast Manager

```python
class ConnectionManager:
    active_connections: list[WebSocket]

    async connect(websocket)      # Accept + register
    disconnect(websocket)          # Remove from list
    async broadcast(data)          # Send to ALL clients
    async send_personal(ws, data)  # Send to ONE client
```

### 19.5 File: `simulator.py` — IoT Simulator

| Phase | Time | SH-441 | SH-442 | SH-443 |
|-------|------|--------|--------|--------|
| Normal | 0–30s | temp=gauss(5,0.5) | temp=gauss(5,0.5) | temp=gauss(5,0.5) |
| Anomaly | 30–60s | temp=14.7±0.3 | temp=gauss(5,0.5) | temp=gauss(5,0.5) |
| Signal Loss | 60s+ | temp=14.7±0.3 | STOPS publishing | temp=gauss(5,0.5) |

GPS positions interpolate linearly along each route over 5 minutes.

---

## 20. Complete Frontend Architecture

### 20.1 TypeScript Interfaces

#### `types/shipment.ts`

```typescript
export interface Shipment {
  id: string;                    // "SH-441"
  route: string;                 // "Mumbai-Delhi"
  origin: string;                // "Mumbai"
  destination: string;           // "Delhi"
  lat: number;                   // 19.076
  lng: number;                   // 72.8777
  temp_celsius: number;          // 14.7
  humidity: number;              // 82.0
  shock_g: number;               // 2.1
  risk_score: number;            // 0.89
  status: "normal" | "warning" | "critical"
        | "signal_lost_estimating" | "rerouted";
  algo_tx_id?: string | null;   // Algorand TX hash
  timestamp: number;             // Unix epoch seconds
  temp_history?: number[];       // Last 10 readings
}
```

#### `types/event.ts`

```typescript
export interface SensorEvent {
  type: "sensor_update";
  shipment_id: string;
  risk_score: number;
  temp_celsius: number;
  lat: number; lng: number;
  status: string;
  algo_tx_id?: string | null;
  timestamp: number;
}

export interface ActionEvent {
  type: "action_update";
  shipment_id: string;
  action: string;
  message?: string;
  timestamp: number;
}

export interface AlertItem {
  id: string;
  shipment_id: string;
  message: string;
  severity: "warning" | "critical" | "info";
  timestamp: number;
}
```

### 20.2 Hook: `hooks/useWebSocket.ts`

| Feature | Implementation |
|---------|---------------|
| URL | `ws://localhost:8000/ws` (from env) |
| Auto-reconnect | 3-second delay after disconnect |
| Heartbeat | Sends `"ping"` every 30 seconds |
| Error handling | Silent when backend offline |
| Returns | `{ isConnected: boolean }` |

### 20.3 API Client: `lib/api.ts`

Generic `fetchJSON<T>()` wrapper with typed return values:

| Function | HTTP | Endpoint | Returns |
|----------|------|----------|---------|
| `getHealth()` | GET | `/api/health` | `{status, service, timestamp}` |
| `getShipments()` | GET | `/api/shipments` | `Array<ShipmentFromAPI>` |
| `getDisruptionEvents()` | GET | `/api/disruption-events` | `Array<DisruptionEvent>` |
| `getSensorReadings(id)` | GET | `/api/sensor-readings/{id}` | `Array<SensorReading>` |
| `getETA(id)` | GET | `/api/eta/{id}` | `ETAResponse` |
| `simulateAnomaly()` | POST | `/api/simulate-anomaly` | `{status, shipment_id, message}` |
| `actionReroute(id)` | POST | `/api/actions/reroute` | `{status, shipment_id}` |
| `actionAlertDriver(id)` | POST | `/api/actions/alert-driver` | `{status, shipment_id}` |
| `actionEscalate(id)` | POST | `/api/actions/escalate` | `{status, shipment_id}` |

### 20.4 Component: `app/page.tsx` — Main Dashboard

**State Management:**

| State | Type | Purpose |
|-------|------|---------|
| `shipments` | `Shipment[]` | All 3 shipments with live data |
| `selectedId` | `string \| null` | Currently selected shipment for detail view |
| `alerts` | `AlertItem[]` | Rolling list of last 20 alerts |

**Lifecycle:**
1. `useEffect` → fetch initial shipments from API (or use defaults)
2. `useSentinelWebSocket(handleMessage)` → listen for live updates
3. `handleMessage` → update shipments state + generate alerts
4. `handleSimulate` → call API, or fallback to local state mutation

**Grid Layout:**
```
┌──────────────────────────────────────────────┐
│              AlertTicker (48px)               │
├──────────┬────────────────┬──────────────────┤
│          │                │                  │
│ Sidebar  │   ShipmentMap  │   ActionPanel    │
│ (320px)  │   (flexible)   │   (360px)        │
│          │                │                  │
├──────────┼────────────────┴──────────────────┤
│          │         RiskChart (260px)          │
│          │   [TempHistory]  [RiskOverview]    │
└──────────┴───────────────────────────────────┘
```

### 20.5 Component: `components/Sidebar.tsx`

| Element | Description |
|---------|-------------|
| Logo | "⬡ SENTINEL" with gradient text + v6.4 badge |
| WS Status | Green/red dot + "Live connected" / "Reconnecting..." |
| Simulate Button | Red gradient, loading spinner state, calls `onSimulate` |
| Shipment Cards | Clickable cards with ID, status badge, route, stats |
| Critical Card | Pulsing border animation when `status === "critical"` |

### 20.6 Component: `components/ShipmentMap.tsx`

| Feature | Implementation |
|---------|---------------|
| Tile Source | CARTO Dark Matter (`basemaps.cartocdn.com/dark_all`) |
| Initial View | Center of India (20.59, 78.96), zoom 5 |
| Markers | `L.divIcon` with inline CSS for color + pulse |
| Pulse Effect | `@keyframes leaflet-pulse` — 2 expanding rings on critical |
| Tooltips | Dark-themed with shipment ID + route |
| Fly-to | `map.flyTo()` with 1.2s duration on selection |
| Legend | 4 color chips: Normal, Warning, Critical, Lost |

### 20.7 Component: `components/AlertTicker.tsx`

| Feature | Implementation |
|---------|---------------|
| Animation | `@keyframes ticker-scroll` — 30s infinite linear |
| Seamless Loop | Duplicates alert array: `[...alerts, ...alerts]` |
| Label | Fixed "⚡ LIVE" badge with gradient fade-out |
| Items | Severity dot + shipment ID (mono font) + message + timestamp |
| Empty State | "All systems nominal — no active alerts" |

### 20.8 Component: `components/ActionPanel.tsx`

| Feature | Implementation |
|---------|---------------|
| Tier Badge | "TIER 1" (amber) for warning, "TIER 2" (rose) for critical |
| AI Recommendation | Context-aware text with risk %, temp, and action advice |
| ETA Impact | Amber box: "⏱️ Estimated reroute delay: +3.2 hours" |
| Blockchain Link | Purple link to `algoexplorer.io/tx/{algo_tx_id}` |
| Approve Reroute | Green button → `POST /api/actions/reroute` |
| Alert Driver | Amber button → `POST /api/actions/alert-driver` |
| Escalate | Red button → `POST /api/actions/escalate` |
| Loading State | Spinner replaces emoji during API call |
| Success Feedback | Green bar: "✓ Reroute approved — n8n workflow triggered" |
| Offline Mode | Catches fetch errors, shows success anyway |

### 20.9 Component: `components/RiskChart.tsx`

**Chart 1: Temperature History (Area Chart)**
- Data: `selectedShipment.temp_history` (last 10 readings)
- Gradient fill: indigo to transparent
- Interactive dots + dark tooltip

**Chart 2: Risk Overview (Bar Chart)**
- Data: All 3 shipments' risk scores (0–100%)
- Color-coded bars: green/orange/red by status
- Rounded top corners

### 20.10 Component: `components/StatusBadge.tsx`

| Status | Color | Label |
|--------|-------|-------|
| `normal` | Green | NORMAL |
| `warning` | Amber | WARNING |
| `critical` | Red (blinking) | CRITICAL |
| `signal_lost_estimating` | Grey | SIGNAL LOST |
| `rerouted` | Indigo | REROUTED |

### 20.11 CSS Design System: `app/globals.css`

**Design Tokens (CSS Custom Properties):**

| Token | Value | Usage |
|-------|-------|-------|
| `--bg-primary` | `#0a0e1a` | Page background |
| `--bg-glass` | `rgba(17,24,39,0.45)` | Glassmorphism panels |
| `--border-glass` | `rgba(99,102,241,0.15)` | Panel borders |
| `--accent-indigo` | `#6366f1` | Primary accent |
| `--accent-rose` | `#f43f5e` | Danger/critical |
| `--accent-emerald` | `#10b981` | Success/normal |
| `--status-critical` | `#ef4444` | Critical status |
| `--font-sans` | Inter | Body text |
| `--font-mono` | JetBrains Mono | IDs, data |

**Animations:**

| Keyframe | Duration | Purpose |
|----------|----------|---------|
| `ticker-scroll` | 30s linear infinite | Alert ticker horizontal scroll |
| `marker-pulse` | 2s ease-out infinite | Red expanding rings on map |
| `card-pulse` | 2s ease-in-out infinite | Critical card border glow |
| `badge-blink` | 1.2s ease-in-out infinite | Critical badge opacity pulse |
| `spin` | 0.8s linear infinite | Loading spinner rotation |

---

## 21. Future Enhancements

- **Multi-modal ML** — add GPS speed anomaly + route deviation detection
- **Predictive maintenance** — LSTM for forecasting sensor failures
- **Fleet optimization** — multi-vehicle rerouting with constraint solver
- **Mobile app** — React Native driver companion app
- **Historical analytics** — time-series dashboards with Grafana
- **Multi-tenant** — organization-based access control

---

*SENTINEL v6.4 — Built for hackathon excellence.*
