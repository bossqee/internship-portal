'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { ActionButton, ActionLink } from '@/components/ui/action-button';
import { DetailSkeleton } from '@/components/ui/loading-skeleton';
import { snackbar, swal } from '@/components/ui/feedback-provider';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import SignaturePad from '@/components/SignaturePad';

export default function PostingDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { user, refreshUser } = useAuth();

  const [posting, setPosting] = useState(null);
  const [studentProfile, setStudentProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [startDate, setStartDate] = useState('2026-11-01');
  const [endDate, setEndDate] = useState('2027-02-28');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [parentAddress, setParentAddress] = useState('');
  const [studentNote, setStudentNote] = useState('');
  const [signatureUrl, setSignatureUrl] = useState('');

  useEffect(() => {
    apiFetch(`/api/postings/${id}`)
      .then(setPosting)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (user?.role === 'student') {
      apiFetch('/api/students/me')
        .then((stu) => {
          setStudentProfile(stu);
          setEmergencyName(stu.emergency_contact_name || '');
          setEmergencyPhone(stu.emergency_contact_phone || '');
          setParentAddress(stu.address || '');
          setSignatureUrl(stu.signature_url || user.signature_url || '');
        })
        .catch(() => {});
    }
  }, [user]);

  async function handleApply(e) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError('');
    try {
      const created = await apiFetch('/api/applications', {
        method: 'POST',
        body: {
          posting_id: Number(id),
          internship_start_date: startDate,
          internship_end_date: endDate,
          emergency_contact_name: emergencyName,
          emergency_contact_phone: emergencyPhone,
          parent_address: parentAddress,
          student_note: studentNote || null,
          signature_url: signatureUrl || undefined,
        },
      });
      await swal.fire({
        icon: 'success',
        title: 'ส่งคำขอฝึกงานเรียบร้อยแล้ว!',
        text: 'ระบบได้แจ้งครูที่ปรึกษาและผู้ปกครองของคุณเพื่อตรวจสอบและอนุมัติแล้ว',
      });
      router.push(`/applications/${created.id}`);
    } catch (err) {
      setSubmitError(err.message);
      snackbar.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <DetailSkeleton />;
  }

  if (error || !posting) {
    return (
      <div className="rounded-2xl border border-[#DC2626]/30 bg-[#FEE2E2] p-6 text-sm text-[#991B1B]">
        {error || 'ไม่พบประกาศที่ระบุ'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/postings"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#006B5E] hover:text-[#008575] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับไปหน้ารายการประกาศ
        </Link>
      </div>

      <section className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-[#CCFBF1] px-3 py-1 text-xs font-semibold text-[#003D35]">
            {posting.department_name} ({posting.department_code})
          </span>
          <span className="font-mono text-xs text-[#64748B]">
            ภาคเรียน {posting.semester}/{posting.academic_year} | ปิดรับ {posting.application_deadline}
          </span>
        </div>

        <h1 className="font-display mt-3 text-2xl font-semibold text-[#0F172A]">{posting.title}</h1>
        <p className="mt-1 text-base font-semibold text-[#006B5E]">{posting.company_name}</p>

        <div className="mt-4 grid gap-3 rounded-xl bg-[#EDF5F3] p-4 text-sm text-[#334155] sm:grid-cols-2">
          <p>
            <span className="font-semibold text-[#0F172A]">สถานที่ปฏิบัติงาน:</span> {posting.work_location} (
            {posting.province})
          </p>
          <p>
            <span className="font-semibold text-[#0F172A]">จำนวนรับ:</span> {posting.slots} อัตรา (รับแล้ว{' '}
            {posting.filled_slots})
          </p>
          <p>
            <span className="font-semibold text-[#0F172A]">สวัสดิการ/เบี้ยเลี้ยง:</span>{' '}
            {posting.allowance_info || 'ตามตกลง'}
          </p>
          <p>
            <span className="font-semibold text-[#0F172A]">ผู้ประสานงาน:</span> {posting.contact_person} (
            {posting.contact_phone})
          </p>
        </div>

        <div className="mt-5 space-y-3 text-sm text-[#334155]">
          <div>
            <h2 className="font-display font-semibold text-[#0F172A]">รายละเอียดงาน</h2>
            <p className="mt-1 whitespace-pre-line">{posting.description}</p>
          </div>
          {posting.requirements ? (
            <div>
              <h2 className="font-display font-semibold text-[#0F172A]">คุณสมบัติผู้สมัคร</h2>
              <p className="mt-1 whitespace-pre-line">{posting.requirements}</p>
            </div>
          ) : null}
        </div>
      </section>

      {user?.role === 'student' ? (
        <section className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-semibold text-[#006B5E]">ยื่นคำขอฝึกงานออนไลน์</h2>
          <p className="mt-1 text-sm text-[#334155]">
            เมื่อส่งคำขอแล้ว ระบบจะแจ้งครูที่ปรึกษาและผู้ปกครองของคุณเพื่อตรวจสอบและอนุมัติเป็นลำดับแรก
          </p>

          {studentProfile && !studentProfile.resume_url ? (
            <div className="mt-4 rounded-xl border border-amber-300 bg-[#FFEDD5] p-4 text-sm text-[#7C2D12]">
              คุณยังไม่ได้อัปโหลดไฟล์เรซูเม่ (PDF) กรุณาไปที่{' '}
              <Link href="/student" className="font-semibold underline">
                หน้าจัดการโปรไฟล์นักเรียน
              </Link>{' '}
              เพื่ออัปโหลดเรซูเม่ก่อนส่งคำขอ
            </div>
          ) : (
            <form onSubmit={handleApply} className="mt-4 space-y-4">
              {studentProfile?.resume_url ? (
                <div className="rounded-xl bg-[#CCFBF1] p-3 text-xs font-semibold text-[#003D35]">
                  เรซูเม่ที่ใช้แนบ: {studentProfile.resume_filename || 'resume.pdf'}
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#334155]">วันที่เริ่มฝึกงาน</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#334155]">วันที่สิ้นสุดฝึกงาน</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#334155]">ชื่อผู้ติดต่อฉุกเฉิน</label>
                  <input
                    type="text"
                    required
                    value={emergencyName}
                    onChange={(e) => setEmergencyName(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#334155]">เบอร์โทรผู้ติดต่อฉุกเฉิน</label>
                  <input
                    type="text"
                    required
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-[#334155]">ที่อยู่ผู้ปกครอง</label>
                <textarea
                  rows={2}
                  required
                  value={parentAddress}
                  onChange={(e) => setParentAddress(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] p-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-[#334155]">หมายเหตุถึงครู/ผู้ปกครอง (ถ้ามี)</label>
                <input
                  type="text"
                  value={studentNote}
                  onChange={(e) => setStudentNote(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                />
              </div>

              <SignaturePad
                label="ลายเซ็นนักเรียนผู้ยื่นคำขอ"
                initialUrl={signatureUrl}
                onSaved={(url) => {
                  setSignatureUrl(url);
                  refreshUser();
                }}
              />

              {submitError ? (
                <div className="rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">
                  {submitError}
                </div>
              ) : null}

              <ActionButton type="submit" variant="tertiary" size="lg" loading={submitting}>
                {submitting ? 'กำลังส่งคำขอ...' : 'ยืนยันส่งคำขอฝึกงาน'}
              </ActionButton>
            </form>
          )}
        </section>
      ) : !user ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 text-sm text-[#334155] shadow-sm">
          <span>ต้องการสมัครตำแหน่งนี้? กรุณาเข้าสู่ระบบด้วยบัญชีนักเรียนเพื่อยื่นคำขอฝึกงานออนไลน์</span>
          <ActionLink href="/login" variant="primary" size="md">
            เข้าสู่ระบบนักเรียน
          </ActionLink>
        </div>
      ) : null}
    </div>
  );
}
