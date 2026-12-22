import React, { useState } from 'react';
import { Siren, ShieldAlert, CheckCircle2, PhoneCall } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/Layout';
import { MapView } from '../components/MapView';

export function EmergencyDashboard() {
  const { emergencyIncidents, departments, updateEmergencyIncident, acknowledgeEmergencyDept } = useApp();
  const [typeFilter, setTypeFilter] = useState('ALL');

  const filtered = typeFilter === 'ALL'
    ? emergencyIncidents
    : emergencyIncidents.filter((e) => e.incidentType === typeFilter);

  const verifiedCount = emergencyIncidents.filter((e) => e.humanVerified).length;

  return (
    <AppShell>
      <div className="space-y-5">
        {/* Emergency Guidance Banner */}
        <div className="bg-red-700 text-white rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Siren className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Emergency Response Coordination Console</h1>
              <p className="text-xs text-red-100 mt-1 max-w-2xl">
                Simulated multi-department coordination workflow for fire, flooding, building collapse, and infrastructure hazards.
                <strong> Human verification is required</strong> — this prototype does not automatically dispatch real emergency services.
              </p>
            </div>
          </div>
          <div className="bg-white/15 border border-white/25 rounded-xl px-4 py-2.5 text-xs shrink-0 flex items-center gap-2">
            <PhoneCall className="w-4 h-4" />
            <div>
              <div className="font-bold">National Emergency Helpline</div>
              <div className="text-red-100">Dial <strong>112</strong> · Fire <strong>101</strong> · Ambulance <strong>108</strong></div>
            </div>
          </div>
        </div>

        {/* Metrics & Filters */}
        <div className="grid sm:grid-cols-4 gap-3">
          <Tile label="Active Incidents" value={emergencyIncidents.length} accent="text-red-700" />
          <Tile label="Human Verified" value={verifiedCount} accent="text-emerald-700" />
          <Tile label="Awaiting Verification" value={emergencyIncidents.length - verifiedCount} accent="text-amber-700" />
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-center">
            <label className="text-[11px] font-semibold text-slate-500 mb-1">Filter by Hazard Type</label>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-medium">
              <option value="ALL">All Incident Types</option>
              <option value="Fire">Fire</option>
              <option value="Flooding">Flooding</option>
              <option value="Building Collapse">Building Collapse</option>
              <option value="Infrastructure Hazard">Infrastructure Hazard</option>
            </select>
          </div>
        </div>

        {/* Map Display */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
          <h2 className="font-bold text-sm text-[#0B1F3A]">Critical Incident Map (Andhra Pradesh)</h2>
          <MapView
            center={[16.0, 80.6]}
            zoom={6}
            height="300px"
            markers={filtered.map((inc) => ({
              lat: inc.lat,
              lng: inc.lng,
              label: `${inc.incidentType}: ${inc.trackingId}`,
              sublabel: `${inc.title} — ${inc.locationText}`,
              critical: true,
            }))}
          />
        </div>

        {/* Incident Coordination Cards */}
        <div className="grid lg:grid-cols-2 gap-4">
          {filtered.map((inc) => (
            <div key={inc.id} className="bg-white rounded-xl border border-red-200 p-5 space-y-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-bold">CRITICAL</span>
                    <span className="font-mono text-xs font-bold text-slate-700">{inc.trackingId}</span>
                    <span className="text-xs font-semibold text-red-700">{inc.incidentType}</span>
                  </div>
                  <h3 className="font-bold text-base text-[#0B1F3A]">{inc.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{inc.locationText}, {inc.district}</p>
                </div>
                <select
                  value={inc.responseStatus}
                  onChange={(e) => updateEmergencyIncident(inc.id, { responseStatus: e.target.value })}
                  className="border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold bg-white"
                >
                  {['Verifying', 'Coordinating', 'Responding', 'Contained', 'Closed'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                <div className="flex items-center gap-2">
                  {inc.humanVerified ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-amber-600" />
                  )}
                  <span className="font-semibold">
                    {inc.humanVerified ? 'Human Verification Completed' : 'Pending Human Verification'}
                  </span>
                </div>
                {!inc.humanVerified && (
                  <button
                    onClick={() => updateEmergencyIncident(inc.id, { humanVerified: true, responseStatus: 'Coordinating' })}
                    className="px-3 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold cursor-pointer"
                  >
                    Verify Incident
                  </button>
                )}
              </div>

              <div>
                <div className="text-xs font-bold text-slate-700 mb-2">Multi-Department Acknowledgement Tracker</div>
                <div className="flex flex-wrap gap-2">
                  {inc.coordinatingDepartments.map((code) => {
                    const dept = departments.find((d) => d.id === code);
                    const acked = inc.acknowledgedDepartments.includes(code);
                    return (
                      <button
                        key={code}
                        onClick={() => acknowledgeEmergencyDept(inc.id, code)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                          acked
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : 'bg-white border-amber-300 text-amber-800 hover:bg-amber-50'
                        }`}
                      >
                        {dept?.shortName || code} {acked ? '✓ Ack' : '— Mark Ack'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

function Tile({ label, value, accent = 'text-[#0B1F3A]' }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`text-2xl font-extrabold mt-0.5 tabular-nums ${accent}`}>{value}</div>
    </div>
  );
}
