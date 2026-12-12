'use client';

import { useCallback, useEffect, useState } from 'react';
import { Building2, CheckCircle2, Layers, School } from 'lucide-react';
import { CountingNumber } from '@animate-ui/react/primitives/texts/counting-number';
import { ActionButton, ActionLink } from '@/components/ui/action-button';
import { DashboardSkeleton } from '@/components/ui/loading-skeleton';
import { snackbar, swal } from '@/components/ui/feedback-provider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AdminAnalyticsCharts from '@/components/AdminAnalyticsCharts';
import { apiFetch } from '@/lib/api';
import RequireRole from '@/components/RequireRole';

function AdminDashboardContent() {
  const [departments, setDepartments] = useState([]);
  const [terms, setTerms] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [unverifiedCompanies, setUnverifiedCompanies] = useState([]);
  const [allCompanies, setAllCompanies] = useState([]);
  const [summary, setSummary] = useState(null);
  const [publicStats, setPublicStats] = useState(null);
  const [activeTab, setActiveTab] = useState('charts');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [newDept, setNewDept] = useState({ code: '', name_th: '', level_type: 'BOTH' });
  const [newRoom, setNewRoom] = useState({
    department_id: '',
    academic_term_id: '',
    grade_level: 'ปวช.3',
    room_name: 'ห้อง 2',
  });

  const loadAll = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const opts = force ? { noCache: true } : {};
      const [depts, termRows, rooms, unverified, companiesAll, rep, pub] = await Promise.all([
        apiFetch('/api/departments?includeInactive=true', opts),
        apiFetch('/api/academic-terms', opts),
        apiFetch('/api/classrooms', opts),
        apiFetch('/api/companies?verified=0', opts),
        apiFetch('/api/companies', opts).catch(() => []),
        apiFetch('/api/reports/summary', opts),
        apiFetch('/api/reports/public-stats', opts).catch(() => null),
      ]);
      setDepartments(depts || []);
      setTerms(termRows || []);
      setClassrooms(rooms || []);
      setUnverifiedCompanies(unverified || []);
      setAllCompanies(Array.isArray(companiesAll) && companiesAll.length ? companiesAll : unverified || []);
      setSummary(rep);
      setPublicStats(pub);
      setNewRoom((r) => ({
        ...r,
        department_id: r.department_id || (depts?.[0]?.id ? String(depts[0].id) : ''),
        academic_term_id: r.academic_term_id || (termRows?.[0]?.id ? String(termRows[0].id) : ''),
      }));
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  async function handleAddDepartment(e) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      await apiFetch('/api/departments', { method: 'POST', body: newDept });
      setNewDept({ code: '', name_th: '', level_type: 'BOTH' });
      setMsg('เพิ่มสาขาวิชาเรียบร้อยแล้ว');
      snackbar.success('เพิ่มสาขาวิชาใหม่เรียบร้อยแล้ว');
      await loadAll(true);
    } catch (e2) {
      setErr(e2.message);
      snackbar.error(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleDepartment(d) {
    if (d.is_active) {
      const ok = await swal.confirm({
        icon: 'warning',
        title: `ปิดใช้งานสาขา "${d.name_th}"?`,
        text: 'สาขานี้จะไม่แสดงในตัวเลือกสำหรับประกาศรับสมัครใหม่จนกว่าจะเปิดใช้งานอีกครั้ง',
        confirmText: 'ปิดใช้งาน',
        cancelText: 'ยกเลิก',
        confirmVariant: 'danger',
      });
      if (!ok) return;
    }
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      await apiFetch(`/api/departments/${d.id}`, {
        method: 'PATCH',
        body: { is_active: !d.is_active },
      });
      snackbar.info(d.is_active ? `ปิดใช้งานสาขา ${d.code} แล้ว` : `เปิดใช้งานสาขา ${d.code} แล้ว`);
      await loadAll(true);
    } catch (e2) {
      setErr(e2.message);
      snackbar.error(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddClassroom(e) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      await apiFetch('/api/classrooms', {
        method: 'POST',
        body: {
          ...newRoom,
          department_id: Number(newRoom.department_id),
          academic_term_id: Number(newRoom.academic_term_id),
        },
      });
      setMsg('เพิ่มห้องเรียนใหม่เรียบร้อยแล้ว');
      snackbar.success('เพิ่มห้องเรียนใหม่เรียบร้อยแล้ว');
      await loadAll(true);
    } catch (e2) {
      setErr(e2.message);
      snackbar.error(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyCompany(id) {
    const ok = await swal.confirm({
      icon: 'question',
      title: 'ยืนยันสถานประกอบการนี้?',
      text: 'หลังยืนยันแล้ว สถานประกอบการจะสามารถลงประกาศรับสมัครฝึกงานได้ทันที',
      confirmText: 'ยืนยัน',
      cancelText: 'ยกเลิก',
      confirmVariant: 'primary',
    });
    if (!ok) return;
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      await apiFetch(`/api/companies/${id}/verify`, { method: 'PATCH', body: { is_verified: true } });
      setMsg('ยืนยันสถานประกอบการเรียบร้อยแล้ว');
      snackbar.success('ยืนยันสถานประกอบการเรียบร้อยแล้ว');
      await loadAll(true);
    } catch (e2) {
      setErr(e2.message);
      snackbar.error(e2.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <DashboardSkeleton kpiCount={4} />;
  }

  const totalApproved =
    summary?.by_department?.reduce((acc, row) => acc + Number(row.approved_completed || 0), 0) ?? 0;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex rounded-full bg-[#CCFBF1] px-3 py-0.5 text-xs font-semibold text-[#003D35]">
              ศูนย์ข้อมูลผู้บริหารและผู้ดูแลระบบ • วิทยาลัยเทคนิคชลบุรี
            </span>
            <h1 className="font-display mt-2 text-xl font-semibold text-[#006B5E] sm:text-2xl">
              แดชบอร์ดผู้ดูแลระบบและรายงานสถิติ
            </h1>
            <p className="mt-1 text-sm text-[#334155]">
              ติดตามภาพรวมคำขอฝึกงาน วิเคราะห์อัตราเปิดรับ และจัดการข้อมูลสาขา ห้องเรียน และสถานประกอบการ
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ActionLink href="/postings" variant="outline" size="md">
              หน้าประกาศฝึกงาน
            </ActionLink>
            <ActionButton type="button" variant="tertiary" size="md" onClick={() => setActiveTab('manage')}>
              เพิ่มสาขา / ยืนยันบริษัท
            </ActionButton>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#006B5E]">
              <Building2 className="h-5 w-5" />
            </span>
            <span className="text-xs text-[#64748B]">แห่ง</span>
          </div>
          <p className="font-display mt-3 text-3xl font-bold text-[#0F172A]">
            <CountingNumber number={allCompanies.length} />
          </p>
          <p className="text-xs text-[#334155]">สถานประกอบการในระบบ (รอยืนยัน {unverifiedCompanies.length})</p>
        </div>

        <div className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-[#0284C7]">
              <Layers className="h-5 w-5" />
            </span>
            <span className="text-xs text-[#64748B]">สาขา</span>
          </div>
          <p className="font-display mt-3 text-3xl font-bold text-[#0F172A]">
            <CountingNumber number={departments.length} />
          </p>
          <p className="text-xs text-[#334155]">สาขาวิชาทั้งหมดในระบบ</p>
        </div>

        <div className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFEDD5] text-[#C2410C]">
              <School className="h-5 w-5" />
            </span>
            <span className="text-xs text-[#64748B]">ห้อง</span>
          </div>
          <p className="font-display mt-3 text-3xl font-bold text-[#0F172A]">
            <CountingNumber number={classrooms.length} />
          </p>
          <p className="text-xs text-[#334155]">ห้องเรียนที่เปิดใช้งาน (1 ครู : 1 ห้อง)</p>
        </div>

        <div className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-[#15803D]">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <span className="text-xs text-[#64748B]">คน</span>
          </div>
          <p className="font-display mt-3 text-3xl font-bold text-[#0F172A]">
            <CountingNumber number={totalApproved} />
          </p>
          <p className="text-xs text-[#334155]">อนุมัติครบถ้วน (ออกเอกสาร PDF แล้ว)</p>
        </div>
      </section>

      {msg ? (
        <div className="rounded-xl border border-[#15803D]/30 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>
      ) : null}
      {err ? (
        <div className="rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">{err}</div>
      ) : null}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
        <TabsList className="flex h-auto flex-wrap justify-start gap-1.5 rounded-2xl bg-[#EDF5F3] p-1.5">
          <TabsTrigger
            value="charts"
            className="rounded-xl px-4 py-2.5 text-xs font-semibold data-[state=active]:bg-[#006B5E] data-[state=active]:text-white"
          >
            กราฟวิเคราะห์และรายงานสถิติ
          </TabsTrigger>
          <TabsTrigger
            value="manage"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold data-[state=active]:bg-[#006B5E] data-[state=active]:text-white"
          >
            <span>จัดการสาขา ห้องเรียน และยืนยันบริษัท</span>
            {unverifiedCompanies.length > 0 ? (
              <span className="rounded-full bg-[#C2410C] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                {unverifiedCompanies.length}
              </span>
            ) : null}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="charts" className="space-y-6">
          <AdminAnalyticsCharts summary={summary} publicStats={publicStats} companies={allCompanies} />

          <section className="space-y-4 rounded-2xl border border-[#CBD5E1]/80 bg-white p-6 shadow-sm">
            <h2 className="font-display text-lg font-semibold text-[#006B5E]">ตารางสรุปยอดการฝึกงานแยกตามสาขาวิชา</h2>
            {!summary?.by_department?.length ? (
              <p className="text-sm text-[#64748B]">ยังไม่มีข้อมูลคำขอฝึกงานในระบบ</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs text-[#64748B]">
                    <tr>
                      <th className="py-2.5">รหัส</th>
                      <th className="py-2.5">สาขาวิชา</th>
                      <th className="py-2.5 text-right">คำขอทั้งหมด</th>
                      <th className="py-2.5 text-right">อนุมัติครบถ้วน (ออกเอกสารแล้ว)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.by_department.map((row) => (
                      <tr key={row.department_id} className="hover:bg-[#F4F8F7]">
                        <td className="py-2.5 font-mono text-xs font-semibold text-[#006B5E]">{row.code}</td>
                        <td className="py-2.5 font-medium text-[#0F172A]">{row.department_name}</td>
                        <td className="py-2.5 text-right font-mono">{row.total_applications}</td>
                        <td className="py-2.5 text-right font-mono font-semibold text-[#15803D]">
                          {row.approved_completed}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </TabsContent>

        <TabsContent value="manage" className="space-y-6">
          {unverifiedCompanies.length > 0 ? (
            <section className="space-y-3 rounded-2xl border-2 border-[#C2410C]/30 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-[#C2410C]">
                  สถานประกอบการรอยืนยันตัวตน ({unverifiedCompanies.length} แห่ง)
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {unverifiedCompanies.map((c) => (
                  <div
                    key={c.id}
                    className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[#CBD5E1]/80 bg-[#F4F8F7]/60 p-3.5 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-[#0F172A]">{c.company_name}</p>
                      <p className="text-xs text-[#64748B]">
                        จ.{c.province} • ผู้ติดต่อ: {c.contact_person}
                      </p>
                    </div>
                    <ActionButton
                      type="button"
                      variant="primary"
                      size="sm"
                      loading={busy}
                      onClick={() => handleVerifyCompany(c.id)}
                      className="shrink-0"
                    >
                      ยืนยัน
                    </ActionButton>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="space-y-4 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
              <h2 className="font-display text-lg font-semibold text-[#006B5E]">
                จัดการสาขาวิชา ({departments.length})
              </h2>
              <form onSubmit={handleAddDepartment} className="grid gap-2 sm:grid-cols-4">
                <input
                  type="text"
                  required
                  placeholder="รหัส (เช่น IT)"
                  value={newDept.code}
                  onChange={(e) => setNewDept((d) => ({ ...d, code: e.target.value.toUpperCase() }))}
                  className="h-10 rounded-xl border border-[#CBD5E1] px-2.5 font-mono text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="ชื่อสาขาวิชา"
                  value={newDept.name_th}
                  onChange={(e) => setNewDept((d) => ({ ...d, name_th: e.target.value }))}
                  className="h-10 rounded-xl border border-[#CBD5E1] px-2.5 text-sm sm:col-span-2"
                />
                <ActionButton type="submit" variant="primary" size="sm" loading={busy} className="h-10">
                  เพิ่มสาขา
                </ActionButton>
              </form>

              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto text-sm">
                {departments.map((d) => (
                  <div key={d.id} className="flex items-center justify-between py-2">
                    <span>
                      <strong className="font-mono text-xs text-[#006B5E]">{d.code}</strong> — {d.name_th}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => toggleDepartment(d)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        d.is_active ? 'bg-[#CCFBF1] text-[#003D35]' : 'bg-slate-100 text-[#64748B]'
                      }`}
                    >
                      {d.is_active ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-4 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
              <h2 className="font-display text-lg font-semibold text-[#006B5E]">จัดการห้องเรียน (1 ครู : 1 ห้อง)</h2>
              <form onSubmit={handleAddClassroom} className="grid gap-2 sm:grid-cols-2">
                <select
                  value={newRoom.department_id}
                  onChange={(e) => setNewRoom((r) => ({ ...r, department_id: e.target.value }))}
                  className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-sm"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name_th}
                    </option>
                  ))}
                </select>
                <select
                  value={newRoom.academic_term_id}
                  onChange={(e) => setNewRoom((r) => ({ ...r, academic_term_id: e.target.value }))}
                  className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-sm"
                >
                  {terms.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.semester}/{t.academic_year}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="ระดับชั้น (เช่น ปวช.3)"
                  value={newRoom.grade_level}
                  onChange={(e) => setNewRoom((r) => ({ ...r, grade_level: e.target.value }))}
                  className="h-10 rounded-xl border border-[#CBD5E1] px-2.5 text-sm"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="ชื่อห้อง"
                    value={newRoom.room_name}
                    onChange={(e) => setNewRoom((r) => ({ ...r, room_name: e.target.value }))}
                    className="h-10 flex-1 rounded-xl border border-[#CBD5E1] px-2.5 text-sm"
                  />
                  <ActionButton type="submit" variant="primary" size="sm" loading={busy} className="h-10">
                    เพิ่มห้อง
                  </ActionButton>
                </div>
              </form>

              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto text-sm">
                {classrooms.map((c) => (
                  <div key={c.id} className="py-2">
                    <p className="font-semibold text-[#0F172A]">
                      {c.department_name} — {c.grade_level} {c.room_name} ({c.semester}/{c.academic_year})
                    </p>
                    <p className="text-xs text-[#64748B]">ครูที่ปรึกษา: {c.advisor_name || 'ยังไม่ระบุ'}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <RequireRole roles={['admin']}>
      <AdminDashboardContent />
    </RequireRole>
  );
}
