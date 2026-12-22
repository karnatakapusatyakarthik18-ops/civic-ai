import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Building2, LayoutDashboard, Siren, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/Layout';
import { AP_DISTRICTS } from '../data/departments';

export function LoginPage() {
  const { departments, loginAsDemo, registerCitizen } = useApp();
  const [selectedDept, setSelectedDept] = useState('maud');
  const [mode, setMode] = useState('demo');
  const [form, setForm] = useState({ name: '', email: '', phone: '', district: 'Visakhapatnam' });
  const navigate = useNavigate();

  const handleDemo = (role) => {
    loginAsDemo(role, selectedDept);
    if (role === 'citizen') navigate('/citizen');
    else if (role === 'officer') navigate(`/department/${selectedDept}`);
    else if (role === 'super_admin') navigate('/admin');
    else if (role === 'emergency_coordinator') navigate('/emergency');
  };

  const handleRegister = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    registerCitizen(form);
    navigate('/citizen');
  };

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto py-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-[#0B1F3A] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold">Sign In to CIVIC AI</h1>
                <p className="text-xs text-slate-300 mt-0.5">Role-based access for citizens, 15 departments, super admins, and emergency ops.</p>
              </div>
            </div>
            <div className="flex bg-white/10 rounded-lg p-1 text-xs font-semibold">
              <button
                onClick={() => setMode('demo')}
                className={`px-3 py-1.5 rounded-md transition cursor-pointer ${mode === 'demo' ? 'bg-white text-[#0B1F3A]' : 'text-slate-200'}`}
              >
                Demo Role Switcher
              </button>
              <button
                onClick={() => setMode('register')}
                className={`px-3 py-1.5 rounded-md transition cursor-pointer ${mode === 'register' ? 'bg-white text-[#0B1F3A]' : 'text-slate-200'}`}
              >
                Citizen Registration
              </button>
            </div>
          </div>

          <div className="p-6">
            {mode === 'demo' ? (
              <div className="space-y-5">
                <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-3 text-xs">
                  <strong>Hackathon Demo Mode:</strong> Instant role switching uses simulated client-side sessions persisted in localStorage. In production, connect Supabase Auth + PostgreSQL RLS (`supabase/schema.sql`).
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <RoleCard
                    icon={User}
                    title="Citizen Portal"
                    desc="Submit complaints with AI analysis, voice input, GPS & photos. Track history, verify resolution & reopen."
                    cta="Enter as Demo Citizen"
                    color="blue"
                    onClick={() => handleDemo('citizen')}
                  />
                  <div className="rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-blue-400 transition">
                    <div>
                      <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <h3 className="font-bold text-[#0B1F3A]">Department Officer (15 Depts)</h3>
                      <p className="text-xs text-slate-600 mt-1">Select any AP government department to inspect its queue, accept cases, and upload completion photos.</p>
                      <select
                        value={selectedDept}
                        onChange={(e) => setSelectedDept(e.target.value)}
                        className="mt-3 w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-medium bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.number}. {d.shortName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      onClick={() => handleDemo('officer')}
                      className="w-full py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold transition cursor-pointer"
                    >
                      Enter as {departments.find((d) => d.id === selectedDept)?.shortName} Officer
                    </button>
                  </div>
                  <RoleCard
                    icon={LayoutDashboard}
                    title="Super Administrator"
                    desc="Monitor all 15 departments, reassign complaints, edit SLA deadlines, run escalations, export CSV & inspect audit logs."
                    cta="Enter as Super Admin"
                    color="navy"
                    onClick={() => handleDemo('super_admin')}
                  />
                  <RoleCard
                    icon={Siren}
                    title="Emergency Response Ops"
                    desc="Verify fire, flood, collapse & infrastructure hazards. Coordinate multi-department acknowledgements on the map."
                    cta="Enter Emergency Ops"
                    color="red"
                    onClick={() => handleDemo('emergency_coordinator')}
                  />
                </div>
              </div>
            ) : (
              <form onSubmit={handleRegister} className="max-w-lg mx-auto space-y-4">
                <h2 className="font-bold text-lg text-[#0B1F3A]">Create Citizen Account (Demo Session)</h2>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Sai Kiran"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                    <input
                      required
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="citizen@example.com"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+91 98765 00000"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">District</label>
                  <select
                    value={form.district}
                    onChange={(e) => setForm({ ...form, district: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {AP_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition cursor-pointer"
                >
                  Register & Open Citizen Portal
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function RoleCard({ icon: Icon, title, desc, cta, color, onClick }) {
  const styles = {
    blue: { bg: 'bg-blue-50 text-blue-700', btn: 'bg-blue-600 hover:bg-blue-500' },
    navy: { bg: 'bg-slate-100 text-[#0B1F3A]', btn: 'bg-[#0B1F3A] hover:bg-[#122E54]' },
    red: { bg: 'bg-red-50 text-red-700', btn: 'bg-red-600 hover:bg-red-500' },
  }[color];

  return (
    <div className="rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-blue-400 transition">
      <div>
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${styles.bg}`}>
          <Icon className="w-5 h-5" />
        </div>
        <h3 className="font-bold text-[#0B1F3A]">{title}</h3>
        <p className="text-xs text-slate-600 mt-1 leading-relaxed">{desc}</p>
      </div>
      <button onClick={onClick} className={`w-full py-2.5 rounded-lg text-white text-xs font-semibold transition cursor-pointer ${styles.btn}`}>
        {cta}
      </button>
    </div>
  );
}
