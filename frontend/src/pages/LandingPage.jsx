import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Search,
  Sparkles,
  Building2,
  MapPin,
  Clock,
  Camera,
  Siren,
  ArrowRight,
  CheckCircle2,
  Mic,
  Languages,
  BarChart3,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/Layout';
import { getDeptShortName } from '../data/i18n';

export function LandingPage() {
  const { t, language, departments, complaints } = useApp();
  const [trackingQuery, setTrackingQuery] = useState('');
  const navigate = useNavigate();

  const resolvedCount = complaints.filter((c) => ['Resolved', 'Closed'].includes(c.status)).length;
  const activeCount = complaints.filter((c) => !['Resolved', 'Closed'].includes(c.status)).length;
  const emergencyCount = complaints.filter((c) => c.isEmergency).length;

  const handleTrack = (e) => {
    e.preventDefault();
    const id = trackingQuery.trim().toUpperCase();
    navigate(id ? `/track/${id}` : '/track');
  };

  return (
    <AppShell>
      {/* Hero Section */}
      <section className="bg-[#0B1F3A] text-white rounded-2xl p-6 sm:p-10 lg:p-14 shadow-sm border border-navy-800 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(37,99,235,0.28),transparent_55%)] pointer-events-none" />
        <div className="relative z-10 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-blue-200">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.tagline}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              {t.heroTitle}
            </h1>
            <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-2xl">
              {t.heroDesc}
            </p>

            {/* Quick Tracking Lookup */}
            <form onSubmit={handleTrack} className="flex flex-col sm:flex-row gap-2.5 max-w-xl pt-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={trackingQuery}
                  onChange={(e) => setTrackingQuery(e.target.value)}
                  placeholder={t.trackPlaceholder}
                  className="w-full pl-10 pr-4 py-3 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition cursor-pointer whitespace-nowrap"
              >
                {t.trackBtn}
              </button>
            </form>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/citizen"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white text-[#0B1F3A] font-semibold text-sm hover:bg-slate-100 transition"
              >
                <span>{t.navRegister}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 font-semibold text-sm transition"
              >
                <span>Demo Role Switcher</span>
              </Link>
              <Link
                to="/emergency"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-600/90 hover:bg-red-600 text-white font-semibold text-sm transition"
              >
                <Siren className="w-4 h-4" />
                <span>Emergency Ops</span>
              </Link>
            </div>
          </div>

          {/* Live Platform Snapshot Card */}
          <div className="lg:col-span-5 bg-white/5 border border-white/15 rounded-xl p-5 backdrop-blur-sm space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-200">Live Prototype Snapshot</span>
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Demo Active
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <StatTile label="Departments Integrated" value="15" sub="AP State Groups" />
              <StatTile label="Total Demo Grievances" value={complaints.length} sub="End-to-End Tracked" />
              <StatTile label="Resolved & Verified" value={resolvedCount} sub="With Evidence Photos" accent="text-emerald-300" />
              <StatTile label="Active / Emergency" value={`${activeCount} / ${emergencyCount}`} sub="SLA Monitored" accent="text-amber-300" />
            </div>
            <div className="bg-white/5 rounded-lg p-3.5 text-xs text-slate-300 leading-relaxed border border-white/10">
              <strong className="text-white">Hackathon Demo Scenario:</strong> Try submitting{' '}
              <em>"There is a major drainage blockage near our residential area. Wastewater is overflowing onto the road."</em>{' '}
              in the Citizen Portal to watch the full AI classification → MA&UD routing → resolution → verification loop.
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mt-10">
        <div className="mb-5">
          <h2 className="text-2xl font-bold text-[#0B1F3A]">How CIVIC AI Works</h2>
          <p className="text-sm text-slate-600 mt-1">Structured digital public infrastructure workflow from citizen report to verified resolution.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {[
            { step: '01', title: 'Submit Grievance', desc: 'Text, voice-to-text, photo & GPS location.', icon: Mic },
            { step: '02', title: 'AI Analysis', desc: 'TF-IDF classification, urgency & duplicates.', icon: Sparkles },
            { step: '03', title: 'Smart Routing', desc: 'Urban vs rural rules assign the right dept.', icon: MapPin },
            { step: '04', title: 'Officer Action', desc: 'Accept, investigate & track SLA deadline.', icon: Clock },
            { step: '05', title: 'Evidence Upload', desc: 'Mandatory completion photo & remarks.', icon: Camera },
            { step: '06', title: 'Citizen Verify', desc: 'Rate resolution or reopen if unresolved.', icon: CheckCircle2 },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs hover:border-blue-300 transition">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">{item.step}</span>
                  <Icon className="w-4 h-4 text-slate-500" />
                </div>
                <h3 className="font-bold text-sm text-[#0B1F3A]">{item.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Platform Benefits */}
      <section className="mt-10 grid md:grid-cols-3 gap-4">
        <BenefitCard
          icon={Languages}
          title="Multilingual & Accessible"
          desc="Full English, Telugu, and Hindi interface with browser speech-to-text voice input and typed fallback."
        />
        <BenefitCard
          icon={BarChart3}
          title="Accountable SLA Governance"
          desc="Configurable department SLAs, automatic overdue escalations, immutable audit logs, and CSV analytics export."
        />
        <BenefitCard
          icon={Siren}
          title="Emergency Coordination"
          desc="Detects fire, flooding, collapse, and electrical hazards with human verification and multi-department coordination."
        />
      </section>

      {/* 15 Department Coverage Grid */}
      <section className="mt-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
          <div>
            <h2 className="text-2xl font-bold text-[#0B1F3A]">15 Andhra Pradesh Department Dashboards</h2>
            <p className="text-sm text-slate-600 mt-1">Click any department to open its dedicated officer queue, categories, SLA monitor, and analytics.</p>
          </div>
          <Link to="/departments" className="text-sm font-semibold text-blue-700 hover:underline inline-flex items-center gap-1">
            View all departments <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
          {departments.map((dept) => {
            const count = complaints.filter((c) => c.assignedDepartmentId === dept.id).length;
            return (
              <Link
                key={dept.id}
                to={`/department/${dept.id}`}
                className="bg-white rounded-xl p-4 border border-slate-200 hover:border-blue-500 hover:shadow-sm transition flex flex-col justify-between gap-2 group"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold text-slate-500">DEPT {String(dept.number).padStart(2, '0')}</span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 group-hover:bg-blue-50 group-hover:text-blue-700">
                      {count} active
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-[#0B1F3A] group-hover:text-blue-700 leading-snug">{getDeptShortName(language, dept.code, dept.shortName)}</h3>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{dept.categories.join(' · ')}</p>
                </div>
                <div className="text-[11px] font-medium text-slate-400 pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span>SLA: {dept.slaHours}h</span>
                  <Building2 className="w-3.5 h-3.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-12 border-t border-slate-200 pt-6 pb-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-slate-500">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded bg-[#0B1F3A] flex items-center justify-center">
            <ShieldCheck className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="font-bold text-[#0B1F3A]">CIVIC AI — Hackathon Prototype</div>
            <div>Independent digital public infrastructure demo. Not officially affiliated with or endorsed by any government agency.</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-4 font-medium">
          <Link to="/track" className="hover:text-[#0B1F3A]">Track Complaint</Link>
          <Link to="/citizen" className="hover:text-[#0B1F3A]">Citizen Portal</Link>
          <span>Privacy & Terms (Placeholder)</span>
        </div>
      </footer>
    </AppShell>
  );
}

function StatTile({ label, value, sub, accent = 'text-white' }) {
  return (
    <div className="bg-white/10 rounded-lg p-3.5 border border-white/10">
      <div className="text-[11px] text-slate-300 font-medium">{label}</div>
      <div className={`text-2xl font-extrabold mt-1 tabular-nums ${accent}`}>{value}</div>
      <div className="text-[10px] text-slate-400 mt-0.5">{sub}</div>
    </div>
  );
}

function BenefitCard({ icon: Icon, title, desc }) {
  return (
    <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs flex gap-3.5">
      <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <h3 className="font-bold text-sm text-[#0B1F3A]">{title}</h3>
        <p className="text-xs text-slate-600 mt-1 leading-relaxed">{desc}</p>
      </div>
    </div>
  );
}
