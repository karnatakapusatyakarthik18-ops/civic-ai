-- CIVIC AI — Intelligent Citizen Grievance Classification, Routing & Governance Platform
-- PostgreSQL / Supabase Database Schema
-- Includes 16 normalized tables, indexes, constraints, and Row Level Security (RLS) policies.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Roles
CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL CHECK (code IN ('citizen', 'officer', 'dept_admin', 'super_admin', 'emergency_coordinator')),
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Users (linked to Supabase Auth users.id when deployed with Supabase Auth)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  full_name TEXT NOT NULL,
  role_id UUID NOT NULL REFERENCES roles(id),
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'te', 'hi')),
  district TEXT,
  mandal_or_ulb TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Departments (15 Andhra Pradesh Government Department Groups)
CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  jurisdiction_type TEXT NOT NULL CHECK (jurisdiction_type IN ('urban', 'rural', 'both', 'state')),
  description TEXT,
  default_sla_hours INTEGER NOT NULL DEFAULT 72,
  escalation_email TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Department Categories & Subcategories (configurable mappings)
CREATE TABLE IF NOT EXISTS department_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  category_name TEXT NOT NULL,
  subcategory_name TEXT NOT NULL,
  keywords TEXT[] DEFAULT '{}',
  default_priority TEXT NOT NULL DEFAULT 'Medium' CHECK (default_priority IN ('Low', 'Medium', 'High', 'Critical')),
  sla_hours INTEGER NOT NULL DEFAULT 72,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE(department_id, category_name, subcategory_name)
);

-- 5. Offices (District / Mandal / ULB / Ward / Sachivalayam offices)
CREATE TABLE IF NOT EXISTS offices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  office_name TEXT NOT NULL,
  office_level TEXT NOT NULL CHECK (office_level IN ('state', 'district', 'division', 'mandal', 'ulb', 'ward', 'village')),
  district TEXT NOT NULL,
  jurisdiction_area TEXT,
  address TEXT,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Officers
CREATE TABLE IF NOT EXISTS officers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES departments(id),
  office_id UUID REFERENCES offices(id),
  designation TEXT NOT NULL,
  employee_code TEXT UNIQUE NOT NULL,
  is_supervisor BOOLEAN NOT NULL DEFAULT FALSE,
  supervisor_id UUID REFERENCES officers(id),
  max_active_load INTEGER NOT NULL DEFAULT 25,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Complaints
