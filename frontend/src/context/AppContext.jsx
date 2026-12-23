import { useEffect, useState, useCallback, createContext, useContext } from 'react';
import { INITIAL_DEPARTMENTS, getDepartmentById } from '../data/departments';
import {
  DEMO_USERS,
  INITIAL_AUDIT_LOGS,
  INITIAL_COMPLAINTS,
  INITIAL_EMERGENCY_INCIDENTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SUGGESTIONS,
} from '../data/seedData';
import { TRANSLATIONS } from '../data/i18n';
import { fetchBackendHealth } from '../services/api';

const STORAGE_KEY = 'civic_ai_state_v1';

const AppContext = createContext(null);

function loadPersisted() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function AppProvider({ children }) {
  const persisted = loadPersisted();

  const [language, setLanguage] = useState(persisted?.language || 'en');
  const [currentUser, setCurrentUser] = useState(persisted?.currentUser || null);
  const [departments, setDepartments] = useState(persisted?.departments || INITIAL_DEPARTMENTS);
  const [complaints, setComplaints] = useState(persisted?.complaints || INITIAL_COMPLAINTS);
  const [emergencyIncidents, setEmergencyIncidents] = useState(persisted?.emergencyIncidents || INITIAL_EMERGENCY_INCIDENTS);
  const [suggestions, setSuggestions] = useState(persisted?.suggestions || INITIAL_SUGGESTIONS);
  const [notifications, setNotifications] = useState(persisted?.notifications || INITIAL_NOTIFICATIONS);
  const [auditLogs, setAuditLogs] = useState(persisted?.auditLogs || INITIAL_AUDIT_LOGS);
  const [toast, setToast] = useState(null);
  const [backendOnline, setBackendOnline] = useState(false);

  const t = TRANSLATIONS[language] || TRANSLATIONS.en;

  useEffect(() => {
    fetchBackendHealth().then((health) => {
      setBackendOnline(Boolean(health?.status === 'ok'));
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          language,
          currentUser,
          departments,
          complaints,
          emergencyIncidents,
          suggestions,
          notifications,
          auditLogs,
        })
      );
    } catch {
      // Ignore quota errors from large base64 photos in demo mode
    }
  }, [language, currentUser, departments, complaints, emergencyIncidents, suggestions, notifications, auditLogs]);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3200 ? null : prev));
    }, 3400);
  }, []);

  const addAudit = useCallback((action, entity, details, actorOverride) => {
    const actor = actorOverride || (currentUser ? `${currentUser.name} (${currentUser.role})` : 'System');
    setAuditLogs((prev) => [
      { id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, action, actor, entity, details, time: new Date().toISOString() },
      ...prev,
    ]);
  }, [currentUser]);

  const addNotification = useCallback((title, message, forRole = 'all', userEmail = '') => {
    setNotifications((prev) => [
      {
        id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        message,
        time: new Date().toISOString(),
        read: false,
        forRole,
        userEmail: userEmail ? userEmail.toLowerCase() : '',
      },
      ...prev,
    ]);
  }, []);

  const loginAsDemo = useCallback((role, departmentId = 'maud') => {
    if (role === 'officer') {
      const dept = departments.find((d) => d.id === departmentId) || departments[1];
      const off = dept.officers[0];
      setCurrentUser({
        id: off.id,
        name: off.name,
        email: `${dept.code}.officer@civic.ai`,
        role: 'officer',
        departmentId: dept.id,
        designation: off.designation,
      });
      showToast(`Signed in as ${dept.shortName} Officer`);
    } else if (role === 'super_admin') {
      const dept = departmentId && departmentId !== 'ALL' ? departments.find((d) => d.id === departmentId) : null;
      const adminUser = {
        ...DEMO_USERS.super_admin,
        name: dept ? `${dept.shortName} Super Admin` : DEMO_USERS.super_admin.name,
        designation: dept ? `${dept.name} Head (Demo)` : DEMO_USERS.super_admin.designation,
        adminScope: dept ? dept.id : 'ALL',
      };
      setCurrentUser(adminUser);
      showToast(dept ? `Signed in as ${dept.shortName} Super Admin` : 'Signed in as State Super Admin (All 15 Depts)');
    } else {
      const user = DEMO_USERS[role] || DEMO_USERS.citizen;
      setCurrentUser(user);
      showToast(`Signed in as ${user.name}`);
    }
  }, [departments, showToast]);

  const loginCitizen = useCallback(({ email, password }) => {
    const normalizedEmail = (email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      return { ok: false, error: 'Please enter your email address.' };
    }
    if (normalizedEmail === DEMO_USERS.citizen.email.toLowerCase()) {
      if (password !== DEMO_USERS.citizen.password) {
        return { ok: false, error: 'Invalid password. Please check your credentials.' };
      }
      setCurrentUser(DEMO_USERS.citizen);
      showToast(`Signed in as ${DEMO_USERS.citizen.name}`);
      return { ok: true, user: DEMO_USERS.citizen };
    }
    const derivedName = normalizedEmail.split('@')[0].replace(/[._-]+/g, ' ');
    const prettyName = derivedName.replace(/\b\w/g, (ch) => ch.toUpperCase()) || 'Citizen User';
    const user = {
      id: `cit-${normalizedEmail}`,
      name: prettyName,
      email: normalizedEmail,
      phone: '',
      district: 'Visakhapatnam',
      role: 'citizen',
    };
    setCurrentUser(user);
    showToast(`Signed in as ${prettyName}`);
    return { ok: true, user };
  }, [showToast]);

  const registerCitizen = useCallback(({ name, email, phone, district }) => {
    const normalizedEmail = (email || '').trim().toLowerCase();
    const isSatya = normalizedEmail === DEMO_USERS.citizen.email.toLowerCase();
    const newUser = {
      id: isSatya ? DEMO_USERS.citizen.id : `cit-${normalizedEmail}`,
      name,
      email: normalizedEmail,
      phone,
      district,
      role: 'citizen',
    };
    setCurrentUser(newUser);
    addAudit('CITIZEN_REGISTERED', normalizedEmail, `Registered from ${district}`, `${name} (citizen)`);
    showToast('Citizen account created.');
    return newUser;
  }, [addAudit, showToast]);

  const logout = useCallback(() => {
    setCurrentUser(null);
    showToast('Signed out', 'info');
  }, [showToast]);

  const submitComplaint = useCallback((payload, aiPackage) => {
    const nextNum = 10001 + complaints.length;
    const trackingId = `CIV-2026-${nextNum}`;
    const deptId = aiPackage.routing.assigned_department_code;
    const dept = departments.find((d) => d.id === deptId) || departments[0];
    const officerId = dept.officers?.[0]?.id || null;
    const now = new Date().toISOString();

    const newComplaint = {
      id: `cmp-${Date.now()}`,
      trackingId,
      citizenId: currentUser?.id || 'guest',
      citizenEmail: currentUser?.email || '',
      citizenName: currentUser?.name?.replace(/\s*\(Demo.*\)/, '') || payload.citizenName || 'Citizen User',
      title: payload.title || aiPackage.ai.summary,
      description: payload.description,
      languageDetected: aiPackage.ai.language_detected,
      jurisdiction: payload.jurisdiction,
      district: payload.district,
      locationText: payload.locationText,
      lat: payload.lat,
      lng: payload.lng,
      category: aiPackage.ai.category,
      subcategory: aiPackage.ai.subcategory,
      suggestedDepartmentId: aiPackage.ai.department_code,
      assignedDepartmentId: deptId,
      assignedOfficerId: officerId,
      escalationLevel: 0,
      escalations: [],
      secondaryDepartmentIds: aiPackage.routing.secondary_departments || [],
      priority: aiPackage.ai.priority,
      isEmergency: aiPackage.ai.is_emergency,
      emergencyType: aiPackage.ai.emergency_type,
      aiConfidence: aiPackage.ai.confidence,
      aiSummary: aiPackage.ai.summary,
      needsManualReview: aiPackage.ai.needs_manual_review,
      status: 'Assigned',
      submittedAt: now,
      slaDeadline: aiPackage.routing.sla_deadline,
      resolutionRemarks: '',
      citizenEvidence: payload.evidence || [],
      citizenEvidenceHashes: payload.evidenceHashes || [],
      completionPhotos: [],
      feedback: null,
      history: [
        { status: 'Submitted', actor: currentUser?.name || 'Citizen', time: now, remarks: 'Submitted via CIVIC AI Citizen Portal.' },
        {
          status: 'Assigned',
          actor: 'CIVIC AI Routing Engine',
          time: now,
          remarks: `Assigned to ${dept.shortName} (${Math.round(aiPackage.ai.confidence * 100)}% confidence). ${aiPackage.routing.routing_reason}`,
        },
      ],
    };

    setComplaints((prev) => [newComplaint, ...prev]);
    addAudit('COMPLAINT_CREATED', trackingId, `Routed to ${dept.shortName} (${newComplaint.priority} priority)`);
    addNotification(
      `${trackingId} Routed to ${dept.shortName}`,
      `Your complaint "${newComplaint.title}" has been assigned with ${Math.round(aiPackage.ai.confidence * 100)}% AI confidence.`,
      'citizen',
      newComplaint.citizenEmail
    );

    if (newComplaint.isEmergency) {
      const incident = {
        id: `emg-${Date.now()}`,
        complaintId: newComplaint.id,
        trackingId,
        incidentType: newComplaint.emergencyType || 'Infrastructure Hazard',
        severity: 'Critical',
        title: newComplaint.title,
        district: newComplaint.district,
        locationText: newComplaint.locationText,
        lat: newComplaint.lat,
        lng: newComplaint.lng,
        humanVerified: false,
        coordinatingDepartments: [deptId, ...(newComplaint.secondaryDepartmentIds || [])],
        acknowledgedDepartments: [],
        responseStatus: 'Verifying',
        createdAt: now,
      };
      setEmergencyIncidents((prev) => [incident, ...prev]);
      addNotification(`CRITICAL EMERGENCY: ${trackingId}`, `${incident.incidentType} flagged in ${incident.district}. Human verification required.`, 'emergency_coordinator');
      addAudit('EMERGENCY_FLAGGED', trackingId, `Incident type: ${incident.incidentType}`);
    }

    showToast(`Complaint ${trackingId} submitted & routed to ${dept.shortName}!`);
    return newComplaint;
  }, [complaints.length, departments, currentUser, addAudit, addNotification, showToast]);

  const updateComplaintStatus = useCallback((complaintId, newStatus, remarks = '', completionPhoto = null) => {
    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId && c.trackingId !== complaintId) return c;
        const entry = {
          status: newStatus,
          actor: currentUser ? `${currentUser.name}` : 'Department Officer',
          time: new Date().toISOString(),
          remarks: remarks || `Status updated to ${newStatus}.`,
        };
        const updatedPhotos = completionPhoto ? [...(c.completionPhotos || []), completionPhoto] : c.completionPhotos || [];
        addAudit('STATUS_UPDATED', c.trackingId, `${c.status} -> ${newStatus}. ${remarks}`);
        addNotification(
          `${c.trackingId}: ${newStatus}`,
          remarks || `Status changed to ${newStatus} by department officer.`,
          'citizen',
          c.citizenEmail || ''
        );
        return {
          ...c,
          status: newStatus,
          resolutionRemarks: remarks || c.resolutionRemarks,
          completionPhotos: updatedPhotos,
          history: [...c.history, entry],
        };
      })
    );
    showToast(`Status updated to ${newStatus}`);
  }, [currentUser, addAudit, addNotification, showToast]);

  const submitFeedback = useCallback((complaintId, rating, comments, reopen = false) => {
    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        const newStatus = reopen ? 'Reopened' : 'Resolved';
        addAudit(reopen ? 'COMPLAINT_REOPENED' : 'RESOLUTION_VERIFIED', c.trackingId, `Citizen rating ${rating}/5. ${comments}`);
        addNotification(
          reopen ? `${c.trackingId} Reopened by Citizen` : `${c.trackingId} Verified by Citizen`,
          `Rating: ${rating}/5. ${comments || 'Thank you for verifying.'}`,
          'all',
          c.citizenEmail || ''
        );
        return {
          ...c,
          status: newStatus,
          feedback: { rating, comments, verified: !reopen, at: new Date().toISOString() },
          history: [
            ...c.history,
            {
              status: newStatus,
              actor: currentUser?.name || 'Citizen',
              time: new Date().toISOString(),
              remarks: reopen ? `Reopened by citizen (${rating}/5): ${comments}` : `Verified resolution (${rating}/5): ${comments}`,
            },
          ],
        };
      })
    );
    showToast(reopen ? 'Complaint reopened for officer review.' : 'Resolution verified! Thank you.');
  }, [currentUser, addAudit, addNotification, showToast]);

  const reassignComplaint = useCallback((complaintId, newDeptId, reason = 'Manual admin reassignment') => {
    const dept = departments.find((d) => d.id === newDeptId);
    if (!dept) return;
    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId) return c;
        addAudit('COMPLAINT_REASSIGNED', c.trackingId, `Reassigned to ${dept.shortName}: ${reason}`);
        addNotification(`${c.trackingId} Reassigned`, `Now assigned to ${dept.name}. Reason: ${reason}`, 'all', c.citizenEmail || '');
        return {
          ...c,
          assignedDepartmentId: dept.id,
          assignedOfficerId: dept.officers?.[0]?.id || null,
          history: [
            ...c.history,
            {
              status: c.status,
              actor: currentUser?.name || 'Super Admin',
              time: new Date().toISOString(),
              remarks: `Reassigned to ${dept.shortName}. ${reason}`,
            },
          ],
        };
      })
    );
    showToast(`Complaint reassigned to ${dept.shortName}`);
  }, [departments, currentUser, addAudit, addNotification, showToast]);

  const updateDepartmentSla = useCallback((deptId, newSlaHours) => {
    setDepartments((prev) => prev.map((d) => (d.id === deptId ? { ...d, slaHours: Number(newSlaHours) } : d)));
    addAudit('SLA_UPDATED', deptId, `Updated default SLA to ${newSlaHours} hours`);
    showToast(`Updated SLA to ${newSlaHours} hrs`);
  }, [addAudit, showToast]);

  const addDepartmentCategory = useCallback((deptId, categoryName) => {
    const trimmed = categoryName.trim();
    if (!trimmed) return;
    setDepartments((prev) =>
      prev.map((d) => (d.id === deptId && !d.categories.includes(trimmed) ? { ...d, categories: [...d.categories, trimmed] } : d))
    );
    addAudit('CATEGORY_ADDED', deptId, `Added category "${trimmed}"`);
    showToast(`Added category "${trimmed}"`);
  }, [addAudit, showToast]);

  const runEscalationSweep = useCallback((silent = false) => {
    let escalatedCount = 0;
    const now = Date.now();
    const nowIso = new Date(now).toISOString();

    setComplaints((prev) =>
      prev.map((c) => {
        if (['Resolved', 'Closed'].includes(c.status)) return c;
        if (new Date(c.slaDeadline).getTime() >= now) return c;

        const dept = getDepartmentById(departments, c.assignedDepartmentId);
        const hierarchy = dept?.officers || [];
        const currentLevel = Number(c.escalationLevel || 0);

        if (hierarchy.length === 0 || currentLevel >= hierarchy.length - 1) {
          return c;
        }

        const nextLevel = currentLevel + 1;
        const prevOfficer = hierarchy[currentLevel] || hierarchy[0];
        const nextOfficer = hierarchy[nextLevel];
        escalatedCount += 1;

        const newDeadline = new Date(now + 12 * 3600 * 1000).toISOString();
        const reason = `SLA deadline missed. Auto-redirected from ${prevOfficer.name} to Level ${nextLevel} Higher Authority: ${nextOfficer.name} (${nextOfficer.designation}).`;

        addAudit('AUTO_ESCALATION_REDIRECT', c.trackingId, reason, 'Auto-SLA Escalation Engine');
        addNotification(
          `${c.trackingId} Redirected to Higher Authority`,
          `Unresolved within SLA. Reassigned to ${nextOfficer.name} (${nextOfficer.designation}) in ${dept.shortName}.`,
          'all',
          c.citizenEmail || ''
        );

        return {
          ...c,
          status: 'Escalated',
          escalationLevel: nextLevel,
          assignedOfficerId: nextOfficer.id,
          escalatedFromOfficer: `${prevOfficer.name} (${prevOfficer.designation})`,
          escalatedToOfficer: `${nextOfficer.name} (${nextOfficer.designation})`,
          escalatedAt: nowIso,
          slaDeadline: newDeadline,
          escalations: [
            ...(c.escalations || []),
            {
              level: nextLevel,
              from: `${prevOfficer.name} (${prevOfficer.designation})`,
              to: `${nextOfficer.name} (${nextOfficer.designation})`,
              reason: `SLA breached at Level ${currentLevel}. Redirected to higher authority.`,
              time: nowIso,
            },
          ],
          history: [
            ...c.history,
            {
              status: 'Escalated',
              actor: 'Auto-SLA Escalation Engine',
              time: nowIso,
              remarks: reason,
            },
          ],
        };
      })
    );

    if (!silent) {
      showToast(
        escalatedCount > 0
          ? `${escalatedCount} overdue complaint(s) redirected to higher authority!`
          : 'No new SLA breaches found.',
        escalatedCount > 0 ? 'warning' : 'info'
      );
    }
    return escalatedCount;
  }, [departments, addAudit, addNotification, showToast]);

  const simulateSlaBreach = useCallback((complaintId) => {
    const expired = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
    const nowIso = new Date().toISOString();
    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id !== complaintId && c.trackingId !== complaintId) return c;
        if (['Resolved', 'Closed'].includes(c.status)) return c;
        const dept = getDepartmentById(departments, c.assignedDepartmentId);
        const hierarchy = dept?.officers || [];
        const currentLevel = Number(c.escalationLevel || 0);
        if (hierarchy.length === 0 || currentLevel >= hierarchy.length - 1) return { ...c, slaDeadline: expired };

        const nextLevel = currentLevel + 1;
        const prevOfficer = hierarchy[currentLevel] || hierarchy[0];
        const nextOfficer = hierarchy[nextLevel];
        const reason = `SLA time expired. Auto-redirected from ${prevOfficer.name} to Level ${nextLevel} Higher Authority: ${nextOfficer.name} (${nextOfficer.designation}).`;

        addAudit('AUTO_ESCALATION_REDIRECT', c.trackingId, reason, 'Auto-SLA Escalation Engine');
        addNotification(
          `${c.trackingId} Escalated to ${nextOfficer.name}`,
          `SLA breached in ${dept.shortName}. Redirected to Level ${nextLevel} (${nextOfficer.designation}).`,
          'all',
          c.citizenEmail || ''
        );

        return {
          ...c,
          status: 'Escalated',
          escalationLevel: nextLevel,
          assignedOfficerId: nextOfficer.id,
          escalatedFromOfficer: `${prevOfficer.name} (${prevOfficer.designation})`,
          escalatedToOfficer: `${nextOfficer.name} (${nextOfficer.designation})`,
          escalatedAt: nowIso,
          slaDeadline: new Date(Date.now() + 12 * 3600 * 1000).toISOString(),
          escalations: [
            ...(c.escalations || []),
            {
              level: nextLevel,
              from: `${prevOfficer.name} (${prevOfficer.designation})`,
              to: `${nextOfficer.name} (${nextOfficer.designation})`,
              reason: `SLA deadline expired at Level ${currentLevel}. Redirected to higher authority.`,
              time: nowIso,
            },
          ],
          history: [
            ...c.history,
            {
              status: 'Escalated',
              actor: 'Auto-SLA Escalation Engine',
              time: nowIso,
              remarks: reason,
            },
          ],
        };
      })
    );
    showToast('SLA breached! Complaint redirected to higher authority.', 'warning');
  }, [departments, addAudit, addNotification, showToast]);

  // Automatic background SLA monitor: checks every 30s for overdue unresolved complaints
  useEffect(() => {
    const timer = setInterval(() => {
      runEscalationSweep(true);
    }, 30000);
    return () => clearInterval(timer);
  }, [runEscalationSweep]);

  const addSuggestion = useCallback((payload) => {
    const item = {
      id: `sug-${Date.now()}`,
      ...payload,
      author: currentUser?.name || 'Citizen',
      status: 'Received',
      createdAt: new Date().toISOString(),
    };
    setSuggestions((prev) => [item, ...prev]);
    addAudit('SUGGESTION_SUBMITTED', item.id, payload.title);
    showToast('Suggestion submitted. Thank you for helping improve services.');
  }, [currentUser, addAudit, showToast]);

  const markNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const updateEmergencyIncident = useCallback((incidentId, patch) => {
    setEmergencyIncidents((prev) =>
      prev.map((inc) => {
        if (inc.id !== incidentId) return inc;
        addAudit('EMERGENCY_UPDATED', inc.trackingId, JSON.stringify(patch));
        return { ...inc, ...patch };
      })
    );
    showToast('Emergency coordination status updated.');
  }, [addAudit, showToast]);

  const acknowledgeEmergencyDept = useCallback((incidentId, deptCode) => {
    setEmergencyIncidents((prev) =>
      prev.map((inc) => {
        if (inc.id !== incidentId) return inc;
        const ack = inc.acknowledgedDepartments.includes(deptCode)
          ? inc.acknowledgedDepartments
          : [...inc.acknowledgedDepartments, deptCode];
        addAudit('EMERGENCY_DEPT_ACK', inc.trackingId, `${deptCode} acknowledged coordination alert.`);
        return { ...inc, acknowledgedDepartments: ack };
      })
    );
    showToast('Department acknowledgement recorded.');
  }, [addAudit, showToast]);

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setDepartments(INITIAL_DEPARTMENTS);
    setComplaints(INITIAL_COMPLAINTS);
    setEmergencyIncidents(INITIAL_EMERGENCY_INCIDENTS);
    setSuggestions(INITIAL_SUGGESTIONS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    showToast('Demo dataset reset to defaults.', 'info');
  }, [showToast]);

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        t,
        currentUser,
        loginAsDemo,
        loginCitizen,
        registerCitizen,
        logout,
        departments,
        complaints,
        emergencyIncidents,
        suggestions,
        notifications,
        auditLogs,
        backendOnline,
        toast,
        showToast,
        submitComplaint,
        updateComplaintStatus,
        submitFeedback,
        reassignComplaint,
        updateDepartmentSla,
        addDepartmentCategory,
        runEscalationSweep,
        simulateSlaBreach,
        addSuggestion,
        markNotificationsRead,
        updateEmergencyIncident,
        acknowledgeEmergencyDept,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
