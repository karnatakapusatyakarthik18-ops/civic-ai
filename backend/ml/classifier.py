"""
CIVIC AI Classification, Urgency, Emergency, Language, Duplicate & Summary Engine.
Uses the trained scikit-learn TF-IDF + Logistic Regression pipeline with a transparent
rule-based urgency/emergency layer and configurable confidence threshold.
"""
from __future__ import annotations

import json
import re
from typing import Any

import joblib
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from ml.train import METRICS_PATH, MODEL_PATH, train_model

CONFIDENCE_THRESHOLD = 0.28

EMERGENCY_PATTERNS = {
    "Fire": ["fire", "flames", "burning", "short circuit fire", "gas leak", "smoke", "explosion"],
    "Flooding": ["flood", "flooding", "submerged", "waterlogging", "dam breach", "river overflow", "canal breach"],
    "Building Collapse": ["collapse", "collapsed", "building fell", "wall collapsed", "trapped under", "debris"],
    "Infrastructure Hazard": ["live wire", "fallen electric", "sparking transformer", "open manhole fatal", "bridge railing broken", "electrocution"],
    "Medical Emergency": ["no duty doctor", "ambulance", "heart attack", "critical patient", "accident victim"],
}

HIGH_URGENCY_TERMS = [
    "no water", "no drinking water", "five days", "5 days", "overflowing", "drainage blockage",
    "power cut", "blackout", "hospital", "emergency", "accident", "dangerous", "hazard",
    "stopped", "rejected", "ceiling plaster", "pothole", "sewer", "wastewater", "urgent", "immediately",
]

