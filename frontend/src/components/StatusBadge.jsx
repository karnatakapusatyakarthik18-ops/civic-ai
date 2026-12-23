import React from 'react';
import { useApp } from '../context/AppContext';
import { ESCALATION_LABELS, getPriorityLabel, getStatusLabel } from '../data/i18n';

const STATUS_STYLES = {
  Submitted: 'bg-slate-100 text-slate-700 border-slate-200',
  Assigned: 'bg-blue-50 text-blue-700 border-blue-200',
  Accepted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'In Progress': 'bg-amber-50 text-amber-800 border-amber-200',
  'Pending Admin Verification': 'bg-purple-50 text-purple-800 border-purple-200',
  'Pending Verification': 'bg-cyan-50 text-cyan-800 border-cyan-200',
  Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Closed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Reopened: 'bg-orange-50 text-orange-800 border-orange-200',
  Escalated: 'bg-red-50 text-red-700 border-red-200',
};

const PRIORITY_STYLES = {
  Low: 'bg-slate-100 text-slate-600 border-slate-200',
  Medium: 'bg-blue-50 text-blue-700 border-blue-200',
  High: 'bg-amber-50 text-amber-800 border-amber-300',
  Critical: 'bg-red-600 text-white border-red-700',
};

export function StatusBadge({ status }) {
  const { language } = useApp();
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${STATUS_STYLES[status] || STATUS_STYLES.Submitted}`}>
      {getStatusLabel(language, status)}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const { language } = useApp();
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border whitespace-nowrap ${PRIORITY_STYLES[priority] || PRIORITY_STYLES.Medium}`}>
      {getPriorityLabel(language, priority)}
    </span>
  );
}

export function SlaPill({ deadline, status }) {
  const { language } = useApp();
  const labels = ESCALATION_LABELS[language] || ESCALATION_LABELS.en;
  if (['Resolved', 'Closed'].includes(status)) {
    return <span className="text-xs font-medium text-emerald-700">{labels.met}</span>;
  }
  const diffHrs = Math.round((new Date(deadline).getTime() - Date.now()) / 3600000);
  if (diffHrs < 0) {
    return <span className="text-xs font-semibold text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-200 whitespace-nowrap">{labels.overdue} {Math.abs(diffHrs)}h</span>;
  }
  if (diffHrs <= 6) {
    return <span className="text-xs font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 whitespace-nowrap">{diffHrs}h {labels.left}</span>;
  }
  return <span className="text-xs font-medium text-slate-600 whitespace-nowrap">{diffHrs}h {labels.left}</span>;
}

export function EscalationBadge({ level = 0 }) {
  const { language } = useApp();
  const labels = ESCALATION_LABELS[language] || ESCALATION_LABELS.en;
  if (!level || level <= 0) return null;
  if (level >= 2) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-red-700 text-white border border-red-800 whitespace-nowrap">
        {labels.l2}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-orange-100 text-orange-800 border border-orange-300 whitespace-nowrap">
      {labels.l1}
    </span>
  );
}
