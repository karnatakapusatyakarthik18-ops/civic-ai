import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  Settings,
  ShieldAlert,
  Download,
  RefreshCw,
  FileText,
  Users,
  CheckCircle2,
  X,
  RotateCcw,
  Eye,
  MapPin,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/Layout';
import { StatusBadge, PriorityBadge, SlaPill, EscalationBadge } from '../components/StatusBadge';
import { getOfficerById } from '../data/departments';
import { getDeptShortName } from '../data/i18n';

const PIE_COLORS = ['#1D4ED8', '#D97706', '#15803D', '#DC2626', '#6D28D9'];

export function SuperAdminDashboard() {
  const {
    t,
    language,
    currentUser,
    departments,
    complaints,
    auditLogs,
    reassignComplaint,
    updateComplaintStatus,
    updateDepartmentSla,
    addDepartmentCategory,
    runEscalationSweep,
    resetDemoData,
    showToast,
  } = useApp();

  const adminScope = currentUser?.adminScope || 'ALL';
  const scopedDept = adminScope !== 'ALL' ? departments.find((d) => d.id === adminScope) : null;
  const scopedDepartments = scopedDept ? [scopedDept] : departments;
  const scopedComplaints = scopedDept
    ? complaints.filter(
        (c) => c.assignedDepartmentId === scopedDept.id || (c.secondaryDepartmentIds || []).includes(scopedDept.id)
      )
    : complaints;

  const scopedTrackingIds = useMemo(() => new Set(scopedComplaints.map((c) => c.trackingId)), [scopedComplaints]);
  const scopedAuditLogs = useMemo(() => {
    if (!scopedDept) return auditLogs;
    return auditLogs.filter(
      (log) =>
        scopedTrackingIds.has(log.entity) ||
        log.entity === scopedDept.id ||
        (log.details || '').toLowerCase().includes(scopedDept.shortName.toLowerCase())
    );
  }, [auditLogs, scopedDept, scopedTrackingIds]);

  const [tab, setTab] = useState('overview');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [newCatDept, setNewCatDept] = useState(scopedDept ? scopedDept.id : 'maud');
  const [newCatName, setNewCatName] = useState('');
  const [inspectTarget, setInspectTarget] = useState(null);
  const [adminRemarks, setAdminRemarks] = useState('');

  const pendingAdminVerification = useMemo(
    () => scopedComplaints.filter((c) => c.status === 'Pending Admin Verification'),
    [scopedComplaints]
  );

  const deptDistribution = useMemo(() => {
    return scopedDepartments
      .map((d) => ({
        name: d.shortName,
        total: scopedComplaints.filter((c) => c.assignedDepartmentId === d.id).length,
        resolved: scopedComplaints.filter((c) => c.assignedDepartmentId === d.id && ['Resolved', 'Closed'].includes(c.status)).length,
      }))
      .filter((d) => scopedDept || d.total > 0 || ['MA&UD', 'Revenue', 'Energy', 'Health'].includes(d.name));
  }, [scopedDepartments, scopedComplaints, scopedDept]);

  const statusBreakdown = useMemo(() => {
    const groups = [
      { name: 'Assigned/New', value: scopedComplaints.filter((c) => ['Submitted', 'Assigned', 'Accepted'].includes(c.status)).length },
      { name: 'In Progress', value: scopedComplaints.filter((c) => c.status === 'In Progress').length },
      { name: 'Resolved', value: scopedComplaints.filter((c) => ['Resolved', 'Closed', 'Pending Verification'].includes(c.status)).length },
      { name: 'Escalated', value: scopedComplaints.filter((c) => c.status === 'Escalated').length },
      { name: 'Reopened', value: scopedComplaints.filter((c) => c.status === 'Reopened').length },
    ];
    return groups.filter((g) => g.value > 0);
  }, [scopedComplaints]);

  const overdueCount = scopedComplaints.filter(
    (c) => !['Resolved', 'Closed'].includes(c.status) && new Date(c.slaDeadline).getTime() < Date.now()
  ).length;
  const resolvedCount = scopedComplaints.filter((c) => ['Resolved', 'Closed'].includes(c.status)).length;
  const emergencyCount = scopedComplaints.filter((c) => c.isEmergency).length;

  const filteredComplaints = priorityFilter === 'ALL'
    ? scopedComplaints
    : scopedComplaints.filter((c) => c.priority === priorityFilter);

  const exportCsv = () => {
    const headers = ['TrackingID', 'Department', 'Category', 'Priority', 'Status', 'District', 'AI_Confidence', 'SubmittedAt'];
    const rows = scopedComplaints.map((c) => [
      c.trackingId,
      departments.find((d) => d.id === c.assignedDepartmentId)?.shortName || c.assignedDepartmentId,
      c.category,
      c.priority,
      c.status,
      c.district,
      `${Math.round(c.aiConfidence * 100)}%`,
      c.submittedAt,
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'civic-ai-report.csv';
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported CSV grievance report.');
  };

  const sidebarItems = [
    { id: 'overview', label: scopedDept ? `${scopedDept.shortName} Overview` : 'Statewide Overview', icon: LayoutDashboard, active: tab === 'overview', onClick: () => setTab('overview') },
    { id: 'verify', label: 'Pending Verification', icon: CheckCircle2, badge: pendingAdminVerification.length, active: tab === 'verify', onClick: () => setTab('verify') },
    { id: 'complaints', label: 'Complaints & Reassign', icon: ClipboardList, badge: scopedComplaints.length, active: tab === 'complaints', onClick: () => setTab('complaints') },
    { id: 'config', label: 'Categories & SLA Rules', icon: Settings, active: tab === 'config', onClick: () => setTab('config') },
    { id: 'officers', label: 'Officers Directory', icon: Users, active: tab === 'officers', onClick: () => setTab('officers') },
    { id: 'audit', label: 'Audit Logs', icon: FileText, badge: scopedAuditLogs.length, active: tab === 'audit', onClick: () => setTab('audit') },
  ];

  const activeInspect = inspectTarget ? complaints.find((c) => c.id === inspectTarget.id) || inspectTarget : null;

  return (
    <AppShell
      sidebarTitle={scopedDept ? `${scopedDept.shortName} Super Admin` : 'State Super Admin'}
      sidebarSubtitle={scopedDept ? `Department #${scopedDept.number} Scope` : 'All 15 Departments'}
      sidebarItems={sidebarItems}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#0B1F3A]">
              {scopedDept ? `${getDeptShortName(language, scopedDept.code, scopedDept.shortName)} — ${t.navAdmin}` : t.navAdmin}
            </h1>
            <p className="text-sm text-slate-600">
              {scopedDept ? scopedDept.name : t.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => runEscalationSweep(false)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" /> {t.runEscalationBtn}
            </button>
            <button
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1F3A] hover:bg-[#122E54] text-white text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> {t.exportCsvBtn}
            </button>
            <button
              onClick={resetDemoData}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> {t.resetDemoBtn}
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Kpi label="Total Complaints" value={scopedComplaints.length} />
          <Kpi label={scopedDept ? 'Department Scope' : 'Departments Active'} value={scopedDept ? `#${scopedDept.number}` : departments.length} />
          <Kpi label="Resolved" value={resolvedCount} accent="text-emerald-700" />
          <Kpi label="Overdue SLA" value={overdueCount} accent="text-red-700" />
          <Kpi label="Emergency Flags" value={emergencyCount} accent="text-orange-700" />
        </div>

        {tab === 'overview' && (
          <div className="grid xl:grid-cols-12 gap-4">
            <div className="xl:col-span-8 bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="font-bold text-sm text-[#0B1F3A] mb-3">Department-Wise Distribution (Total vs Resolved)</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="total" fill="#1D4ED8" name="Total" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="resolved" fill="#15803D" name="Resolved" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="xl:col-span-4 bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="font-bold text-sm text-[#0B1F3A] mb-3">Status Breakdown</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusBreakdown} dataKey="value" nameKey="name" outerRadius={85} label>
                      {statusBreakdown.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {tab === 'verify' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div>
              <h2 className="font-bold text-base text-[#0B1F3A]">Officer Resolutions Pending Super Admin Verification</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect all complaint details, before &amp; after photos, and officer remarks before approving resolution for the citizen.
              </p>
            </div>
            {pendingAdminVerification.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                No complaints are currently awaiting Super Admin verification{scopedDept ? ` in ${scopedDept.shortName}` : ''}.
              </div>
            ) : (
              <div className="space-y-3">
                {pendingAdminVerification.map((c) => {
                  const officer = getOfficerById(departments, c.assignedDepartmentId, c.assignedOfficerId);
                  return (
                    <div key={c.id} className="p-4 rounded-xl border border-purple-200 bg-purple-50/60 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1 max-w-xl">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-purple-800">{c.trackingId}</span>
                          <StatusBadge status={c.status} />
                          <PriorityBadge priority={c.priority} />
                        </div>
                        <div className="font-bold text-sm text-[#0B1F3A]">{c.title}</div>
                        <div className="text-xs text-slate-600">
                          {c.locationText} · Officer: <strong>{officer?.name || 'Officer'}</strong>
                        </div>
                        {c.resolutionRemarks && (
                          <div className="text-xs text-purple-900 bg-white/80 rounded px-2.5 py-1 border border-purple-200">
                            <strong>Officer Remarks:</strong> {c.resolutionRemarks}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setInspectTarget(c);
                          setAdminRemarks('');
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-purple-700 hover:bg-purple-600 text-white text-xs font-bold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> Inspect &amp; Verify
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'complaints' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <h2 className="font-bold text-sm text-[#0B1F3A]">Cross-Department Queue & Reassignment</h2>
              <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white">
                <option value="ALL">All Priorities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Title</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">SLA</th>
                    <th className="py-3 px-4">Assigned Department (Reassign)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredComplaints.map((c) => {
                    const officer = getOfficerById(departments, c.assignedDepartmentId, c.assignedOfficerId);
                    return (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono font-bold text-blue-700 whitespace-nowrap">{c.trackingId}</td>
                        <td className="py-3 px-4 max-w-xs">
                          <div className="truncate font-medium text-[#0B1F3A]">{c.title}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-slate-500">
                            <span>{officer?.name || 'Unassigned'}</span>
                            <EscalationBadge level={c.escalationLevel} />
                          </div>
                        </td>
                        <td className="py-3 px-4"><PriorityBadge priority={c.priority} /></td>
                        <td className="py-3 px-4"><StatusBadge status={c.status} /></td>
                        <td className="py-3 px-4"><SlaPill deadline={c.slaDeadline} status={c.status} /></td>
                        <td className="py-3 px-4 flex items-center gap-2">
                          <select
                            value={c.assignedDepartmentId}
                            onChange={(e) => reassignComplaint(c.id, e.target.value)}
                            className="border border-slate-300 rounded px-2 py-1 text-xs bg-white font-medium"
                          >
                            {departments.map((d) => (
                              <option key={d.id} value={d.id}>{getDeptShortName(language, d.code, d.shortName)}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              setInspectTarget(c);
                              setAdminRemarks('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0B1F3A] hover:bg-[#122E54] text-white text-xs font-semibold cursor-pointer shrink-0"
                          >
                            <Eye className="w-3 h-3" /> Details
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'config' && (
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h2 className="font-bold text-sm text-[#0B1F3A]">Configure Default SLA Deadlines (Hours)</h2>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {scopedDepartments.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 text-xs">
                    <span className="font-semibold text-slate-800 truncate">{d.number}. {d.shortName}</span>
                    <input
                      type="number"
                      min={4}
                      max={720}
                      defaultValue={d.slaHours}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (val >= 4 && val !== d.slaHours) updateDepartmentSla(d.id, val);
                      }}
                      className="w-20 border border-slate-300 rounded px-2 py-1 text-right font-mono"
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4 h-fit">
              <h2 className="font-bold text-sm text-[#0B1F3A]">Add Configurable Complaint Category</h2>
              <select value={newCatDept} onChange={(e) => setNewCatDept(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white">
                {departments.map((d) => <option key={d.id} value={d.id}>{d.shortName}</option>)}
              </select>
              <input
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g. Stormwater Drain Maintenance"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs"
              />
              <button
                onClick={() => {
                  if (!newCatName.trim()) return;
                  addDepartmentCategory(newCatDept, newCatName);
                  setNewCatName('');
                }}
                className="w-full py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#122E54] cursor-pointer"
              >
                Add Category
              </button>
              <div className="text-[11px] text-slate-500">
                Current categories for selected dept:{' '}
                {departments.find((d) => d.id === newCatDept)?.categories.join(', ')}
              </div>
            </div>
          </div>
        )}

        {tab === 'officers' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="font-bold text-sm text-[#0B1F3A] mb-3">Department Officers & Supervisors (Demo Roster)</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {scopedDepartments.flatMap((d) =>
                d.officers.map((off) => (
                  <div key={off.id} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                    <div className="font-bold text-[#0B1F3A]">{off.name}</div>
                    <div className="text-slate-600">{off.designation}</div>
                    <div className="text-blue-700 font-semibold mt-1">{d.shortName} · {off.code}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'audit' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h2 className="font-bold text-sm text-[#0B1F3A]">Immutable Governance Audit Logs</h2>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {scopedAuditLogs.length === 0 ? (
                <div className="p-8 text-center text-slate-500">No audit logs recorded for this department yet.</div>
              ) : (
                scopedAuditLogs.map((log) => (
                  <div key={log.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-blue-700 mr-2">{log.action}</span>
                      <span className="font-semibold text-slate-900 mr-2">{log.entity}</span>
                      <span className="text-slate-600">{log.details}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {log.actor} · {new Date(log.time).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
      {/* Super Admin Full Complaint Inspection & Verification Modal */}
      {activeInspect && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="font-mono text-xs font-bold text-blue-700">{activeInspect.trackingId}</span>
                  <StatusBadge status={activeInspect.status} />
                  <PriorityBadge priority={activeInspect.priority} />
                  <EscalationBadge level={activeInspect.escalationLevel} />
                </div>
                <h2 className="text-lg font-bold text-[#0B1F3A]">{activeInspect.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Full Details Grid */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <DetailTile label="Citizen" value={`${activeInspect.citizenName || 'Citizen'} (${activeInspect.citizenEmail || 'N/A'})`} />
              <DetailTile label="Department" value={getDeptShortName(language, activeInspect.assignedDepartmentId)} />
              <DetailTile label="Category" value={`${activeInspect.category} · ${activeInspect.subcategory || ''}`} />
              <DetailTile label="Officer" value={getOfficerById(departments, activeInspect.assignedDepartmentId, activeInspect.assignedOfficerId)?.name || 'Unassigned'} />
              <DetailTile label="AI Confidence" value={`${Math.round((activeInspect.aiConfidence || 0) * 100)}%`} />
              <DetailTile label="Jurisdiction" value={`${activeInspect.district} (${activeInspect.jurisdiction})`} />
            </div>

            <div className="space-y-1.5 text-xs bg-slate-50 rounded-xl p-3.5 border border-slate-200">
              <div className="font-bold text-slate-700">Complaint Description</div>
              <p className="text-slate-700 leading-relaxed">{activeInspect.description}</p>
              <div className="text-slate-500 flex items-center gap-1 pt-1">
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                {activeInspect.locationText}
                {typeof activeInspect.lat === 'number' && typeof activeInspect.lng === 'number'
                  ? ` (${activeInspect.lat}, ${activeInspect.lng})`
                  : ''}
              </div>
            </div>

            {/* Before vs After Evidence Side-by-Side */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
                <div className="text-xs font-bold text-slate-700">Before — Citizen Evidence</div>
                {activeInspect.citizenEvidence?.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {activeInspect.citizenEvidence.map((src, i) => (
                      <img key={i} src={src} alt="Citizen evidence" className="w-full h-40 object-cover rounded-lg border border-slate-200" />
                    ))}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-400 py-8 text-center">No citizen photos attached.</div>
                )}
              </div>
              <div className="border border-emerald-200 rounded-xl p-3 bg-emerald-50/50 space-y-2">
                <div className="text-xs font-bold text-emerald-800">After — Officer Completion Photo</div>
                {activeInspect.completionPhotos?.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {activeInspect.completionPhotos.map((src, i) => (
                      <img key={i} src={src} alt="Officer completion proof" className="w-full h-40 object-cover rounded-lg border border-emerald-300" />
                    ))}
                  </div>
                ) : (
                  <div className="text-[11px] text-emerald-700/70 py-8 text-center">No completion photo uploaded yet.</div>
                )}
              </div>
            </div>

            {activeInspect.resolutionRemarks && (
              <div className="bg-purple-50 border border-purple-200 rounded-xl p-3.5 text-xs text-purple-950">
                <strong>Officer Resolution Remarks:</strong> {activeInspect.resolutionRemarks}
              </div>
            )}

            {/* Status & Escalation Timeline */}
            <div className="border-t border-slate-100 pt-3">
              <div className="text-xs font-bold text-slate-700 mb-2">Full Status &amp; Escalation Timeline</div>
              <ul className="space-y-1.5 text-xs text-slate-600 max-h-40 overflow-y-auto">
                {activeInspect.history.map((h, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span><strong className="text-slate-900">{h.status}:</strong> {h.remarks} <em className="text-slate-400">({h.actor})</em></span>
                    <span className="text-[11px] text-slate-400 shrink-0">{new Date(h.time).toLocaleDateString()}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Super Admin Verification Decision */}
            <div className="bg-slate-900 text-white rounded-xl p-4 space-y-3">
              <div className="text-xs font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Super Admin Verification Decision
              </div>
              <textarea
                rows={2}
                value={adminRemarks}
                onChange={(e) => setAdminRemarks(e.target.value)}
                placeholder="Enter Super Admin verification notes or reason if returning to officer..."
                className="w-full rounded-lg px-3 py-2 text-xs text-slate-900 bg-white"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updateComplaintStatus(
                      activeInspect.id,
                      'In Progress',
                      `Returned by Super Admin: ${adminRemarks.trim() || 'Completion proof/work needs rework.'}`
                    );
                    setInspectTarget(null);
                    setAdminRemarks('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reject &amp; Return to Officer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateComplaintStatus(
                      activeInspect.id,
                      'Pending Verification',
                      `Verified by Department Super Admin: ${adminRemarks.trim() || 'All details and photos approved. Sent to citizen for final verification.'}`
                    );
                    setInspectTarget(null);
                    setAdminRemarks('');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve &amp; Send to Citizen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function DetailTile({ label, value }) {
  return (
    <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200">
      <div className="text-[10px] font-bold uppercase text-slate-400">{label}</div>
      <div className="font-semibold text-slate-900 mt-0.5 truncate" title={String(value)}>{value}</div>
    </div>
  );
}

function Kpi({ label, value, accent = 'text-[#0B1F3A]' }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`text-2xl font-extrabold mt-0.5 tabular-nums ${accent}`}>{value}</div>
    </div>
  );
}