# 3-Tier Authority Hierarchy per Department (Level 0 -> Level 1 Supervisor -> Level 2 Higher Authority)
DEPARTMENT_META: dict[str, dict[str, Any]] = {
    "revenue": {
        "name": "Revenue Department",
        "category": "Land & Certificates",
        "sla_hours": 120,
        "hierarchy": [
            {"level": 0, "id": "off-rev-1", "name": "S. Venkata Rao", "designation": "Tahsildar (Demo)"},
            {"level": 1, "id": "off-rev-2", "name": "K. Padmavathi", "designation": "RDO Supervisor (Demo)"},
            {"level": 2, "id": "off-rev-3", "name": "Dr. M. Raghavendra", "designation": "District Collector / CCLA (Demo)"},
        ],
    },
    "maud": {
        "name": "Municipal Administration & Urban Development (MA&UD)",
        "category": "Urban Infrastructure",
        "sla_hours": 48,
        "hierarchy": [
            {"level": 0, "id": "off-maud-1", "name": "R. Kiran Kumar", "designation": "Municipal Asst. Engineer (Demo)"},
            {"level": 1, "id": "off-maud-2", "name": "M. Lakshmi Devi", "designation": "Deputy Commissioner (Demo)"},
            {"level": 2, "id": "off-maud-3", "name": "S. Arvind Kumar", "designation": "Municipal Commissioner & Director (Demo)"},
        ],
    },
    "panchayat_raj": {
        "name": "Panchayat Raj & Rural Development",
        "category": "Rural Civic Services",
        "sla_hours": 72,
        "hierarchy": [
            {"level": 0, "id": "off-pr-1", "name": "N. Srinivasulu", "designation": "MPDO Officer (Demo)"},
            {"level": 1, "id": "off-pr-2", "name": "B. Anitha", "designation": "DPO Supervisor (Demo)"},
            {"level": 2, "id": "off-pr-3", "name": "K. Gopal Krishna", "designation": "ZPG CEO & PR Commissioner (Demo)"},
        ],
    },
    "police": {
        "name": "Police Department",
        "category": "Law & Order / Traffic",
        "sla_hours": 24,
        "hierarchy": [
            {"level": 0, "id": "off-pol-1", "name": "P. Ramesh Babu", "designation": "Inspector (Demo)"},
            {"level": 1, "id": "off-pol-2", "name": "D. Kavitha", "designation": "DSP Supervisor (Demo)"},
            {"level": 2, "id": "off-pol-3", "name": "V. Harsha Vardhan", "designation": "Superintendent of Police (Demo)"},
        ],
    },
    "energy": {
        "name": "Energy Department",
        "category": "Power Supply & Billing",
        "sla_hours": 24,
        "hierarchy": [
            {"level": 0, "id": "off-en-1", "name": "V. Prasad", "designation": "Asst. Electrical Engineer (Demo)"},
            {"level": 1, "id": "off-en-2", "name": "G. Sujatha", "designation": "Divisional Engineer (Demo)"},
            {"level": 2, "id": "off-en-3", "name": "R. Subramanian", "designation": "Superintending Engineer / DISCOM Head (Demo)"},
        ],
    },
    "health": {
        "name": "Health, Medical & Family Welfare",
        "category": "Public Healthcare",
        "sla_hours": 24,
        "hierarchy": [
            {"level": 0, "id": "off-hl-1", "name": "Dr. A. Madhavi", "designation": "Medical Superintendent (Demo)"},
            {"level": 1, "id": "off-hl-2", "name": "Dr. T. Rajesh", "designation": "DMHO Supervisor (Demo)"},
            {"level": 2, "id": "off-hl-3", "name": "Dr. K. Sailaja", "designation": "Director of Health & Family Welfare (Demo)"},
        ],
    },
    "school_edu": {
        "name": "School Education Department",
        "category": "School Education",
        "sla_hours": 72,
        "hierarchy": [
            {"level": 0, "id": "off-edu-1", "name": "C. Narayana", "designation": "MEO Officer (Demo)"},
            {"level": 1, "id": "off-edu-2", "name": "S. Bharathi", "designation": "DEO Supervisor (Demo)"},
            {"level": 2, "id": "off-edu-3", "name": "P. Venkateswarlu", "designation": "Commissioner of School Education (Demo)"},
        ],
    },
    "civil_supplies": {
        "name": "Civil Supplies & Consumer Affairs",
        "category": "PDS & Ration Cards",
        "sla_hours": 72,
        "hierarchy": [
            {"level": 0, "id": "off-cs-1", "name": "K. Murali", "designation": "CSO Inspector (Demo)"},
            {"level": 1, "id": "off-cs-2", "name": "L. Radhika", "designation": "Joint Collector (CS) (Demo)"},
            {"level": 2, "id": "off-cs-3", "name": "A. Nagaraju", "designation": "Commissioner of Civil Supplies (Demo)"},
        ],
    },
    "social_welfare": {
        "name": "Social Welfare Department",
        "category": "Welfare & Scholarships",
        "sla_hours": 120,
        "hierarchy": [
            {"level": 0, "id": "off-sw-1", "name": "M. Jagadeesh", "designation": "ASWO Officer (Demo)"},
            {"level": 1, "id": "off-sw-2", "name": "P. Swathi", "designation": "DSWO Supervisor (Demo)"},
            {"level": 2, "id": "off-sw-3", "name": "T. Bharadwaj", "designation": "Director of Social Welfare (Demo)"},
        ],
    },
    "water_resources": {
        "name": "Water Resources Department",
        "category": "Irrigation & Canals",
        "sla_hours": 72,
        "hierarchy": [
            {"level": 0, "id": "off-wr-1", "name": "Y. Subba Rao", "designation": "Irrigation AE (Demo)"},
            {"level": 1, "id": "off-wr-2", "name": "R. Vasudha", "designation": "Executive Engineer (Demo)"},
            {"level": 2, "id": "off-wr-3", "name": "N. Prabhakar", "designation": "Chief Engineer (Irrigation) (Demo)"},
        ],
    },
    "transport_rb": {
        "name": "Transport, Roads & Buildings (R&B)",
        "category": "Highways & RTO",
        "sla_hours": 72,
        "hierarchy": [
            {"level": 0, "id": "off-rb-1", "name": "G. Harish", "designation": "R&B Asst. Engineer (Demo)"},
            {"level": 1, "id": "off-rb-2", "name": "J. Indira", "designation": "Superintending Engineer (Demo)"},
            {"level": 2, "id": "off-rb-3", "name": "S. Rama Krishna", "designation": "Engineer-in-Chief (R&B) (Demo)"},
        ],
    },
    "housing": {
        "name": "Housing Department",
        "category": "Government Housing",
        "sla_hours": 120,
        "hierarchy": [
            {"level": 0, "id": "off-hs-1", "name": "B. Satish", "designation": "Housing AE (Demo)"},
            {"level": 1, "id": "off-hs-2", "name": "N. Aruna", "designation": "Project Director (Demo)"},
            {"level": 2, "id": "off-hs-3", "name": "M. Sudhakar", "designation": "MD, State Housing Corp (Demo)"},
        ],
    },
    "agriculture": {
        "name": "Agriculture & Cooperation",
        "category": "Farmer Support",
        "sla_hours": 96,
        "hierarchy": [
            {"level": 0, "id": "off-ag-1", "name": "T. Chandra Sekhar", "designation": "Mandal Agri Officer (Demo)"},
            {"level": 1, "id": "off-ag-2", "name": "K. Vijayalakshmi", "designation": "District Agri Officer (Demo)"},
            {"level": 2, "id": "off-ag-3", "name": "Dr. B. Rajendra", "designation": "Commissioner of Agriculture (Demo)"},
        ],
    },
    "gsws": {
        "name": "Grama / Ward Sachivalayam (GSWS)",
        "category": "Secretariat Delivery",
        "sla_hours": 48,
        "hierarchy": [
            {"level": 0, "id": "off-gs-1", "name": "S. Pavani", "designation": "Digital Assistant (Demo)"},
            {"level": 1, "id": "off-gs-2", "name": "M. Krishna Murthy", "designation": "GSWS Coordinator (Demo)"},
            {"level": 2, "id": "off-gs-3", "name": "V. Anuradha", "designation": "Director, GSWS Department (Demo)"},
        ],
    },
    "endowments_welfare": {
        "name": "Endowments / Tribal / BC Welfare",
        "category": "Endowments & Community Welfare",
        "sla_hours": 96,
        "hierarchy": [
            {"level": 0, "id": "off-ew-1", "name": "P. Ravi Teja", "designation": "Welfare Officer (Demo)"},
            {"level": 1, "id": "off-ew-2", "name": "D. Saraswathi", "designation": "Dy. Commissioner (Demo)"},
            {"level": 2, "id": "off-ew-3", "name": "G. Venkat Reddy", "designation": "Principal Commissioner (Demo)"},
        ],
    },
}

