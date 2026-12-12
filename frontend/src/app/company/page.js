'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { BriefcaseBusiness, CheckCircle2, ClipboardList, Users } from 'lucide-react';
import { CountingNumber } from '@animate-ui/react/primitives/texts/counting-number';
import { ActionButton } from '@/components/ui/action-button';
import { DashboardSkeleton } from '@/components/ui/loading-skeleton';
import { snackbar } from '@/components/ui/feedback-provider';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import RequireRole from '@/components/RequireRole';
import ApplicationList from '@/components/ApplicationList';
import SignaturePad from '@/components/SignaturePad';

function CompanyDashboardContent() {
  const { user, refreshUser } = useAuth();
  const [company, setCompany] = useState(null);
  const [postings, setPostings] = useState([]);
  const [applications, setApplications] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [terms, setTerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [newPost, setNewPost] = useState({
    department_id: '',
    academic_term_id: '',
    title: '',
    description: '',
    requirements: '',
    work_location: '',
    allowance_info: '',
    slots: 2,
    application_deadline: '2026-10-30',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [comp, myPosts, apps, depts, termRows] = await Promise.all([
        apiFetch('/api/companies/me'),
        apiFetch('/api/postings/mine'),
        apiFetch('/api/applications'),
        apiFetch('/api/departments'),
        apiFetch('/api/academic-terms'),
      ]);
      setCompany(comp);
      setPostings(myPosts || []);
      setApplications(apps || []);
      setDepartments(depts || []);
      setTerms(termRows || []);
      setNewPost((p) => ({
        ...p,
        department_id: p.department_id || (depts?.[0]?.id ? String(depts[0].id) : ''),
        academic_term_id: p.academic_term_id || (termRows?.[0]?.id ? String(termRows[0].id) : ''),
        work_location: p.work_location || comp.address || '',
      }));
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openPostingsCount = useMemo(() => postings.filter((p) => p.status === 'OPEN').length, [postings]);
  const totalSlots = useMemo(() => postings.reduce((acc, p) => acc + Number(p.slots || 0), 0), [postings]);
  const totalFilled = useMemo(() => postings.reduce((acc, p) => acc + Number(p.filled_slots || 0), 0), [postings]);

  async function handleCreatePosting(e) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      await apiFetch('/api/postings', {
        method: 'POST',
        body: {
          ...newPost,
          department_id: Number(newPost.department_id),
          academic_term_id: Number(newPost.academic_term_id),
          slots: Number(newPost.slots),
        },
      });
      setMsg('ลงประกาศรับสมัครฝึกงานเรียบร้อยแล้ว');
      snackbar.success('เผยแพร่ประกาศรับสมัครฝึกงานเรียบร้อยแล้ว');
      setNewPost((p) => ({ ...p, title: '', description: '', requirements: '', allowance_info: '' }));
      await loadAll();
    } catch (e2) {
      setErr(e2.message);
      snackbar.error(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function togglePostingStatus(p) {
    setBusy(true);
    setMsg('');
    setErr('');
    const nextStatus = p.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    try {
      await apiFetch(`/api/postings/${p.id}`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      setMsg(`อัปเดตสถานะประกาศเป็น ${nextStatus} แล้ว`);
      snackbar.info(nextStatus === 'OPEN' ? 'เปิดรับสมัครประกาศอีกครั้งแล้ว' : 'ปิดรับสมัครประกาศแล้ว');
      await loadAll();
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
      <section className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-semibold text-[#006B5E]">
              {company?.company_name || 'แดชบอร์ดสถานประกอบการ'}
            </h1>
            <p className="text-sm text-[#334155]">
              {company?.address} ({company?.province})
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold ${
              company?.is_verified ? 'bg-[#CCFBF1] text-[#003D35]' : 'bg-[#FFEDD5] text-[#7C2D12]'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {company?.is_verified ? 'ยืนยันสถานประกอบการแล้ว' : 'รอเจ้าหน้าที่ทวิภาคียืนยัน'}
          </span>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#006B5E]">
              <BriefcaseBusiness className="h-5 w-5" />
            </span>
            <span className="text-xs text-[#64748B]">ตำแหน่ง</span>
          </div>
          <p className="font-display mt-3 text-3xl font-bold text-[#0F172A]">
            <CountingNumber number={openPostingsCount} />
          </p>
          <p className="text-xs text-[#334155]">ประกาศที่เปิดรับอยู่ในระบบ</p>
        </div>

        <div className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFEDD5] text-[#C2410C]">
              <ClipboardList className="h-5 w-5" />
            </span>
            <span className="text-xs text-[#64748B]">คน</span>
          </div>
          <p className="font-display mt-3 text-3xl font-bold text-[#0F172A]">
            <CountingNumber number={applications.length} />
          </p>
          <p className="text-xs text-[#334155]">ผู้สมัครที่ผ่านด่าน 1 เข้ามา</p>
        </div>

        <div className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-[#15803D]">
              <Users className="h-5 w-5" />
            </span>
            <span className="text-xs text-[#64748B]">อัตรา</span>
          </div>
          <p className="font-display mt-3 text-3xl font-bold text-[#0F172A]">
            <CountingNumber number={totalFilled} /> / <CountingNumber number={totalSlots} />
          </p>
          <p className="text-xs text-[#334155]">โควต้าที่รับแล้ว / ทั้งหมด</p>
        </div>
      </section>

      {msg ? (
        <div className="rounded-xl border border-[#15803D]/30 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>
      ) : null}
      {err ? (
        <div className="rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">{err}</div>
      ) : null}

      <section className="space-y-4 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold text-[#006B5E]">
          ผู้สมัครฝึกงาน (ที่ผ่านครูที่ปรึกษาและผู้ปกครองแล้ว)
        </h2>
        <ApplicationList applications={applications} emptyText="ยังไม่มีผู้สมัครที่ผ่านด่านที่ 1 เข้ามา" />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
          <h2 className="font-display text-lg font-semibold text-[#006B5E]">ลงประกาศรับสมัครฝึกงาน</h2>
          {!company?.is_verified ? (
            <p className="rounded-xl bg-[#FFEDD5] p-3.5 text-sm text-[#7C2D12]">
              สถานประกอบการต้องผ่านการยืนยันจากเจ้าหน้าที่ทวิภาคีหรือผู้ดูแลระบบก่อนจึงจะลงประกาศได้
            </p>
          ) : (
            <form onSubmit={handleCreatePosting} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#334155]">สาขาวิชาที่รับ</label>
                  <select
                    value={newPost.department_id}
                    onChange={(e) => setNewPost((p) => ({ ...p, department_id: e.target.value }))}
                    className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name_th}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#334155]">ภาคเรียน</label>
                  <select
                    value={newPost.academic_term_id}
                    onChange={(e) => setNewPost((p) => ({ ...p, academic_term_id: e.target.value }))}
                    className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
                  >
                    {terms.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.semester}/{t.academic_year}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">ชื่อตำแหน่งฝึกงาน</label>
                <input
                  type="text"
                  required
                  value={newPost.title}
                  onChange={(e) => setNewPost((p) => ({ ...p, title: e.target.value }))}
                  placeholder="เช่น ช่างเทคนิคฝึกหัด / IT Support"
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">รายละเอียดงาน</label>
                <textarea
                  rows={2}
                  required
                  value={newPost.description}
                  onChange={(e) => setNewPost((p) => ({ ...p, description: e.target.value }))}
                  className="w-full rounded-xl border border-[#CBD5E1] p-3 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#334155]">จำนวนรับ (คน)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newPost.slots}
                    onChange={(e) => setNewPost((p) => ({ ...p, slots: e.target.value }))}
                    className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#334155]">เบี้ยเลี้ยง/สวัสดิการ</label>
                  <input
                    type="text"
                    value={newPost.allowance_info}
                    onChange={(e) => setNewPost((p) => ({ ...p, allowance_info: e.target.value }))}
                    placeholder="เช่น วันละ 350 บาท"
                    className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#334155]">วันปิดรับ</label>
                  <input
                    type="date"
                    required
                    value={newPost.application_deadline}
                    onChange={(e) => setNewPost((p) => ({ ...p, application_deadline: e.target.value }))}
                    className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">สถานที่ปฏิบัติงาน</label>
                <input
                  type="text"
                  required
                  value={newPost.work_location}
                  onChange={(e) => setNewPost((p) => ({ ...p, work_location: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                />
              </div>

              <ActionButton type="submit" variant="primary" size="md" loading={busy}>
                เผยแพร่ประกาศ
              </ActionButton>
            </form>
          )}
        </section>

        <div className="space-y-6">
          <section className="space-y-3 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
            <h2 className="font-display text-lg font-semibold text-[#006B5E]">
              ประกาศของบริษัท ({postings.length})
            </h2>
            {postings.length === 0 ? (
              <p className="text-sm text-[#64748B]">ยังไม่มีประกาศรับสมัคร</p>
            ) : (
              <div className="space-y-2.5">
                {postings.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#CBD5E1]/70 p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-[#0F172A]">{p.title}</p>
                      <p className="text-xs text-[#334155]">
                        {p.department_name} | รับแล้ว {p.filled_slots}/{p.slots} | สถานะ:{' '}
                        <span className="font-semibold text-[#006B5E]">{p.status}</span>
                      </p>
                    </div>
                    <ActionButton type="button" variant="outline" size="sm" onClick={() => togglePostingStatus(p)}>
                      {p.status === 'OPEN' ? 'ปิดรับ' : 'เปิดรับ'}
                    </ActionButton>
                  </div>
                ))}
              </div>
            )}
          </section>

          <SignaturePad
            label="ลายเซ็นผู้แทนสถานประกอบการ"
            initialUrl={user?.signature_url}
            onSaved={() => {
              setMsg('บันทึกลายเซ็นสถานประกอบการแล้ว');
              snackbar.success('บันทึกลายเซ็นสถานประกอบการเรียบร้อยแล้ว');
              refreshUser();
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default function CompanyDashboardPage() {
  return (
    <RequireRole roles={['company']}>
      <CompanyDashboardContent />
    </RequireRole>
  );
}
