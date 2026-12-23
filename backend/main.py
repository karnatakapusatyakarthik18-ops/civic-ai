"""
CIVIC AI FastAPI Backend
Provides real scikit-learn classification, smart routing, 3-tier automatic SLA
escalation/redirection to higher authorities, model metrics, and audit logs.
"""
from __future__ import annotations

import hashlib
import os
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from ml.classifier import DEPARTMENT_META, classify_complaint, get_model_metrics
from ml.routing import escalate_overdue_complaint, route_complaint

app = FastAPI(
    title="CIVIC AI API",
    description="Intelligent Citizen Grievance Classification, Routing, Escalation & Governance Backend",
    version="1.1.0",
)

ALLOWED_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,*").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

COMPLAINTS_DB: list[dict[str, Any]] = []
AUDIT_LOGS: list[dict[str, Any]] = []


class ClassifyRequest(BaseModel):
    title: str = Field(default="", max_length=200)
    description: str = Field(..., min_length=5, max_length=4000)
    jurisdiction: str = Field(default="urban", pattern="^(urban|rural)$")
    district: str = Field(default="Visakhapatnam", max_length=100)


class ComplaintCreateRequest(ClassifyRequest):
    citizen_name: str = Field(default="Demo Citizen", max_length=120)
    location_text: str = Field(..., min_length=2, max_length=300)
    latitude: float | None = None
    longitude: float | None = None


class StatusUpdateRequest(BaseModel):
    status: str = Field(
        ...,
        pattern="^(Submitted|Assigned|Accepted|In Progress|Pending Admin Verification|Pending Verification|Resolved|Reopened|Escalated|Closed)$",
    )
    remarks: str = Field(default="", max_length=1000)
    actor: str = Field(default="officer", max_length=120)


@app.get("/")
def root():
    return {
        "status": "ok",
        "service": "CIVIC AI FastAPI Backend",
        "version": "1.1.0",
        "message": "Backend is live! Visit /docs for interactive API documentation or /api/health for health status.",
        "frontend_url": "https://satyakarthik18-civic-ai.static.hf.space",
        "docs_url": "/docs",
        "health_url": "/api/health",
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "CIVIC AI FastAPI Backend",
        "version": "1.1.0",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "departments_count": len(DEPARTMENT_META),
        "features": ["ml_classification", "smart_routing", "auto_sla_escalation"],
        "storage_mode": "supabase" if os.getenv("SUPABASE_URL") else "in_memory_demo",
    }


@app.get("/api/departments")
def list_departments():
    return [{"code": code, **meta} for code, meta in DEPARTMENT_META.items()]


@app.get("/api/ai/metrics")
def model_metrics():
    return get_model_metrics()


@app.post("/api/ai/classify")
def ai_classify(payload: ClassifyRequest):
    ai_result = classify_complaint(
        text=payload.description,
        title=payload.title,
        jurisdiction=payload.jurisdiction,
        existing_complaints=COMPLAINTS_DB,
    )
    routing = route_complaint(
        ai_result=ai_result,
        text=f"{payload.title}. {payload.description}",
        jurisdiction=payload.jurisdiction,
        district=payload.district,
    )
    return {"ai": ai_result, "routing": routing}


@app.post("/api/complaints")
def create_complaint(payload: ComplaintCreateRequest):
    ai_result = classify_complaint(
        text=payload.description,
        title=payload.title,
        jurisdiction=payload.jurisdiction,
        existing_complaints=COMPLAINTS_DB,
    )
    routing = route_complaint(
        ai_result=ai_result,
        text=f"{payload.title}. {payload.description}",
        jurisdiction=payload.jurisdiction,
        district=payload.district,
    )
    tracking_id = f"CIV-2026-{10000 + len(COMPLAINTS_DB) + 1}"
    now = datetime.now(timezone.utc).isoformat()
    record = {
        "id": str(uuid.uuid4()),
        "tracking_id": tracking_id,
        "title": payload.title or ai_result["summary"],
        "description": payload.description,
        "citizen_name": payload.citizen_name,
        "jurisdiction": payload.jurisdiction,
        "district": payload.district,
        "location_text": payload.location_text,
        "latitude": payload.latitude,
        "longitude": payload.longitude,
        "category": ai_result["category"],
        "subcategory": ai_result["subcategory"],
        "assigned_department_code": routing["assigned_department_code"],
        "assigned_officer_id": routing["assigned_officer_id"],
        "assigned_officer_name": routing["assigned_officer_name"],
        "assigned_officer_designation": routing["assigned_officer_designation"],
        "escalation_level": 0,
        "escalations": [],
        "secondary_departments": routing["secondary_departments"],
        "priority": ai_result["priority"],
        "is_emergency": ai_result["is_emergency"],
        "ai_confidence": ai_result["confidence"],
        "status": "Assigned",
        "sla_deadline": routing["sla_deadline"],
        "submitted_at": now,
        "history": [
            {"status": "Submitted", "actor": payload.citizen_name, "time": now, "remarks": "Submitted via API."},
            {
                "status": "Assigned",
                "actor": "CIVIC AI Routing Engine",
                "time": now,
                "remarks": f"Assigned to {routing['assigned_officer_name']} ({routing['assigned_department_code']}).",
            },
        ],
        "ai": ai_result,
        "routing": routing,
    }
    COMPLAINTS_DB.insert(0, record)
    AUDIT_LOGS.insert(
        0,
        {
            "action": "COMPLAINT_CREATED",
            "tracking_id": tracking_id,
            "department": routing["assigned_department_code"],
            "officer": routing["assigned_officer_name"],
            "timestamp": now,
        },
    )
    return record


