'use client';

import { useState } from 'react';
import BrandLogo from '@/components/BrandLogo';
import { ActionButton, ActionLink } from '@/components/ui/action-button';
import { snackbar, swal } from '@/components/ui/feedback-provider';
import { apiFetch } from '@/lib/api';

export default function RegisterParentPage() {
  const [inviteCode, setInviteCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [relationshipType, setRelationshipType] = useState('ผู้ปกครอง');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await apiFetch('/api/auth/register-parent', {
        method: 'POST',
        body: {
          invite_code: inviteCode.trim().toUpperCase(),
          full_name: fullName.trim(),
          phone: phone.trim(),
          email: email.trim() || null,
          relationship_type: relationshipType,
          password,
        },
      });
      setSuccess(true);
      swal.fire({
        icon: 'success',
        title: 'ลงทะเบียนผู้ปกครองสำเร็จ',
        text: 'ระบบส่งคำขอเชื่อมความสัมพันธ์ไปยังครูที่ปรึกษาแล้ว หลังยืนยันตัวตนสามารถเข้าสู่ระบบได้ทันที',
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
      <div className="mx-auto max-w-md rounded-2xl border border-[#15803D]/30 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="font-display text-xl font-semibold text-[#15803D]">ลงทะเบียนบัญชีผู้ปกครองสำเร็จ</h1>
        <p className="mt-2 text-sm text-[#334155]">
          ระบบได้ส่งคำขอเชื่อมความสัมพันธ์ไปยังครูที่ปรึกษาประจำห้องของนักเรียนแล้ว
          เมื่อครูที่ปรึกษาหรือผู้ดูแลระบบกดยืนยันตัวตน (<code className="font-mono">VERIFIED</code>) ท่านจะสามารถเข้าสู่ระบบด้วยเบอร์มือถือและอนุมัติคำขอฝึกงานได้ทันที
        </p>
        <ActionLink href="/login" variant="primary" size="md" className="mt-5">
          ไปหน้าเข้าสู่ระบบ
        </ActionLink>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-[#CBD5E1]/80 bg-white p-6 shadow-sm sm:p-8">
      <BrandLogo size="sm" subtitle="ลงทะเบียนผู้ปกครองด้วยรหัสเชิญ" className="mb-3" />
      <h1 className="font-display text-xl font-semibold text-[#006B5E]">ลงทะเบียนผู้ปกครอง</h1>
      <p className="mt-1 text-sm text-[#334155]">
        ใช้รหัสเชิญ 8 หลักจากนักเรียนเพื่อเชื่อมบัญชีผู้ปกครอง (ต้องรอครูที่ปรึกษายืนยันก่อนกดอนุมัติ)
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-[#334155]">รหัสเชิญ 8 หลัก</label>
          <input
            type="text"
            required
            maxLength={8}
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
            placeholder="เช่น K9X4M2P7"
            className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 font-mono text-sm uppercase tracking-wider"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-[#334155]">ชื่อ-นามสกุลผู้ปกครอง</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#334155]">เบอร์มือถือ (ใช้เข้าสู่ระบบ)</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0812345678"
              className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-[#334155]">ความสัมพันธ์</label>
            <select
              value={relationshipType}
              onChange={(e) => setRelationshipType(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
            >
              <option value="บิดา">บิดา</option>
              <option value="มารดา">มารดา</option>
              <option value="ผู้ปกครอง">ผู้ปกครอง</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-[#334155]">อีเมล (ถ้ามี)</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-[#334155]">ตั้งรหัสผ่าน (อย่างน้อย 8 ตัวอักษร)</label>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm"
          />
        </div>

        {error ? (
          <p className="rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">{error}</p>
        ) : null}

        <ActionButton type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          {loading ? 'กำลังบันทึก...' : 'สมัครบัญชีผู้ปกครอง'}
        </ActionButton>
      </form>
    </div>
  );
}
