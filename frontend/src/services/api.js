import { runLocalAiAndRouting } from './aiEngine';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export async function analyzeComplaint({ title, description, jurisdiction, district, existingComplaints, departments }) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(`${API_BASE}/api/ai/classify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, description, jurisdiction, district }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      return { engineMode: 'fastapi_live_ml', ...data };
    }
  } catch {
    // Backend unavailable — cleanly fall back to in-browser TF-IDF Naive Bayes engine
  }
  return runLocalAiAndRouting({
    title,
    description,
    jurisdiction,
    district,
    existingComplaints,
    departments,
  });
}

export async function fetchBackendHealth() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${API_BASE}/api/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) return await res.json();
  } catch {
    return null;
  }
  return null;
}
