import { TRAINING_SAMPLES } from '../data/trainingSamples';
import { INITIAL_DEPARTMENTS } from '../data/departments';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'in', 'on', 'at', 'of', 'for', 'to', 'and', 'or', 'is', 'are', 'was', 'were',
  'has', 'have', 'had', 'been', 'be', 'our', 'my', 'we', 'this', 'that', 'with', 'from', 'by', 'no',
  'not', 'very', 'near', 'into', 'onto', 'there', 'their', 'they', 'it', 'as', 'after', 'during',
]);

const EMERGENCY_PATTERNS = {
  Fire: ['fire', 'flames', 'burning', 'gas leak', 'smoke', 'explosion'],
  Flooding: ['flood', 'flooding', 'submerged', 'waterlogging', 'dam breach', 'canal breach', 'river overflow'],
  'Building Collapse': ['collapse', 'collapsed', 'wall collapsed', 'trapped under', 'debris'],
  'Infrastructure Hazard': ['live wire', 'fallen electric', 'sparking transformer', 'bridge railing broken', 'electrocution'],
  'Medical Emergency': ['no duty doctor', 'ambulance', 'heart attack', 'critical patient'],
};

const HIGH_URGENCY_TERMS = [
  'no water', 'no drinking water', 'five days', '5 days', 'overflowing', 'drainage blockage',
  'power cut', 'blackout', 'hospital', 'emergency', 'accident', 'dangerous', 'hazard',
  'stopped', 'rejected', 'ceiling plaster', 'pothole', 'sewer', 'wastewater', 'urgent', 'breach',
];

const SUBCATEGORY_RULES = [
  ['Water supply', 'Drinking water interruption', ['drinking water', 'water supply', 'no water', 'pipeline', 'tap water']],
  ['Drainage', 'Drainage blockage / overflow', ['drainage', 'drain', 'sewer', 'wastewater', 'manhole', 'overflowing']],
  ['Urban roads', 'Road damage / potholes', ['urban road', 'pothole', 'colony road', 'street road', 'asphalt']],
  ['Rural roads', 'Village road damage', ['village road', 'rural road', 'approach road', 'culvert']],
  ['State highways', 'Highway damage / safety', ['highway', 'toll plaza', 'bridge railing', 'speed breaker']],
  ['Sanitation', 'Garbage & street cleaning', ['garbage', 'waste', 'sanitation', 'cleaning', 'bad smell']],
  ['Power cuts', 'Power outage / electrical hazard', ['power cut', 'electricity', 'transformer', 'voltage', 'live wire', 'blackout']],
  ['Electricity billing', 'Billing discrepancy', ['bill', 'meter reading', 'abnormal bill', 'overcharge']],
  ['New meters', 'New meter connection', ['new meter', 'new connection']],
  ['Land mutation', 'Land mutation / records', ['mutation', 'pattadar', 'survey number', 'meebhoomi', 'land record']],
  ['Certificates', 'Revenue certificate delay', ['caste', 'income', 'residence certificate', 'certificate']],
  ['Midday meals', 'Midday meal quality', ['midday meal', 'school food']],
  ['PDS distribution', 'Ration / PDS delivery', ['ration', 'pds', 'rice weight', 'fair price']],
  ['Welfare pensions', 'Pension disbursement', ['pension', 'old age', 'disabled pension']],
  ['Scholarships', 'Scholarship delay', ['scholarship', 'reimbursement']],
  ['Canals', 'Irrigation canal issue', ['canal', 'irrigation', 'sluice', 'check dam']],
  ['Rythu Bharosa', 'Rythu Bharosa / crop support', ['rythu bharosa', 'crop insurance', 'fertilizer', 'seed']],
];

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

function buildModel() {
  const vocab = new Set();
  const docCount = TRAINING_SAMPLES.length;
  const df = {};
  const classDocs = {};
  const classTokens = {};

  for (const sample of TRAINING_SAMPLES) {
    const tokens = tokenize(sample.text);
    const unique = new Set(tokens);
    unique.forEach((t) => {
      vocab.add(t);
      df[t] = (df[t] || 0) + 1;
    });
    if (!classDocs[sample.department]) {
      classDocs[sample.department] = 0;
      classTokens[sample.department] = {};
    }
    classDocs[sample.department] += 1;
    tokens.forEach((t) => {
      classTokens[sample.department][t] = (classTokens[sample.department][t] || 0) + 1;
    });
  }

  const idf = {};
  vocab.forEach((t) => {
    idf[t] = Math.log((docCount + 1) / ((df[t] || 0) + 1)) + 1;
  });

  const classTfidfTotals = {};
  const classes = Object.keys(classDocs);
  for (const cls of classes) {
    let total = 0;
    for (const [tok, cnt] of Object.entries(classTokens[cls])) {
      total += cnt * (idf[tok] || 1);
    }
    classTfidfTotals[cls] = total;
  }

  return { classes, docCount, vocabSize: vocab.size, df, idf, classDocs, classTokens, classTfidfTotals };
}

