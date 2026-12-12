'use client';

import { useCallback, useEffect, useState } from 'react';
import { CountingNumber } from '@animate-ui/react/primitives/texts/counting-number';
import { ActionButton } from '@/components/ui/action-button';
import { Skeleton } from '@/components/ui/loading-skeleton';
import { snackbar, swal } from '@/components/ui/feedback-provider';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { APPLICATION_STATUS_META } from '@/lib/constants';
import RequireRole from '@/components/RequireRole';
import ApplicationList from '@/components/ApplicationList';
import SignaturePad from '@/components/SignaturePad';

function DveDashboardContent() {
  const { user, refreshUser } = useAuth();
  const [unverifiedCompanies, setUnverifiedCompanies] = useState([]);
  const [applications, setApplications] = useState([]);
  const [summary, setSummary] = useState(null);
  const [onlyPendingDve, setOnlyPendingDve] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [comps, apps, rep] = await Promise.all([
        apiFetch('/api/companies?verified=0'),
        apiFetch(`/api/applications${onlyPendingDve ? '?status=PENDING_DVE' : ''}`),
        apiFetch('/api/reports/summary'),
      ]);
      setUnverifiedCompanies(comps || []);
      setApplications(apps || []);
      setSummary(rep);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, [onlyPendingDve]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleVerifyCompany(id) {
    const ok = await swal.confirm({
      icon: 'question',
      title: 'ยืนยันสถานประกอบการนี้?',
      text: 'หลังยืนยันแล้ว สถานประกอบการจะสามารถลงประกาศรับสมัครนักศึกษาฝึกงานได้ทันที',
      confirmText: 'ยืนยันสถานประกอบการ',
      cancelText: 'ยกเลิก',
      confirmVariant: 'primary',
    });
    if (!ok) return;
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      await apiFetch(`/api/companies/${id}/verify`, {
        method: 'PATCH',
        body: { is_verified: true },
      });
      setMsg('ยืนยันสถานประกอบการเรียบร้อยแล้ว');
      snackbar.success('ยืนยันสถานประกอบการเรียบร้อยแล้ว');
      await loadAll();
    } catch (e) {
      setErr(e.message);
      snackbar.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex rounded-full bg-[#CCFBF1] px-3 py-0.5 text-xs font-semibold text-[#003D35]">
              งานอาชีวศึกษาระบบทวิภาคี • ด่าน 3 ออกเอกสารออนไลน์
            </span>
            <h1 className="font-display mt-2 text-xl font-semibold text-[#006B5E]">
              แดชบอร์ดเจ้าหน้าที่งานทวิภาคี
            </h1>
            <p className="mt-1 text-sm text-[#334155]">
              ยืนยันสถานประกอบการ อนุมัติคำขอที่สถานประกอบการตอบรับแล้ว และออกเอกสารออนไลน์ 3 ฉบับ (PDF)
            </p>
          </div>
        </div>
      </section>

      {msg ? (
        <div className="rounded-xl border border-[#15803D]/30 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>
      ) : null}
      {err ? (
        <div className="rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">{err}</div>
      ) : null}

      {summary?.by_status?.length ? (
        <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {summary.by_status.map((s) => (
            <div key={s.status} className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-4 shadow-sm">
              <p className="text-xs text-[#64748B]">{APPLICATION_STATUS_META[s.status]?.label || s.status}</p>
              <p className="font-display mt-1 text-2xl font-bold text-[#006B5E]">
                <CountingNumber number={Number(s.total || 0)} />
              </p>
            </div>
          ))}
        </section>
      ) : null}

      <section className="space-y-3 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold text-[#006B5E]">
          สถานประกอบการรอยืนยัน (<CountingNumber number={unverifiedCompanies.length} />)
        </h2>
        {unverifiedCompanies.length === 0 ? (
          <p className="text-sm text-[#64748B]">ไม่มีสถานประกอบการที่รอการยืนยัน</p>
        ) : (
          <div className="space-y-2.5">
            {unverifiedCompanies.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBD5E1]/80 p-4 text-sm"
              >
                <div>
                  <p className="font-semibold text-[#0F172A]">{c.company_name}</p>
                  <p className="text-xs text-[#334155]">
                    {c.province} | ผู้ติดต่อ: {c.contact_person} (<span className="font-mono">{c.contact_phone}</span>)
                  </p>
                </div>
                <ActionButton
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={busy}
                  onClick={() => handleVerifyCompany(c.id)}
                >
                  ยืนยันสถานประกอบการ
                </ActionButton>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[#006B5E]">รายการคำขอฝึกงาน</h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setOnlyPendingDve(true)}
              className={`h-9 rounded-full px-4 text-xs font-semibold transition-colors ${
                onlyPendingDve
                  ? 'bg-[#006B5E] text-white'
                  : 'border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EDF5F3]'
              }`}
            >
              เฉพาะรอทวิภาคีอนุมัติ
            </button>
            <button
              type="button"
              onClick={() => setOnlyPendingDve(false)}
              className={`h-9 rounded-full px-4 text-xs font-semibold transition-colors ${
                !onlyPendingDve
                  ? 'bg-[#006B5E] text-white'
                  : 'border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EDF5F3]'
              }`}
            >
              ดูทั้งหมด / แก้ไขผล
            </button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
          </div>
        ) : (
          <ApplicationList applications={applications} emptyText="ไม่มีคำขอในสถานะที่เลือก" />
        )}
      </section>

      <SignaturePad
        label="ลายเซ็นเจ้าหน้าที่งานทวิภาคี"
        initialUrl={user?.signature_url}
        onSaved={() => {
          setMsg('บันทึกลายเซ็นเจ้าหน้าที่ทวิภาคีแล้ว');
          snackbar.success('บันทึกลายเซ็นเจ้าหน้าที่ทวิภาคีเรียบร้อยแล้ว');
          refreshUser();
        }}
      />
    </div>
  );
}

export default function DveDashboardPage() {
  return (
    <RequireRole roles={['dve_staff']}>
      <DveDashboardContent />
    </RequireRole>
  );
}
