import { APPLICATION_STATUS_META } from '@/lib/constants';

export default function StatusBadge({ status }) {
  const meta = APPLICATION_STATUS_META[status] || {
    label: status || '-',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
  };

  return (
    <span className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}>
      {meta.label}
    </span>
  );
}
