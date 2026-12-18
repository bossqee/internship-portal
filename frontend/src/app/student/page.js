'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, FileText, Trash2, Upload } from 'lucide-react';
import { CountingNumber } from '@animate-ui/react/primitives/texts/counting-number';
import { SlidingNumber } from '@animate-ui/react/primitives/texts/sliding-number';
import { CopyButton, CopyButtonIcon } from '@animate-ui/react/primitives/buttons/copy';
import { ActionButton, ActionLink } from '@/components/ui/action-button';
import { DashboardSkeleton } from '@/components/ui/loading-skeleton';
import { snackbar, swal } from '@/components/ui/feedback-provider';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import RequireRole from '@/components/RequireRole';
import SignaturePad from '@/components/SignaturePad';
import ApplicationList from '@/components/ApplicationList';
import DepartmentCombobox from '@/components/DepartmentCombobox';

const GRADE_LEVELS = ['ปวช.1', 'ปวช.2', 'ปวช.3', 'ปวส.1', 'ปวส.2'];

function StudentDashboardContent() {
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    age: '',
    grade_level: 'ปวช.3',
    department_id: '',
    gpa: '',
    address: '',
    phone: '',
    email: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
  });

  const [invite, setInvite] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [me, apps, depts] = await Promise.all([
        apiFetch('/api/students/me'),
        apiFetch('/api/applications'),
        apiFetch('/api/departments'),
      ]);
      setProfile(me);
      setApplications(apps || []);
      setDepartments(depts || []);
      setForm({
        full_name: me.full_name || '',
        age: me.age ?? '',
        grade_level: me.grade_level || 'ปวช.3',
        department_id: me.department_id ? String(me.department_id) : '',
        gpa: me.gpa ?? '',
        address: me.address || '',
        phone: me.phone || '',
        email: me.email || '',
        emergency_contact_name: me.emergency_contact_name || '',
        emergency_contact_phone: me.emergency_contact_phone || '',
      });
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeAppsCount = useMemo(
    () => applications.filter((a) => !['REJECTED', 'CANCELLED'].includes(a.status)).length,
    [applications]
  );
  const remainingQuota = Math.max(0, 1 - activeAppsCount);

  async function saveProfile(e) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      await apiFetch('/api/students/me', {
        method: 'PATCH',
        body: {
          ...form,
          department_id: form.department_id ? Number(form.department_id) : undefined,
          age: form.age === '' ? null : Number(form.age),
          gpa: form.gpa === '' ? null : Number(form.gpa),
        },
      });
      setMsg('บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว');
      snackbar.success('บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว');
      await Promise.all([loadAll(), refreshUser()]);
    } catch (e2) {
      setErr(e2.message);
      snackbar.error(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleResumeUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      await apiFetch('/api/uploads/resume', { method: 'POST', body: fd });
      setMsg('อัปโหลดไฟล์เรซูเม่ PDF เรียบร้อยแล้ว');
      snackbar.success('อัปโหลดไฟล์เรซูเม่ PDF เรียบร้อยแล้ว');
      await loadAll();
    } catch (e2) {
      setErr(e2.message);
      snackbar.error(e2.message);
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  async function handleDeleteResume() {
    if (!profile?.resume_url) return;
    const confirmed = await swal.confirm({
      icon: 'warning',
      title: 'ลบไฟล์เรซูเม่ PDF?',
      text: 'คุณต้องการลบไฟล์เรซูเม่ที่อัปโหลดไว้ใช่หรือไม่? (คำขอฝึกงานที่ยื่นไปแล้วจะยังเก็บไฟล์เดิมไว้)',
      confirmText: 'ลบเรซูเม่',
      cancelText: 'ยกเลิก',
      confirmVariant: 'danger',
    });
    if (!confirmed) return;
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      await apiFetch('/api/uploads/resume', { method: 'DELETE' });
      setMsg('ลบไฟล์เรซูเม่ PDF เรียบร้อยแล้ว');
      snackbar.success('ลบไฟล์เรซูเม่ PDF เรียบร้อยแล้ว');
      await loadAll();
    } catch (e2) {
      setErr(e2.message);
      snackbar.error(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateInvite() {
    setBusy(true);
    setErr('');
    try {
      const res = await apiFetch('/api/invites/parent', { method: 'POST' });
      setInvite(res);
      snackbar.success(`สร้างรหัสเชิญ ${res.code} สำเร็จ (ใช้ได้ 24 ชม.)`);
    } catch (e2) {
      setErr(e2.message);
      snackbar.error(e2.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <DashboardSkeleton kpiCount={3} />;
  }

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-[#004D43]/20 bg-gradient-to-r from-[#006B5E] to-[#0F766E] p-6 text-white shadow-sm">
        <div className="bg-blueprint-grid pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold text-[#CCFBF1]">
              พอร์ทัลนักเรียน • ติดตามสถานะคำขอและโปรไฟล์ฝึกงาน
            </span>
            <h1 className="font-display mt-2 text-xl font-semibold sm:text-2xl">
              {profile?.full_name || 'แดชบอร์ดนักเรียน/นักศึกษา'}
            </h1>
            {profile ? (
              <p className="mt-1 text-sm text-[#CCFBF1]/95">
                รหัสนักศึกษา <span className="font-mono font-semibold">{profile.student_code}</span> •{' '}
                {profile.department_name} {profile.grade_level} {profile.room_name}
                {profile.advisor_name ? ` • ครูที่ปรึกษา: ${profile.advisor_name}` : ''}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2 text-center backdrop-blur">
              <p className="text-[11px] text-[#CCFBF1]">สิทธิ์ยื่นพร้อมกันคงเหลือ</p>
              <p className="font-display text-lg font-bold">
                <SlidingNumber number={remainingQuota} /> / 1 แห่ง
              </p>
            </div>
            <ActionLink href="/postings" variant="tertiary" size="lg">
              ยื่นคำขอฝึกงานใหม่
            </ActionLink>
          </div>
        </div>
      </section>

      {msg ? (
        <div className="rounded-xl border border-[#15803D]/30 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>
      ) : null}
      {err ? (
        <div className="rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">{err}</div>
      ) : null}

      <section className="space-y-4 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[#006B5E]">
            คำขอฝึกงานที่ยื่นไว้ (<CountingNumber number={applications.length} /> รายการ)
          </h2>
          <span className="rounded-full bg-[#EDF5F3] px-3 py-0.5 font-mono text-xs font-semibold text-[#003D35]">
            BR-01: ยื่นได้ไม่จำกัด (ทีละ 1 บริษัท)
          </span>
        </div>
        <ApplicationList
          applications={applications}
          emptyText="ยังไม่มีคำขอฝึกงาน — ไปที่หน้าค้นหาที่ฝึกงานเพื่อเริ่มสมัคร"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
          <h2 className="font-display text-lg font-semibold text-[#006B5E]">ข้อมูลส่วนตัวและเรซูเม่ (PDF)</h2>

          <div className="rounded-xl border border-[#CBD5E1]/70 bg-[#EDF5F3] p-4 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-[#0F172A]">
              <FileText className="h-4 w-4 text-[#006B5E]" />
              ไฟล์เรซูเม่ (PDF)
            </p>
            {profile?.resume_url ? (
              <p className="mt-1 text-[#334155]">
                ไฟล์ปัจจุบัน:{' '}
                <a
                  href={profile.resume_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#006B5E] underline hover:text-[#008575]"
                >
                  {profile.resume_filename || 'ดูเรซูเม่ PDF'}
                </a>
              </p>
            ) : (
              <p className="mt-1 font-medium text-[#C2410C]">ยังไม่ได้อัปโหลดเรซูเม่ (จำเป็นก่อนส่งคำขอฝึกงาน)</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#006B5E] px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#008575]">
                <Upload className="h-4 w-4" />
                {profile?.resume_url ? 'อัปโหลดเรซูเม่ใหม่' : 'อัปโหลดเรซูเม่ PDF (ไม่เกิน 5 MB)'}
                <input type="file" accept="application/pdf" onChange={handleResumeUpload} className="sr-only" />
              </label>
              {profile?.resume_url ? (
                <ActionButton type="button" variant="danger" size="md" loading={busy} onClick={handleDeleteResume}>
                  <Trash2 className="h-4 w-4" />
                  ลบเรซูเม่
                </ActionButton>
              ) : null}
            </div>
          </div>

          <form onSubmit={saveProfile} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#334155]">ชื่อ-นามสกุล</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">อายุ (ปี)</label>
                <input
                  type="number"
                  min="14"
                  max="60"
                  value={form.age}
                  onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))}
                  placeholder="เช่น 18"
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">ชั้นปี</label>
                <select
                  value={form.grade_level}
                  onChange={(e) => setForm((f) => ({ ...f, grade_level: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
                >
                  {GRADE_LEVELS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">เกรดเฉลี่ย (GPA)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="4"
                  value={form.gpa}
                  onChange={(e) => setForm((f) => ({ ...f, gpa: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#334155]">
                แผนก / สาขาวิชา (กดพิมพ์ค้นหาได้)
              </label>
              <DepartmentCombobox
                departments={departments}
                value={form.department_id}
                onChange={(val) => setForm((f) => ({ ...f, department_id: val }))}
                placeholder="พิมพ์ชื่อหรือรหัสสาขาวิชา..."
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">เบอร์โทรนักเรียน</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">อีเมล</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">ชื่อผู้ติดต่อฉุกเฉิน</label>
                <input
                  type="text"
                  value={form.emergency_contact_name}
                  onChange={(e) => setForm((f) => ({ ...f, emergency_contact_name: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">เบอร์ผู้ติดต่อฉุกเฉิน</label>
                <input
                  type="text"
                  value={form.emergency_contact_phone}
                  onChange={(e) => setForm((f) => ({ ...f, emergency_contact_phone: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#334155]">ที่อยู่ปัจจุบัน / ผู้ปกครอง</label>
              <textarea
                rows={2}
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                className="w-full rounded-xl border border-[#CBD5E1] p-3 text-sm"
              />
            </div>

            <ActionButton type="submit" variant="primary" size="md" loading={busy}>
              บันทึกข้อมูลส่วนตัว
            </ActionButton>
          </form>
        </section>

        <div className="space-y-6">
          <SignaturePad
            label="ลายเซ็นนักเรียน (สำหรับแนบคำขอ)"
            initialUrl={user?.signature_url}
            onSaved={() => {
              setMsg('บันทึกลายเซ็นนักเรียนแล้ว');
              snackbar.success('บันทึกลายเซ็นนักเรียนเรียบร้อยแล้ว');
              refreshUser();
            }}
          />

          <section className="space-y-3 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
            <h2 className="font-display text-lg font-semibold text-[#006B5E]">เชื่อมบัญชีผู้ปกครอง (รหัสเชิญ 24 ชม.)</h2>
            <p className="text-xs text-[#334155]">
              สร้างรหัสเชิญ 8 หลักส่งให้ผู้ปกครองลงทะเบียน (จำกัดไม่เกิน 2 บัญชี และต้องรอครูที่ปรึกษากดยืนยัน)
            </p>
            <ActionButton type="button" variant="outline" size="md" loading={busy} onClick={handleGenerateInvite}>
              สร้างรหัสเชิญผู้ปกครอง
            </ActionButton>

            {invite ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#006B5E]/25 bg-[#EDF5F3] p-4">
                <div>
                  <p className="text-xs font-semibold text-[#003D35]">รหัสเชิญผู้ปกครอง (ใช้ได้ 24 ชม.)</p>
                  <p className="font-mono text-xl font-bold tracking-widest text-[#006B5E]">{invite.code}</p>
                  <p className="text-[11px] text-[#64748B]">หมดอายุ: {invite.expires_at}</p>
                </div>
                <CopyButton
                  content={invite.code}
                  delay={2000}
                  onCopiedChange={(copied) => {
                    if (copied) snackbar.success(`คัดลอกรหัสเชิญ ${invite.code} แล้ว`);
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#006B5E] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#008575]"
                  aria-label="คัดลอกรหัสเชิญ"
                >
                  <CopyButtonIcon
                    icon={<Copy className="h-3.5 w-3.5" />}
                    copiedIcon={<Check className="h-3.5 w-3.5" />}
                  />
                  <span>คัดลอกรหัส</span>
                </CopyButton>
              </div>
            ) : null}

            <div className="pt-2">
              <p className="text-xs font-semibold text-[#334155]">ผู้ปกครองที่เชื่อมอยู่:</p>
              {profile?.parents?.length ? (
                <ul className="mt-1 space-y-1 text-xs text-[#334155]">
                  {profile.parents.map((p) => (
                    <li key={p.id}>
                      {p.full_name} ({p.relationship_type} - <span className="font-mono">{p.phone}</span>) — สถานะ:{' '}
                      <span className="font-semibold text-[#006B5E]">{p.verification_status}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-xs text-[#64748B]">ยังไม่มีผู้ปกครองเชื่อมบัญชี</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function StudentDashboardPage() {
  return (
    <RequireRole roles={['student']}>
      <StudentDashboardContent />
    </RequireRole>
  );
}