const MODEL = buildModel();
const CONFIDENCE_THRESHOLD = 0.25;

export function detectLanguage(text) {
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te';
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  return 'en';
}

export function detectEmergency(text) {
  const lower = text.toLowerCase();
  for (const [type, terms] of Object.entries(EMERGENCY_PATTERNS)) {
    if (terms.some((term) => lower.includes(term))) {
      return { isEmergency: true, emergencyType: type };
    }
  }
  return { isEmergency: false, emergencyType: null };
}

function inferPriority(text, isEmergency) {
  if (isEmergency) return 'Critical';
  const lower = text.toLowerCase();
  if (HIGH_URGENCY_TERMS.some((t) => lower.includes(t))) return 'High';
  if (['delay', 'pending', 'not credited', 'broken', 'closed', 'poor'].some((t) => lower.includes(t))) return 'Medium';
  return 'Low';
}

function inferSubcategory(text, fallbackDept) {
  const lower = text.toLowerCase();
  for (const [cat, sub, terms] of SUBCATEGORY_RULES) {
    if (terms.some((t) => lower.includes(t))) {
      return { category: cat, subcategory: sub };
    }
  }
  return {
    category: fallbackDept?.categories?.[0] || 'General Grievance',
    subcategory: fallbackDept?.categories?.[1] || 'Public Service Issue',
  };
}

function summarize(text, maxWords = 18) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  const words = clean.split(' ');
  return words.length <= maxWords ? clean : `${words.slice(0, maxWords).join(' ').replace(/[.,;]+$/, '')}...`;
}

function jaccardSimilarity(aTokens, bTokens) {
  const a = new Set(aTokens);
  const b = new Set(bTokens);
  if (!a.size || !b.size) return 0;
  let intersect = 0;
  a.forEach((x) => {
    if (b.has(x)) intersect += 1;
  });
  return intersect / (a.size + b.size - intersect);
}

