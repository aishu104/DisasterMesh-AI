# DisasterMesh AI — An Intelligent Offline Disaster Management Network

**DisasterMesh AI** is a software-only, offline-first final-year engineering project that simulates how five independent AI-powered virtual nodes collaborate to monitor floods, predict disaster severity with machine learning, calculate safe evacuation routes, prioritize rescue operations, verify report trustworthiness, and self-heal during node failures — even when external internet connectivity is unavailable.

> **Important Note on Synthetic Data & Offline Simulation:**  
> No physical sensors, Raspberry Pi, ESP32, or Arduino devices are required. All village telemetry and the Scikit-learn training dataset (**1,500 synthetic Andhra Pradesh monsoon samples**) are explicitly simulated and labeled. The Offline Simulation Mode demonstrates local edge processing and SQLite synchronization; a cloud-hosted website requires initial loading over the internet before operating in simulated offline mode.

---

## 1. Key Innovations & Architecture

### Five Collaborative Virtual AI Nodes
1. **Rainfall Analysis Node (`rainfall_node`)**: Analyzes 24-hour precipitation and soil moisture against monsoon baselines to flag anomalies and cloudbursts.
2. **Water-Level Analysis Node (`water_node`)**: Monitors river gauge height and hourly rise velocity against warning (`5.5 m`) and danger (`7.5 m`) thresholds.
3. **Flood Prediction Node (`flood_node`)**: Fuses upstream reports using a trained Scikit-learn `RandomForestClassifier` to predict `Low`, `Moderate`, `High`, or `Critical` flood risk with confidence scores (and falls back to a heuristic if an upstream node fails).
4. **Safety and Rescue Node (`rescue_node`)**: Calculates rescue priorities (affected population, risk tier, vulnerable citizens, shelter deficit) and computes flood-avoiding routes using **NetworkX** (**A\*** and **Dijkstra**).
5. **Trust Verification and Decision Node (`trust_node`)**: Cross-validates node outputs for hydrological consistency, scores each node from `0–100`, rejects contradictory spikes with human-readable explanations, and generates final combined alerts.

### Core Capabilities
- **Offline-First Edge Persistence (SQLite)**: Toggle between *Internet Connected* and *Internet Disconnected*. While disconnected, simulations continue locally and queue events in SQLite (`sync_queue`), syncing automatically once reconnected via `/api/sync`.
- **Self-Healing Mesh**: Simulate failure on any virtual node and watch surviving nodes compensate with updated Network Health metrics before and after node recovery.
- **Digital Twin Village**: Interactive SVG terrain cross-section showing river level rise, vulnerable lowland homes, submerged roads, and upland emergency shelters.
- **Andhra Pradesh 3-Village Example**:
  - **Village A — Polavaram West** (Heavy rainfall, rising river, High/Critical flood risk)
  - **Village B — Amaravati East** (Moderate rainfall, increasing water level, Moderate risk)
  - **Village C — Nandyal South** (Low rainfall, normal river level, Low risk)

---

## 2. Project Structure

```text
DisasterMesh-AI/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── database.py      # SQLite schema, village seeding, presets
│   │   ├── ml_model.py      # Scikit-learn RandomForest on synthetic flood data
│   │   ├── nodes.py         # 5 virtual AI nodes, collaboration & self-healing logic
│   │   ├── routing.py       # NetworkX A* and Dijkstra safe route finder
│   │   ├── schemas.py       # Pydantic request/response models
│   │   └── main.py          # FastAPI REST endpoints
│   ├── tests/
│   │   └── test_api.py      # Automated API & workflow tests
│   ├── .env.example
│   ├── pytest.ini
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/      # LeafletMap, DigitalTwinCanvas, NodeTopology, RiskBadge
│   │   ├── sections/        # All 10 dashboard views
│   │   ├── api.ts           # Typed backend client
│   │   ├── types.ts         # TypeScript interfaces
│   │   ├── App.tsx          # Main command-center layout & state
│   │   └── index.css
│   ├── .env.example
│   ├── package.json
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   ├── vercel.json
│   └── vite.config.ts
├── render.yaml              # Render deployment blueprint for FastAPI backend
├── .gitignore
└── README.md
```

---

## 3. REST API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service health and ML training status |
| `GET` | `/api/dashboard` | Full KPI summary, villages, nodes, alerts, routes, and ML metadata |
| `POST` | `/api/predict-flood` | Run Scikit-learn flood risk prediction on custom inputs |
| `GET` | `/api/nodes` | Inspect all 5 virtual AI nodes and message history |
| `POST` | `/api/nodes/simulate-failure` | Simulate failure of a node and trigger self-healing |
| `POST` | `/api/nodes/recover` | Recover a failed node and recalculate network health |
| `GET` | `/api/network/status` | Connectivity mode, network health %, active/failed nodes |
| `GET` / `POST` | `/api/routes` | NetworkX safe route calculation (`astar` or `dijkstra`) |
| `GET` | `/api/rescue-priority` | Ranked village rescue priorities (`Critical`, `High`, `Medium`, `Low`) |
| `GET` | `/api/trust-scores` | Node trust scores (`0–100`) and accept/reject audit rationale |
| `POST` | `/api/trust-scores/inject-conflict` | Test Trust Node anomaly detection with contradictory data |
| `GET` | `/api/alerts` | List disaster alerts with trust & sync status |
| `POST` | `/api/simulation/update` | Update village rainfall/water levels, toggle offline mode, or apply presets |
| `POST` | `/api/sync` | Synchronize locally queued SQLite records when online |

---

## 4. Local Installation & Running

### Prerequisites
- Python `3.11+`
- Node.js `18+` and `npm`

### Step 1: Start the Backend (FastAPI + SQLite + Scikit-learn)
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # or cp .env.example .env on macOS/Linux
uvicorn app.main:app --reload --port 8000
```
API docs will be available at `http://127.0.0.1:8000/docs`.

### Step 2: Run Backend Tests
```bash
cd backend
pytest -v
```

### Step 3: Start the Frontend (React + TypeScript + Vite)
```bash
cd frontend
npm install
copy .env.example .env   # optional; Vite proxies /api to localhost:8000 automatically
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 5. GitHub & Cloud Deployment Guide

### Push to GitHub
```bash
cd DisasterMesh-AI
git init
git add .
git commit -m "Initial DisasterMesh AI full-stack implementation"
git branch -M main
git remote add origin https://github.com/<your-username>/DisasterMesh-AI.git
git push -u origin main
```

### Deploy Backend on Render
1. Create a new **Web Service** on [Render](https://render.com) connected to your GitHub repository (or use `render.yaml` Blueprint).
2. Set **Root Directory** to `backend`.
3. **Build Command**: `pip install -r requirements.txt`
4. **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. Add Environment Variables:
   - `APP_ENV=production`
   - `DATABASE_PATH=/tmp/disastermesh.db`
   - `CORS_ORIGINS=https://<your-vercel-domain>.vercel.app`

### Deploy Frontend on Vercel
1. Import the repository on [Vercel](https://vercel.com).
2. Set **Root Directory** to `frontend`.
3. Framework preset: **Vite** (`npm run build`, output `dist`).
4. Add Environment Variable:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`
5. Deploy, then update `CORS_ORIGINS` in Render with your live Vercel URL.
