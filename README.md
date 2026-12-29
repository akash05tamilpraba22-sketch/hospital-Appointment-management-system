# MediCare Secure — Hospital Appointment Management System

Academic **Web Application Security II** project implementing a separated full-stack architecture:

- **Frontend (`/src/`)**: React 19, Vite, TypeScript, React Router, Tailwind CSS, Lucide React, Axios, and `qrcode`.
- **Backend (`/backend/`)**: Standalone Python **FastAPI**, SQLAlchemy 2, Pydantic v2, Alembic, Argon2id, PyJWT, PyOTP, SlowAPI, WebSockets, and **PostgreSQL 16**.

> **Environment Note (Honest Execution Status)**  
> This hosted web preview container includes Node.js and Python 3.11, but does **not** have `pip`, `fastapi`, `sqlalchemy`, or `postgresql` installed. Accordingly:
> - The complete **Python FastAPI + PostgreSQL backend** is included cleanly under `/backend/` and syntax-checked with `python3 -m compileall backend`.
> - The **React frontend** always attempts real Axios requests to `VITE_API_BASE_URL` (default `http://localhost:8000/api/v1`). When no backend server is running, it transparently reports the disconnection and offers an explicit **Local Preview Mode** populated strictly with clearly labelled synthetic demonstration records held in browser memory.

## Architecture Overview

```text
/
├── backend/                     # Standalone Python FastAPI + PostgreSQL service
│   ├── alembic/                 # Database migration environment
│   ├── app/
│   │   ├── core/                # config, database, security (Argon2id/JWT/MFA), deps, audit
│   │   ├── models/models.py     # All 16 normalized SQLAlchemy tables
│   │   ├── schemas/schemas.py   # Pydantic v2 validation schemas
│   │   ├── routers/             # 14 modular REST + WebSocket API routers
│   │   ├── services/            # honest SMTP email, QR PNG encoder, WebSocket manager
│   │   ├── main.py              # FastAPI entrypoint, CORS, security headers, rate limiting
│   │   └── seed_demo.py         # Opt-in development-only synthetic demo seeder
│   ├── tests/test_security.py   # 14 automated security test cases (pytest)
│   ├── docker-compose.yml       # PostgreSQL 16 + FastAPI containers
│   ├── Dockerfile
│   ├── requirements.txt
│   └── .env.example
├── docs/
│   ├── API_REFERENCE.md
│   ├── DATABASE_SCHEMA.md
│   └── SECURITY_REPORT.md
└── src/                         # React + Vite frontend
    ├── components/ui/
    ├── context/                 # AuthContext (in-memory JWT), HospitalContext
    ├── data/demoData.ts         # Clearly labelled synthetic preview dataset
    ├── layouts/                 # PublicLayout & DashboardLayout
    ├── pages/                   # public/, patient/, doctor/, admin/, shared/
    ├── routes/ProtectedRoute.tsx
    └── services/api.ts          # Axios client + health probe
```

## Running Locally

### 1. Start PostgreSQL + FastAPI Backend

Using Docker Compose:

```bash
cd backend
cp .env.example .env
# Edit .env to set POSTGRES_PASSWORD, JWT_SECRET_KEY, and JWT_REFRESH_SECRET_KEY
docker compose up --build
```

Or with a local Python virtual environment:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Configure DATABASE_URL and JWT secrets in .env
uvicorn app.main:app --reload --port 8000
```

### 2. Optional: Initialize Synthetic Demo Accounts (Development Only)

The seeder refuses to run unless explicitly enabled and given a strong password via environment variables:

```bash
cd backend
export ALLOW_DEMO_SEED=true
export DEMO_SEED_PASSWORD="YourStrongDemoPassword!2026"
python3 -m app.seed_demo
```

Synthetic demo emails created by the seeder:
- Admin: `admin@medicaresecure.demo`
- Doctors: `sarah.adams@medicaresecure.demo`, `andrew.finch@medicaresecure.demo`, `priya.sharma@medicaresecure.demo`, `david.chen@medicaresecure.demo`
- Patient: `patient@medicaresecure.demo`

### 3. Run the React Frontend

```bash
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:3000`.

### 4. Run Backend Security Tests

```bash
cd backend
pytest -v tests/test_security.py
```

## Known Limitations & External Configuration

- **SMTP Email Delivery**: Leave `SMTP_HOST` blank for local in-app notifications only. When blank, the API honestly marks notifications as `in_app` and never claims an email was sent.
- **WebRTC TURN Server**: Peer-to-peer WebRTC signaling is implemented via FastAPI WebSockets (`/ws/video/{room_reference}`). Cross-NAT production calls require configuring a STUN/TURN server (`coturn` or managed provider).
- **Alembic Initial Migration**: Run `alembic revision --autogenerate -m "initial schema"` and `alembic upgrade head` once PostgreSQL is reachable.
- **Pytest Execution**: Automated backend tests could not be executed inside this preview container because `pytest`, `fastapi`, and `sqlalchemy` are not installed.