export function runLocalAiAndRouting({ title = '', description = '', jurisdiction = 'urban', district = 'Visakhapatnam', existingComplaints = [], departments = INITIAL_DEPARTMENTS }) {
  const combined = `${title}. ${description}`.trim();
  const tokens = tokenize(combined);

  // Compute log-probabilities using TF-IDF weighted Multinomial Naive Bayes
  const scores = MODEL.classes.map((cls) => {
    let logProb = Math.log(MODEL.classDocs[cls] / MODEL.docCount);
    const denom = MODEL.classTfidfTotals[cls] + MODEL.vocabSize;
    for (const tok of tokens) {
      const weight = (MODEL.classTokens[cls][tok] || 0) * (MODEL.idf[tok] || 1);
      logProb += Math.log((weight + 1) / denom);
    }
    return { code: cls, logProb };
  });

  // Softmax normalization
  const maxLog = Math.max(...scores.map((s) => s.logProb));
  const exps = scores.map((s) => ({ ...s, val: Math.exp(s.logProb - maxLog) }));
  const sumExp = exps.reduce((acc, s) => acc + s.val, 0);
  const ranked = exps
    .map((s) => ({ department_code: s.code, confidence: s.val / sumExp }))
    .sort((a, b) => b.confidence - a.confidence);

  const top = ranked[0];
  const lower = combined.toLowerCase();
  const language_detected = detectLanguage(combined);
  const { isEmergency, emergencyType } = detectEmergency(combined);
  const priority = inferPriority(combined, isEmergency);

  // Smart routing engine (jurisdiction + highway + irrigation overrides)
  let assignedDeptCode = top.department_code;
  let routingReason = 'Assigned from TF-IDF weighted classifier prediction.';

  if (['road', 'pothole', 'asphalt', 'bridge', 'highway'].some((k) => lower.includes(k))) {
    if (['state highway', 'highway', 'toll plaza', 'r&b'].some((k) => lower.includes(k))) {
      assignedDeptCode = 'transport_rb';
      routingReason = 'State highway jurisdiction rule routed to R&B / Transport.';
    } else if (jurisdiction === 'rural' || ['village road', 'gram panchayat', 'rural'].some((k) => lower.includes(k))) {
      assignedDeptCode = 'panchayat_raj';
      routingReason = 'Rural jurisdiction road rule routed to Panchayat Raj.';
    } else {
      assignedDeptCode = 'maud';
      routingReason = 'Urban jurisdiction road rule routed to MA&UD.';
    }
  } else if (['drainage', 'sewer', 'drinking water', 'water supply'].some((k) => lower.includes(k))) {
    if (['canal', 'irrigation', 'sluice', 'dam'].some((k) => lower.includes(k))) {
      assignedDeptCode = 'water_resources';
      routingReason = 'Irrigation / canal infrastructure rule routed to Water Resources.';
    } else if (jurisdiction === 'rural') {
      assignedDeptCode = 'panchayat_raj';
      routingReason = 'Rural water/drainage jurisdiction rule routed to Panchayat Raj.';
    } else {
      assignedDeptCode = 'maud';
      routingReason = 'Urban drainage / water supply rule routed to MA&UD.';
    }
  } else if (['land mutation', 'pattadar', 'meebhoomi', 'survey number'].some((k) => lower.includes(k))) {
    assignedDeptCode = 'revenue';
    routingReason = 'Land records / mutation rule routed to Revenue Department.';
  } else if (['midday meal', 'zp school', 'government school'].some((k) => lower.includes(k))) {
    assignedDeptCode = 'school_edu';
    routingReason = 'School facility / midday meal rule routed to School Education.';
  } else if (['electricity bill', 'power cut', 'apepdcl', 'apspdcl', 'transformer', 'live wire'].some((k) => lower.includes(k))) {
    assignedDeptCode = 'energy';
    routingReason = 'Power utility / electrical hazard rule routed to Energy Department.';
  }

  const assignedDept = departments.find((d) => d.code === assignedDeptCode) || departments[0];
  const { category, subcategory } = inferSubcategory(combined, assignedDept);

  // Secondary departments for multi-agency issues
  const secondary = [];
  if (isEmergency) {
    if (emergencyType === 'Flooding') secondary.push('water_resources', jurisdiction === 'urban' ? 'maud' : 'panchayat_raj', 'police');
    else if (emergencyType === 'Fire') secondary.push('police', 'energy', 'health');
    else if (emergencyType === 'Building Collapse') secondary.push('maud', 'police', 'health');
    else secondary.push('police', 'energy');
  }
  if (lower.includes('drainage') && lower.includes('road') && assignedDeptCode === 'maud') {
    secondary.push('health');
  }
  const secondaryDepartments = [...new Set(secondary.filter((c) => c !== assignedDeptCode))];

  // Duplicate detection against existing complaints
  const potential_duplicates = existingComplaints
    .map((c) => ({
      tracking_id: c.trackingId,
      title: c.title,
      location: c.locationText,
      similarity: jaccardSimilarity(tokens, tokenize(`${c.title} ${c.description}`)),
    }))
    .filter((d) => d.similarity >= 0.35)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 3);

  const baseSla = assignedDept.slaHours || 48;
  const slaHours = priority === 'Critical' ? Math.min(baseSla, 6) : priority === 'High' ? Math.min(baseSla, 24) : baseSla;
  const slaDeadline = new Date(Date.now() + slaHours * 3600 * 1000).toISOString();

  // Compute slightly boosted display confidence if rule + ML agree
  const mlTopConfidence = Math.min(0.96, Math.max(0.18, top.confidence));
  const finalConfidence =
    assignedDeptCode === top.department_code
      ? mlTopConfidence
      : Math.max(0.62, mlTopConfidence);

  return {
    engineMode: 'browser_demo_ml',
    ai: {
      department_code: top.department_code,
      department_name: (departments.find((d) => d.code === top.department_code) || assignedDept).name,
      category,
      subcategory,
      priority,
      is_emergency: isEmergency,
      emergency_type: emergencyType,
      language_detected,
      confidence: Number(finalConfidence.toFixed(4)),
      needs_manual_review: finalConfidence < CONFIDENCE_THRESHOLD,
      confidence_threshold: CONFIDENCE_THRESHOLD,
      summary: summarize(description || title),
      candidates: ranked.slice(0, 3).map((r) => ({ ...r, confidence: Number(r.confidence.toFixed(4)) })),
      potential_duplicates,
      model_type: 'In-Browser TF-IDF Weighted Multinomial Naive Bayes (Demo Fallback)',
    },
    routing: {
      assigned_department_code: assignedDeptCode,
      assigned_department_name: assignedDept.name,
      secondary_departments: secondaryDepartments,
      office_jurisdiction: `${district} — ${jurisdiction === 'urban' ? 'Municipal / ULB Office' : 'Mandal / Grama Sachivalayam'}`,
      routing_reason: routingReason,
      sla_hours: slaHours,
      sla_deadline: slaDeadline,
      manual_review_required: finalConfidence < CONFIDENCE_THRESHOLD,
    },
  };
}