@app.get("/api/complaints")
def list_complaints(department: str | None = None, status: str | None = None):
    results = COMPLAINTS_DB
    if department:
        results = [c for c in results if c["assigned_department_code"] == department]
    if status:
        results = [c for c in results if c["status"] == status]
    return results


@app.patch("/api/complaints/{tracking_id}/status")
def update_status(tracking_id: str, payload: StatusUpdateRequest):
    for record in COMPLAINTS_DB:
        if record["tracking_id"] == tracking_id:
            old_status = record["status"]
            now = datetime.now(timezone.utc).isoformat()
            record["status"] = payload.status
            record["resolution_remarks"] = payload.remarks or record.get("resolution_remarks")
            record.setdefault("history", []).append(
                {
                    "status": payload.status,
                    "actor": payload.actor,
                    "time": now,
                    "remarks": payload.remarks or f"Status updated to {payload.status}.",
                }
            )
            AUDIT_LOGS.insert(
                0,
                {
                    "action": "STATUS_UPDATED",
                    "tracking_id": tracking_id,
                    "from": old_status,
                    "to": payload.status,
                    "actor": payload.actor,
                    "timestamp": now,
                },
            )
            return record
    raise HTTPException(status_code=404, detail="Complaint not found")


@app.post("/api/escalations/sweep")
def run_escalation_sweep():
    """
    Scans all unresolved complaints and automatically redirects any overdue
    complaint to the next higher authority officer in its department hierarchy.
    """
    escalated = []
    for record in COMPLAINTS_DB:
        event = escalate_overdue_complaint(record)
        if event:
            escalated.append({"tracking_id": record["tracking_id"], **event})
            AUDIT_LOGS.insert(
                0,
                {
                    "action": "AUTO_ESCALATION_REDIRECT",
                    "tracking_id": record["tracking_id"],
                    "from": event["from_officer"],
                    "to": event["to_officer"],
                    "level": event["level"],
                    "timestamp": event["timestamp"],
                },
            )
    return {"escalated_count": len(escalated), "escalations": escalated}


SEEN_IMAGE_HASHES: set[str] = set()
SUSPICIOUS_TERMS = (
    "screenshot", "whatsapp", "stock", "shutterstock", "getty", "unsplash",
    "midjourney", "dalle", "chatgpt", "gemini", "edited", "photoshop", "fake", "sample", "download",
)


def _has_jpeg_exif(contents: bytes) -> bool:
    return len(contents) > 10 and contents[:2] == b"\xff\xd8" and b"Exif\x00\x00" in contents[:65536]


@app.post("/api/uploads/verify-image")
async def verify_image(file: UploadFile = File(...)):
    allowed = {"image/jpeg", "image/png", "image/webp"}
    if file.content_type not in allowed:
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, and WebP images are permitted.")
    contents = await file.read()
    max_bytes = 5 * 1024 * 1024
    if len(contents) > max_bytes:
        raise HTTPException(status_code=400, detail="File exceeds 5 MB limit.")

    img_hash = hashlib.sha256(contents).hexdigest()
    lower_name = (file.filename or "").lower()
    score = 92
    flags: list[str] = []

    if img_hash in SEEN_IMAGE_HASHES:
        score -= 60
        flags.append("Duplicate image hash detected (previously submitted evidence).")
    else:
        SEEN_IMAGE_HASHES.add(img_hash)

    matched = [term for term in SUSPICIOUS_TERMS if term in lower_name]
    if matched:
        score -= 28
        flags.append(f"Suspicious filename indicator: '{matched[0]}'.")

    has_exif = _has_jpeg_exif(contents) if file.content_type == "image/jpeg" else False
    if file.content_type == "image/jpeg" and not has_exif:
        score -= 14
        flags.append("No JPEG EXIF camera metadata found.")

    final_score = max(5, min(99, score))
    verdict = "likely_authentic" if final_score >= 75 else "needs_review" if final_score >= 48 else "suspicious"
    return {
        "file_name": file.filename,
        "sha256": img_hash,
        "size_bytes": len(contents),
        "has_exif": has_exif,
        "authenticity_score": final_score,
        "verdict": verdict,
        "flags": flags,
        "note": "Heuristic screening to assist human reviewers; not a definitive forgery proof.",
    }


@app.post("/api/uploads/validate")
async def validate_upload(file: UploadFile = File(...)):
    allowed = {"image/jpeg", "image/png", "image/webp"}
    if file.content_type not in allowed:
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, and WebP images are permitted.")
    contents = await file.read()
    max_bytes = 5 * 1024 * 1024
    if len(contents) > max_bytes:
        raise HTTPException(status_code=400, detail="File exceeds 5 MB limit.")
    return {"file_name": file.filename, "content_type": file.content_type, "size_bytes": len(contents), "validated": True}


@app.get("/api/audit-logs")
def get_audit_logs():
    return AUDIT_LOGS
