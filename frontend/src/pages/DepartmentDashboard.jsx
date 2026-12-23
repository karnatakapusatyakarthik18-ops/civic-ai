import React, { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  AlertTriangle,
  BarChart3,
  Search,
  CheckCircle2,
  Camera,
  MapPin,
  Clock,
  X,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/Layout';
import { StatusBadge, PriorityBadge, SlaPill, EscalationBadge } from '../components/StatusBadge';
import { MapView } from '../components/MapView';
import { createEvidenceSvg } from '../data/seedData';
import { getOfficerById } from '../data/departments';
import { getDeptName, getDeptShortName } from '../data/i18n';
import { analyzeEvidenceImage, hashDataUrl } from '../services/imageForensics';
import { CameraCaptureModal } from '../components/CameraCaptureModal';

export function DepartmentDashboard() {
  const { deptId } = useParams();
  const navigate = useNavigate();
  const { t, language, departments, complaints, updateComplaintStatus, simulateSlaBreach, runEscalationSweep, showToast } = useApp();

  const dept = departments.find((d) => d.id === deptId || d.code === deptId) || departments[1];
  const [tab, setTab] = useState('queue');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [completionPhoto, setCompletionPhoto] = useState(null);
  const [completionReport, setCompletionReport] = useState(null);
  const [checkingPhoto, setCheckingPhoto] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [duplicateBlocked, setDuplicateBlocked] = useState(false);

  const deptComplaints = useMemo(
    () =>
      complaints.filter(
        (c) => c.assignedDepartmentId === dept.id || (c.secondaryDepartmentIds || []).includes(dept.id)
      ),
    [complaints, dept.id]
  );

  const filtered = useMemo(() => {
    return deptComplaints.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && c.priority !== priorityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.trackingId.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.locationText.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [deptComplaints, statusFilter, priorityFilter, search]);

  const metrics = useMemo(() => {
    const now = Date.now();
    const total = deptComplaints.length;
    const pending = deptComplaints.filter((c) => ['Submitted', 'Assigned', 'Accepted', 'Reopened'].includes(c.status)).length;
    const inProgress = deptComplaints.filter((c) => c.status === 'In Progress').length;
    const resolved = deptComplaints.filter((c) => ['Resolved', 'Closed', 'Pending Verification'].includes(c.status)).length;
    const overdue = deptComplaints.filter((c) => !['Resolved', 'Closed'].includes(c.status) && new Date(c.slaDeadline).getTime() < now).length;
    const highPriority = deptComplaints.filter((c) => ['High', 'Critical'].includes(c.priority)).length;
    return { total, pending, inProgress, resolved, overdue, highPriority };
  }, [deptComplaints]);

  const categoryChartData = useMemo(() => {
    return dept.categories.map((cat) => ({
      name: cat.length > 18 ? `${cat.slice(0, 16)}…` : cat,
      count: deptComplaints.filter((c) => c.category.toLowerCase().includes(cat.toLowerCase().split(' ')[0])).length,
    }));
  }, [dept.categories, deptComplaints]);

  const checkBeforeAfterDuplicate = async (dataUrl, fileHash = '') => {
    const active = selected ? complaints.find((c) => c.id === selected.id) || selected : null;
    if (!active) return false;
    const beforePhotos = active.citizenEvidence || [];
    const beforeHashes = new Set(active.citizenEvidenceHashes || []);
    for (const bp of beforePhotos) {
      if (bp === dataUrl) return true;
      const h = await hashDataUrl(bp);
      if (h) beforeHashes.add(h);
    }
    const candidateDataHash = await hashDataUrl(dataUrl);
    return (fileHash && beforeHashes.has(fileHash)) || (candidateDataHash && beforeHashes.has(candidateDataHash));
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Only JPEG, PNG, and WebP allowed.', 'error');
      return;
    }
    setCheckingPhoto(true);
    setDuplicateBlocked(false);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      const report = await analyzeEvidenceImage(file, dataUrl, []);
      const isBeforeMatch = await checkBeforeAfterDuplicate(dataUrl, report.hash);
      setCheckingPhoto(false);
      if (isBeforeMatch) {
        setDuplicateBlocked(true);
        setCompletionPhoto(null);
        setCompletionReport({
          ...report,
          score: 5,
          verdict: 'suspicious',
          label: 'BLOCKED — Duplicate of Citizen Before-Photo',
          flags: [
            {
              severity: 'high',
              text: 'Exact match with the citizen\'s submitted "before" photo. Officers cannot re-upload the citizen\'s photo as completion proof.',
            },
          ],
        });
        showToast('BLOCKED: Cannot re-upload the citizen\'s before-photo as completion proof!', 'error');
        return;
      }
      setCompletionPhoto(dataUrl);
      setCompletionReport(report);
      if (report.verdict === 'suspicious') {
        showToast(`Warning: Completion photo flagged as Suspicious (${report.score}% authenticity).`, 'warning');
      } else {
        showToast(`Completion photo checked (${report.score}% authenticity).`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResolve = (complaint) => {
    if (duplicateBlocked) {
      showToast('Submission blocked: please upload or capture a new after-resolution photo.', 'error');
      return;
    }
    if (!completionPhoto) {
      showToast('Mandatory completion photograph required before submitting resolution.', 'warning');
      return;
    }
    if (!remarks.trim()) {
      showToast('Please enter resolution remarks.', 'warning');
      return;
    }
    const forensicNote = completionReport
      ? ` [Image Check: ${completionReport.score}% ${completionReport.label}]`
      : '';
    updateComplaintStatus(
      complaint.id,
      'Pending Admin Verification',
      `${remarks.trim()}${forensicNote} (Sent to Department Super Admin for verification)`,
      completionPhoto
    );
    setSelected(null);
    setRemarks('');
    setCompletionPhoto(null);
    setCompletionReport(null);
    setDuplicateBlocked(false);
  };

  const sidebarItems = [
    { id: 'queue', label: 'Complaint Queue', icon: ClipboardList, badge: deptComplaints.length, active: tab === 'queue', onClick: () => setTab('queue') },
    { id: 'overview', label: 'Department Overview', icon: LayoutDashboard, active: tab === 'overview', onClick: () => setTab('overview') },
    { id: 'escalations', label: 'SLA & Escalations', icon: AlertTriangle, badge: metrics.overdue, active: tab === 'escalations', onClick: () => setTab('escalations') },
    { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3, active: tab === 'analytics', onClick: () => setTab('analytics') },
  ];

  const activeSelected = selected ? complaints.find((c) => c.id === selected.id) || selected : null;

  return (
    <AppShell
      sidebarTitle={getDeptShortName(language, dept.code, dept.shortName)}
      sidebarSubtitle={`${t.department} #${dept.number}`}
      sidebarItems={sidebarItems}
    >
      <div className="space-y-5">
        {/* Header + Department Switcher */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-blue-700">
              {t.department} #{dept.number} · {dept.jurisdictionType} · SLA {dept.slaHours}h
            </div>
            <h1 className="text-2xl font-bold text-[#0B1F3A] mt-0.5">{getDeptName(language, dept.code, dept.name)}</h1>
            <p className="text-xs text-slate-600 mt-0.5">{dept.description}</p>
          </div>
          <div className="shrink-0">
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t.navDepartments} (15)</label>
            <select
              value={dept.id}
              onChange={(e) => {
                setSelected(null);
                navigate(`/department/${e.target.value}`);
              }}
              className="border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.number}. {getDeptShortName(language, d.code, d.shortName)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <Stat label={t.totalAssigned} value={metrics.total} />
          <Stat label={t.pending} value={metrics.pending} color="text-blue-700" />
          <Stat label={t.inProgress} value={metrics.inProgress} color="text-amber-700" />
          <Stat label={t.resolved} value={metrics.resolved} color="text-emerald-700" />
          <Stat label={t.overdueSla} value={metrics.overdue} color="text-red-700" />
          <Stat label={t.highCritical} value={metrics.highPriority} color="text-orange-700" />
        </div>

        {tab === 'overview' && (
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h2 className="font-bold text-sm text-[#0B1F3A]">Configured Categories</h2>
              <div className="flex flex-wrap gap-2">
                {dept.categories.map((cat) => (
                  <span key={cat} className="px-3 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-medium">{cat}</span>
                ))}
              </div>
              <h2 className="font-bold text-sm text-[#0B1F3A] pt-3 border-t border-slate-100">Assigned Officers (Demo)</h2>
              <div className="space-y-2">
                {dept.officers.map((off) => (
                  <div key={off.id} className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <div>
                      <div className="font-bold text-[#0B1F3A]">{off.name}</div>
                      <div className="text-slate-500">{off.designation}</div>
                    </div>
                    <span className="font-mono text-slate-500">{off.code} {off.supervisor ? '· Supervisor' : ''}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h2 className="font-bold text-sm text-[#0B1F3A]">Department Complaint Map</h2>
              <MapView
                center={deptComplaints[0]?.lat ? [deptComplaints[0].lat, deptComplaints[0].lng] : [16.5062, 80.6480]}
                zoom={deptComplaints.length > 0 ? 7 : 6}
                height="260px"
                markers={deptComplaints.map((c) => ({
                  lat: c.lat,
                  lng: c.lng,
                  label: c.trackingId,
                  sublabel: c.title,
                  critical: c.isEmergency,
                  resolved: c.status === 'Resolved',
                }))}
              />
            </div>
          </div>
        )}

        {tab === 'queue' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID, title, category, location..."
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-slate-300 rounded-lg px-2.5 py-2 text-xs bg-white">
                <option value="ALL">All Statuses</option>
                {['Assigned', 'Accepted', 'In Progress', 'Pending Admin Verification', 'Pending Verification', 'Resolved', 'Escalated', 'Reopened'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="border border-slate-300 rounded-lg px-2.5 py-2 text-xs bg-white">
                <option value="ALL">All Priorities</option>
                {['Critical', 'High', 'Medium', 'Low'].map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Grievance</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">SLA</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        No complaints currently match this filter in {dept.shortName}. Submit one in the Citizen Portal to test live routing!
                      </td>
                    </tr>
                  ) : (
                    filtered.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50 transition">
                        <td className="py-3 px-4 font-mono font-bold text-blue-700 whitespace-nowrap">{c.trackingId}</td>
                        <td className="py-3 px-4 max-w-xs">
                          <div className="font-semibold text-[#0B1F3A] truncate">{c.title}</div>
                          <div className="text-slate-500 truncate">{c.category} · {c.district}</div>
                          <div className="flex flex-wrap items-center gap-1 mt-0.5">
                            <EscalationBadge level={c.escalationLevel} />
                            {c.assignedDepartmentId !== dept.id && (
                              <span className="inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                                Secondary Coord.
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4"><PriorityBadge priority={c.priority} /></td>
                        <td className="py-3 px-4"><StatusBadge status={c.status} /></td>
                        <td className="py-3 px-4"><SlaPill deadline={c.slaDeadline} status={c.status} /></td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => {
                              setSelected(c);
                              setRemarks(c.resolutionRemarks || '');
                              setCompletionPhoto(null);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#0B1F3A] hover:bg-[#122E54] text-white font-semibold cursor-pointer"
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'escalations' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-sm text-[#0B1F3A]">SLA Escalations & Higher-Authority Redirections</h2>
                <p className="text-xs text-slate-500">Complaints not resolved within SLA are auto-redirected: Level 0 → Level 1 Supervisor → Level 2 Apex Authority.</p>
              </div>
              <button
                onClick={() => runEscalationSweep(false)}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer"
              >
                Run Escalation Check
              </button>
            </div>
            {deptComplaints.filter((c) => c.status === 'Escalated' || (c.escalationLevel || 0) > 0 || (!['Resolved', 'Closed'].includes(c.status) && new Date(c.slaDeadline).getTime() < Date.now())).length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No overdue or escalated complaints in {dept.shortName}.</p>
            ) : (
              deptComplaints
                .filter((c) => c.status === 'Escalated' || (c.escalationLevel || 0) > 0 || (!['Resolved', 'Closed'].includes(c.status) && new Date(c.slaDeadline).getTime() < Date.now()))
                .map((c) => {
                  const officer = getOfficerById(departments, c.assignedDepartmentId, c.assignedOfficerId);
                  return (
                    <div key={c.id} className="p-4 rounded-lg bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-red-800">{c.trackingId}</span>
                          <StatusBadge status={c.status} />
                          <EscalationBadge level={c.escalationLevel} />
                        </div>
                        <div className="font-bold text-sm text-red-950 mt-0.5">{c.title}</div>
                        <div className="text-xs text-red-800">
                          Current Authority: <strong>{officer?.name} ({officer?.designation})</strong> · SLA: {new Date(c.slaDeadline).toLocaleString()}
                        </div>
                        {c.escalatedFromOfficer && (
                          <div className="text-[11px] text-red-700 mt-0.5">Redirected from: {c.escalatedFromOfficer}</div>
                        )}
                      </div>
                      <button
                        onClick={() => {
                          setSelected(c);
                          setTab('queue');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Open Case
                      </button>
                    </div>
                  );
                })
            )}
          </div>
        )}

        {tab === 'analytics' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h2 className="font-bold text-sm text-[#0B1F3A]">Complaints by Department Category</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Officer Action Modal */}
      {activeSelected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs font-bold text-blue-700">{activeSelected.trackingId}</span>
                  <StatusBadge status={activeSelected.status} />
                  <PriorityBadge priority={activeSelected.priority} />
                </div>
                <h2 className="text-lg font-bold text-[#0B1F3A]">{activeSelected.title}</h2>
              </div>
              <button onClick={() => setSelected(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-700">
              <p>{activeSelected.description}</p>
              <div className="flex flex-wrap gap-4 text-slate-500 pt-1">
                <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {activeSelected.locationText}, {activeSelected.district}</span>
                <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> AI Confidence: {Math.round(activeSelected.aiConfidence * 100)}%</span>
              </div>
            </div>

            {activeSelected.citizenEvidence?.length > 0 && (
              <div>
                <div className="text-xs font-bold text-slate-700 mb-1.5">Citizen Submitted Evidence</div>
                <div className="flex gap-2 overflow-x-auto">
                  {activeSelected.citizenEvidence.map((src, i) => (
                    <img key={i} src={src} alt="Citizen evidence" className="h-32 rounded-lg border border-slate-200 object-cover" />
                  ))}
                </div>
              </div>
            )}

            {/* Quick Workflow Buttons */}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => updateComplaintStatus(activeSelected.id, 'Accepted', 'Assignment accepted by department officer.')}
                className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                {t.acceptBtn}
              </button>
              <button
                onClick={() => updateComplaintStatus(activeSelected.id, 'In Progress', 'Field inspection team dispatched.')}
                className="px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer"
              >
                {t.inProgressBtn}
              </button>
              {!['Resolved', 'Closed'].includes(activeSelected.status) && (activeSelected.escalationLevel || 0) < 2 && (
                <button
                  onClick={() => simulateSlaBreach(activeSelected.id)}
                  className="px-3 py-2 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {t.simulateBreachBtn}
                </button>
              )}
            </div>

            {/* Mandatory Completion Evidence Upload & Resolve */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-3">
              <div className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Submit Resolution to Department Super Admin
              </div>
              <textarea
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter action taken and resolution remarks..."
                className="w-full border border-emerald-300 bg-white rounded-lg px-3 py-2 text-xs"
              />
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold cursor-pointer hover:bg-emerald-100">
                  <Camera className="w-3.5 h-3.5" />
                  <span>Upload Completion Photo</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoUpload} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => setCameraOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" /> Take Live Photo (GPS)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDuplicateBlocked(false);
                    setCompletionPhoto(createEvidenceSvg('Resolved Site Photo (Demo)', '#064E3B', '#34D399'));
                    setCompletionReport(null);
                    showToast('Demo completion photo attached.');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50"
                >
                  Use Demo After-Photo
                </button>
                {checkingPhoto && <span className="text-xs text-blue-700 font-semibold">Checking authenticity...</span>}
                {completionPhoto && <img src={completionPhoto} alt="Completion preview" className="h-10 rounded border border-emerald-300" />}
              </div>
              {completionReport && (
                <div
                  className={`rounded-lg border p-2.5 text-xs ${
                    completionReport.verdict === 'suspicious'
                      ? 'bg-red-50 border-red-300 text-red-900'
                      : completionReport.verdict === 'needs_review'
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-white border-emerald-300 text-emerald-900'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>Fake Image Screening: {completionReport.fileName}</span>
                    <span className="font-mono">{completionReport.score}% · {completionReport.label}</span>
                  </div>
                  {completionReport.flags.length > 0 && (
                    <ul className="mt-1 list-disc list-inside text-[11px] space-y-0.5">
                      {completionReport.flags.map((f, i) => <li key={i}>{f.text}</li>)}
                    </ul>
                  )}
                </div>
              )}
              <button
                onClick={() => handleResolve(activeSelected)}
                className="w-full py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                Upload Evidence &amp; Send to Super Admin
              </button>
            </div>

            {/* Escalation & Status History */}
            <div className="border-t border-slate-100 pt-3">
              <div className="text-xs font-bold text-slate-700 mb-2">History & Escalations</div>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {activeSelected.history.map((h, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span><strong className="text-slate-900">{h.status}:</strong> {h.remarks}</span>
                    <span className="text-[11px] text-slate-400 shrink-0">{new Date(h.time).toLocaleDateString()}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
      <CameraCaptureModal
        isOpen={cameraOpen}
        onClose={() => setCameraOpen(false)}
        fallbackCoords={activeSelected?.lat ? [activeSelected.lat, activeSelected.lng] : null}
        label="Completion Proof"
        onCapture={async ({ dataUrl, fileName }) => {
          setDuplicateBlocked(false);
          const hash = await hashDataUrl(dataUrl);
          setCompletionPhoto(dataUrl);
          setCompletionReport({
            hash,
            fileName,
            score: 98,
            verdict: 'likely_authentic',
            label: 'Live Camera Verified (Stamped)',
            flags: [],
          });
          showToast('Live completion photo captured & stamped with date, time and GPS!');
        }}
      />
    </AppShell>
  );
}

function Stat({ label, value, color = 'text-[#0B1F3A]' }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
      <div className="text-[11px] font-medium text-slate-500">{label}</div>
      <div className={`text-2xl font-extrabold mt-0.5 tabular-nums ${color}`}>{value}</div>
    </div>
  );
}
