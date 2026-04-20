# SENTINEL v6.4 — AI-Powered Supply Chain Command Center

> Real-time IoT monitoring • ML anomaly detection • Predictive ETA • Blockchain audit trail • Human-in-loop actions

---

## 🏗️ Architecture

```
IoT Simulator → MQTT (Mosquitto) → FastAPI Backend → ML Engine (IsolationForest)
                                        ↓                    ↓
                                   PostgreSQL          ETA Impact Engine
                                        ↓                    ↓
                                  WebSocket Broadcast   Decision Engine (Tier 1/2)
                                        ↓                    ↓
                                  Next.js Dashboard     Webhook → n8n
                                        ↓                    ↓
                                  Action Panel        WhatsApp + Algorand
```

## 🚀 Quick Start

### Prerequisites
- Docker & Docker Compose
- (Optional) Mapbox token for map tiles

### 1. Configure Environment
```bash
cp .env.example .env
# Edit .env and add your NEXT_PUBLIC_MAPBOX_TOKEN
```

### 2. Start All Services
```bash
docker-compose up --build
```

### 3. Access
| Service        | URL                        |
|----------------|----------------------------|
| Dashboard      | http://localhost:3000       |
| API            | http://localhost:8000       |
| API Docs       | http://localhost:8000/docs  |
| n8n Workflows  | http://localhost:5678       |
| MQTT Broker    | localhost:1883             |

### 4. Run Simulator
```bash
cd ai-backend
python simulator.py
```

## 🎯 Demo Flow

1. Open dashboard at `http://localhost:3000`
2. Click **"🚨 Simulate Anomaly"**
3. Watch SH-441 marker **pulse red** on the map
4. Alert ticker **scrolls** the critical alert
5. **Action panel** shows AI recommendation
6. Click **"Approve Reroute"**
7. n8n fires webhook → WhatsApp alert sent
8. Blockchain transaction link appears

## 🧠 Tech Stack

| Layer          | Technology                              |
|----------------|-----------------------------------------|
| Backend        | FastAPI, async SQLAlchemy, asyncpg      |
| ML Engine      | scikit-learn IsolationForest            |
| Message Broker | Eclipse Mosquitto (MQTT)                |
| Database       | PostgreSQL 16                           |
| Automation     | n8n (webhook workflows)                 |
| Frontend       | Next.js 15, TypeScript, React           |
| Map            | Mapbox GL JS / CARTO (fallback)         |
| Charts         | Recharts                                |
| Real-time      | WebSocket (native)                      |
| Blockchain     | Algorand (via n8n)                      |

## 📁 Project Structure

```
├── ai-backend/          # FastAPI + ML + MQTT
│   ├── main.py          # Core API + WebSocket + MQTT listener
│   ├── ml_engine.py     # IsolationForest anomaly detection
│   ├── eta_engine.py    # ETA calculations + reroute impact
│   ├── simulator.py     # IoT sensor simulator
│   └── schema.sql       # PostgreSQL DDL
├── frontend/            # Next.js dashboard
│   ├── app/             # App router pages
│   ├── components/      # React components
│   ├── hooks/           # Custom hooks
│   ├── lib/             # API client
│   └── types/           # TypeScript interfaces
├── n8n-workflows/       # Automation workflow templates
├── mosquitto/           # MQTT broker config
└── docker-compose.yml   # Full stack orchestration
```

## 📄 License

MIT
