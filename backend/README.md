# CIVIC AI — FastAPI & Scikit-Learn Backend

Real Python backend powering grievance classification, urgency/emergency detection, duplicate detection, smart routing, and **3-tier automatic SLA escalation / higher-authority redirection**.

## Local Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Train the TF-IDF + Logistic Regression model & generate metrics.json
python ml/train.py

# Start FastAPI server
uvicorn main:app --reload --port 8000
```

Interactive OpenAPI docs: `http://localhost:8000/docs`

## Key Endpoints

- `GET /api/health` — service status & capabilities
- `GET /api/departments` — 15 AP government departments with 3-tier officer hierarchies
- `GET /api/ai/metrics` — holdout accuracy, macro F1, dataset statistics
- `POST /api/ai/classify` — run TF-IDF + Logistic Regression + Smart Routing Engine
- `POST /api/complaints` — create complaint and assign Level 0 field officer
- `GET /api/complaints` — list complaints (filter by `department`, `status`)
- `PATCH /api/complaints/{tracking_id}/status` — update lifecycle status
- `POST /api/escalations/sweep` — auto-redirect overdue complaints to higher authority officer (Level 0 → Level 1 → Level 2)
- `POST /api/uploads/validate` — validate evidence image uploads (type & 5 MB size cap)
- `GET /api/audit-logs` — immutable action log

## Deployment (Render)

Use the included `render.yaml` Blueprint or configure manually:
- **Root Directory:** `backend`
- **Build Command:** `pip install -r requirements.txt && python ml/train.py`
- **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
- **Env Var:** `CORS_ORIGINS=https://your-vercel-app.vercel.app`
