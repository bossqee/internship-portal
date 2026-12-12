import { AlertCircle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { ACTOR_DECISION_META } from '@/lib/constants';

function statusText(val) {
  return ACTOR_DECISION_META[val]?.label || val;
}

const STATE_ICON = {
  done: CheckCircle2,
  current: Clock,
  error: XCircle,
  revision: AlertCircle,
  wait: Clock,
};

export default function ApprovalStepper({ application }) {
  if (!application) return null;

  const {
    status,
    advisor_status: advisorStatus,
    parent_status: parentStatus,
    company_status: companyStatus,
    dve_status: dveStatus,
  } = application;

  const steps = [
    {
      title: '1. ส่งคำขอฝึกงาน',
      sub: 'นักเรียนยื่นคำขอแล้ว',
      state: status === 'DRAFT' ? 'current' : 'done',
    },
    {
      title: '2. ครูที่ปรึกษา + ผู้ปกครอง',
      sub: `ครู: ${statusText(advisorStatus)} | ผู้ปกครอง: ${statusText(parentStatus)}`,
      state:
        advisorStatus === 'APPROVED' && parentStatus === 'APPROVED'
          ? 'done'
          : advisorStatus === 'REJECTED' || parentStatus === 'REJECTED'
          ? 'error'
          : advisorStatus === 'REVISION_REQUESTED' || parentStatus === 'REVISION_REQUESTED'
          ? 'revision'
          : status === 'PENDING_ADVISOR_PARENT'
          ? 'current'
          : 'wait',
    },
    {
      title: '3. สถานประกอบการ',
      sub: `ผล: ${statusText(companyStatus)}`,
      state:
        companyStatus === 'APPROVED'
          ? 'done'
          : companyStatus === 'REJECTED'
          ? 'error'
          : status === 'PENDING_COMPANY'
          ? 'current'
          : 'wait',
    },
    {
      title: '4. ทวิภาคี & เอกสาร PDF',
      sub: `ผล: ${statusText(dveStatus)}`,
      state:
        status === 'APPROVED_COMPLETED'
          ? 'done'
          : dveStatus === 'REJECTED'
          ? 'error'
          : dveStatus === 'REVISION_REQUESTED'
          ? 'revision'
          : status === 'PENDING_DVE'
          ? 'current'
          : 'wait',
    },
  ];

  const colorMap = {
    done: 'border-[#15803D] bg-emerald-50 text-emerald-900',
    current: 'border-[#006B5E] bg-[#CCFBF1]/50 text-[#003D35]',
    revision: 'border-[#C2410C] bg-[#FFEDD5] text-[#7C2D12]',
    error: 'border-[#DC2626] bg-[#FEE2E2] text-[#991B1B]',
    wait: 'border-[#CBD5E1] bg-white text-[#64748B]',
  };

  return (
    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
      {steps.map((s) => {
        const Icon = STATE_ICON[s.state] || Clock;
        return (
          <div key={s.title} className={`rounded-xl border p-3.5 ${colorMap[s.state]}`}>
            <p className="font-display flex items-center gap-1.5 text-sm font-semibold">
              <Icon className="h-4 w-4 shrink-0" />
              <span>{s.title}</span>
            </p>
            <p className="mt-1 text-xs font-medium opacity-90">{s.sub}</p>
          </div>
        );
      })}
    </div>
  );
}