CREATE TABLE IF NOT EXISTS complaints (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tracking_id TEXT UNIQUE NOT NULL, -- e.g. CIV-2026-10042
  citizen_id UUID NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  language_detected TEXT DEFAULT 'en',
  jurisdiction_type TEXT NOT NULL DEFAULT 'urban' CHECK (jurisdiction_type IN ('urban', 'rural')),
  district TEXT NOT NULL,
  location_text TEXT NOT NULL,
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  category TEXT NOT NULL,
  subcategory TEXT,
  suggested_department_id UUID REFERENCES departments(id),
  assigned_department_id UUID REFERENCES departments(id),
  assigned_officer_id UUID REFERENCES officers(id),
  secondary_department_ids UUID[] DEFAULT '{}',
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Critical')),
  is_emergency BOOLEAN NOT NULL DEFAULT FALSE,
  ai_confidence NUMERIC(5,4), -- 0.0000 to 1.0000
  ai_summary TEXT,
  needs_manual_review BOOLEAN NOT NULL DEFAULT FALSE,
  duplicate_of_id UUID REFERENCES complaints(id),
  status TEXT NOT NULL DEFAULT 'Submitted' CHECK (
    status IN ('Submitted', 'Assigned', 'Accepted', 'In Progress', 'Pending Verification', 'Resolved', 'Reopened', 'Escalated', 'Closed')
  ),
  sla_deadline TIMESTAMPTZ,
  resolution_remarks TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaints_tracking ON complaints(tracking_id);
CREATE INDEX IF NOT EXISTS idx_complaints_citizen ON complaints(citizen_id);
CREATE INDEX IF NOT EXISTS idx_complaints_dept_status ON complaints(assigned_department_id, status);
CREATE INDEX IF NOT EXISTS idx_complaints_sla ON complaints(sla_deadline) WHERE status NOT IN ('Resolved', 'Closed');
CREATE INDEX IF NOT EXISTS idx_complaints_emergency ON complaints(is_emergency) WHERE is_emergency = TRUE;

-- 8. Complaint Attachments (citizen evidence & mandatory officer completion photos)
CREATE TABLE IF NOT EXISTS complaint_attachments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES users(id),
  attachment_type TEXT NOT NULL CHECK (attachment_type IN ('citizen_evidence', 'completion_photo', 'document')),
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Complaint Assignments (supports reassignment audit trail)
CREATE TABLE IF NOT EXISTS complaint_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES departments(id),
  officer_id UUID REFERENCES officers(id),
  assigned_by UUID REFERENCES users(id),
  assignment_type TEXT NOT NULL DEFAULT 'primary' CHECK (assignment_type IN ('primary', 'secondary', 'reassigned')),
  reason TEXT,
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Complaint Status History (timeline)
CREATE TABLE IF NOT EXISTS complaint_status_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  old_status TEXT,
  new_status TEXT NOT NULL,
  changed_by UUID REFERENCES users(id),
  actor_role TEXT,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Complaint Escalations (automatic SLA breaches)
CREATE TABLE IF NOT EXISTS complaint_escalations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES departments(id),
  escalated_from_officer_id UUID REFERENCES officers(id),
  escalated_to_officer_id UUID REFERENCES officers(id),
  escalation_level INTEGER NOT NULL DEFAULT 1,
  reason TEXT NOT NULL,
  sla_deadline_at TIMESTAMPTZ,
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  complaint_id UUID REFERENCES complaints(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'sms', 'email', 'push')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Citizen Feedback
CREATE TABLE IF NOT EXISTS citizen_feedback (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  complaint_id UUID UNIQUE NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  citizen_id UUID NOT NULL REFERENCES users(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comments TEXT,
  verified_resolution BOOLEAN NOT NULL DEFAULT TRUE,
  reopen_requested BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Suggestions (separate from formal grievances)
CREATE TABLE IF NOT EXISTS suggestions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  citizen_id UUID REFERENCES users(id),
  department_id UUID REFERENCES departments(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  district TEXT,
  status TEXT NOT NULL DEFAULT 'Received' CHECK (status IN ('Received', 'Under Review', 'Adopted', 'Archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Emergency Incidents (multi-department coordination)
CREATE TABLE IF NOT EXISTS emergency_incidents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  complaint_id UUID UNIQUE NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  incident_type TEXT NOT NULL CHECK (incident_type IN ('Fire', 'Flooding', 'Building Collapse', 'Infrastructure Hazard', 'Medical Emergency', 'Power Hazard', 'Other')),
  severity TEXT NOT NULL DEFAULT 'Critical' CHECK (severity IN ('High', 'Critical')),
  human_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_by UUID REFERENCES users(id),
  coordinating_department_ids UUID[] NOT NULL DEFAULT '{}',
  acknowledged_department_ids UUID[] NOT NULL DEFAULT '{}',
  response_status TEXT NOT NULL DEFAULT 'Reported' CHECK (response_status IN ('Reported', 'Verifying', 'Coordinating', 'Responding', 'Contained', 'Closed')),
  advisory_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID REFERENCES users(id),
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================================
-- ROW LEVEL SECURITY (RLS) POLICIES (Supabase PostgreSQL)
-- ==========================================================
ALTER TABLE complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE complaint_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE citizen_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Citizens can view and insert only their own complaints
CREATE POLICY "citizens_select_own_complaints" ON complaints
  FOR SELECT USING (
    auth.uid() = citizen_id
    OR EXISTS (
      SELECT 1 FROM officers o
      WHERE o.user_id = auth.uid()
        AND (o.department_id = complaints.assigned_department_id OR complaints.assigned_department_id = ANY(complaints.secondary_department_ids))
    )
    OR EXISTS (
      SELECT 1 FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE u.id = auth.uid() AND r.code IN ('super_admin', 'emergency_coordinator')
    )
  );

CREATE POLICY "citizens_insert_own_complaints" ON complaints
  FOR INSERT WITH CHECK (auth.uid() = citizen_id);

CREATE POLICY "authorized_update_complaints" ON complaints
  FOR UPDATE USING (
    auth.uid() = citizen_id
    OR EXISTS (
      SELECT 1 FROM officers o
      WHERE o.user_id = auth.uid() AND o.department_id = complaints.assigned_department_id
    )
    OR EXISTS (
      SELECT 1 FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE u.id = auth.uid() AND r.code = 'super_admin'
    )
  );

CREATE POLICY "users_own_notifications" ON notifications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "super_admin_audit_logs" ON audit_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE u.id = auth.uid() AND r.code = 'super_admin'
    )
  );

-- ==========================================================
-- SEED ROLES & 15 AP GOVERNMENT DEPARTMENTS
-- ==========================================================
INSERT INTO roles (code, name, description) VALUES
  ('citizen', 'Citizen', 'Submits grievances, tracks status, gives feedback and suggestions'),
  ('officer', 'Department Officer', 'Handles assigned department grievances and uploads resolution evidence'),
  ('dept_admin', 'Department Admin', 'Monitors department SLA, escalations and officer workload'),
  ('super_admin', 'Super Administrator', 'Cross-department monitoring, reassignment, configuration and audit logs'),
  ('emergency_coordinator', 'Emergency Coordinator', 'Verifies and coordinates multi-department emergency incidents')
ON CONFLICT (code) DO NOTHING;

INSERT INTO departments (code, name, short_name, jurisdiction_type, default_sla_hours, description) VALUES
  ('revenue', 'Revenue Department', 'Revenue', 'both', 120, 'Land records, land mutation, certificates, and house sites'),
  ('maud', 'Municipal Administration & Urban Development (MA&UD)', 'MA&UD', 'urban', 48, 'Urban roads, drainage, property tax, drinking water supply, and sanitation'),
  ('panchayat_raj', 'Panchayat Raj & Rural Development', 'Panchayat Raj', 'rural', 72, 'Village sanitation, rural roads, rural water supply, and MGNREGS'),
  ('police', 'Police Department', 'Police', 'both', 24, 'FIR-related delays, traffic complaints, and law and order'),
  ('energy', 'Energy Department', 'Energy', 'both', 24, 'APEPDCL / APSPDCL power cuts, electricity billing, and new meters'),
  ('health', 'Health, Medical & Family Welfare', 'Health', 'both', 24, 'Government hospitals, Aarogyasri, and hospital sanitation'),
  ('school_edu', 'School Education Department', 'School Education', 'both', 72, 'Government school facilities, teacher-related complaints, and midday meals'),
  ('civil_supplies', 'Civil Supplies & Consumer Affairs', 'Civil Supplies', 'both', 72, 'Ration cards, PDS distribution, and ration shop complaints'),
  ('social_welfare', 'Social Welfare Department', 'Social Welfare', 'both', 120, 'Scholarships, hostels, and welfare pensions'),
  ('water_resources', 'Water Resources Department', 'Water Resources', 'both', 72, 'Irrigation, canals, and water-resource complaints'),
  ('transport_rb', 'Transport, Roads & Buildings (R&B)', 'R&B / Transport', 'state', 72, 'State highways, RTO services, and driving licences'),
  ('housing', 'Housing Department', 'Housing', 'both', 120, 'Government housing schemes and construction subsidies'),
  ('agriculture', 'Agriculture & Cooperation', 'Agriculture', 'rural', 96, 'Crop insurance, input subsidies, and Rythu Bharosa'),
  ('gsws', 'Grama / Ward Sachivalayam (GSWS)', 'GSWS', 'both', 48, 'Secretariat service delivery and volunteer-related service issues'),
  ('endowments_welfare', 'Endowments / Tribal / BC Welfare', 'Endowments / Welfare', 'both', 96, 'Temple administration, community welfare schemes, Tribal and BC welfare')
ON CONFLICT (code) DO NOTHING;
