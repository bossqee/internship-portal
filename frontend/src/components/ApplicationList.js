'use client';

import { CheckCircle2, Clock, RotateCcw, XCircle } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { ACTOR_DECISION_META } from '@/lib/constants';
import StatusBadge from './StatusBadge';
import { ActionLink } from '@/components/ui/action-button';

function getMyDecisionStatus(app, role) {
  if (role === 'advisor') return app.advisor_status;
  if (role === 'parent') return app.parent_status;
  if (role === 'company') return app.company_status;
  if (role === 'dve_staff') return app.dve_status;
  return null;
}

function getBorderAccent(app, myStatus) {
  if (app.status === 'APPROVED_COMPLETED' || myStatus === 'APPROVED') return 'border-l-[#15803D]';
  if (app.status === 'REJECTED' || myStatus === 'REJECTED') return 'border-l-[#DC2626]';
  if (app.status === 'REVISION_REQUESTED' || myStatus === 'REVISION_REQUESTED') return 'border-l-[#C2410C]';
  return 'border-l-[#006B5E]';
}

function MyDecisionPill({ myStatus, app }) {
  if (!myStatus) return null;
  const meta = ACTOR_DECISION_META[myStatus];
  if (!meta) return null;

  if (myStatus === 'APPROVED') {
    return (
      <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${meta.pillClass}`}>
        <CheckCircle2 className="h-3.5 w-3.5" />
        คุณอนุมัติแล้ว
      </span>
    );
  }
  if (myStatus === 'REJECTED') {
    return (
      <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${meta.pillClass}`}>
        <XCircle className="h-3.5 w-3.5" />
        คุณไม่อนุมัติ
      </span>
    );
  }
  if (myStatus === 'REVISION_REQUESTED') {
    return (
      <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${meta.pillClass}`}>
        <RotateCcw className="h-3.5 w-3.5" />
        คุณส่งกลับแก้ไข
      </span>
    );
  }

  if (myStatus === 'PENDING' && !app.is_locked && !['REJECTED', 'CANCELLED'].includes(app.status)) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#006B5E]/30 bg-[#CCFBF1] px-2.5 py-0.5 text-xs font-bold text-[#003D35]">
        <Clock className="h-3.5 w-3.5" />
        รอคุณพิจารณา
      </span>
    );
  }
  return null;
}

export default function ApplicationList({ applications = [], emptyText = 'ยังไม่มีรายการคำขอฝึกงาน' }) {
  const { user } = useAuth();
  const role = user?.role;

  if (!applications.length) {
    return (
      <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#EDF5F3]/70 p-6 text-center text-sm text-[#64748B]">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {applications.map((app) => {
        const myStatus = getMyDecisionStatus(app, role);
        const alreadyDecided = myStatus && myStatus !== 'PENDING';
        const isActionablePending =
          myStatus === 'PENDING' && !app.is_locked && !['REJECTED', 'CANCELLED', 'APPROVED_COMPLETED'].includes(app.status);

        const buttonLabel =
          alreadyDecided && !app.is_locked
            ? 'ดูผล / แก้ไขการอนุมัติ'
            : isActionablePending
            ? 'ตรวจสอบ / อนุมัติคำขอ'
            : 'ดูรายละเอียดคำขอ';

        return (
          <div
            key={app.id}
            className={`flex flex-col justify-between gap-3 rounded-2xl border border-[#CBD5E1]/80 border-l-4 ${getBorderAccent(
              app,
              myStatus
            )} bg-white p-4 shadow-sm transition-colors hover:border-[#006B5E]/45 sm:flex-row sm:items-center`}
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-[#006B5E]">คำขอ #{app.id}</span>
                <StatusBadge status={app.status} />
                <MyDecisionPill myStatus={myStatus} app={app} />
              </div>
              <p className="font-display text-base font-semibold text-[#0F172A]">
                {app.company_name} — {app.posting_title}
              </p>
              <p className="text-xs text-[#334155]">
                นักเรียน: {app.student_name} (<span className="font-mono">{app.student_code}</span>) |{' '}
                {app.department_name} {app.grade_level} {app.room_name}
              </p>
              <p className="text-xs text-[#64748B]">
                ช่วงฝึกงาน: <span className="font-mono">{app.internship_start_date}</span> ถึง{' '}
                <span className="font-mono">{app.internship_end_date}</span>
              </p>
            </div>

            <ActionLink
              href={`/applications/${app.id}`}
              variant={alreadyDecided && !app.is_locked ? 'outline' : 'primary'}
              size="md"
              className="shrink-0"
            >
              {buttonLabel}
            </ActionLink>
          </div>
        );
      })}
    </div>
  );
}