SUBCATEGORY_KEYWORDS: list[tuple[str, str, list[str]]] = [
    ("Water Supply", "Drinking water interruption", ["drinking water", "water supply", "no water", "pipeline", "tap water"]),
    ("Drainage", "Drainage blockage / overflow", ["drainage", "drain", "sewer", "wastewater", "manhole", "overflowing"]),
    ("Urban Roads", "Road damage / potholes", ["urban road", "pothole", "colony road", "street road", "asphalt"]),
    ("Rural Roads", "Village road damage", ["village road", "rural road", "approach road", "culvert"]),
    ("State Highways", "Highway damage / safety", ["highway", "toll plaza", "bridge railing", "speed breaker"]),
    ("Sanitation", "Garbage & street cleaning", ["garbage", "waste", "sanitation", "cleaning", "bad smell"]),
    ("Power Supply", "Power outage / hazard", ["power cut", "electricity", "transformer", "voltage", "live wire", "blackout"]),
    ("Billing", "Electricity billing issue", ["bill", "meter reading", "abnormal bill", "overcharge"]),
    ("New Connections", "New meter connection", ["new meter", "new connection"]),
    ("Land Records", "Land mutation / records", ["mutation", "pattadar", "survey number", "meebhoomi", "land record"]),
    ("Certificates", "Revenue certificates", ["caste", "income", "residence certificate", "certificate"]),
    ("Midday Meals", "Midday meal quality", ["midday meal", "school food"]),
    ("PDS Distribution", "Ration / PDS delivery", ["ration", "pds", "rice weight", "fair price"]),
    ("Welfare Pensions", "Pension disbursement", ["pension", "old age", "disabled pension"]),
    ("Scholarships", "Scholarship delay", ["scholarship", "reimbursement"]),
    ("Canals", "Irrigation canal issue", ["canal", "irrigation", "sluice", "check dam"]),
    ("Rythu Bharosa", "Rythu Bharosa / crop support", ["rythu bharosa", "crop insurance", "fertilizer", "seed"]),
]


