'use client';

import { useCallback, useEffect, useState } from 'react';
import { Pencil, Users } from 'lucide-react';
import { CountingNumber } from '@animate-ui/react/primitives/texts/counting-number';
import { ActionButton } from '@/components/ui/action-button';
import { DashboardSkeleton } from '@/components/ui/loading-skeleton';
import { snackbar, swal } from '@/components/ui/feedback-provider';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import RequireRole from '@/components/RequireRole';
import ApplicationList from '@/components/ApplicationList';
import SignaturePad from '@/components/SignaturePad';
import DepartmentCombobox from '@/components/DepartmentCombobox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const GRADE_LEVELS = ['ปวช.1', 'ปวช.2', 'ปวช.3', 'ปวส.1', 'ปวส.2'];

function AdvisorDashboardContent() {
  const { user, refreshUser } = useAuth();
  const [classrooms, setClassrooms] = useState([]);
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [relations, setRelations] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [editingStudent, setEditingStudent] = useState(null);
  const [editForm, setEditForm] = useState({
    full_name: '',
    age: '',
    grade_level: 'ปวช.3',
    department_id: '',
    gpa: '',
    phone: '',
    email: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    address: '',
  });
  const [savingStudent, setSavingStudent] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cls, stuRows, depts, rels, apps] = await Promise.all([
        apiFetch('/api/classrooms'),
        apiFetch('/api/students/classroom'),
        apiFetch('/api/departments'),
        apiFetch('/api/student-parents'),
        apiFetch('/api/applications'),
      ]);
      setClassrooms(cls || []);
      setStudents(stuRows || []);
      setDepartments(depts || []);
      setRelations(rels || []);
      setApplications(apps || []);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function openEditStudent(stu) {
    setEditingStudent(stu);
    setEditForm({
      full_name: stu.full_name || '',
      age: stu.age ?? '',
      grade_level: stu.grade_level || 'ปวช.3',
      department_id: stu.department_id ? String(stu.department_id) : '',
      gpa: stu.gpa ?? '',
      phone: stu.phone || '',
      email: stu.email || '',
      emergency_contact_name: stu.emergency_contact_name || '',
      emergency_contact_phone: stu.emergency_contact_phone || '',
      address: stu.address || '',
    });
    setErr('');
    setMsg('');
  }

  async function saveStudentEdit(e) {
    e.preventDefault();
    if (!editingStudent) return;
    setSavingStudent(true);
    setErr('');
    setMsg('');
    try {
      await apiFetch(`/api/students/${editingStudent.user_id}`, {
        method: 'PATCH',
        body: {
          ...editForm,
          department_id: editForm.department_id ? Number(editForm.department_id) : undefined,
          age: editForm.age === '' ? null : Number(editForm.age),
          gpa: editForm.gpa === '' ? null : Number(editForm.gpa),
        },
      });
      setMsg(`อัปเดตข้อมูลของ ${editForm.full_name} เรียบร้อยแล้ว`);
      snackbar.success(`อัปเดตข้อมูลของ ${editForm.full_name} เรียบร้อยแล้ว`);
      setEditingStudent(null);
      await loadAll();
    } catch (e2) {
      setErr(e2.message);
      snackbar.error(e2.message);
    } finally {
      setSavingStudent(false);
    }
  }

  async function verifyParent(id, status) {
    if (status === 'REJECTED') {
      const ok = await swal.confirm({
        icon: 'warning',
        title: 'ปฏิเสธการเชื่อมบัญชีผู้ปกครอง?',
        text: 'ผู้ปกครองรายนี้จะไม่สามารถเข้าดูหรืออนุมัติคำขอฝึกงานของนักเรียนได้',
        confirmText: 'ยืนยันปฏิเสธ',
        cancelText: 'ยกเลิก',
        confirmVariant: 'danger',
      });
      if (!ok) return;
    }
    setMsg('');
    setErr('');
    try {
      await apiFetch(`/api/student-parents/${id}/verify`, {
        method: 'PATCH',
        body: { status },
      });
      const text = status === 'VERIFIED' ? 'ยืนยันบัญชีผู้ปกครองเรียบร้อยแล้ว' : 'ปฏิเสธคำขอเชื่อมผู้ปกครองแล้ว';
      setMsg(text);
      snackbar.success(text);
      await loadAll();
    } catch (e) {
      setErr(e.message);
      snackbar.error(e.message);
    }
  }

  if (loading) {
    return <DashboardSkeleton kpiCount={3} />;
  }

  const room = classrooms[0];
  const pendingParents = relations.filter((r) => r.verification_status === 'PENDING_VERIFY').length;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-[#006B5E]">
              แดชบอร์ดครูที่ปรึกษา (ดูแล 1 ห้องเรียนในแผนก)
            </h1>
            {room ? (
              <p className="mt-1 text-sm text-[#334155]">
                แผนก: {room.department_name} | ห้องที่ดูแล: {room.grade_level} {room.room_name} (ภาคเรียน{' '}
                {room.semester}/{room.academic_year})
              </p>
            ) : (
              <p className="mt-1 text-sm text-[#C2410C]">ยังไม่ได้กำหนดห้องเรียนให้ครูที่ปรึกษาในภาคเรียนปัจจุบัน</p>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="rounded-xl bg-[#EDF5F3] px-4 py-2 text-center">
              <p className="text-[11px] text-[#64748B]">นักเรียนในห้อง</p>
              <p className="font-display text-lg font-bold text-[#006B5E]">
                <CountingNumber number={students.length} /> คน
              </p>
            </div>
            <div className="rounded-xl bg-[#FFEDD5] px-4 py-2 text-center">
              <p className="text-[11px] text-[#7C2D12]">ผู้ปกครองรอยืนยัน</p>
              <p className="font-display text-lg font-bold text-[#C2410C]">
                <CountingNumber number={pendingParents} /> ราย
              </p>
            </div>
            <div className="rounded-xl bg-[#CCFBF1] px-4 py-2 text-center">
              <p className="text-[11px] text-[#003D35]">คำขอฝึกงาน</p>
              <p className="font-display text-lg font-bold text-[#006B5E]">
                <CountingNumber number={applications.length} /> คำขอ
              </p>
            </div>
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
          <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#006B5E]">
            <Users className="h-5 w-5" />
            รายชื่อนักเรียนในห้องที่ดูแล (<CountingNumber number={students.length} /> คน)
          </h2>
          <span className="text-xs text-[#64748B]">ครูที่ปรึกษาสามารถดูและกดแก้ไขข้อมูลนักเรียนในห้องได้โดยตรง</span>
        </div>

        {students.length === 0 ? (
          <p className="text-sm text-[#64748B]">ยังไม่มีข้อมูลนักเรียนในห้องเรียนนี้</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-[#64748B]">
                <tr>
                  <th className="py-2 pr-3">รหัสนักศึกษา</th>
                  <th className="py-2 pr-3">ชื่อ-นามสกุล</th>
                  <th className="py-2 pr-3">ชั้นปี</th>
                  <th className="py-2 pr-3">อายุ</th>
                  <th className="py-2 pr-3">แผนก/สาขาวิชา</th>
                  <th className="py-2 pr-3">GPA</th>
                  <th className="py-2 pr-3">เรซูเม่</th>
                  <th className="py-2 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((stu) => (
                  <tr key={stu.user_id} className="hover:bg-[#F4F8F7]">
                    <td className="py-2.5 pr-3 font-mono text-xs text-[#334155]">{stu.student_code}</td>
                    <td className="py-2.5 pr-3 font-semibold text-[#0F172A]">{stu.full_name}</td>
                    <td className="py-2.5 pr-3">{stu.grade_level || '-'}</td>
                    <td className="py-2.5 pr-3">{stu.age ? `${stu.age} ปี` : '-'}</td>
                    <td className="py-2.5 pr-3 text-[#334155]">{stu.department_name}</td>
                    <td className="py-2.5 pr-3">{stu.gpa ?? '-'}</td>
                    <td className="py-2.5 pr-3 text-xs">
                      {stu.resume_url ? (
                        <a
                          href={stu.resume_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[#006B5E] underline"
                        >
                          มีไฟล์ PDF
                        </a>
                      ) : (
                        <span className="text-[#C2410C]">ยังไม่มี</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      <ActionButton
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditStudent(stu)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        แก้ไขข้อมูล
                      </ActionButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold text-[#006B5E]">
          ตรวจสอบและยืนยันบัญชีผู้ปกครองของนักเรียนในห้อง
        </h2>
        {relations.length === 0 ? (
          <p className="text-sm text-[#64748B]">ยังไม่มีรายการเชื่อมโยงผู้ปกครองในห้องเรียนนี้</p>
        ) : (
          <div className="space-y-3">
            {relations.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBD5E1]/80 p-4 text-sm"
              >
                <div>
                  <p className="font-semibold text-[#0F172A]">
                    ผู้ปกครอง: {r.parent_name} ({r.relationship_type}) — โทร{' '}
                    <span className="font-mono">{r.parent_phone}</span>
                  </p>
                  <p className="text-xs text-[#334155]">
                    นักเรียน: {r.student_name} (<span className="font-mono">{r.student_code}</span>) | สถานะ:{' '}
                    <span className="font-semibold text-[#006B5E]">{r.verification_status}</span>
                  </p>
                </div>
                {r.verification_status === 'PENDING_VERIFY' ? (
                  <div className="flex gap-2">
                    <ActionButton
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => verifyParent(r.id, 'VERIFIED')}
                    >
                      ยืนยัน (VERIFIED)
                    </ActionButton>
                    <ActionButton
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => verifyParent(r.id, 'REJECTED')}
                    >
                      ปฏิเสธ
                    </ActionButton>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold text-[#006B5E]">คำขอฝึกงานของนักเรียนในห้องเรียนที่ดูแล</h2>
        <ApplicationList applications={applications} emptyText="ยังไม่มีคำขอฝึกงานจากนักเรียนในห้องเรียนนี้" />
      </section>

      <SignaturePad
        label="ลายเซ็นครูที่ปรึกษา (บันทึกไว้ใช้ตอนกดอนุมัติ)"
        initialUrl={user?.signature_url}
        onSaved={() => {
          setMsg('บันทึกลายเซ็นครูที่ปรึกษาแล้ว');
          snackbar.success('บันทึกลายเซ็นครูที่ปรึกษาเรียบร้อยแล้ว');
          refreshUser();
        }}
      />

      <Dialog
        open={Boolean(editingStudent)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setEditingStudent(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="font-display text-[#006B5E]">แก้ไขข้อมูลนักเรียนในห้อง</DialogTitle>
            <DialogDescription className="font-mono">
              รหัสนักศึกษา: {editingStudent?.student_code || '-'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={saveStudentEdit} className="mt-2 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#334155]">ชื่อ-นามสกุล</label>
              <input
                type="text"
                required
                value={editForm.full_name}
                onChange={(e) => setEditForm((f) => ({ ...f, full_name: e.target.value }))}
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
                  value={editForm.age}
                  onChange={(e) => setEditForm((f) => ({ ...f, age: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">ชั้นปี</label>
                <select
                  value={editForm.grade_level}
                  onChange={(e) => setEditForm((f) => ({ ...f, grade_level: e.target.value }))}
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
                <label className="mb-1 block text-xs font-medium text-[#334155]">GPA</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="4"
                  value={editForm.gpa}
                  onChange={(e) => setEditForm((f) => ({ ...f, gpa: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#334155]">แผนก / สาขาวิชา (กดพิมพ์ค้นหาได้)</label>
              <DepartmentCombobox
                departments={departments}
                value={editForm.department_id}
                onChange={(val) => setEditForm((f) => ({ ...f, department_id: val }))}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">เบอร์โทรนักเรียน</label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">เบอร์ผู้ติดต่อฉุกเฉิน</label>
                <input
                  type="text"
                  value={editForm.emergency_contact_phone}
                  onChange={(e) => setEditForm((f) => ({ ...f, emergency_contact_phone: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#334155]">ชื่อผู้ติดต่อฉุกเฉิน</label>
              <input
                type="text"
                value={editForm.emergency_contact_name}
                onChange={(e) => setEditForm((f) => ({ ...f, emergency_contact_name: e.target.value }))}
                className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#334155]">ที่อยู่</label>
              <textarea
                rows={2}
                value={editForm.address}
                onChange={(e) => setEditForm((f) => ({ ...f, address: e.target.value }))}
                className="w-full rounded-xl border border-[#CBD5E1] p-3 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <ActionButton type="button" variant="outline" size="md" onClick={() => setEditingStudent(null)}>
                ยกเลิก
              </ActionButton>
              <ActionButton type="submit" variant="primary" size="md" loading={savingStudent}>
                {savingStudent ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
              </ActionButton>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AdvisorDashboardPage() {
  return (
    <RequireRole roles={['advisor']}>
      <AdvisorDashboardContent />
    </RequireRole>
  );
}
