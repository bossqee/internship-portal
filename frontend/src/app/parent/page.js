'use client';

import { useCallback, useEffect, useState } from 'react';
import { CountingNumber } from '@animate-ui/react/primitives/texts/counting-number';
import { Skeleton } from '@/components/ui/loading-skeleton';
import { snackbar } from '@/components/ui/feedback-provider';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import RequireRole from '@/components/RequireRole';
import ApplicationList from '@/components/ApplicationList';
import SignaturePad from '@/components/SignaturePad';

function ParentDashboardContent() {
  const { user, refreshUser } = useAuth();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadApps = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await apiFetch('/api/applications');
      setApplications(rows || []);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApps();
  }, [loadApps]);

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#CBD5E1]/80 bg-white p-6 shadow-sm">
        <div>
          <h1 className="font-display text-xl font-semibold text-[#006B5E]">หน้าหลักผู้ปกครอง</h1>
          <p className="mt-1 text-sm text-[#334155]">
            ตรวจสอบข้อมูล แก้ไขเบื้องต้น และลงนามอนุมัติคำขอฝึกงานของนักเรียนในความดูแล (ใช้งานได้ทันทีบนมือถือ)
          </p>
        </div>
        <div className="rounded-xl bg-[#CCFBF1] px-4 py-2 text-center">
          <p className="text-[11px] font-medium text-[#003D35]">คำขอในความดูแล</p>
          <p className="font-display text-lg font-bold text-[#006B5E]">
            <CountingNumber number={applications.length} /> คำขอ
          </p>
        </div>
      </section>

      {msg ? (
        <div className="rounded-xl border border-[#15803D]/30 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>
      ) : null}
      {err ? (
        <div className="rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">{err}</div>
      ) : null}

      <section className="space-y-4 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold text-[#006B5E]">คำขอฝึกงานของบุตรหลาน</h2>
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
          </div>
        ) : (
          <ApplicationList
            applications={applications}
            emptyText="ยังไม่มีคำขอฝึกงาน (หากเพิ่งสมัครด้วยรหัสเชิญ กรุณารอครูที่ปรึกษากดยืนยันบัญชีผู้ปกครอง)"
          />
        )}
      </section>

      <SignaturePad
        label="ลายเซ็นผู้ปกครอง (วาดเก็บไว้ล่วงหน้า)"
        initialUrl={user?.signature_url}
        onSaved={() => {
          setMsg('บันทึกลายเซ็นผู้ปกครองเรียบร้อยแล้ว');
          snackbar.success('บันทึกลายเซ็นผู้ปกครองเรียบร้อยแล้ว');
          refreshUser();
        }}
      />
    </div>
  );
}

export default function ParentDashboardPage() {
  return (
    <RequireRole roles={['parent']}>
      <ParentDashboardContent />
    </RequireRole>
  );
}
