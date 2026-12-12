'use client';

import { useState } from 'react';
import BrandLogo from '@/components/BrandLogo';
import { ActionButton, ActionLink } from '@/components/ui/action-button';
import { snackbar, swal } from '@/components/ui/feedback-provider';
import { apiFetch } from '@/lib/api';

export default function RegisterCompanyPage() {
  const [form, setForm] = useState({
    company_name: '',
    tax_id: '',
    business_type: '',
    address: '',
    province: 'ชลบุรี',
    contact_person: '',
    contact_phone: '',
    email: '',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  function updateField(key, val) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await apiFetch('/api/auth/register-company', {
        method: 'POST',
        body: form,
      });
      setSuccess(true);
      swal.fire({
        icon: 'success',
        title: 'ลงทะเบียนสถานประกอบการสำเร็จ',
        text: 'กรุณารอเจ้าหน้าที่งานทวิภาคีตรวจสอบยืนยันตัวตนก่อนเผยแพร่ประกาศรับสมัคร',
      });
    } catch (err) {
      setError(err.message);
      snackbar.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[#15803D]/30 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="font-display text-xl font-semibold text-[#15803D]">ลงทะเบียนสถานประกอบการสำเร็จ</h1>
        <p className="mt-2 text-sm text-[#334155]">
          บัญชีสถานประกอบการของคุณอยู่ระหว่างรอการตรวจสอบยืนยันจากเจ้าหน้าที่งานทวิภาคีหรือผู้ดูแลระบบ
          หลังได้รับการยืนยันแล้วจึงจะสามารถลงประกาศรับสมัครนักศึกษาฝึกงานได้
        </p>
        <ActionLink href="/login" variant="primary" size="md" className="mt-5">
          ไปหน้าเข้าสู่ระบบ
        </ActionLink>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-[#CBD5E1]/80 bg-white p-6 shadow-sm sm:p-8">
      <BrandLogo size="sm" subtitle="ลงทะเบียนสถานประกอบการใหม่" className="mb-3" />
      <h1 className="font-display text-xl font-semibold text-[#006B5E]">ลงทะเบียนสถานประกอบการ</h1>
      <p className="mt-1 text-sm text-[#334155]">
        กรอกข้อมูลบริษัทเพื่อรับสมัครนักศึกษาฝึกงาน (ต้องผ่านการยืนยันจากทวิภาคีก่อนเผยแพร่ประกาศ)
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-[#334155]">ชื่อสถานประกอบการ / บริษัท</label>
          <input
            type="text"
            required
            value={form.company_name}
            onChange={(e) => updateField('company_name', e.target.value)}
            className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#334155]">เลขผู้เสียภาษี (ถ้ามี)</label>
            <input
              type="text"
              value={form.tax_id}
              onChange={(e) => updateField('tax_id', e.target.value)}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#334155]">ประเภทธุรกิจ</label>
            <input
              type="text"
              value={form.business_type}
              onChange={(e) => updateField('business_type', e.target.value)}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-[#334155]">ที่อยู่สถานประกอบการ</label>
          <textarea
            rows={2}
            required
            value={form.address}
            onChange={(e) => updateField('address', e.target.value)}
            className="w-full rounded-xl border border-[#CBD5E1] p-3 text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#334155]">จังหวัด</label>
            <input
              type="text"
              required
              value={form.province}
              onChange={(e) => updateField('province', e.target.value)}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#334155]">ผู้ประสานงาน</label>
            <input
              type="text"
              required
              value={form.contact_person}
              onChange={(e) => updateField('contact_person', e.target.value)}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#334155]">เบอร์โทรติดต่อ</label>
            <input
              type="text"
              required
              value={form.contact_phone}
              onChange={(e) => updateField('contact_phone', e.target.value)}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#334155]">อีเมล (ใช้เข้าสู่ระบบ)</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-[#334155]">รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)</label>
          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={(e) => updateField('password', e.target.value)}
            className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
        </div>

        {error ? (
          <p className="rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">{error}</p>
        ) : null}

        <ActionButton type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          {loading ? 'กำลังลงทะเบียน...' : 'ลงทะเบียนสถานประกอบการ'}
        </ActionButton>
      </form>
    </div>
  );
}
