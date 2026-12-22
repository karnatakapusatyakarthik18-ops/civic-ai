# CIVIC AI — Intelligent Citizen Grievance Classification, Routing & Governance Platform

> **Every Voice Matters. Every Complaint Counts.**
> *Hackathon Prototype — Clearly labelled sample data and simulated workflows. Not officially affiliated with or endorsed by any government agency.*

## Architecture Overview

- **`frontend/`** — React 18, Vite, Tailwind CSS v4, React Router, Recharts, Leaflet + OpenStreetMap
  - **Landing Page (`/`)**: Value proposition, quick Tracking ID lookup, workflow steps, 15 department cards, live prototype snapshot
  - **Role-Based Auth (`/login`)**: Citizen registration + instant demo role switcher (Citizen, any of 15 Department Officers, Super Admin, Emergency Coordinator)
  - **Citizen Portal (`/citizen`)**: Text & voice-to-text submission, photo upload, GPS/map pin picker, EN/TE/HI language switch, live AI analysis preview, complaint history, resolution verification/reopening, suggestion box, notifications
  - **15 Department Dashboards (`/departments`, `/department/:deptId`)**: Revenue, MA&UD, Panchayat Raj, Police, Energy, Health, School Education, Civil Supplies, Social Welfare, Water Resources, Transport/R&B, Housing, Agriculture, GSWS, Endowments/Tribal/BC Welfare
  - **Super Admin Dashboard (`/admin`)**: Cross-department charts, priority filters, complaint reassignment, configurable SLAs & categories, escalation sweep, officer roster, CSV export, immutable audit logs
  - **Emergency Response Console (`/emergency`)**: Map-based critical incident coordination, human verification gate, multi-department acknowledgement tracker, official helpline guidance (`112`, `101`, `108`)
  - **Public Tracker (`/track/:id`)**: Status timeline, map location, citizen & officer completion evidence photos
- **`backend/`** — Python, FastAPI, scikit-learn (TF-IDF + Logistic Regression)
  - `data/complaints_dataset.csv`: Labelled training corpus across all 15 AP departments
  - `ml/train.py`: Real training pipeline generating serialized model + holdout accuracy / macro-F1 `metrics.json`
  - `ml/classifier.py`: Prediction, confidence scoring, manual-review threshold, urgency & emergency detection, language detection, duplicate similarity, summarization
  - `ml/routing.py`: Smart routing engine (urban/rural jurisdiction, highway/canal overrides, secondary departments, SLA deadlines)
  - `main.py`: REST API (`/api/health`, `/api/ai/classify`, `/api/ai/metrics`, `/api/complaints`, `/api/uploads/validate`, `/api/audit-logs`)
- **`supabase/schema.sql`** — Production-ready PostgreSQL/Supabase schema with 16 normalized tables, indexes, Row Level Security (RLS) policies, and seed data for roles & all 15 departments.

## Running Locally

### 1. Frontend (works standalone immediately!)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. If the Python FastAPI server is not running, the frontend cleanly falls back to its built-in **In-Browser TF-IDF Weighted Multinomial Naive Bayes ML Engine** (and clearly labels the active mode in the top status bar).

### 2. Backend (Python FastAPI + Scikit-Learn)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python ml/train.py
uvicorn main:app --reload --port 8000
```

## Hackathon 2-Minute Demo Walkthrough

1. Open **Citizen Portal (`/citizen`)** and click **"Load Drainage Demo Scenario"**.
2. Click **"Run AI Analysis"** → inspect predicted department (**MA&UD**), category (**Drainage**), priority (**High**), confidence score, secondary department (**Health**), and SLA deadline.
3. Click **"Submit & Route Grievance"** → note the generated tracking ID (e.g. `CIV-2026-10013`).
4. Click **"Open Dept Queue"** → manage the new case in the **MA&UD Dashboard**.
5. Click **Accept Assignment** → **Mark In Progress** → attach a photo (or **Use Demo After-Photo**), add remarks, and click **Upload Evidence & Submit Resolution**.
6. Return to **Citizen Portal → My Complaints**, click **Verify Resolution & Rate**, and confirm resolved (or test **Reopen**).
7. Open **Super Admin (`/admin`)** to see updated analytics, run **SLA Escalation Check**, reassign complaints, export CSV, and inspect the audit log.
8. Open **Emergency Ops (`/emergency`)** to verify critical incidents and toggle multi-department acknowledgements.

## Deployment

- **Frontend (Vercel)**: Set Root Directory to `frontend`, Build Command `npm run build`, Output Directory `dist`, env var `VITE_API_URL`.
- **Backend (Render)**: Set Root Directory to `backend`, Build Command `pip install -r requirements.txt && python ml/train.py`, Start Command `uvicorn main:app --host 0.0.0.0 --port $PORT`.
- **Database (Supabase)**: Run `supabase/schema.sql` in the Supabase SQL Editor and configure Storage bucket `evidence-photos`.
