'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Lock,
  Pencil,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { Effect } from '@animate-ui/react/primitives/effects/effect';
import { ActionButton } from '@/components/ui/action-button';
import { DetailSkeleton } from '@/components/ui/loading-skeleton';
import { snackbar, swal } from '@/components/ui/feedback-provider';
import { API_BASE, apiFetch, getStoredToken } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { ACTOR_DECISION_META, DOCUMENT_TYPE_LABELS, ROLE_META } from '@/lib/constants';
import RequireRole from '@/components/RequireRole';
import StatusBadge from '@/components/StatusBadge';
import ApprovalStepper from '@/components/ApprovalStepper';
import SignaturePad from '@/components/SignaturePad';

function OverallDecisionBanner({ app }) {
  if (app.status === 'APPROVED_COMPLETED') {
    return (
      <Effect fade zoom={{ initialScale: 0.98, scale: 1 }}>
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#15803D] bg-gradient-to-r from-emerald-50 via-[#EDF5F3] to-white p-5 shadow-sm">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#15803D] text-white shadow-sm">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-[#15803D] sm:text-xl">
                อนุมัติฝึกงานครบทุกขั้นตอนแล้ว
              </h2>
              <p className="mt-0.5 text-sm text-[#334155]">
                เอกสารออนไลน์ทั้ง 3 ฉบับถูกสร้างและบันทึกเป็นฉบับสมบูรณ์แล้ว สามารถเปิดหรือดาวน์โหลด PDF ได้ด้านล่าง
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-bold text-[#15803D]">
            <Lock className="h-3.5 w-3.5" />
            ล็อกเอกสารแล้ว
          </span>
        </div>
      </Effect>
    );
  }

  if (app.status === 'REJECTED') {
    return (
      <Effect fade zoom={{ initialScale: 0.98, scale: 1 }}>
        <div className="flex items-start gap-3.5 rounded-2xl border-2 border-[#DC2626] bg-gradient-to-r from-[#FEE2E2] to-white p-5 shadow-sm">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#DC2626] text-white shadow-sm">
            <XCircle className="h-7 w-7" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-[#991B1B] sm:text-xl">
              คำขอฝึกงานนี้ไม่ผ่านการอนุมัติ
            </h2>
            {app.rejection_or_revision_reason ? (
              <p className="mt-1 text-sm font-medium text-[#991B1B]">
                เหตุผล: {app.rejection_or_revision_reason}
              </p>
            ) : (
              <p className="mt-1 text-sm text-[#7F1D1D]">
                ผู้พิจารณาได้บันทึกผลไม่อนุมัติ (สามารถแก้ไขผลการพิจารณาได้ก่อนล็อกเอกสาร)
              </p>
            )}
          </div>
        </div>
      </Effect>
    );
  }

  if (app.status === 'REVISION_REQUESTED') {
    return (
      <Effect fade zoom={{ initialScale: 0.98, scale: 1 }}>
        <div className="flex items-start gap-3.5 rounded-2xl border-2 border-[#C2410C] bg-gradient-to-r from-[#FFEDD5] to-white p-5 shadow-sm">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#C2410C] text-white shadow-sm">
            <AlertTriangle className="h-7 w-7" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-[#7C2D12] sm:text-xl">
              คำขอถูกส่งกลับให้แก้ไขข้อมูล
            </h2>
            {app.rejection_or_revision_reason ? (
              <p className="mt-1 text-sm font-medium text-[#7C2D12]">
                รายละเอียดที่ต้องแก้ไข: {app.rejection_or_revision_reason}
              </p>
            ) : null}
          </div>
        </div>
      </Effect>
    );
  }

  return null;
}

function MyDecisionResultCard({ app, userRole, myStatus, onEditClick }) {
  const isApproved = myStatus === 'APPROVED';
  const isRejected = myStatus === 'REJECTED';

  const cardTheme = isApproved
    ? 'border-2 border-[#15803D] bg-emerald-50/90'
    : isRejected
    ? 'border-2 border-[#DC2626] bg-[#FEE2E2]/90'
    : 'border-2 border-[#C2410C] bg-[#FFEDD5]/90';

  const iconBg = isApproved ? 'bg-[#15803D]' : isRejected ? 'bg-[#DC2626]' : 'bg-[#C2410C]';
  const titleColor = isApproved ? 'text-[#15803D]' : isRejected ? 'text-[#991B1B]' : 'text-[#7C2D12]';
  const Icon = isApproved ? CheckCircle2 : isRejected ? XCircle : AlertTriangle;

  const headline = isApproved
    ? 'คุณได้กด "อนุมัติ" คำขอนี้แล้ว'
    : isRejected
    ? 'คุณได้กด "ไม่อนุมัติ" คำขอนี้'
    : 'คุณได้กด "ส่งกลับแก้ไข" คำขอนี้';

  let subDetail = '';
  if (isApproved) {
    if (userRole === 'advisor' && app.parent_status === 'PENDING') {
      subDetail = 'รอผู้ปกครองกดอนุมัติร่วมกันเพื่อส่งต่อไปยังสถานประกอบการ';
    } else if (userRole === 'parent' && app.advisor_status === 'PENDING') {
      subDetail = 'รอครูที่ปรึกษากดอนุมัติร่วมกันเพื่อส่งต่อไปยังสถานประกอบการ';
    } else {
      subDetail = 'ดำเนินการผ่านขั้นตอนของคุณเรียบร้อยแล้ว (สามารถแก้ไขผลได้จนกว่าทวิภาคีจะออกเอกสาร PDF)';
    }
  } else {
    subDetail = app.rejection_or_revision_reason
      ? `เหตุผลที่บันทึกไว้: ${app.rejection_or_revision_reason}`
      : 'คุณสามารถแก้ไขผลการพิจารณาเพื่อเปลี่ยนกลับเป็นอนุมัติหรือปรับเหตุผลได้';
  }

  return (
    <Effect fade zoom={{ initialScale: 0.97, scale: 1 }}>
      <section className={`rounded-2xl p-6 shadow-sm ${cardTheme}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${iconBg}`}>
              <Icon className="h-7 w-7" />
            </span>
            <div>
              <span className="inline-flex rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-bold text-[#334155]">
                ผลการพิจารณาของคุณ ({ROLE_META[userRole]?.label || userRole})
              </span>
              <h2 className={`font-display mt-1.5 text-xl font-bold ${titleColor}`}>{headline}</h2>
              <p className="mt-1 text-sm font-medium text-[#334155]">{subDetail}</p>
            </div>
          </div>

          <ActionButton type="button" variant="outline" size="lg" onClick={onEditClick} className="shrink-0 bg-white">
            <Pencil className="h-4 w-4" />
            แก้ไขผลการพิจารณา
          </ActionButton>
        </div>
      </section>
    </Effect>
  );
}

function ApplicationDetailContent() {
  const { id } = useParams();
  const { user, refreshUser } = useAuth();

  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [actionErr, setActionErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [pdfBusyKey, setPdfBusyKey] = useState('');
  const [editingDecision, setEditingDecision] = useState(false);

  const [basicForm, setBasicForm] = useState({
    emergency_contact_name: '',
    emergency_contact_phone: '',
    parent_address: '',
    internship_start_date: '',
    internship_end_date: '',
    student_note: '',
    comment: '',
  });

  const [decisionComment, setDecisionComment] = useState('');
  const [referralNumber, setReferralNumber] = useState('');
  const [signatureUrl, setSignatureUrl] = useState('');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/api/applications/${id}`);
      setApp(data);
      setBasicForm({
        emergency_contact_name: data.emergency_contact_name || '',
        emergency_contact_phone: data.emergency_contact_phone || '',
        parent_address: data.parent_address || '',
        internship_start_date: data.internship_start_date || '',
        internship_end_date: data.internship_end_date || '',
        student_note: data.student_note || '',
        comment: '',
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (user?.signature_url && !signatureUrl) {
      setSignatureUrl(user.signature_url);
    }
  }, [user, signatureUrl]);

  async function handleSaveBasicInfo(e) {
    e.preventDefault();
    setBusy(true);
    setActionErr('');
    setActionMsg('');
    try {
      await apiFetch(`/api/applications/${id}/basic-info`, {
        method: 'PATCH',
        body: basicForm,
      });
      setActionMsg('บันทึกการแก้ไขข้อมูลเบื้องต้นและประวัติการแก้ไขแล้ว');
      snackbar.success('บันทึกการแก้ไขข้อมูลเบื้องต้นเรียบร้อยแล้ว');
      await loadDetail();
    } catch (err) {
      setActionErr(err.message);
      snackbar.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleStudentAction(endpoint) {
    if (endpoint === 'cancel') {
      const ok = await swal.confirm({
        icon: 'warning',
        title: 'ยืนยันยกเลิกคำขอฝึกงาน?',
        text: 'เมื่อยกเลิกแล้ว คำขอนี้จะไม่สามารถนำกลับมาใช้งานได้อีก',
        confirmText: 'ยกเลิกคำขอ',
        cancelText: 'กลับไปก่อน',
        confirmVariant: 'danger',
      });
      if (!ok) return;
    }
    setBusy(true);
    setActionErr('');
    setActionMsg('');
    try {
      await apiFetch(`/api/applications/${id}/${endpoint}`, { method: 'PATCH' });
      const msgText = endpoint === 'resubmit' ? 'ส่งคำขอฝึกงานใหม่อีกครั้งแล้ว' : 'ยกเลิกคำขอเรียบร้อยแล้ว';
      setActionMsg(msgText);
      snackbar.success(msgText);
      await loadDetail();
    } catch (err) {
      setActionErr(err.message);
      snackbar.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDecision(endpoint, decision) {
    if (decision === 'REJECT') {
      const ok = await swal.confirm({
        icon: 'warning',
        title: 'ยืนยันการไม่อนุมัติคำขอ?',
        text: 'คุณต้องการบันทึกผลเป็น "ไม่อนุมัติ" ใช่หรือไม่? (สามารถแก้ไขผลได้ภายหลังก่อนล็อกเอกสาร)',
        confirmText: 'ยืนยันไม่อนุมัติ',
        cancelText: 'ยกเลิก',
        confirmVariant: 'danger',
      });
      if (!ok) return;
    } else if (endpoint === 'dve-decision' && decision === 'APPROVE') {
      const ok = await swal.confirm({
        icon: 'question',
        title: 'อนุมัติและสร้างเอกสาร PDF 3 ฉบับ?',
        text: 'เมื่อกดยืนยัน ระบบจะออกใบคำร้อง สัญญา และหนังสือส่งตัว PDF และล็อกข้อมูลคำขอนี้ทันที',
        confirmText: 'อนุมัติและออกเอกสาร',
        cancelText: 'ตรวจสอบอีกครั้ง',
        confirmVariant: 'primary',
      });
      if (!ok) return;
    }

    setBusy(true);
    setActionErr('');
    setActionMsg('');
    try {
      await apiFetch(`/api/applications/${id}/${endpoint}`, {
        method: 'POST',
        body: {
          decision,
          comment: decisionComment.trim(),
          signature_url: signatureUrl || user?.signature_url || undefined,
          referral_document_number: referralNumber.trim() || undefined,
        },
      });
      setDecisionComment('');
      setEditingDecision(false);
      const resultText =
        decision === 'APPROVE'
          ? 'บันทึกผล: อนุมัติคำขอเรียบร้อยแล้ว'
          : decision === 'REQUEST_REVISION'
          ? 'บันทึกผล: ส่งกลับให้แก้ไขเรียบร้อยแล้ว'
          : 'บันทึกผล: ไม่อนุมัติคำขอเรียบร้อยแล้ว';
      setActionMsg(resultText);

      if (endpoint === 'dve-decision' && decision === 'APPROVE') {
        await swal.fire({
          icon: 'success',
          title: 'อนุมัติและออกเอกสาร PDF ครบ 3 ฉบับแล้ว!',
          text: 'สามารถเปิดดูหรือดาวน์โหลดเอกสารออนไลน์ได้ทันทีที่ด้านล่าง',
        });
      } else if (decision === 'APPROVE') {
        snackbar.success('อนุมัติคำขอฝึกงานเรียบร้อยแล้ว', 'บันทึกผลสำเร็จ');
      } else if (decision === 'REQUEST_REVISION') {
        snackbar.warning('ส่งคำขอกลับให้นักเรียนแก้ไขแล้ว', 'ส่งกลับแก้ไข');
      } else {
        snackbar.error('บันทึกผลไม่อนุมัติคำขอแล้ว', 'ไม่อนุมัติคำขอ');
      }

      await loadDetail();
    } catch (err) {
      setActionErr(err.message);
      snackbar.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handlePdfAction(doc, mode = 'open') {
    const key = `${doc.id}:${mode}`;
    setPdfBusyKey(key);
    setActionErr('');

    const previewTab = mode === 'open' ? window.open('', '_blank') : null;
    if (previewTab) {
      previewTab.opener = null;
    }

    try {
      const token = getStoredToken();
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const query = mode === 'download' ? '?download=1' : '';
      const res = await fetch(`${API_BASE}/api/documents/${doc.id}/pdf${query}`, { headers });
      if (!res.ok) {
        let message = 'ไม่สามารถเปิดไฟล์เอกสาร PDF ได้';
        try {
          const payload = await res.json();
          if (payload?.error?.message) {
            message = payload.error.message;
          }
        } catch (_err) {}
        throw new Error(message);
      }

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const safeFilename = `${String(doc.document_number || doc.document_type || 'document').replace(/[\\/:*?"<>|\r\n]+/g, '-')}.pdf`;

      if (mode === 'open') {
        if (previewTab && !previewTab.closed) {
          previewTab.location.href = blobUrl;
        } else {
          const link = document.createElement('a');
          link.href = blobUrl;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          document.body.appendChild(link);
          link.click();
          link.remove();
        }
      } else {
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = safeFilename;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }

      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } catch (err) {
      if (previewTab && !previewTab.closed) {
        previewTab.close();
      }
      const message = err.message || 'ไม่สามารถเปิดไฟล์เอกสาร PDF ได้';
      setActionErr(message);
      snackbar.error(message);
    } finally {
      setPdfBusyKey('');
    }
  }

  if (loading) {
    return <DetailSkeleton />;
  }

  if (error || !app) {
    return (
      <div className="rounded-2xl border border-[#DC2626]/30 bg-[#FEE2E2] p-6 text-sm text-[#991B1B]">
        {error || 'ไม่พบคำขอฝึกงาน'}
      </div>
    );
  }

  const isLockedOrDone = Boolean(app.is_locked) || ['DRAFT', 'CANCELLED', 'APPROVED_COMPLETED'].includes(app.status);
  const canEditBasic =
    ['student', 'advisor', 'parent'].includes(user?.role) &&
    !app.is_locked &&
    !['APPROVED_COMPLETED', 'CANCELLED'].includes(app.status);

  const canAdvisorAct = user?.role === 'advisor' && !isLockedOrDone;
  const canParentAct = user?.role === 'parent' && !isLockedOrDone;
  const canCompanyAct =
    user?.role === 'company' &&
    !isLockedOrDone &&
    app.advisor_status === 'APPROVED' &&
    app.parent_status === 'APPROVED';
  const canDveAct = user?.role === 'dve_staff' && !isLockedOrDone && app.company_status === 'APPROVED';

  const canAct = canAdvisorAct || canParentAct || canCompanyAct || canDveAct;
  const myDecisionStatus = canAdvisorAct
    ? app.advisor_status
    : canParentAct
    ? app.parent_status
    : canCompanyAct
    ? app.company_status
    : canDveAct
    ? app.dve_status
    : null;

  const hasAlreadyDecided = Boolean(myDecisionStatus && myDecisionStatus !== 'PENDING');

  const decisionEndpoint = canAdvisorAct
    ? 'advisor-decision'
    : canParentAct
    ? 'parent-decision'
    : canCompanyAct
    ? 'company-decision'
    : 'dve-decision';

  const homeUrl = ROLE_META[user?.role]?.home || '/';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={homeUrl}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#006B5E] hover:text-[#008575] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับหน้าแดชบอร์ด
        </Link>
        <StatusBadge status={app.status} />
      </div>

      <OverallDecisionBanner app={app} />

      <section className="space-y-4 rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-semibold text-[#006B5E] sm:text-2xl">
              คำขอฝึกงาน <span className="font-mono">#{app.id}</span> — {app.company_name}
            </h1>
            <p className="text-sm text-[#334155]">
              ตำแหน่ง: {app.posting_title} ({app.work_location}) | ภาคเรียน {app.semester}/{app.academic_year}
            </p>
          </div>
          <a
            href={app.resume_url_snapshot}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#006B5E] bg-white px-4 text-sm font-semibold text-[#006B5E] transition-colors hover:bg-[#EDF5F3]"
          >
            <FileText className="h-4 w-4" />
            เปิดดูเรซูเม่ PDF
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <ApprovalStepper application={app} />

        <div className="grid gap-4 rounded-xl bg-[#EDF5F3] p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="font-semibold text-[#0F172A]">ข้อมูลนักเรียน</p>
            <p className="mt-1">
              {app.student_name} (รหัส <span className="font-mono">{app.student_code}</span>)
            </p>
            <p className="text-[#334155]">
              {app.department_name} | {app.grade_level} {app.room_name}
            </p>
            <p className="text-[#334155]">ครูที่ปรึกษา: {app.advisor_name || '-'}</p>
          </div>
          <div>
            <p className="font-semibold text-[#0F172A]">ผู้ปกครองที่ยืนยันแล้ว (สำหรับตรวจทาน)</p>
            {app.verified_parents?.length ? (
              <ul className="mt-1 space-y-1 text-[#334155]">
                {app.verified_parents.map((p) => (
                  <li key={p.parent_user_id}>
                    {p.full_name} ({p.relationship_type}) — โทร <span className="font-mono">{p.phone}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[#C2410C]">ยังไม่มีผู้ปกครองที่ยืนยันตัวตนในระบบ</p>
            )}
          </div>
        </div>
      </section>

      {actionMsg ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#15803D]/40 bg-emerald-50 p-3.5 text-sm font-semibold text-[#15803D]">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{actionMsg}</span>
        </div>
      ) : null}
      {actionErr ? (
        <div className="rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] p-3 text-sm font-medium text-[#991B1B]">
          {actionErr}
        </div>
      ) : null}

      {app.documents?.length > 0 ? (
        <section className="rounded-2xl border border-[#15803D]/30 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="font-display text-lg font-semibold text-[#15803D]">
            เอกสารออนไลน์ 3 ฉบับ (PDF พร้อมลายเซ็นทุกฝ่าย)
          </h2>
          <p className="mt-1 text-sm text-[#334155]">
            เอกสารทั้งหมดถูกล็อกข้อมูลและจัดเก็บเป็นฉบับสมบูรณ์แล้ว สามารถเปิดดูหรือดาวน์โหลดเพื่อใช้งานได้ทันที
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {app.documents.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col justify-between rounded-xl border border-[#CBD5E1]/80 bg-[#F4F8F7] p-4"
              >
                <div>
                  <p className="font-display text-sm font-semibold text-[#0F172A]">
                    {DOCUMENT_TYPE_LABELS[doc.document_type] || doc.document_type}
                  </p>
                  <p className="mt-1 font-mono text-xs text-[#64748B]">{doc.document_number}</p>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <ActionButton
                    type="button"
                    variant="primary"
                    size="md"
                    loading={pdfBusyKey === `${doc.id}:open`}
                    disabled={Boolean(pdfBusyKey)}
                    onClick={() => handlePdfAction(doc, 'open')}
                    className="w-full"
                  >
                    เปิดดู PDF
                  </ActionButton>
                  <ActionButton
                    type="button"
                    variant="outline"
                    size="md"
                    loading={pdfBusyKey === `${doc.id}:download`}
                    disabled={Boolean(pdfBusyKey)}
                    onClick={() => handlePdfAction(doc, 'download')}
                    className="w-full"
                  >
                    <Download className="h-4 w-4" />
                    ดาวน์โหลด
                  </ActionButton>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {canAct && hasAlreadyDecided && !editingDecision ? (
        <MyDecisionResultCard
          app={app}
          userRole={user.role}
          myStatus={myDecisionStatus}
          onEditClick={() => {
            setDecisionComment(app.rejection_or_revision_reason || '');
            setEditingDecision(true);
          }}
        />
      ) : null}

      {canAct && (!hasAlreadyDecided || editingDecision) ? (
        <section className="space-y-4 rounded-2xl border border-[#006B5E]/35 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#006B5E]">
                {editingDecision ? 'แก้ไขผลการพิจารณาของคุณ' : 'ส่วนพิจารณาอนุมัติและลงนามออนไลน์'}
              </h2>
              {editingDecision && myDecisionStatus ? (
                <p className="mt-0.5 text-xs text-[#64748B]">
                  ผลการพิจารณาเดิม:{' '}
                  <span className="font-semibold text-[#0F172A]">
                    {ACTOR_DECISION_META[myDecisionStatus]?.label || myDecisionStatus}
                  </span>
                </p>
              ) : null}
            </div>
            {editingDecision ? (
              <ActionButton type="button" variant="outline" size="sm" onClick={() => setEditingDecision(false)}>
                ยกเลิกการแก้ไข
              </ActionButton>
            ) : null}
          </div>

          <SignaturePad
            label="ลายเซ็นผู้อนุมัติ"
            initialUrl={signatureUrl}
            onSaved={(url) => {
              setSignatureUrl(url);
              refreshUser();
            }}
          />

          {canDveAct ? (
            <div>
              <label className="mb-1 block text-sm font-medium text-[#334155]">
                เลขที่หนังสือส่งตัว (ถ้าต้องการกำหนดเอง)
              </label>
              <input
                type="text"
                value={referralNumber}
                onChange={(e) => setReferralNumber(e.target.value)}
                placeholder="เช่น ศธ 0618.02/2569-001 (เว้นว่างให้ระบบออกอัตโนมัติ)"
                className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 font-mono text-sm"
              />
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-sm font-medium text-[#334155]">
              หมายเหตุ / เหตุผล (จำเป็นเมื่อส่งกลับแก้ไขหรือไม่อนุมัติ)
            </label>
            <textarea
              rows={2}
              value={decisionComment}
              onChange={(e) => setDecisionComment(e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] p-3 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2.5">
            <ActionButton
              type="button"
              variant="primary"
              size="lg"
              loading={busy}
              onClick={() => handleDecision(decisionEndpoint, 'APPROVE')}
            >
              <CheckCircle2 className="h-4 w-4" />
              {canDveAct ? 'อนุมัติและสร้างเอกสาร PDF 3 ฉบับ' : 'อนุมัติคำขอ'}
            </ActionButton>

            {!canCompanyAct ? (
              <ActionButton
                type="button"
                variant="outline"
                size="lg"
                loading={busy}
                onClick={() => handleDecision(decisionEndpoint, 'REQUEST_REVISION')}
              >
                <RotateCcw className="h-4 w-4" />
                ส่งกลับแก้ไข
              </ActionButton>
            ) : null}

            <ActionButton
              type="button"
              variant="danger"
              size="lg"
              loading={busy}
              onClick={() => handleDecision(decisionEndpoint, 'REJECT')}
            >
              <XCircle className="h-4 w-4" />
              ไม่อนุมัติ
            </ActionButton>
          </div>
        </section>
      ) : null}

      {canEditBasic ? (
        <section className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="font-display text-lg font-semibold text-[#006B5E]">
            แก้ไขข้อมูลเบื้องต้น (บันทึกประวัติอัตโนมัติ)
          </h2>
          <form onSubmit={handleSaveBasicInfo} className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-[#334155]">วันที่เริ่มฝึกงาน</label>
                <input
                  type="date"
                  required
                  value={basicForm.internship_start_date}
                  onChange={(e) => setBasicForm((f) => ({ ...f, internship_start_date: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-[#334155]">วันที่สิ้นสุดฝึกงาน</label>
                <input
                  type="date"
                  required
                  value={basicForm.internship_end_date}
                  onChange={(e) => setBasicForm((f) => ({ ...f, internship_end_date: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-[#334155]">ชื่อผู้ติดต่อฉุกเฉิน</label>
                <input
                  type="text"
                  required
                  value={basicForm.emergency_contact_name}
                  onChange={(e) => setBasicForm((f) => ({ ...f, emergency_contact_name: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-[#334155]">เบอร์ผู้ติดต่อฉุกเฉิน</label>
                <input
                  type="text"
                  required
                  value={basicForm.emergency_contact_phone}
                  onChange={(e) => setBasicForm((f) => ({ ...f, emergency_contact_phone: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-[#334155]">ที่อยู่ผู้ปกครอง</label>
              <textarea
                rows={2}
                required
                value={basicForm.parent_address}
                onChange={(e) => setBasicForm((f) => ({ ...f, parent_address: e.target.value }))}
                className="w-full rounded-xl border border-[#CBD5E1] p-3 text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-[#334155]">หมายเหตุนักเรียน</label>
                <input
                  type="text"
                  value={basicForm.student_note}
                  onChange={(e) => setBasicForm((f) => ({ ...f, student_note: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-[#334155]">เหตุผลการแก้ไข</label>
                <input
                  type="text"
                  value={basicForm.comment}
                  onChange={(e) => setBasicForm((f) => ({ ...f, comment: e.target.value }))}
                  placeholder="ระบุเหตุผลสั้นๆ"
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <ActionButton type="submit" variant="primary" size="md" loading={busy}>
                บันทึกการแก้ไขเบื้องต้น
              </ActionButton>

              {user?.role === 'student' && app.status === 'REVISION_REQUESTED' ? (
                <ActionButton
                  type="button"
                  variant="secondary"
                  size="md"
                  disabled={busy}
                  onClick={() => handleStudentAction('resubmit')}
                >
                  ส่งคำขอใหม่อีกครั้ง
                </ActionButton>
              ) : null}

              {user?.role === 'student' &&
              ['DRAFT', 'PENDING_ADVISOR_PARENT', 'REVISION_REQUESTED'].includes(app.status) ? (
                <ActionButton
                  type="button"
                  variant="danger"
                  size="md"
                  disabled={busy}
                  onClick={() => handleStudentAction('cancel')}
                >
                  ยกเลิกคำขอ
                </ActionButton>
              ) : null}
            </div>
          </form>
        </section>
      ) : null}

      <section className="rounded-2xl border border-[#CBD5E1]/80 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="font-display text-base font-semibold text-[#0F172A]">ประวัติการดำเนินการ (Audit Log)</h2>
        {app.audit_logs?.length ? (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {app.audit_logs.map((log) => (
              <li key={log.id} className="py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-semibold text-[#0F172A]">
                    {log.actor_name} ({ROLE_META[log.actor_role]?.label || log.actor_role}) — {log.action_type}
                  </span>
                  <span className="font-mono text-xs text-[#64748B]">{log.created_at}</span>
                </div>
                {log.comment ? <p className="mt-0.5 text-xs text-[#334155]">{log.comment}</p> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-[#64748B]">ยังไม่มีประวัติ</p>
        )}
      </section>
    </div>
  );
}

export default function ApplicationDetailPage() {
  return (
    <RequireRole>
      <ApplicationDetailContent />
    </RequireRole>
  );
}