def load_or_train_model():
    if not MODEL_PATH.exists():
        train_model()
    return joblib.load(MODEL_PATH)


def get_model_metrics() -> dict[str, Any]:
    if not METRICS_PATH.exists():
        return train_model()
    return json.loads(METRICS_PATH.read_text(encoding="utf-8"))


def detect_language(text: str) -> str:
    if re.search(r"[\u0C00-\u0C7F]", text):
        return "te"
    if re.search(r"[\u0900-\u097F]", text):
        return "hi"
    return "en"


def detect_emergency(text: str) -> tuple[bool, str | None]:
    lower = text.lower()
    for incident_type, terms in EMERGENCY_PATTERNS.items():
        if any(term in lower for term in terms):
            return True, incident_type
    return False, None


def infer_subcategory(text: str, default_category: str) -> tuple[str, str]:
    lower = text.lower()
    for cat, subcat, terms in SUBCATEGORY_KEYWORDS:
        if any(term in lower for term in terms):
            return cat, subcat
    return default_category, "General Grievance"


def infer_priority(text: str, is_emergency: bool) -> str:
    if is_emergency:
        return "Critical"
    lower = text.lower()
    if any(term in lower for term in HIGH_URGENCY_TERMS):
        return "High"
    if any(term in lower for term in ["delay", "pending", "not credited", "broken", "closed"]):
        return "Medium"
    return "Low"


def summarize_complaint(text: str, max_words: int = 18) -> str:
    cleaned = re.sub(r"\s+", " ", text).strip()
    words = cleaned.split(" ")
    if len(words) <= max_words:
        return cleaned
    return " ".join(words[:max_words]).rstrip(".,;") + "..."


def check_duplicates(
    text: str,
    existing_complaints: list[dict[str, Any]],
    threshold: float = 0.58,
) -> list[dict[str, Any]]:
    if not existing_complaints:
        return []
    corpus = [str(c.get("description", "")) for c in existing_complaints] + [text]
    vec = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
    matrix = vec.fit_transform(corpus)
    sims = cosine_similarity(matrix[-1], matrix[:-1]).flatten()
    matches = []
    for idx, score in enumerate(sims):
        if score >= threshold:
            item = existing_complaints[idx]
            matches.append(
                {
                    "tracking_id": item.get("tracking_id"),
                    "title": item.get("title"),
                    "similarity": round(float(score), 3),
                    "location": item.get("location_text"),
                }
            )
    matches.sort(key=lambda x: x["similarity"], reverse=True)
    return matches[:3]


def classify_complaint(
    text: str,
    title: str = "",
    jurisdiction: str = "urban",
    existing_complaints: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    pipeline = load_or_train_model()
    combined = f"{title}. {text}".strip()

    probs = pipeline.predict_proba([combined])[0]
    classes = list(pipeline.classes_)
    top_indices = np.argsort(probs)[::-1][:3]
    top_dept = str(classes[top_indices[0]])
    confidence = float(probs[top_indices[0]])

    candidates = [
        {"department_code": str(classes[i]), "confidence": round(float(probs[i]), 4)}
        for i in top_indices
    ]

    language = detect_language(combined)
    is_emergency, emergency_type = detect_emergency(combined)
    priority = infer_priority(combined, is_emergency)
    dept_info = DEPARTMENT_META.get(top_dept, DEPARTMENT_META["gsws"])
    category, subcategory = infer_subcategory(combined, dept_info["category"])
    summary = summarize_complaint(text or title)
    duplicates = check_duplicates(combined, existing_complaints or [])

    return {
        "department_code": top_dept,
        "department_name": dept_info["name"],
        "category": category,
        "subcategory": subcategory,
        "priority": priority,
        "is_emergency": is_emergency,
        "emergency_type": emergency_type,
        "language_detected": language,
        "confidence": round(confidence, 4),
        "needs_manual_review": confidence < CONFIDENCE_THRESHOLD,
        "confidence_threshold": CONFIDENCE_THRESHOLD,
        "summary": summary,
        "candidates": candidates,
        "potential_duplicates": duplicates,
        "model_type": "scikit-learn TF-IDF + Logistic Regression",
    }
