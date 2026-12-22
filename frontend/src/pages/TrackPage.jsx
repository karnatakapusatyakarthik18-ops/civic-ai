import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Search, MapPin, Clock, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/Layout';
import { StatusBadge, PriorityBadge, SlaPill, EscalationBadge } from '../components/StatusBadge';
import { MapView } from '../components/MapView';
import { getOfficerById } from '../data/departments';
import { getDeptName, getDeptShortName } from '../data/i18n';

export function TrackPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, language, complaints, departments } = useApp();
  const [query, setQuery] = useState(id || '');

  const found = id
    ? complaints.find((c) => c.trackingId.toLowerCase() === id.toLowerCase())
    : null;

  const dept = found ? departments.find((d) => d.id === found.assignedDepartmentId) : null;
  const officer = found ? getOfficerById(departments, found.assignedDepartmentId, found.assignedOfficerId) : null;

  const handleSearch = (e) => {
    e.preventDefault();
    const cleaned = query.trim().toUpperCase();
    if (cleaned) navigate(`/track/${cleaned}`);
  };

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h1 className="text-2xl font-bold text-[#0B1F3A]">{t.trackHeading}</h1>
              <p className="text-sm text-slate-600">{t.trackSub}</p>
            </div>
            <Link to="/" className="text-xs font-semibold text-blue-700 hover:underline inline-flex items-center gap-1 shrink-0">
              <ArrowLeft className="w-3.5 h-3.5" /> Home
            </Link>
          </div>
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. CIV-2026-10001"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#122E54] cursor-pointer">
              {t.lookupBtn}
            </button>
          </form>
          <div className="flex flex-wrap gap-2 mt-3 text-xs text-slate-500">
            <span>Quick demo IDs:</span>
            {complaints.slice(0, 4).map((c) => (
              <button
                key={c.trackingId}
                onClick={() => {
                  setQuery(c.trackingId);
                  navigate(`/track/${c.trackingId}`);
                }}
                className="px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 hover:text-blue-700 font-mono cursor-pointer"
              >
                {c.trackingId}
              </button>
            ))}
          </div>
        </div>

        {id && !found && (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
            <p className="font-semibold text-slate-800">No complaint found with Tracking ID &ldquo;{id}&rdquo;.</p>
            <p className="text-xs text-slate-500 mt-1">Verify the ID or select one of the quick demo IDs above.</p>
          </div>
        )}

        {found && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="font-mono text-sm font-bold text-blue-700">{found.trackingId}</span>
                  <StatusBadge status={found.status} />
                  <PriorityBadge priority={found.priority} />
                  <SlaPill deadline={found.slaDeadline} status={found.status} />
                  <EscalationBadge level={found.escalationLevel} />
                </div>
                <h2 className="text-xl font-bold text-[#0B1F3A]">{found.title}</h2>
                <p className="text-sm text-slate-600 mt-1">{found.description}</p>
              </div>
              <div className="text-right text-xs text-slate-500">
                <div className="font-semibold text-slate-800">{getDeptName(language, dept?.code, dept?.name)}</div>
                <div>{found.category} · {found.subcategory}</div>
                {officer && <div className="mt-1 text-slate-700">Officer: <strong>{officer.name}</strong> ({officer.designation})</div>}
                <div className="mt-0.5">AI Confidence: <strong className="text-blue-700">{Math.round(found.aiConfidence * 100)}%</strong></div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-bold text-sm text-[#0B1F3A] mb-3 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-blue-600" /> {t.statusTimeline}
                </h3>
                <ol className="space-y-3 border-l-2 border-slate-200 pl-4 ml-1">
                  {found.history.map((h, i) => (
                    <li key={i} className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-600 absolute -left-[21px] top-1.5 ring-4 ring-white" />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0B1F3A]">{h.status}</span>
                        <span className="text-[11px] text-slate-400">{new Date(h.time).toLocaleString()}</span>
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">{h.remarks}</div>
                      <div className="text-[11px] text-slate-400">{h.actor}</div>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="space-y-3">
                <h3 className="font-bold text-sm text-[#0B1F3A] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-blue-600" /> Location ({found.district})
                </h3>
                <div className="text-xs text-slate-600">{found.locationText} ({found.jurisdiction})</div>
                {typeof found.lat === 'number' && typeof found.lng === 'number' && (
                  <MapView
                    center={[found.lat, found.lng]}
                    zoom={13}
                    height="200px"
                    markers={[{ lat: found.lat, lng: found.lng, label: found.trackingId, sublabel: found.locationText, critical: found.isEmergency, resolved: found.status === 'Resolved' }]}
                  />
                )}
              </div>
            </div>

            {(found.citizenEvidence?.length > 0 || found.completionPhotos?.length > 0) && (
              <div className="border-t border-slate-100 pt-4">
                <h3 className="font-bold text-sm text-[#0B1F3A] mb-3 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {t.evidenceTitle}
                </h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  {found.citizenEvidence?.map((src, i) => (
                    <figure key={`cit-${i}`} className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                      <img src={src} alt="Citizen evidence" className="w-full h-44 object-cover" />
                      <figcaption className="px-3 py-1.5 text-xs font-medium text-slate-600">Citizen Submitted Evidence</figcaption>
                    </figure>
                  ))}
                  {found.completionPhotos?.map((src, i) => (
                    <figure key={`done-${i}`} className="border border-emerald-200 rounded-lg overflow-hidden bg-emerald-50">
                      <img src={src} alt="Completion evidence" className="w-full h-44 object-cover" />
                      <figcaption className="px-3 py-1.5 text-xs font-semibold text-emerald-800">Officer Completion Photo</figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
