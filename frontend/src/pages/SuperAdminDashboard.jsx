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
    { id: 'complaints', label: 'Complaints & Reassign', icon: ClipboardList, badge: scopedComplaints.length, active: tab === 'complaints', onClick: () => setTab('complaints') },
    { id: 'config', label: 'Categories & SLA Rules', icon: Settings, active: tab === 'config', onClick: () => setTab('config') },
    { id: 'officers', label: 'Officers Directory', icon: Users, active: tab === 'officers', onClick: () => setTab('officers') },
    { id: 'audit', label: 'Audit Logs', icon: FileText, badge: scopedAuditLogs.length, active: tab === 'audit', onClick: () => setTab('audit') },
  ];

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
                        <td className="py-3 px-4">
                          <select
                            value={c.assignedDepartmentId}
                            onChange={(e) => reassignComplaint(c.id, e.target.value)}
                            className="border border-slate-300 rounded px-2 py-1 text-xs bg-white font-medium"
                          >
                            {departments.map((d) => (
                              <option key={d.id} value={d.id}>{getDeptShortName(language, d.code, d.shortName)}</option>
                            ))}
                          </select>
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
    </AppShell>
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
