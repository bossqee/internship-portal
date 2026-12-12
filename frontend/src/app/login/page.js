'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LockKeyhole, ShieldCheck } from 'lucide-react';
import { SlidingText } from '@animate-ui/react/primitives/texts/sliding';
import BrandLogo from '@/components/BrandLogo';
import { ActionButton } from '@/components/ui/action-button';
import { snackbar } from '@/components/ui/feedback-provider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/lib/auth-context';
import { ROLE_META } from '@/lib/constants';

const LOGIN_TABS = [
  {
    key: 'student',
    shortTitle: 'นักเรียน',
    roleFilter: 'student',
    hint: 'ใช้รหัสนักศึกษา 11 หลัก และเลขบัตรประชาชน 13 หลักเพื่อเข้าสู่ระบบ',
    idLabel: 'รหัสนักศึกษา (11 หลัก)',
    idPlaceholder: 'เช่น 67219010006',
    secretLabel: 'เลขบัตรประชาชน (13 หลัก)',
    secretPlaceholder: 'กรอกเลขบัตรประชาชน 13 หลัก',
    submitLabel: 'เข้าสู่ระบบนักเรียน',
  },
  {
    key: 'parent',
    shortTitle: 'ผู้ปกครอง',
    roleFilter: 'parent',
    hint: 'ใช้เบอร์โทรศัพท์มือถือที่ผูกไว้กับบัญชีผู้ปกครอง (ต้องยืนยันจากครูที่ปรึกษาแล้ว)',
    idLabel: 'เบอร์โทรศัพท์มือถือ',
    idPlaceholder: 'เช่น 0812345678',
    secretLabel: 'รหัสผ่าน',
    secretPlaceholder: 'กรอกรหัสผ่าน',
    submitLabel: 'เข้าสู่ระบบผู้ปกครอง',
  },
  {
    key: 'staff',
    shortTitle: 'บุคลากร / บริษัท',
    roleFilter: null,
    hint: 'สำหรับครูที่ปรึกษา สถานประกอบการ เจ้าหน้าที่ทวิภาคี และผู้ดูแลระบบ',
    idLabel: 'อีเมล หรือ Username',
    idPlaceholder: 'เช่น advisor.it@ctc.ac.th หรือ admin',
    secretLabel: 'รหัสผ่าน',
    secretPlaceholder: 'กรอกรหัสผ่าน',
    submitLabel: 'เข้าสู่ระบบบุคลากร / บริษัท',
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [activeTab, setActiveTab] = useState('student');
  const [identifier, setIdentifier] = useState('');
  const [secret, setSecret] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const tab = LOGIN_TABS.find((t) => t.key === activeTab);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const loggedUser = await login({
        identifier: identifier.trim(),
        secret,
        role: tab.roleFilter || undefined,
      });
      const dest = ROLE_META[loggedUser.role]?.home || '/';
      snackbar.success(`ยินดีต้อนรับ ${loggedUser.full_name}`, 'เข้าสู่ระบบสำเร็จ');
      router.push(dest);
    } catch (err) {
      setError(err.message);
      snackbar.error(err.message, 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-[#CBD5E1]/80 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-2">
          <BrandLogo size="sm" subtitle="เข้าสู่ระบบ 6 บทบาท • DVE Portal" />
          <div>
            <h1 className="font-display text-xl font-semibold text-[#006B5E] sm:text-2xl">
              เข้าสู่ระบบบริการฝึกงาน
            </h1>
            <p className="mt-0.5 text-sm text-[#334155]">เลือกช่องทางเข้าสู่ระบบตามบทบาทผู้ใช้งานของท่าน</p>
          </div>
        </div>
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#006B5E]">
          <ShieldCheck className="h-5 w-5" />
        </span>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(next) => {
          setActiveTab(next);
          setError('');
        }}
        className="mt-5"
      >
        <TabsList className="grid h-auto w-full grid-cols-3 rounded-xl bg-[#EDF5F3] p-1">
          {LOGIN_TABS.map((t) => (
            <TabsTrigger
              key={t.key}
              value={t.key}
              className="min-h-[42px] rounded-lg px-2 text-xs font-semibold text-[#334155] data-[state=active]:bg-[#006B5E] data-[state=active]:text-white"
            >
              {t.shortTitle}
            </TabsTrigger>
          ))}
        </TabsList>

        {LOGIN_TABS.map((t) => (
          <TabsContent key={t.key} value={t.key} className="mt-3">
            <p className="rounded-xl bg-[#F4F8F7] px-3.5 py-2.5 text-xs text-[#334155]">{t.hint}</p>
          </TabsContent>
        ))}
      </Tabs>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-[#334155]">{tab.idLabel}</label>
          <input
            type="text"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={tab.idPlaceholder}
            className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3.5 font-mono text-sm text-[#0F172A]"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-[#334155]">{tab.secretLabel}</label>
          <input
            type="password"
            required
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            placeholder={tab.secretPlaceholder}
            className="h-11 w-full rounded-xl border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A]"
          />
        </div>

        {activeTab === 'student' ? (
          <div className="flex items-center gap-2 rounded-xl bg-[#EDF5F3] px-3.5 py-2 text-xs text-[#003D35]">
            <LockKeyhole className="h-4 w-4 shrink-0 text-[#006B5E]" />
            <span>ข้อมูลเลขบัตรประชาชนถูกเข้ารหัสอย่างปลอดภัยตามมาตรฐาน PDPA</span>
          </div>
        ) : null}

        {error ? (
          <p className="rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">{error}</p>
        ) : null}

        <ActionButton type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          <SlidingText text={loading ? 'กำลังตรวจสอบ...' : tab.submitLabel} />
        </ActionButton>
      </form>

      <div className="mt-6 space-y-2 border-t border-slate-100 pt-4 text-xs text-[#334155]">
        <p>
          ผู้ปกครองยังไม่มีบัญชี?{' '}
          <Link href="/register/parent" className="font-semibold text-[#006B5E] underline hover:text-[#008575]">
            สมัครด้วยรหัสเชิญ 8 หลัก
          </Link>
        </p>
        <p>
          สถานประกอบการใหม่?{' '}
          <Link href="/register/company" className="font-semibold text-[#006B5E] underline hover:text-[#008575]">
            ลงทะเบียนสถานประกอบการ
          </Link>
        </p>
      </div>
    </div>
  );
}
