import React from 'react';
import { CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Toast() {
  const { toast } = useApp();
  if (!toast) return null;

  const styles = {
    success: 'bg-[#0B1F3A] text-white border-emerald-500/40',
    warning: 'bg-amber-900 text-amber-50 border-amber-400/50',
    info: 'bg-slate-900 text-slate-50 border-blue-400/40',
    error: 'bg-red-900 text-red-50 border-red-400/50',
  };

  const Icon = toast.type === 'warning' || toast.type === 'error' ? AlertTriangle : toast.type === 'info' ? Info : CheckCircle2;

  return (
    <div className="fixed bottom-5 right-5 z-[100] max-w-sm">
      <div className={`flex items-center gap-3 px-4 py-3 rounded-lg border shadow-xl text-sm font-medium ${styles[toast.type] || styles.success}`}>
        <Icon className="w-4 h-4 shrink-0 text-emerald-400" />
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
