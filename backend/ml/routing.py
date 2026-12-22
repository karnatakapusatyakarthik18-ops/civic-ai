"""
Smart Routing & Automatic Higher-Authority Escalation Engine for CIVIC AI.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from ml.classifier import DEPARTMENT_META


def route_complaint(
    ai_result: dict[str, Any],
    text: str,
    jurisdiction: str = "urban",
    district: str = "Visakhapatnam",
) -> dict[str, Any]:
    lower = text.lower()
    dept = ai_result["department_code"]
    secondary: list[str] = []
    routing_reason = "Assigned directly from ML classification and confidence score."

    if any(k in lower for k in ["road", "pothole", "asphalt", "bridge", "highway"]):
        if any(k in lower for k in ["state highway", "highway", "toll plaza", "r&b"]):
            dept = "transport_rb"
            routing_reason = "State highway keyword overrides general road rule -> R&B."
        elif jurisdiction == "rural" or any(k in lower for k in ["village road", "gram panchayat", "rural"]):
            dept = "panchayat_raj"
            routing_reason = "Rural jurisdiction road issue routed -> Panchayat Raj."
        else:
            dept = "maud"
            routing_reason = "Urban jurisdiction road issue routed -> MA&UD."

    if any(k in lower for k in ["drainage", "sewer", "drinking water", "water supply"]):
        if any(k in lower for k in ["canal", "irrigation", "sluice", "dam"]):
            dept = "water_resources"
            routing_reason = "Irrigation / canal infrastructure routed -> Water Resources."
        elif jurisdiction == "rural":
            dept = "panchayat_raj"
            routing_reason = "Rural water/sanitation issue routed -> Panchayat Raj."
        else:
            dept = "maud"
            routing_reason = "Urban drainage/water issue routed -> MA&UD."

    if ai_result.get("is_emergency"):
        if ai_result.get("emergency_type") == "Flooding":
            secondary.extend(["water_resources", "maud" if jurisdiction == "urban" else "panchayat_raj", "police"])
        elif ai_result.get("emergency_type") == "Fire":
            secondary.extend(["police", "energy", "health"])
        elif ai_result.get("emergency_type") == "Building Collapse":
            secondary.extend(["maud", "police", "health"])
        else:
            secondary.extend(["police", "energy"])

    if "drainage" in lower and "road" in lower and dept == "maud":
        secondary.append("health")
    if "transformer" in lower or "live wire" in lower:
        secondary.append("police")

    secondary = list(dict.fromkeys([d for d in secondary if d != dept]))

    meta = DEPARTMENT_META.get(dept, DEPARTMENT_META["gsws"])
    sla_hours = meta["sla_hours"]
    if ai_result["priority"] == "Critical":
        sla_hours = min(sla_hours, 6)
    elif ai_result["priority"] == "High":
        sla_hours = min(sla_hours, 24)

    sla_deadline = datetime.now(timezone.utc) + timedelta(hours=sla_hours)
    field_officer = meta["hierarchy"][0]

    return {
        "assigned_department_code": dept,
        "assigned_department_name": meta["name"],
        "assigned_officer_id": field_officer["id"],
        "assigned_officer_name": field_officer["name"],
        "assigned_officer_designation": field_officer["designation"],
        "secondary_departments": secondary,
        "office_jurisdiction": f"{district} - {'ULB / Municipal Office' if jurisdiction == 'urban' else 'Mandal / Grama Sachivalayam'}",
        "routing_reason": routing_reason,
        "sla_hours": sla_hours,
        "sla_deadline": sla_deadline.isoformat(),
        "manual_review_required": ai_result.get("needs_manual_review", False),
    }


def escalate_overdue_complaint(record: dict[str, Any]) -> dict[str, Any] | None:
    """
    Checks whether a complaint has exceeded its SLA deadline.
    If unresolved, automatically redirects it to the next higher authority
    in that department's 3-tier hierarchy (Level 0 -> Level 1 -> Level 2).
    """
    if record.get("status") in ("Resolved", "Closed"):
        return None

    deadline_str = record.get("sla_deadline")
    if not deadline_str:
        return None

    try:
        deadline = datetime.fromisoformat(deadline_str.replace("Z", "+00:00"))
    except ValueError:
        return None

    now = datetime.now(timezone.utc)
    if deadline >= now:
        return None

    dept_code = record.get("assigned_department_code", "gsws")
    meta = DEPARTMENT_META.get(dept_code, DEPARTMENT_META["gsws"])
    hierarchy = meta.get("hierarchy", [])
    current_level = int(record.get("escalation_level", 0))

    if current_level >= len(hierarchy) - 1:
        return None

    next_level = current_level + 1
    prev_officer = hierarchy[current_level]
    next_officer = hierarchy[next_level]

    record["escalation_level"] = next_level
    record["status"] = "Escalated"
    record["escalated_from_officer"] = prev_officer["name"]
    record["assigned_officer_id"] = next_officer["id"]
    record["assigned_officer_name"] = next_officer["name"]
    record["assigned_officer_designation"] = next_officer["designation"]
    record["escalated_at"] = now.isoformat()
    # Give higher authority a fresh 12-hour resolution window
    record["sla_deadline"] = (now + timedelta(hours=12)).isoformat()

    event = {
        "from_officer": f"{prev_officer['name']} ({prev_officer['designation']})",
        "to_officer": f"{next_officer['name']} ({next_officer['designation']})",
        "level": next_level,
        "reason": f"SLA deadline exceeded. Auto-redirected to Level {next_level} Higher Authority.",
        "timestamp": now.isoformat(),
    }
    record.setdefault("escalations", []).append(event)
    record.setdefault("history", []).append(
        {
            "status": "Escalated",
            "actor": "Auto-SLA Escalation Engine",
            "time": now.isoformat(),
            "remarks": f"Redirected from {prev_officer['name']} to {next_officer['name']} ({next_officer['designation']}).",
        }
    )
    return event
