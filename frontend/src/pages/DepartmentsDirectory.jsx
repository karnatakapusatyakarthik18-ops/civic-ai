import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/Layout';

export function DepartmentsDirectory() {
  const { departments, complaints } = useApp();

  return (
    <AppShell>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1F3A]">15 Andhra Pradesh Government Departments</h1>
          <p className="text-sm text-slate-600 mt-1">
            Each department has a dedicated dashboard experience, configurable categories, assigned officers, SLA monitoring, and analytics.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {departments.map((dept) => {
            const items = complaints.filter((c) => c.assignedDepartmentId === dept.id);
            const resolved = items.filter((c) => ['Resolved', 'Closed'].includes(c.status)).length;
            const pending = items.length - resolved;
            return (
              <Link
                key={dept.id}
                to={`/department/${dept.id}`}
                className="bg-white rounded-xl border border-slate-200 p-5 hover:border-blue-500 hover:shadow-sm transition flex flex-col justify-between gap-4 group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 text-[#0B1F3A] group-hover:bg-blue-50 group-hover:text-blue-700 flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Dept #{dept.number} · {dept.jurisdictionType}
                    </span>
                  </div>
                  <h2 className="font-bold text-base text-[#0B1F3A] group-hover:text-blue-700 leading-snug">{dept.name}</h2>
                  <p className="text-xs text-slate-600 mt-1">{dept.description}</p>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {dept.categories.map((cat) => (
                      <span key={cat} className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700">{cat}</span>
                    ))}
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div className="flex gap-3">
                    <span><strong className="text-[#0B1F3A]">{items.length}</strong> total</span>
                    <span><strong className="text-amber-700">{pending}</strong> active</span>
                    <span><strong className="text-emerald-700">{resolved}</strong> resolved</span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                    Open <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
