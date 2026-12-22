# CIVIC AI — 2-Minute Hackathon Pitch & Demo Script

**Live URL:** https://satyakarthik18-civic-ai.static.hf.space
**GitHub:** https://github.com/karnatakapusatyakarthik18-ops/civic-ai

---

## 0:00 – 0:20 | The Hook & Problem
> "In India, millions of citizens file civic complaints—drainage overflows, power cuts, broken roads, delayed pensions—but most don't know **which department** handles their issue, and unresolved complaints often **stall with no accountability**.
>
> We built **CIVIC AI** — *Every Voice Matters. Every Complaint Counts.* — an AI-powered grievance classification, routing, verification, and escalation platform covering **15 Andhra Pradesh government department groups**."

## 0:20 – 0:40 | Step 1: Separate Portals & Video-Slide Intro
*On screen:* Open **Login** → show the 3 separate tabs (**Citizen Login**, **Officer Login**, **Super Admin Login**) → click **`తెలుగు | हिन्दी | EN`** pills → show the **auto-playing 6-slide video intro** (`/intro`).
> "We built separate portals for **Citizens**, **Department Officers**, and **Super Admins**—with the Super Admin console hidden from the regular layout. Every single screen works in **Telugu, Hindi, and English**."

## 0:40 – 1:15 | Step 2: Live AI Classification, Smart Routing & Area Map
*On screen:* **Citizen Portal** → click **Load Drainage Demo Scenario** → click **Run AI Analysis** → submit → open **Area Complaint Map**.
> "A citizen types or speaks a complaint—even in Telugu or Hindi. Our ML engine predicts the category (**Drainage**), priority (**High**), confidence score, duplicate warnings, and smart-routes urban drainage to **MA&UD** (while rural roads go to **Panchayat Raj** and state highways to **R&B**).
>
> Citizens can also inspect their neighborhood on the **Area Complaint Map**: **Green** for solved, **Orange** for in-process, and **Red** for unresolved, overdue, or emergency complaints."

## 1:15 – 1:45 | Step 3: Live GPS Camera, Fake-Evidence Block & 3-Tier Auto-Escalation
*On screen:* Open **MA&UD Dashboard** → click **Manage** → point to **Take Live Photo (GPS)** & try the duplicate block → click **Simulate SLA Breach → Escalate**.
> "To stop fake proof, both citizens and officers can capture **live camera photos stamped with date, time, and GPS**. Uploaded images pass **automated authenticity screening**, and officers are **hard-blocked** from re-uploading the citizen's 'before' photo as completion proof.
>
> And if a complaint misses its SLA deadline, our **3-tier escalation engine** automatically redirects it up the hierarchy: **Level 0 Field Officer → Level 1 Supervisor → Level 2 Apex Authority** (Collector / Commissioner / SP), logging every jump in the audit trail."

## 1:45 – 2:00 | Step 4: Emergency Coordination & Close
*On screen:* Flash **Emergency Ops** (`112 · 101 · 108` guidance, radar pins, human verification gate).
> "Critical hazards—fire, floods, building collapses, live electric wires—are flagged instantly for human verification and multi-department coordination, never silently claiming fake dispatch.
>
> **CIVIC AI** is live right now at `satyakarthik18-civic-ai.static.hf.space`. Thank you!"

---

## Quick Q&A Cheat Sheet for Judges
- **Is the AI real?** Yes — `backend/ml/train.py` trains a scikit-learn TF-IDF + Logistic Regression pipeline on a labelled dataset across all 15 departments with holdout accuracy/F1 metrics, plus an in-browser TF-IDF Naive Bayes fallback for offline/static demos.
- **How do you prevent fake evidence?** Live GPS/timestamp camera capture + SHA-256 exact before-vs-after duplicate blocking + JPEG EXIF, pixel variance, compression, and filename heuristic screening (clearly labelled to assist human review).
- **What's next?** Fine-tuned Indic voice/NLP (Whisper + IndicBERT), computer-vision defect verification, WhatsApp/IVR bots, geofenced proof-of-presence, and authorized government API connectors backed by Supabase PostgreSQL (`supabase/schema.sql`).
